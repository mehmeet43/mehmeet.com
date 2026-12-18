/* --------------------------------------------------
   Smart Language Resolution — Mehmeet.com

   Resolution rules (in priority order):
   1. Explicit localized URL (e.g. /de/) takes precedence — served statically.
   2. Manual language selection persisted in localStorage (key: "mehmeet-lang").
   3. Browser language preferences (navigator.languages) matched against
      supported locales, with regional variant fallback (e.g. pt-BR → pt).
   4. Unsupported languages fall back to English ("en").

   Guarantees:
   - No automatic redirects (user never forced).
   - No override of explicitly requested URLs.
   - No redirect loops.
   - No IP geolocation, external services, cookies, or fingerprinting.
   - Works without JavaScript (static localized URLs always available).
   -------------------------------------------------- */

(function () {
    "use strict";

    var STORAGE_KEY = "mehmeet-lang";
    var DEFAULT_LOCALE = "en";
    var FALLBACK_LOCALE = "en";

    // Supported locale codes (must match Config/locale-registry.json)
    var SUPPORTED = ["en", "de", "ja", "fr", "ko", "es", "it", "pt-BR", "tr", "hu"];

    // Map regional variants to supported locales when exact match missing
    var REGIONAL_MAP = {
        "pt": "pt-BR",
        "de-AT": "de",
        "de-CH": "de",
        "fr-CA": "fr",
        "fr-BE": "fr",
        "es-419": "es",
        "es-MX": "es",
        "es-AR": "es",
        "en-US": "en",
        "en-GB": "en",
        "en-AU": "en",
        "en-CA": "en",
        "zh": null,  // unsupported → fallback
        "ar": null,
        "ru": null,
    };

    function getStoredLocale() {
        try {
            var stored = localStorage.getItem(STORAGE_KEY);
            if (stored && SUPPORTED.indexOf(stored) !== -1) {
                return stored;
            }
        } catch (e) {
            // localStorage unavailable or blocked — ignore
        }
        return null;
    }

    function getBrowserLocale() {
        if (typeof navigator === "undefined" || !navigator.languages) {
            return null;
        }

        var langs = navigator.languages;
        for (var i = 0; i < langs.length; i++) {
            var lang = langs[i];

            // Exact match
            if (SUPPORTED.indexOf(lang) !== -1) {
                return lang;
            }

            // Regional variant fallback
            var base = lang.split("-")[0];
            if (REGIONAL_MAP[lang] !== undefined) {
                var mapped = REGIONAL_MAP[lang];
                if (mapped && SUPPORTED.indexOf(mapped) !== -1) {
                    return mapped;
                }
            }

            // Base language match (e.g. "pt" → "pt-BR" if only pt-BR supported)
            if (base === "pt" && SUPPORTED.indexOf("pt-BR") !== -1) {
                return "pt-BR";
            }
        }

        return null;
    }

    function resolveLocale() {
        // 1. Manual selection (persisted) wins over browser
        var stored = getStoredLocale();
        if (stored) {
            return stored;
        }

        // 2. Browser language preference
        var browser = getBrowserLocale();
        if (browser) {
            return browser;
        }

        // 3. Fallback to English
        return FALLBACK_LOCALE;
    }

    function getCurrentPath() {
        if (typeof location === "undefined") return "/";
        return location.pathname;
    }

    function isLocalizedPath(path) {
        // Match /<locale>/ or /<locale> at path start
        var match = path.match(/^\/([a-z]{2}(?:-[A-Z]{2})?)(?:\/|$)/);
        if (!match) return null;
        var code = match[1];
        if (SUPPORTED.indexOf(code) !== -1) {
            return code;
        }
        return null;
    }

    function getSuggestedLocale(currentLocale) {
        // On English homepage, suggest browser-detected language if different
        if (currentLocale !== DEFAULT_LOCALE) return null;
        var browser = getBrowserLocale();
        if (browser && browser !== DEFAULT_LOCALE) {
            return browser;
        }
        return null;
    }

    function persistLocale(locale) {
        try {
            localStorage.setItem(STORAGE_KEY, locale);
        } catch (e) {
            // localStorage unavailable — ignore
        }
    }

    // Public API
    window.MehmeetLang = {
        resolve: resolveLocale,
        getStored: getStoredLocale,
        getBrowser: getBrowserLocale,
        isLocalized: isLocalizedPath,
        currentPath: getCurrentPath,
        suggest: getSuggestedLocale,
        persist: persistLocale,
        supported: SUPPORTED,
        default: DEFAULT_LOCALE,
    };

    // Auto-initialize: if on English homepage and browser suggests a
    // different supported language, store a discreet suggestion (no redirect).
    // The page can read MehmeetLang.suggest("en") to show a banner.
    if (typeof document !== "undefined") {
        document.addEventListener("DOMContentLoaded", function () {
            var path = getCurrentPath();
            var localized = isLocalizedPath(path);

            // If user navigated to an explicit localized URL, persist that choice
            if (localized) {
                persistLocale(localized);
            }
        });
    }

})();
