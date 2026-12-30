import en from './locales/en.js';
import de from './locales/de.js';
import ja from './locales/ja.js';
import fr from './locales/fr.js';
import ko from './locales/ko.js';
import es from './locales/es.js';
import it from './locales/it.js';
import ptBR from './locales/pt-BR.js';
import tr from './locales/tr.js';
import hu from './locales/hu.js';

export const DEFAULT_LOCALE = 'en';

/** Locale registry mirrors Editorial/Config/locale-registry.json (v0.1). */
export const LOCALES = Object.freeze([
    Object.freeze({code: 'en', bcp47: 'en', nativeName: 'English', pathPrefix: ''}),
    Object.freeze({code: 'de', bcp47: 'de', nativeName: 'Deutsch', pathPrefix: 'de'}),
    Object.freeze({code: 'ja', bcp47: 'ja', nativeName: '日本語', pathPrefix: 'ja'}),
    Object.freeze({code: 'fr', bcp47: 'fr', nativeName: 'Français', pathPrefix: 'fr'}),
    Object.freeze({code: 'ko', bcp47: 'ko', nativeName: '한국어', pathPrefix: 'ko'}),
    Object.freeze({code: 'es', bcp47: 'es', nativeName: 'Español', pathPrefix: 'es'}),
    Object.freeze({code: 'it', bcp47: 'it', nativeName: 'Italiano', pathPrefix: 'it'}),
    Object.freeze({code: 'pt-BR', bcp47: 'pt-BR', nativeName: 'Português (Brasil)', pathPrefix: 'pt-br'}),
    Object.freeze({code: 'tr', bcp47: 'tr', nativeName: 'Türkçe', pathPrefix: 'tr'}),
    Object.freeze({code: 'hu', bcp47: 'hu', nativeName: 'Magyar', pathPrefix: 'hu'})
]);

export const CATALOG = Object.freeze({
    en, de, ja, fr, ko, es, it, 'pt-BR': ptBR, tr, hu
});

const LOCALE_BY_KEY = new Map();
for (const locale of LOCALES) {
    LOCALE_BY_KEY.set(locale.code.toLowerCase(), locale.code);
    LOCALE_BY_KEY.set(locale.pathPrefix, locale.code);
    LOCALE_BY_KEY.set(locale.bcp47.toLowerCase(), locale.code);
}

/**
 * Normalize an explicit locale code. Returns null for unknown or unsafe values.
 * `pt` maps to the only supported Portuguese locale, pt-BR.
 * @param {unknown} value
 * @returns {string|null}
 */
export function resolveLocale(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const normalized = value.trim().toLowerCase().replace(/_/g, '-');
    if (normalized === '') {
        return null;
    }
    if (normalized === 'pt') {
        return 'pt-BR';
    }
    return LOCALE_BY_KEY.get(normalized) ?? null;
}

/**
 * Resolve a locale without redirects: explicit ?lang= first, then a known
 * /<locale>/ path prefix, otherwise English.
 * @param {string} search
 * @param {string} pathname
 * @returns {string}
 */
export function resolveLocaleFromLocation(search = '', pathname = '/') {
    let requested = null;
    try {
        requested = new URLSearchParams(search).get('lang');
    } catch {
        requested = null;
    }
    const fromQuery = resolveLocale(requested);
    if (fromQuery) {
        return fromQuery;
    }
    const firstSegment = String(pathname).split('/').filter(Boolean)[0] ?? '';
    const fromPath = resolveLocale(firstSegment === 'pt-br' ? 'pt-BR' : firstSegment);
    return fromPath ?? DEFAULT_LOCALE;
}

/**
 * Return a complete locale catalog, falling back to English per key when a
 * shipped or supplied translation is missing or empty.
 * @param {string} locale
 * @param {Record<string, Record<string, string>>} catalog
 * @returns {Record<string, string>}
 */
export function getStrings(locale, catalog = CATALOG) {
    const code = resolveLocale(locale) ?? DEFAULT_LOCALE;
    const base = catalog[DEFAULT_LOCALE] ?? en;
    const selected = catalog[code] ?? {};
    const merged = {};
    for (const key of Object.keys(base)) {
        const candidate = selected[key];
        merged[key] = typeof candidate === 'string' && candidate.trim() !== ''
            ? candidate
            : base[key];
    }
    return merged;
}

/**
 * List keys that would fall back to English for a locale.
 * @param {string} locale
 * @param {Record<string, Record<string, string>>} catalog
 * @returns {string[]}
 */
export function getMissingKeys(locale, catalog = CATALOG) {
    const code = resolveLocale(locale) ?? DEFAULT_LOCALE;
    const base = catalog[DEFAULT_LOCALE] ?? en;
    const selected = catalog[code] ?? {};
    return Object.keys(base).filter((key) => {
        const value = selected[key];
        return typeof value !== 'string' || value.trim() === '';
    });
}

/**
 * Replace named {placeholders} with provided values. Unknown placeholders are
 * left intact so tests and reviewers can detect catalog mistakes.
 * @param {string} template
 * @param {Record<string, string|number>} values
 * @returns {string}
 */
export function interpolate(template, values = {}) {
    return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) => {
        if (Object.prototype.hasOwnProperty.call(values, name)) {
            return String(values[name]);
        }
        return match;
    });
}

export function placeholderNames(template) {
    return [...new Set([...String(template).matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]))].sort();
}

export function getLocaleMeta(locale) {
    const code = resolveLocale(locale) ?? DEFAULT_LOCALE;
    return LOCALES.find((item) => item.code === code) ?? LOCALES[0];
}
