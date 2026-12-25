import {LIMITS} from './limits.js';

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const truncatedSuffix = '… [truncated]';

export function sanitizeText(value, maxLength = LIMITS.maxValueLength) {
    if (value === null || value === undefined) {
        return '';
    }
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean' && typeof value !== 'bigint') {
        return '';
    }
    let text = String(value).replace(/\r\n?/g, '\n').replace(CONTROL_CHARACTERS, ' ');
    text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (text.length > maxLength) {
        return text.slice(0, Math.max(0, maxLength - truncatedSuffix.length)) + truncatedSuffix.slice(0, maxLength);
    }
    return text;
}

const JPEG_MAGIC = Object.freeze([0xFF, 0xD8, 0xFF]);

export function isJpegBytes(bytes) {
    if (!bytes || typeof bytes.length !== 'number' || bytes.length < JPEG_MAGIC.length) {
        return false;
    }
    return bytes[0] === JPEG_MAGIC[0] && bytes[1] === JPEG_MAGIC[1] && bytes[2] === JPEG_MAGIC[2];
}

export function formatBytes(byteLength) {
    if (!Number.isFinite(byteLength) || byteLength < 0) {
        return 'Unknown size';
    }
    if (byteLength < 1024) {
        return `${byteLength} bytes`;
    }
    const units = ['KiB', 'MiB', 'GiB'];
    let value = byteLength / 1024;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
        value /= 1024;
        unitIndex += 1;
    }
    return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatDateTime(milliseconds) {
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
        return 'Not available';
    }
    try {
        return new Date(milliseconds).toLocaleString();
    } catch {
        return 'Not available';
    }
}

export async function validateSelectedFile(file) {
    if (!file || typeof file.slice !== 'function' || !Number.isSafeInteger(file.size) || file.size < 0) {
        return {
            ok: false,
            code: 'invalid-file',
            message: 'Select a single local JPEG image file.'
        };
    }
    if (file.size <= 0) {
        return {
            ok: false,
            code: 'empty-file',
            message: 'The selected file is empty.'
        };
    }
    if (file.size > LIMITS.maxFileBytes) {
        return {
            ok: false,
            code: 'too-large',
            message: `This file is too large. The maximum size is ${formatBytes(LIMITS.maxFileBytes)}.`
        };
    }
    try {
        const header = new Uint8Array(await file.slice(0, 4).arrayBuffer());
        if (!isJpegBytes(header)) {
            return {
                ok: false,
                code: 'unsupported-format',
                message: 'Choose a valid JPEG image (.jpg or .jpeg).'
            };
        }
    } catch {
        return {
            ok: false,
            code: 'read-failed',
            message: 'The selected file could not be read by the browser.'
        };
    }
    return {ok: true};
}
