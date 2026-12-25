import {LIMITS} from '../limits.js';
import {sanitizeText} from '../format.js';

const GPS_NAME = /^GPS/i;
const IDENTIFYING_NAME = /^(MakerNote|CameraOwnerName|BodySerialNumber|LensSerialNumber|SerialNumber|OwnerName|Artist)$/i;
const GROUP_SOURCE = Object.freeze({
    exif: 'EXIF / TIFF',
    jfif: 'JFIF',
    file: 'JPEG file header'
});

function joinValues(values, format, separator) {
    let text = '';
    for (const value of values) {
        const part = format(value);
        if (!part) {
            continue;
        }
        const available = LIMITS.maxValueLength + 1 - text.length;
        text += ((text ? separator : '') + part).slice(0, available);
        if (text.length > LIMITS.maxValueLength) {
            break;
        }
    }
    return text;
}

function formatScalar(value, depth = 0) {
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
        return sanitizeText(value);
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? 'Invalid date' : value.toISOString();
    }
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
        return `[binary data: ${value.byteLength} bytes]`;
    }
    if (Array.isArray(value) && depth < 3) {
        if (value.length === 0) {
            return '';
        }
        if (value.length > 64) {
            return `[${value.length} items]`;
        }
        return joinValues(value, (item) => formatScalar(item, depth + 1), ', ');
    }
    if (typeof value === 'object' && depth < 3) {
        try {
            const keys = Object.keys(value).slice(0, 24);
            if (keys.length === 0) {
                return '';
            }
            return joinValues(keys, (key) => {
                const text = formatScalar(value[key], depth + 1);
                return text ? `${sanitizeText(key, LIMITS.maxNameLength)}: ${text}` : '';
            }, '; ');
        } catch {
            return '[unstructured value]';
        }
    }
    return '';
}

function formatTagValue(tag, depth = 0) {
    if (tag === null || tag === undefined) {
        return '';
    }
    if (Array.isArray(tag)) {
        const sample = tag.slice(0, 16);
        const isDescriptorArray = sample.length > 0 && sample.every(
            (item) => item && typeof item === 'object' && !Array.isArray(item) && ('description' in item || 'value' in item)
        );
        if (isDescriptorArray) {
            return joinValues(sample, (item) => formatTagValue(item, depth + 1), '; ');
        }
        return formatScalar(tag, depth);
    }
    if (typeof tag === 'object') {
        if (depth < 4 && 'description' in tag && tag.description !== null && tag.description !== undefined) {
            const description = formatScalar(tag.description, depth + 1);
            if (description) {
                return description;
            }
        }
        if (depth < 4 && 'value' in tag) {
            const rawValue = formatScalar(tag.value, depth + 1);
            if (rawValue) {
                return rawValue;
            }
        }
        return formatScalar(tag, depth + 1);
    }
    return formatScalar(tag);
}

function classifyPrivacy(name) {
    if (GPS_NAME.test(name)) {
        return 'location';
    }
    if (IDENTIFYING_NAME.test(name)) {
        return 'identifying';
    }
    return 'standard';
}

function isTagRecord(value) {
    return value !== null && typeof value === 'object'
        && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function normalizeGroup(rawGroup, groupKey, state) {
    const normalized = [];
    if (!isTagRecord(rawGroup)) {
        return normalized;
    }
    for (const rawName in rawGroup) {
        if (!Object.prototype.hasOwnProperty.call(rawGroup, rawName)) {
            continue;
        }
        if (state.tagCount >= LIMITS.maxTags) {
            state.truncated = true;
            break;
        }
        const rawTag = rawGroup[rawName];
        const value = formatTagValue(rawTag) || '(empty value)';
        const name = sanitizeText(rawName, LIMITS.maxNameLength) || '(unnamed tag)';
        normalized.push({
            id: `${groupKey}.${name}`,
            name,
            group: groupKey,
            value,
            privacy: groupKey === 'file' ? 'standard' : classifyPrivacy(String(rawName)),
            source: GROUP_SOURCE[groupKey] || 'Parser output'
        });
        state.tagCount += 1;
    }
    return normalized;
}

function toFiniteNumber(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }
    if (value && typeof value === 'object' && Number.isFinite(value.value)) {
        return value.value;
    }
    return null;
}

function hasOwnTag(rawExif, name) {
    return Boolean(rawExif)
        && Object.prototype.hasOwnProperty.call(rawExif, name)
        && rawExif[name] !== null
        && rawExif[name] !== undefined;
}

function getRawTagValue(rawExif, name) {
    if (!hasOwnTag(rawExif, name)) {
        return undefined;
    }
    const tag = rawExif[name];
    if (tag && typeof tag === 'object' && 'value' in tag) {
        return tag.value;
    }
    return undefined;
}

function readUnsignedRational(pair) {
    if (!Array.isArray(pair) || pair.length !== 2) {
        return null;
    }
    const [numerator, denominator] = pair;
    return Number.isFinite(numerator) && numerator >= 0 && Number.isFinite(denominator) && denominator > 0
        ? numerator / denominator
        : null;
}

function readCoordinate(rawExif, rawGps, axis, positiveRef, negativeRef, limit) {
    const reference = getRawTagValue(rawExif, `GPS${axis}Ref`);
    const ref = Array.isArray(reference) && reference.length === 1 ? reference[0] : reference;
    const raw = getRawTagValue(rawExif, `GPS${axis}`);
    const candidate = toFiniteNumber(rawGps?.[axis]);
    if ((ref !== positiveRef && ref !== negativeRef) || !Array.isArray(raw) || raw.length !== 3) {
        return null;
    }
    const [degrees, minutes, seconds] = raw.map(readUnsignedRational);
    if (degrees === null || minutes === null || seconds === null || minutes >= 60 || seconds >= 60) {
        return null;
    }
    const magnitude = degrees + minutes / 60 + seconds / 3600;
    const expected = ref === negativeRef ? -magnitude : magnitude;
    return candidate !== null && Math.abs(candidate) <= limit && magnitude <= limit
        && Math.abs(candidate - expected) <= 1e-9 ? candidate : null;
}

function readAltitude(rawExif, rawGps, warnings) {
    if (!hasOwnTag(rawExif, 'GPSAltitude') && !hasOwnTag(rawExif, 'GPSAltitudeRef') && rawGps?.Altitude === undefined) {
        return null;
    }
    const ref = getRawTagValue(rawExif, 'GPSAltitudeRef');
    const magnitude = readUnsignedRational(getRawTagValue(rawExif, 'GPSAltitude'));
    const candidate = toFiniteNumber(rawGps?.Altitude);
    const expected = ref === 1 ? -magnitude : magnitude;
    if ((ref === 0 || ref === 1) && magnitude !== null && candidate !== null
        && Math.abs(candidate - expected) <= 1e-9) {
        return candidate;
    }
    warnings.push('GPS altitude could not be verified from its value and reference.');
    return null;
}

function normalizeGps(rawTags, warnings) {
    const rawGps = isTagRecord(rawTags?.gps) ? rawTags.gps : null;
    const rawExif = isTagRecord(rawTags?.exif) ? rawTags.exif : null;
    const hasGps = (rawExif && Object.keys(rawExif).some((name) => GPS_NAME.test(name)))
        || (rawGps && Object.keys(rawGps).length > 0);
    if (!hasGps) {
        return {status: 'none', latitude: null, longitude: null, altitude: null, note: ''};
    }

    const hasRawLatitude = hasOwnTag(rawExif, 'GPSLatitude');
    const hasRawLongitude = hasOwnTag(rawExif, 'GPSLongitude');
    const latitude = readCoordinate(rawExif, rawGps, 'Latitude', 'N', 'S', 90);
    const longitude = readCoordinate(rawExif, rawGps, 'Longitude', 'E', 'W', 180);
    const altitude = readAltitude(rawExif, rawGps, warnings);

    if (latitude !== null && longitude !== null) {
        return {
            status: 'complete',
            latitude,
            longitude,
            altitude,
            note: 'Coordinates are computed from EXIF GPS tags and may be approximate.'
        };
    }

    const missingReference = (hasRawLatitude && !hasOwnTag(rawExif, 'GPSLatitudeRef'))
        || (hasRawLongitude && !hasOwnTag(rawExif, 'GPSLongitudeRef'));
    const invalidCoordinate = ((hasRawLatitude || rawGps?.Latitude !== undefined) && latitude === null)
        || ((hasRawLongitude || rawGps?.Longitude !== undefined) && longitude === null);

    let reason = 'coordinates are unavailable';
    if (missingReference) {
        reason = 'a coordinate reference is missing';
    } else if (invalidCoordinate) {
        reason = 'one or more coordinate values are invalid or out of range';
    } else if (latitude !== null) {
        reason = 'longitude is unavailable';
    } else if (longitude !== null) {
        reason = 'latitude is unavailable';
    } else if (altitude !== null) {
        reason = 'latitude and longitude are unavailable; only altitude is available';
    }

    return {
        status: 'partial',
        latitude,
        longitude,
        altitude,
        note: `GPS metadata is incomplete: ${reason}. A verified position could not be computed.`
    };
}

function capWarnings(warnings) {
    if (warnings.length <= LIMITS.maxWarnings) {
        return warnings;
    }
    return warnings.slice(0, LIMITS.maxWarnings - 1).concat('Additional parse warnings were omitted.');
}

export function normalizeMetadata(rawTags) {
    const warnings = [];
    const state = {tagCount: 0, truncated: false};
    const exif = normalizeGroup(rawTags && rawTags.exif, 'exif', state);
    const gps = normalizeGps(rawTags, warnings);
    const jfif = normalizeGroup(rawTags && rawTags.jfif, 'jfif', state);
    const file = normalizeGroup(rawTags && rawTags.file, 'file', state);
    const thumbnail = normalizeGroup(rawTags && rawTags.thumbnail, 'thumbnail', state);

    if (state.truncated) {
        warnings.push(`The metadata tag list was limited to ${LIMITS.maxTags} entries for safety.`);
    }
    if (gps.status === 'partial') {
        warnings.push(gps.note);
    }

    const hasExif = exif.length > 0;
    return {
        status: hasExif || gps.status !== 'none' ? 'success' : 'no-metadata',
        families: {exif, jfif, file, thumbnail},
        gps,
        warnings: capWarnings(warnings)
    };
}
