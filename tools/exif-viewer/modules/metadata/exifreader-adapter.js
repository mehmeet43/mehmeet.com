import {reader} from '../../vendor/exifreader/reader.js';

export async function parseJpegMetadata(bytes) {
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
        throw new TypeError('parseJpegMetadata requires a non-empty Uint8Array.');
    }
    return reader.load(bytes, {
        expanded: true,
        includeUnknown: false,
        computed: false,
        includeOffsets: false
    }).then((result) => {
        if (!result || typeof result !== 'object'
            || (Object.getPrototypeOf(result) !== Object.prototype && Object.getPrototypeOf(result) !== null)) {
            throw new TypeError('ExifReader did not return a metadata record.');
        }
        if (typeof result.thumbnail !== 'undefined') {
            delete result.thumbnail;
        }
        return result;
    });
}
