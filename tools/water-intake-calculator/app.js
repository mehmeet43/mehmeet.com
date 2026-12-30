import {
    estimateReference,
    screenProfile,
    displayVolume,
    formatAge
} from './modules/calculator.js';
import {
    getStrings,
    resolveLocale,
    resolveLocaleFromLocation,
    interpolate,
    getLocaleMeta
} from './modules/i18n.js';

const elements = {
    form: document.getElementById('calculator-form'),
    ageInput: document.getElementById('age-input'),
    ageError: document.getElementById('age-error'),
    sexFieldset: document.getElementById('sex-fieldset'),
    sexError: document.getElementById('sex-error'),
    pregnancySelect: document.getElementById('pregnancy-select'),
    pregnancyGroup: document.getElementById('pregnancy-field'),
    pregnancyGrid: document.getElementById('pregnancy-grid'),
    pregnancyError: document.getElementById('pregnancy-error'),
    fluidSelect: document.getElementById('fluid-select'),
    fluidError: document.getElementById('fluid-error'),
    errorSummary: document.getElementById('error-summary'),
    clearButton: document.getElementById('clear-button'),
    localeSelect: document.getElementById('locale-select'),
    resultSection: document.getElementById('result-section'),
    resultHeading: document.getElementById('result-heading'),
    resultLead: document.getElementById('result-lead'),
    resultCards: document.getElementById('result-cards'),
    messageSection: document.getElementById('message-section'),
    messageHeading: document.getElementById('message-heading'),
    messageText: document.getElementById('message-text'),
    liveStatus: document.getElementById('live-status')
};

const FIELDS = {
    age: {control: elements.ageInput, error: elements.ageError},
    sex: {control: elements.sexFieldset, error: elements.sexError},
    pregnancy: {control: elements.pregnancySelect, error: elements.pregnancyError},
    fluidRestriction: {control: elements.fluidSelect, error: elements.fluidError}
};

const ERROR_KEYS = {
    age: {
        'age-required': 'errAgeRequired',
        'age-integer': 'errAgeNumber',
        'age-range': 'errAgeRange'
    },
    sex: {'sex-required': 'errSexRequired'},
    pregnancy: {'pregnancy-required': 'errPregnancyRequired'},
    fluidRestriction: {'fluid-required': 'errFluidRequired'}
};

const UNSUPPORTED_KEYS = {
    minor: 'unsupportedMinor',
    pregnancy: 'unsupportedPregnancy',
    breastfeeding: 'unsupportedBreastfeeding',
    'fluid-restriction': 'unsupportedFluid'
};

const state = {
    locale: 'en',
    strings: null,
    errors: [],
    output: null,
    pendingAutoRefresh: false,
    announcementId: null
};

let lastSex = '';

function getCheckedValue(name) {
    const checked = elements.form.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : '';
}

function readProfile() {
    const sex = getCheckedValue('sex');
    let pregnancy = elements.pregnancySelect.value;
    // The pregnancy field is only meaningful for female profiles. Male and
    // unselected profiles normalize to 'none' or '' respectively so a male
    // profile never submits a pregnancy answer.
    if (sex !== 'female') {
        pregnancy = sex === 'male' ? 'none' : '';
    }
    return {
        age: elements.ageInput.value,
        sex,
        pregnancy,
        fluidRestriction: elements.fluidSelect.value
    };
}

function readUnits() {
    return getCheckedValue('units') === 'us' ? 'us' : 'metric';
}

function setDefaultUnits(locale) {
    const useUs = locale === 'en';
    const metric = elements.form.querySelector('input[name="units"][value="metric"]');
    const us = elements.form.querySelector('input[name="units"][value="us"]');
    if (metric && us) {
        metric.checked = !useUs;
        us.checked = useUs;
    }
}

/**
 * Apply the conditional pregnancy field contract for the selected sex:
 *   - not selected / male: hidden, disabled, not required (male => 'none')
 *   - female: visible, enabled, required
 * Clears pregnancy validation errors whenever the field is hidden.
 * Only resets the pregnancy value when entering the female state so repeated
 * events never disturb an existing valid female selection.
 */
function updatePregnancyField() {
    const sex = getCheckedValue('sex');
    const show = sex === 'female';
    const becomingFemale = show && lastSex !== 'female';
    const select = elements.pregnancySelect;
    const group = elements.pregnancyGroup;
    const grid = elements.pregnancyGrid;

    if (show) {
        group.hidden = false;
        select.disabled = false;
        if (becomingFemale) {
            select.value = '';
        }
        grid.classList.remove('pregnancy-hidden');
    } else {
        group.hidden = true;
        select.disabled = true;
        select.value = sex === 'male' ? 'none' : '';
        grid.classList.add('pregnancy-hidden');
        state.errors = state.errors.filter((item) => item.field !== 'pregnancy');
        renderErrors();
    }
    lastSex = sex;
}

function announce(key) {
    window.clearTimeout(state.announcementId);
    elements.liveStatus.textContent = '';
    const message = state.strings[key];
    state.announcementId = window.setTimeout(() => {
        if (state.strings[key] === message) {
            elements.liveStatus.textContent = message;
        }
    }, 0);
}

function renderErrors() {
    for (const [fieldName, field] of Object.entries(FIELDS)) {
        const current = state.errors.find((item) => item.field === fieldName);
        if (current) {
            field.error.textContent = state.strings[current.key];
            field.error.hidden = false;
            field.control.setAttribute('aria-invalid', 'true');
        } else {
            field.error.textContent = '';
            field.error.hidden = true;
            field.control.removeAttribute('aria-invalid');
        }
    }
    elements.errorSummary.hidden = state.errors.length === 0;
}

function clearOutputDom() {
    elements.resultLead.textContent = '';
    elements.resultCards.replaceChildren();
    elements.messageText.textContent = '';
    delete elements.messageText.dataset.reason;
}

function hideOutputs() {
    elements.resultSection.hidden = true;
    elements.messageSection.hidden = true;
    clearOutputDom();
}

function volumeMessage(strings, frameworkId, liters, units, locale) {
    const volume = displayVolume(liters, units, locale);
    if (volume.system === 'metric') {
        return interpolate(strings.valueMetric, {value: volume.value});
    }
    return interpolate(strings.valueUs, {cups: volume.cups, flOz: volume.flOz});
}

function showResult(output) {
    const strings = state.strings;
    const meta = getLocaleMeta(state.locale);
    clearOutputDom();
    elements.messageSection.hidden = true;
    elements.resultSection.hidden = false;

    elements.resultLead.textContent = interpolate(strings.resultLead, {
        age: formatAge(output.age, meta.bcp47)
    });

    for (const row of estimateReference(output.sex)) {
        const card = document.createElement('article');
        card.className = 'result-card';

        const heading = document.createElement('h3');
        heading.textContent = row.id === 'efsa' ? strings.frameworkEfsa : strings.frameworkNam;

        const label = document.createElement('p');
        label.className = 'result-label';
        label.textContent = strings.totalWaterLabel;

        const value = document.createElement('p');
        value.className = 'result-value';
        value.dataset.framework = row.id;
        value.textContent = volumeMessage(strings, row.id, row.totalWaterLiters, output.units, meta.bcp47);

        card.append(heading, label, value);
        elements.resultCards.append(card);
    }
}

function showUnsupported(code) {
    clearOutputDom();
    elements.resultSection.hidden = true;
    elements.messageSection.hidden = false;
    const key = UNSUPPORTED_KEYS[code];
    elements.messageText.textContent = state.strings[key];
    elements.messageText.dataset.reason = code;
}

function focusElement(element) {
    if (!element) {
        return;
    }
    try {
        element.focus();
    } catch {
        // Focus is an enhancement; the role=alert region still announces errors.
    }
}

function refreshOutput() {
    state.pendingAutoRefresh = false;
    state.errors = [];
    const profile = readProfile();
    const result = screenProfile(profile);
    const units = readUnits();

    if (!result.ok && result.kind === 'validation') {
        state.output = null;
        const errorKey = ERROR_KEYS[result.field]?.[result.code];
        if (errorKey) {
            state.errors = [{field: result.field, key: errorKey}];
        }
        renderErrors();
        hideOutputs();
        return;
    }

    renderErrors();

    if (!result.ok) {
        state.output = {kind: 'unsupported', code: result.code, units};
        showUnsupported(result.code);
        announce('liveUnsupported');
        return;
    }

    state.output = {kind: 'result', age: result.age, sex: result.sex, units};
    showResult(state.output);
    announce('liveResult');
}

function handleSubmit(event) {
    event.preventDefault();
    state.pendingAutoRefresh = false;
    state.errors = [];
    const profile = readProfile();
    const result = screenProfile(profile);

    if (!result.ok && result.kind === 'validation') {
        state.output = null;
        hideOutputs();
        const errorKey = ERROR_KEYS[result.field]?.[result.code];
        if (errorKey) {
            state.errors = [{field: result.field, key: errorKey}];
        }
        renderErrors();
        focusElement(elements.errorSummary);
        return;
    }

    const units = readUnits();

    if (!result.ok) {
        state.errors = [];
        renderErrors();
        state.output = {kind: 'unsupported', code: result.code, units};
        showUnsupported(result.code);
        announce('liveUnsupported');
        focusElement(elements.messageHeading);
        return;
    }

    state.errors = [];
    renderErrors();
    state.output = {kind: 'result', age: result.age, sex: result.sex, units};
    showResult(state.output);
    announce('liveResult');
    focusElement(elements.resultHeading);
}

function handleFormEdit(event) {
    const name = event.target?.name;
    if (!name) {
        return;
    }
    if (name === 'units') {
        if (state.output?.kind === 'result') {
            state.output.units = readUnits();
            showResult(state.output);
        }
        return;
    }
    if (name === 'sex') {
        updatePregnancyField();
    }
    if (state.errors.some((item) => item.field === name)) {
        state.errors = state.errors.filter((item) => item.field !== name);
        renderErrors();
    }

    // A displayed result must never describe outdated answers. Text input
    // hides it immediately and refreshes on commit (change/blur); radio and
    // select changes commit at once and refresh in the same event.
    if (state.output) {
        if (event.type === 'change') {
            refreshOutput();
        } else {
            state.pendingAutoRefresh = true;
            state.output = null;
            hideOutputs();
        }
    } else if (state.pendingAutoRefresh && event.type === 'change') {
        refreshOutput();
    }
}

function handleClear() {
    elements.form.reset();
    setDefaultUnits(state.locale);
    state.errors = [];
    state.output = null;
    state.pendingAutoRefresh = false;
    updatePregnancyField();
    renderErrors();
    hideOutputs();
    announce('liveCleared');
    focusElement(elements.ageInput);
}

function setMeta(attribute, name, content) {
    const node = document.querySelector(`meta[${attribute}="${name}"]`);
    if (node) {
        node.setAttribute('content', content);
    }
}

function applyLocale(requestedLocale) {
    const code = resolveLocale(requestedLocale) ?? 'en';
    const meta = getLocaleMeta(code);
    state.locale = code;
    state.strings = getStrings(code);

    document.documentElement.lang = meta.bcp47;
    document.documentElement.dir = 'ltr';
    document.title = state.strings.metaTitle;
    setMeta('name', 'description', state.strings.metaDescription);
    setMeta('property', 'og:title', state.strings.metaTitle);
    setMeta('property', 'og:description', state.strings.metaDescription);

    for (const node of document.querySelectorAll('[data-i18n]')) {
        const key = node.getAttribute('data-i18n');
        if (Object.prototype.hasOwnProperty.call(state.strings, key)) {
            node.textContent = state.strings[key];
        }
    }
    for (const node of document.querySelectorAll('[data-i18n-aria-label]')) {
        const key = node.getAttribute('data-i18n-aria-label');
        if (Object.prototype.hasOwnProperty.call(state.strings, key)) {
            node.setAttribute('aria-label', state.strings[key]);
        }
    }

    elements.localeSelect.value = code;
    renderErrors();

    if (state.output?.kind === 'result') {
        showResult(state.output);
    } else if (state.output?.kind === 'unsupported') {
        showUnsupported(state.output.code);
    }
}

function init() {
    const initialLocale = resolveLocaleFromLocation('', window.location.pathname);
    setDefaultUnits(initialLocale);
    applyLocale(initialLocale);
    updatePregnancyField();

    elements.form.addEventListener('submit', handleSubmit);
    elements.form.addEventListener('input', handleFormEdit);
    elements.form.addEventListener('change', handleFormEdit);
    elements.clearButton.addEventListener('click', handleClear);
    elements.localeSelect.addEventListener('change', () => {
    const nextLocale = elements.localeSelect.value;
    const meta = getLocaleMeta(nextLocale);
    const prefix = meta.pathPrefix ? '/' + meta.pathPrefix : '';
    window.location.assign(prefix + '/tools/water-intake-calculator/');
  });
}

init();
