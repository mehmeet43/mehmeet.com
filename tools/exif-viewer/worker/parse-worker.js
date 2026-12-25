import {LIMITS} from '../modules/limits.js';
import {isJpegBytes} from '../modules/format.js';
import {parseJpegMetadata} from '../modules/metadata/exifreader-adapter.js';
import {normalizeMetadata} from '../modules/metadata/normalize.js';

self.onmessage = async (event) => {
    const message = event.data;
    if (!message || message.type !== 'parse'
        || !Number.isInteger(message.jobId)
        || !Number.isInteger(message.generation)
        || !(message.buffer instanceof ArrayBuffer)) {
        return;
    }

    const {jobId, generation, buffer} = message;

    if (buffer.byteLength === 0 || buffer.byteLength > LIMITS.maxFileBytes) {
        self.postMessage({
            type: 'error',
            jobId,
            generation,
            code: buffer.byteLength > LIMITS.maxFileBytes ? 'too-large' : 'empty-file',
            message: buffer.byteLength > LIMITS.maxFileBytes
                ? 'The file exceeds the maximum processing size.'
                : 'The selected file is empty.'
        });
        return;
    }

    const bytes = new Uint8Array(buffer);
    if (!isJpegBytes(bytes)) {
        self.postMessage({
            type: 'error',
            jobId,
            generation,
            code: 'unsupported-format',
            message: 'Only JPEG images are supported.'
        });
        return;
    }

    try {
        const rawTags = await parseJpegMetadata(bytes);
        const result = normalizeMetadata(rawTags);
        self.postMessage({type: 'result', jobId, generation, result});
    } catch (error) {
        const errorName = error && typeof error.name === 'string' ? error.name : '';
        if (errorName === 'UnsupportedFormatError') {
            self.postMessage({
                type: 'error',
                jobId,
                generation,
                code: 'unsupported-format',
                message: 'The file does not contain a supported JPEG image structure.'
            });
            return;
        }
        self.postMessage({
            type: 'error',
            jobId,
            generation,
            code: 'parse-failed',
            message: 'Metadata could not be read. The file may be truncated, malformed, or use unsupported metadata.'
        });
    }
};
