import {formatBytes, formatDateTime} from './format.js';

function createElement(tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) {
        element.className = className;
    }
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

function createSection(title, className = 'result-card') {
    const section = createElement('section', className);
    section.append(createElement('h2', null, title));
    return section;
}

function createDisclosure(title, className = 'disclosure') {
    const details = createElement('details', className);
    details.append(createElement('summary', null, title));
    return details;
}

function createDefinitionList(rows) {
    const list = createElement('dl', 'property-list');
    for (const [label, value] of rows) {
        const wrapper = createElement('div', 'property-row');
        const term = createElement('dt');
        const definition = createElement('dd');
        term.append(label);
        definition.append(value);
        wrapper.append(term, definition);
        list.append(wrapper);
    }
    return list;
}

function formatUnit(value, unit) {
    return /^\d+(?:\.\d+|\/\d+)?$/.test(value) ? `${value} ${unit}` : value;
}

function renderPhotoSummary(container, exif) {
    const values = new Map(exif.map(({name, value}) => [name, value]));
    const get = (name) => {
        const value = values.get(name);
        return value && value !== '(empty value)' && value.length <= 120 && !value.includes('\n') ? value : '';
    };
    const captureDate = get('DateTimeOriginal').replace(/^(\d{4}):(\d{2}):(\d{2})(?= )/, '$1-$2-$3');
    const aperture = get('FNumber');
    const camera = [
        ['Manufacturer', get('Make')],
        ['Model', get('Model')],
        ['Lens', get('LensModel')],
        ['Lens manufacturer', get('LensMake')],
        ['Lens specification', get('LensSpecification')],
        ['Original capture time', captureDate],
        ['Capture time offset', captureDate && get('OffsetTimeOriginal')]
    ];
    const exposure = [
        ['ISO', get('PhotographicSensitivity') || get('ISOSpeedRatings') || get('ISO')],
        ['Aperture', /^\d+(?:\.\d+)?$/.test(aperture) ? `f/${aperture}` : aperture],
        ['Shutter speed', formatUnit(get('ExposureTime'), 's')],
        ['Focal length', formatUnit(get('FocalLength'), 'mm')],
        ['35 mm equivalent', formatUnit(get('FocalLengthIn35mmFilm'), 'mm')],
        ['Exposure program', get('ExposureProgram')],
        ['Flash', get('Flash')],
        ['White balance', get('WhiteBalance')]
    ];

    for (const [title, rows] of [['Camera and capture', camera], ['Exposure', exposure]]) {
        const available = rows.filter(([, value]) => value);
        if (available.length > 0) {
            const section = createSection(title, 'result-card photo-summary');
            section.append(createDefinitionList(available));
            container.append(section);
        }
    }

    if (exif.length === 0) {
        container.append(createElement('p', 'result-card muted', 'No EXIF metadata found.'));
    } else if (container.childElementCount === 0) {
        container.append(createElement('p', 'result-card muted', 'EXIF metadata is available under All EXIF metadata.'));
    }
}

function renderWarnings(warnings) {
    const notice = createElement('div', 'notice notice-warning');
    notice.setAttribute('role', 'note');
    notice.append(createElement('h2', null, 'Warnings'));
    const list = createElement('ul');
    for (const warning of warnings) {
        list.append(createElement('li', null, warning));
    }
    notice.append(list);
    return notice;
}

function renderGps(gps) {
    const section = createSection('GPS location', 'result-card gps-summary');
    if (!gps || gps.status === 'none') {
        section.append(createElement('p', 'muted', 'No GPS metadata found.'));
        return section;
    }

    section.firstElementChild.append(createElement('span', 'badge badge-location', 'Location-sensitive'));
    const rows = [
        ['Latitude', Number.isFinite(gps.latitude) ? `${gps.latitude.toFixed(6)}°` : ''],
        ['Longitude', Number.isFinite(gps.longitude) ? `${gps.longitude.toFixed(6)}°` : ''],
        ['Altitude', Number.isFinite(gps.altitude) ? `${gps.altitude.toFixed(1)} m` : '']
    ].filter(([, value]) => value);
    if (rows.length > 0) {
        section.append(createDefinitionList(rows));
    }
    const note = createElement('p', gps.status === 'partial' ? 'notice notice-warning' : 'fine-print', gps.note);
    section.append(note);
    return section;
}

function renderTagList(tags) {
    const rows = tags.map(({name, value, privacy}) => {
        const label = createElement('span', 'tag-name', name);
        if (privacy === 'location') {
            label.append(createElement('span', 'badge badge-location', 'Location-sensitive'));
        } else if (privacy === 'identifying') {
            label.append(createElement('span', 'badge badge-identifying', 'Potentially identifying'));
        }

        const text = createElement('span', 'tag-value', value);
        if (value.length <= 160 && !value.includes('\n')) {
            return [label, text];
        }
        const details = createDisclosure('Show full value', 'tag-details');
        details.firstElementChild.setAttribute('aria-label', `Show full value for ${name}`);
        details.append(text);
        return [label, details];
    });
    const list = createDefinitionList(rows);
    list.classList.add('tag-list');
    return list;
}

function renderTechnicalMetadata(container, families) {
    if (families.exif.length > 0) {
        const exif = createDisclosure(`All EXIF metadata (${families.exif.length})`);
        exif.append(renderTagList(families.exif));
        container.append(exif);
    }

    const additional = createDisclosure('Additional JPEG metadata');
    for (const [title, tags] of [
        ['JFIF tags', families.jfif],
        ['JPEG file metadata', families.file],
        ['Thumbnail tags', families.thumbnail]
    ]) {
        if (tags && tags.length > 0) {
            const group = createElement('section', 'tag-family');
            group.append(createElement('h3', null, title), renderTagList(tags));
            additional.append(group);
        }
    }
    if (additional.childElementCount > 1) {
        container.append(additional);
    }
}

export function renderView({summary, gps, details}, {fileInfo, parse}) {
    summary.replaceChildren();
    gps.replaceChildren();
    details.replaceChildren();
    if (!fileInfo) {
        return;
    }

    const result = parse.result;
    if (result) {
        renderPhotoSummary(summary, result.families.exif);
        gps.append(renderGps(result.gps));
        const warnings = result.warnings.filter((warning) => warning !== result.gps?.note);
        if (warnings.length > 0) {
            summary.append(renderWarnings(warnings));
        }
        renderTechnicalMetadata(details, result.families);
    } else if (parse.status === 'loading') {
        summary.append(createElement('p', 'result-card muted', 'Reading EXIF and GPS metadata…'));
    } else if (parse.status === 'error') {
        summary.append(createElement('p', 'error-text', parse.message || 'Metadata could not be read.'));
    }

    const file = createDisclosure('Detailed file information');
    file.append(createDefinitionList([
        ['File name', fileInfo.name || '(unnamed file)'],
        ['Declared type', fileInfo.type || 'Not provided by the browser'],
        ['File size', formatBytes(fileInfo.size)],
        ['File modification time', formatDateTime(fileInfo.lastModified)]
    ]));
    details.append(file);
}
