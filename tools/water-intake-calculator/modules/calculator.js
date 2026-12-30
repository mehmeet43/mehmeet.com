import {
    FRAMEWORKS,
    ML_PER_LITER,
    ML_PER_US_CUP,
    ML_PER_US_FL_OZ,
    MIN_ADULT_AGE,
    MIN_INPUT_AGE,
    MAX_INPUT_AGE,
    SEXES,
    UNIT_SYSTEMS,
    PREGNANCY_STATUSES,
    FLUID_RESTRICTION_STATUSES
} from './reference-data.js';

const DECIMAL_PATTERN = /^\d+$/;

/**
 * Validate raw age input without silently coercing decimals, signs or exponents.
 * @param {unknown} raw
 * @returns {{ok: true, age: number} | {ok: false, code: 'age-required'|'age-integer'|'age-range'}}
 */
export function validateAge(raw) {
    const text = raw == null ? '' : String(raw).trim();
    if (text === '') {
        return {ok: false, code: 'age-required'};
    }
    if (!DECIMAL_PATTERN.test(text)) {
        return {ok: false, code: 'age-integer'};
    }
    const age = Number(text);
    if (!Number.isSafeInteger(age) || age < MIN_INPUT_AGE || age > MAX_INPUT_AGE) {
        return {ok: false, code: 'age-range'};
    }
    return {ok: true, age};
}

/**
 * Check the whole profile. Required-field errors come first; then unsupported
 * populations are reported with an explicit reason and no numeric estimate.
 *
 * @param {{age?: unknown, sex?: unknown, pregnancy?: unknown, fluidRestriction?: unknown}} profile
 * @returns {{ok: true, sex: 'male'|'female', age: number} |
 *   {ok: false, kind: 'validation', field: string, code: string} |
 *   {ok: false, kind: 'unsupported', code: 'minor'|'pregnancy'|'breastfeeding'|'fluid-restriction'}}
 */
export function screenProfile(profile = {}) {
    const ageResult = validateAge(profile.age);
    if (!ageResult.ok) {
        return {ok: false, kind: 'validation', field: 'age', code: ageResult.code};
    }
    const age = ageResult.age;

    // Age below the adult reference range is unsupported and does not need
    // the remaining answers in order to refuse an estimate.
    if (age < MIN_ADULT_AGE) {
        return {ok: false, kind: 'unsupported', code: 'minor'};
    }

    const sex = typeof profile.sex === 'string' ? profile.sex : '';
    if (!SEXES.includes(sex)) {
        return {ok: false, kind: 'validation', field: 'sex', code: 'sex-required'};
    }

    const pregnancy = typeof profile.pregnancy === 'string' ? profile.pregnancy : '';
    // Pregnancy is only required for female profiles. Male profiles normalize
    // to 'none' and never require a pregnancy answer; an explicit pregnant or
    // breastfeeding value on a male profile is contradictory and is refused
    // below alongside the other unsupported populations.
    if (sex === 'female' && !PREGNANCY_STATUSES.includes(pregnancy)) {
        return {ok: false, kind: 'validation', field: 'pregnancy', code: 'pregnancy-required'};
    }

    const fluidRestriction = typeof profile.fluidRestriction === 'string' ? profile.fluidRestriction : '';
    if (!FLUID_RESTRICTION_STATUSES.includes(fluidRestriction)) {
        return {ok: false, kind: 'validation', field: 'fluidRestriction', code: 'fluid-required'};
    }

    if (pregnancy === 'pregnant') {
        return {ok: false, kind: 'unsupported', code: 'pregnancy'};
    }
    if (pregnancy === 'breastfeeding') {
        return {ok: false, kind: 'unsupported', code: 'breastfeeding'};
    }
    if (fluidRestriction === 'yes') {
        return {ok: false, kind: 'unsupported', code: 'fluid-restriction'};
    }

    return {ok: true, age, sex};
}

/**
 * Return the published total-water reference estimates for a supported adult.
 * No body-weight input is accepted or used.
 *
 * @param {'male'|'female'} sex
 * @returns {Array<{id: string, year: number, totalWaterLiters: number, totalWaterMl: number}>}
 */
export function estimateReference(sex) {
    if (!SEXES.includes(sex)) {
        throw new TypeError('Unsupported sex for reference estimate');
    }
    return FRAMEWORKS.map((framework) => {
        const totalWaterLiters = framework.totalWaterLiters[sex];
        return Object.freeze({
            id: framework.id,
            year: framework.year,
            totalWaterLiters,
            totalWaterMl: totalWaterLiters * ML_PER_LITER
        });
    });
}

export function litersToMl(liters) {
    return liters * ML_PER_LITER;
}

export function litersToCups(liters) {
    return (liters * ML_PER_LITER) / ML_PER_US_CUP;
}

export function litersToFlOz(liters) {
    return (liters * ML_PER_LITER) / ML_PER_US_FL_OZ;
}

export function cupsToLiters(cups) {
    return (cups * ML_PER_US_CUP) / ML_PER_LITER;
}

export function flOzToLiters(flOz) {
    return (flOz * ML_PER_US_FL_OZ) / ML_PER_LITER;
}

/**
 * Format a number with locale-aware separators and fixed fraction digits.
 * Falls back to the base locale tag if the runtime rejects a locale.
 */
export function formatDecimal(value, locale, fractionDigits = 1) {
    const options = {
        minimumFractionDigits: fractionDigits,
        maximumFractionDigits: fractionDigits,
        useGrouping: false
    };
    try {
        return new Intl.NumberFormat(locale, options).format(value);
    } catch {
        return new Intl.NumberFormat('en', options).format(value);
    }
}

export function formatAge(age, locale) {
    const options = {maximumFractionDigits: 0, useGrouping: false};
    try {
        return new Intl.NumberFormat(locale, options).format(age);
    } catch {
        return new Intl.NumberFormat('en', options).format(age);
    }
}

/**
 * Convert a total-water value in litres to display values for the chosen unit
 * system. Returned strings are unformatted numerals for the caller to place in
 * localized messages.
 */
export function displayVolume(liters, unitSystem, locale) {
    if (!UNIT_SYSTEMS.includes(unitSystem)) {
        throw new TypeError('Unsupported unit system');
    }
    if (unitSystem === 'metric') {
        return {
            system: 'metric',
            liters,
            value: formatDecimal(liters, locale, 1)
        };
    }
    return {
        system: 'us',
        liters,
        cups: formatDecimal(litersToCups(liters), locale, 1),
        flOz: formatDecimal(litersToFlOz(liters), locale, 0)
    };
}
