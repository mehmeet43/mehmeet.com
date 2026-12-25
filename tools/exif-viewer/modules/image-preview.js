import {inspectJpegDimensions} from './jpeg-dimensions.js';

export function createImagePreview(imageElement) {
    let activePreview = null;
    let objectUrl = null;

    function clear() {
        activePreview?.abort();
        activePreview = null;
        imageElement.hidden = true;
        imageElement.removeAttribute('src');
        imageElement.alt = '';
        if (objectUrl !== null) {
            URL.revokeObjectURL(objectUrl);
            objectUrl = null;
        }
    }

    async function show(file) {
        clear();
        const controller = new AbortController();
        activePreview = controller;
        const {signal} = controller;

        try {
            const dimensions = await inspectJpegDimensions(file, signal);
            if (signal.aborted) {
                return {status: 'stale'};
            }
            if (dimensions.status !== 'ready') {
                clear();
                return {
                    status: 'failed',
                    message: dimensions.status === 'oversized'
                        ? 'This image exceeds the 40 MP preview limit. Metadata may still be readable.'
                        : 'This JPEG has an incomplete or unsupported preview structure. Metadata may still be readable.'
                };
            }

            objectUrl = URL.createObjectURL(file);
            imageElement.alt = 'Preview of the selected image';
            // Register both handlers before setting src. Aborting also settles the pending wait.
            const loaded = await new Promise((resolve) => {
                imageElement.addEventListener('load', () => resolve(true), {once: true, signal});
                imageElement.addEventListener('error', () => resolve(false), {once: true, signal});
                signal.addEventListener('abort', () => resolve(false), {once: true});
                imageElement.src = objectUrl;
            });
            if (signal.aborted) {
                return {status: 'stale'};
            }
            if (!loaded || !imageElement.naturalWidth || !imageElement.naturalHeight) {
                throw new Error('Preview failed to load.');
            }

            activePreview = null;
            controller.abort(); // Remove the unused error listener.
            imageElement.hidden = false;
            return {status: 'ready', width: imageElement.naturalWidth, height: imageElement.naturalHeight};
        } catch {
            if (signal.aborted) {
                return {status: 'stale'};
            }
            clear();
            return {
                status: 'failed',
                message: 'The browser could not decode a preview for this image. Metadata may still be readable.'
            };
        }
    }

    return {show, clear};
}
