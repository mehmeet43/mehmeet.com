import {LIMITS} from './limits.js';

const chunkSize = 256 * 1024;
const maxSegments = 16384;
const invalid = Object.freeze({status: 'invalid'});

export async function inspectJpegDimensions(file, signal) {
    if (!Number.isSafeInteger(file.size) || file.size < 4 || file.size > LIMITS.maxFileBytes) {
        return invalid;
    }

    let bytes = new Uint8Array(0);
    let chunkStart = 0;
    let offset = 0;
    let frame = null;
    let componentCount = 0;
    let inScan = false;
    let sawScan = false;
    let segmentCount = 0;

    while (offset < file.size) {
        if (signal?.aborted) {
            return {status: 'stale'};
        }
        if (offset + 10 > chunkStart + bytes.length && chunkStart + bytes.length < file.size) {
            chunkStart = offset;
            const end = Math.min(offset + chunkSize, file.size);
            bytes = new Uint8Array(await file.slice(offset, end).arrayBuffer());
            if (signal?.aborted) {
                return {status: 'stale'};
            }
            if (bytes.length !== end - offset) {
                return invalid;
            }
        }
        if (offset === 0) {
            if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
                return invalid;
            }
            offset = 2;
            continue;
        }

        let index = offset - chunkStart;
        if (inScan) {
            index = bytes.indexOf(0xff, index);
            if (index < 0) {
                offset = chunkStart + bytes.length;
                continue;
            }
            offset = chunkStart + index;
            if (index + 10 > bytes.length && chunkStart + bytes.length < file.size) {
                continue; // Reload from the marker so its header is contiguous.
            }
        }
        if (bytes[index] !== 0xff || index + 1 >= bytes.length) {
            return invalid;
        }

        const marker = bytes[index + 1];
        if (marker === 0xff) {
            offset += 1; // Marker fill byte.
            continue;
        }
        offset += 2;
        if (inScan && (marker === 0x00 || (marker >= 0xd0 && marker <= 0xd7))) {
            continue; // Stuffed entropy byte or restart marker.
        }
        inScan = false;
        if (marker === 0xd9) {
            return frame && sawScan && offset === file.size ? frame : invalid;
        }

        const isFrame = marker === 0xc0 || marker === 0xc2;
        const isScan = marker === 0xda;
        const isTable = marker === 0xc4 || marker === 0xdb || marker === 0xdd;
        const isApplication = marker >= 0xe0 && marker <= 0xef;
        if (!(isFrame || isScan || isTable || isApplication || marker === 0xfe)
            || ++segmentCount > maxSegments || index + 3 >= bytes.length) {
            return invalid;
        }
        const length = (bytes[index + 2] << 8) | bytes[index + 3];
        if (length < 2 || offset + length > file.size || (marker === 0xdd && length !== 4)) {
            return invalid;
        }

        if (isFrame) {
            if (frame || length < 11 || bytes[index + 4] !== 8) {
                return invalid;
            }
            const height = (bytes[index + 5] << 8) | bytes[index + 6];
            const width = (bytes[index + 7] << 8) | bytes[index + 8];
            componentCount = bytes[index + 9];
            if (!width || !height || componentCount < 1 || componentCount > 4 || length !== 8 + 3 * componentCount) {
                return invalid;
            }
            if (width * height > LIMITS.maxPixels) {
                return {status: 'oversized'};
            }
            frame = {status: 'ready', width, height};
        } else if (isScan) {
            const scanComponents = bytes[index + 4];
            if (!frame || scanComponents < 1 || scanComponents > componentCount || length !== 6 + 2 * scanComponents) {
                return invalid;
            }
            sawScan = true;
            inScan = true;
        }
        offset += length;
    }
    return invalid;
}
