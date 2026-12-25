import {LIMITS} from './modules/limits.js';
import {validateSelectedFile, formatBytes, sanitizeText} from './modules/format.js';
import {bindFileSelection} from './modules/file-selection.js';
import {createImagePreview} from './modules/image-preview.js';
import {renderView} from './modules/metadata-view.js';

const elements = {
    fileInput: document.getElementById('file-input'),
    chooseButton: document.getElementById('choose-button'),
    dropZone: document.getElementById('drop-zone'),
    selectionError: document.getElementById('selection-error'),
    emptyState: document.getElementById('empty-state'),
    selectedState: document.getElementById('selected-state'),
    toolbarFilename: document.getElementById('toolbar-filename'),
    toolbarFilesize: document.getElementById('toolbar-filesize'),
    changeButton: document.getElementById('change-button'),
    clearButton: document.getElementById('clear-button'),
    previewEmpty: document.getElementById('preview-empty'),
    previewImage: document.getElementById('preview-image'),
    previewDimensions: document.getElementById('preview-dimensions'),
    retryButton: document.getElementById('retry-parse'),
    liveStatus: document.getElementById('live-status')
};

const metadataView = {
    summary: document.getElementById('summary-content'),
    gps: document.getElementById('gps-content'),
    details: document.getElementById('metadata-details')
};

const previewController = createImagePreview(elements.previewImage);

const retryableParseErrors = new Set(['timeout', 'worker-error', 'read-failed']);

const state = {
    generation: 0,
    file: null,
    fileInfo: null,
    preview: {status: 'idle'},
    parse: {status: 'idle'}
};

let activeJob = null;
let jobCounter = 0;
let announcementId;

function announce(message) {
    window.clearTimeout(announcementId);
    elements.liveStatus.textContent = '';
    announcementId = window.setTimeout(() => {
        elements.liveStatus.textContent = message;
    }, 0);
}

function canRetryParse() {
    return Boolean(state.file) && state.parse.status === 'error' && retryableParseErrors.has(state.parse.code);
}

function updateControls() {
    const hasFile = Boolean(state.fileInfo);
    const focused = document.activeElement;
    elements.emptyState.hidden = hasFile;
    elements.selectedState.hidden = !hasFile;
    elements.toolbarFilename.textContent = hasFile ? state.fileInfo.name : '';
    elements.toolbarFilesize.textContent = hasFile ? formatBytes(state.fileInfo.size) : '';
    elements.retryButton.hidden = !canRetryParse();
    if (!hasFile && elements.selectedState.contains(focused)) {
        elements.chooseButton.focus();
    } else if (hasFile && (focused === elements.chooseButton
        || (focused === elements.retryButton && elements.retryButton.hidden))) {
        elements.changeButton.focus();
    }
}

function updatePreview() {
    const {status, message, width, height} = state.preview;
    const ready = status === 'ready';
    elements.previewEmpty.hidden = ready;
    const previewMessage = status === 'failed'
        ? message
        : 'Preparing preview…';
    if (elements.previewEmpty.textContent !== previewMessage) {
        elements.previewEmpty.textContent = previewMessage;
    }
    elements.previewDimensions.hidden = !ready;
    elements.previewDimensions.textContent = ready ? `${width} × ${height} px` : '';
}

function render() {
    renderView(metadataView, state);
    updateControls();
    updatePreview();
}

function clearSelectionError() {
    elements.selectionError.textContent = '';
    elements.selectionError.hidden = true;
}

function showSelectionError(message) {
    elements.selectionError.textContent = message;
    elements.selectionError.hidden = false;
    announce(message);
}

function cancelActiveWorker() {
    const job = activeJob;
    if (!job) {
        return;
    }
    activeJob = null;
    window.clearTimeout(job.timeout);
    job.events.abort();
    job.reader?.abort();
    job.worker.terminate();
}

function reportParseError(code, message) {
    state.parse = {status: 'error', code, message};
    render();
    announce(message);
}

function isParseResult(result) {
    if ((result?.status !== 'success' && result?.status !== 'no-metadata')
        || !['none', 'partial', 'complete'].includes(result.gps?.status)
        || typeof result.gps.note !== 'string'
        || !Array.isArray(result.warnings) || result.warnings.length > LIMITS.maxWarnings
        || !result.warnings.every((warning) => typeof warning === 'string')) {
        return false;
    }
    let tagCount = 0;
    return ['exif', 'jfif', 'file', 'thumbnail'].every((key) => {
        const tags = result.families?.[key];
        if (!Array.isArray(tags)) {
            return false;
        }
        tagCount += tags.length;
        return tagCount <= LIMITS.maxTags && tags.every((tag) =>
            typeof tag?.name === 'string' && tag.name.length <= LIMITS.maxNameLength
            && typeof tag.value === 'string' && tag.value.length <= LIMITS.maxValueLength);
    });
}

function startParse(file, generation) {
    cancelActiveWorker();
    const jobId = ++jobCounter;
    state.parse = {status: 'loading'};
    render();
    announce('Reading metadata in a local Worker.');

    let worker;
    try {
        worker = new Worker(new URL('./worker/parse-worker.js', import.meta.url), {type: 'module'});
    } catch {
        reportParseError('worker-unavailable', 'This browser could not start metadata processing. Try an up-to-date browser.');
        return;
    }

    const job = {worker, events: new AbortController(), reader: null, timeout: null};
    activeJob = job;
    const {signal} = job.events;
    const isCurrent = () => activeJob === job && state.generation === generation;

    function fail(code, message) {
        if (isCurrent()) {
            cancelActiveWorker();
            reportParseError(code, message);
        }
    }

    job.timeout = window.setTimeout(() => {
        fail('timeout', 'Metadata parsing timed out. The Worker was terminated. Try again or select another file.');
    }, LIMITS.parseTimeoutMs);

    worker.addEventListener('message', ({data}) => {
        if (!isCurrent() || data?.jobId !== jobId || data.generation !== generation) {
            return;
        }
        if (data.type === 'result' && isParseResult(data.result)) {
            cancelActiveWorker();
            state.parse = {status: data.result.status, result: data.result};
            render();
            announce(data.result.status === 'success'
                ? 'Metadata found. Review the EXIF and GPS results.'
                : 'The JPEG was parsed, but no EXIF or GPS metadata was found.');
        } else if (data.type === 'error' && typeof data.code === 'string' && typeof data.message === 'string') {
            fail(data.code, sanitizeText(data.message) || 'Metadata could not be read.');
        } else {
            fail('parse-failed', 'The metadata Worker returned an invalid result.');
        }
    }, {signal});

    for (const event of ['error', 'messageerror']) {
        worker.addEventListener(event, () => {
            fail('worker-error', 'The metadata Worker failed and was terminated. Try again or select another file.');
        }, {signal});
    }

    const readFailure = 'The selected file could not be read for metadata parsing.';
    try {
        const reader = new FileReader();
        job.reader = reader;
        reader.addEventListener('load', () => {
            if (!isCurrent()) {
                return;
            }
            job.reader = null;
            const buffer = reader.result;
            try {
                worker.postMessage({type: 'parse', jobId, generation, buffer}, [buffer]);
            } catch {
                fail('worker-error', 'The metadata Worker could not receive the selected file. Try again or select another file.');
            }
        }, {once: true, signal});
        reader.addEventListener('error', () => fail('read-failed', readFailure), {once: true, signal});
        reader.readAsArrayBuffer(file);
    } catch {
        fail('read-failed', readFailure);
    }
}

async function handleFile(file) {
    state.generation += 1;
    const generation = state.generation;
    cancelActiveWorker();
    clearSelectionError();
    previewController.clear();

    state.file = null;
    state.fileInfo = null;
    state.preview = {status: 'idle'};
    state.parse = {status: 'idle'};
    render();

    const validation = await validateSelectedFile(file);
    if (generation !== state.generation) {
        return;
    }
    if (!validation.ok) {
        state.preview = {status: 'idle'};
        state.parse = {status: 'idle'};
        showSelectionError(validation.message);
        render();
        return;
    }

    const safeFileInfo = {
        name: sanitizeText(file.name, 255) || '(unnamed file)',
        type: sanitizeText(file.type, 255),
        size: file.size,
        lastModified: typeof file.lastModified === 'number' ? file.lastModified : 0
    };

    state.file = file;
    state.fileInfo = safeFileInfo;
    state.preview = {status: 'loading'};
    state.parse = {status: 'loading'};
    render();
    previewController.show(file).then((result) => {
        if (generation !== state.generation || !result || result.status === 'stale') {
            return;
        }
        state.preview = result;
        updatePreview();
    }).catch(() => {
        if (generation !== state.generation) {
            return;
        }
        state.preview = {
            status: 'failed',
            message: 'The browser could not prepare a preview for this image. Metadata may still be readable.'
        };
        updatePreview();
    });

    startParse(file, generation);
}

function resetAll() {
    state.generation += 1;
    cancelActiveWorker();
    previewController.clear();
    selection.reset();
    clearSelectionError();
    state.file = null;
    state.fileInfo = null;
    state.preview = {status: 'idle'};
    state.parse = {status: 'idle'};
    render();
    announce('Reset complete. Choose another JPEG image.');
    elements.chooseButton.focus({preventScroll: true});
}

const selection = bindFileSelection({
    input: elements.fileInput,
    dropZone: elements.dropZone,
    onFile: (file) => {
        handleFile(file);
    },
    onDropError: (message) => {
        showSelectionError(message);
        updateControls();
    }
});

elements.chooseButton.addEventListener('click', selection.choose);
elements.changeButton.addEventListener('click', selection.choose);
elements.clearButton.addEventListener('click', resetAll);
elements.retryButton.addEventListener('click', () => {
    if (!canRetryParse()) {
        return;
    }
    clearSelectionError();
    startParse(state.file, state.generation);
});

render();
