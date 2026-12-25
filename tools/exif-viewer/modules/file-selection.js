export function bindFileSelection({input, dropZone, onFile, onDropError}) {
    function handleInputChange() {
        const file = input.files && input.files[0];
        if (!file) {
            return;
        }
        onFile(file);
        input.value = '';
    }

    function hasFiles(event) {
        const transfer = event.dataTransfer;
        if (!transfer || !transfer.types) {
            return false;
        }
        return Array.from(transfer.types).includes('Files');
    }

    function handleDragOver(event) {
        if (!hasFiles(event)) {
            return;
        }
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        dropZone.classList.add('is-dragover');
    }

    function handleDragLeave(event) {
        if (event.target === dropZone || !dropZone.contains(event.relatedTarget)) {
            dropZone.classList.remove('is-dragover');
        }
    }

    function handleDrop(event) {
        if (!hasFiles(event)) {
            return;
        }
        event.preventDefault();
        dropZone.classList.remove('is-dragover');
        const files = event.dataTransfer.files;
        if (!files || files.length === 0) {
            return;
        }
        if (files.length > 1) {
            if (onDropError) {
                onDropError('Select one JPEG image at a time.');
            }
            return;
        }
        onFile(files[0]);
    }

    input.addEventListener('change', handleInputChange);
    dropZone.addEventListener('dragover', handleDragOver);
    dropZone.addEventListener('dragleave', handleDragLeave);
    dropZone.addEventListener('drop', handleDrop);

    return {
        reset() {
            input.value = '';
            dropZone.classList.remove('is-dragover');
        },
        choose() {
            input.value = '';
            input.click();
        },
        destroy() {
            input.removeEventListener('change', handleInputChange);
            dropZone.removeEventListener('dragover', handleDragOver);
            dropZone.removeEventListener('dragleave', handleDragLeave);
            dropZone.removeEventListener('drop', handleDrop);
        }
    };
}
