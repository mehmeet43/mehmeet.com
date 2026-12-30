/**
 * Published adult reference values used by the Water Intake Calculator.
 *
 * Values are total water (drinking water + other beverages + food moisture)
 * in litres per day for healthy adults. They are Adequate Intake (AI)
 * reference values, not individualized prescriptions.
 *
 * Sources are recorded in WT_WATER_M1_SCIENTIFIC_METHODOLOGY.md.
 */

export const CALCULATOR_VERSION = '1.0.0';

export const MIN_ADULT_AGE = 19;
export const MIN_INPUT_AGE = 1;
export const MAX_INPUT_AGE = 120;

export const ML_PER_LITER = 1000;
/** US customary cup = 8 US fluid ounces = 236.5882365 mL exactly. */
export const ML_PER_US_CUP = 236.5882365;
/** US customary fluid ounce = 29.5735295625 mL exactly. */
export const ML_PER_US_FL_OZ = 29.5735295625;

export const FRAMEWORKS = Object.freeze([
    Object.freeze({
        id: 'efsa',
        year: 2010,
        totalWaterLiters: Object.freeze({male: 2.5, female: 2.0})
    }),
    Object.freeze({
        id: 'nam',
        year: 2005,
        totalWaterLiters: Object.freeze({male: 3.7, female: 2.7})
    })
]);

export const SEXES = Object.freeze(['male', 'female']);
export const UNIT_SYSTEMS = Object.freeze(['metric', 'us']);
export const PREGNANCY_STATUSES = Object.freeze(['none', 'pregnant', 'breastfeeding']);
export const FLUID_RESTRICTION_STATUSES = Object.freeze(['no', 'yes']);

export const SOURCES = Object.freeze({
    efsa: Object.freeze({
        title: 'Scientific Opinion on Dietary Reference Values for water',
        publisher: 'EFSA Journal',
        year: 2010,
        volume: '8(3):1459',
        adopted: '2009-12-04',
        published: '2010-03-25',
        doi: '10.2903/j.efsa.2010.1459',
        url: 'https://www.efsa.europa.eu/en/efsajournal/pub/1459'
    }),
    nam: Object.freeze({
        title: 'Dietary Reference Intakes for Water, Potassium, Sodium, Chloride, and Sulfate',
        publisher: 'The National Academies Press',
        year: 2005,
        doi: '10.17226/10925',
        url: 'https://nap.nationalacademies.org/catalog/10925/dietary-reference-intakes-for-water-potassium-sodium-chloride-and-sulfate',
        waterChapterUrl: 'https://nap.nationalacademies.org/read/10925/chapter/6'
    }),
    cdc: Object.freeze({
        title: 'About Water and Healthier Drinks',
        publisher: 'Centers for Disease Control and Prevention',
        updated: '2026-12-10',
        url: 'https://www.cdc.gov/healthy-weight-growth/water-healthy-drinks/index.html'
    })
});
