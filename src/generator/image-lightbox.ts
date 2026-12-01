export const imageLightboxStyles = `
        @media screen {
            .reveal .slides section img[role="button"] { cursor: zoom-in; }
        }
        #sd-image-lightbox {
            position: fixed; inset: 0; width: 100vw; height: 100vh;
            max-width: none; max-height: none; box-sizing: border-box;
            margin: 0; padding: 12px; border: 0; background: rgba(0,0,0,0.92);
            color: white;
        }
        #sd-image-lightbox::backdrop { background: rgba(0,0,0,0.92); }
        #sd-image-lightbox[open] { display: flex; flex-direction: column; }
        #sd-image-lightbox .sd-lightbox-controls { display: flex; justify-content: flex-end; gap: 8px; }
        #sd-image-lightbox button {
            padding: 8px 12px; border: 1px solid #ccc; border-radius: 4px;
            background: #222; color: white; font: 16px sans-serif; cursor: pointer;
        }
        #sd-image-lightbox .sd-lightbox-viewport {
            display: flex; flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain;
        }
        #sd-image-lightbox .sd-lightbox-image {
            flex: none; display: block; width: auto; height: auto; max-width: 100%;
            max-height: 100%; margin: auto; object-fit: contain; cursor: zoom-in;
        }
        #sd-image-lightbox .sd-lightbox-viewport.sd-actual-size .sd-lightbox-image {
            max-width: none; max-height: none; cursor: zoom-out;
        }
        @media print { #sd-image-lightbox { display: none !important; } }
`;

export const imageLightboxMarkup = `
    <dialog id="sd-image-lightbox" aria-label="Enlarged image">
        <div class="sd-lightbox-controls">
            <button type="button" class="sd-lightbox-zoom" aria-pressed="false">Actual size</button>
            <button type="button" class="sd-lightbox-close">Close</button>
        </div>
        <div class="sd-lightbox-viewport" tabindex="0" aria-label="Image viewport">
            <img class="sd-lightbox-image" alt="">
        </div>
    </dialog>
`;

export const imageLightboxScript = `
    (() => {
        const slides = document.querySelector('.reveal .slides');
        const dialog = document.getElementById('sd-image-lightbox');
        const viewport = dialog.querySelector('.sd-lightbox-viewport');
        const enlarged = dialog.querySelector('.sd-lightbox-image');
        const zoom = dialog.querySelector('.sd-lightbox-zoom');
        const close = dialog.querySelector('.sd-lightbox-close');
        let opener = null;

        function eligible(image) {
            return image instanceof HTMLImageElement && image.closest('.slides section') &&
                !image.closest('.sd-annotation-layer') &&
                !image.parentElement.closest('a, button, input, select, textarea, [contenteditable], [role="button"], .monaco-editor');
        }
        function prepare(image) {
            if (!eligible(image)) return;
            image.setAttribute('role', 'button');
            image.setAttribute('tabindex', '0');
            image.setAttribute('aria-label', image.alt ? 'Enlarge image: ' + image.alt : 'Enlarge image');
        }
        function prepareImages(root) {
            if (root instanceof HTMLImageElement) prepare(root);
            if (root instanceof Element) root.querySelectorAll('img').forEach(prepare);
        }
        slides.querySelectorAll('section img').forEach(prepare);
        new MutationObserver(records => records.forEach(record =>
            record.addedNodes.forEach(prepareImages))).observe(slides, { childList: true, subtree: true });

        function fitImage() {
            if (!dialog.open || viewport.classList.contains('sd-actual-size') ||
                !enlarged.naturalWidth || !enlarged.naturalHeight) return;
            const scale = Math.min(viewport.clientWidth / enlarged.naturalWidth, viewport.clientHeight / enlarged.naturalHeight);
            enlarged.style.width = (enlarged.naturalWidth * scale) + 'px';
            enlarged.style.height = (enlarged.naturalHeight * scale) + 'px';
        }
        function open(image) {
            opener = image;
            enlarged.style.width = '';
            enlarged.style.height = '';
            enlarged.src = image.currentSrc || image.src;
            enlarged.alt = image.alt;
            viewport.classList.remove('sd-actual-size');
            zoom.setAttribute('aria-pressed', 'false');
            zoom.textContent = 'Actual size';
            dialog.showModal();
            fitImage();
            close.focus();
        }
        function toggleZoom() {
            const actualSize = viewport.classList.toggle('sd-actual-size');
            enlarged.style.width = '';
            enlarged.style.height = '';
            zoom.setAttribute('aria-pressed', String(actualSize));
            zoom.textContent = actualSize ? 'Fit to screen' : 'Actual size';
            if (!actualSize) fitImage();
            viewport.focus();
        }
        slides.addEventListener('click', event => {
            if (window.Reveal && typeof Reveal.isOverview === 'function' && Reveal.isOverview()) return;
            if (eligible(event.target)) {
                event.preventDefault();
                event.stopPropagation();
                open(event.target);
            }
        });
        slides.addEventListener('keydown', event => {
            if (window.Reveal && typeof Reveal.isOverview === 'function' && Reveal.isOverview()) return;
            if ((event.key === 'Enter' || event.key === ' ') && eligible(event.target)) {
                event.preventDefault();
                event.stopPropagation();
                open(event.target);
            }
        });
        document.addEventListener('keydown', event => {
            if (!dialog.open) return;
            event.stopImmediatePropagation();
            if (event.key === 'Escape') {
                event.preventDefault();
                dialog.close();
            }
        }, true);
        zoom.addEventListener('click', toggleZoom);
        enlarged.addEventListener('click', toggleZoom);
        enlarged.addEventListener('load', fitImage);
        window.addEventListener('resize', fitImage);
        close.addEventListener('click', () => dialog.close());
        viewport.addEventListener('click', event => {
            if (event.target === viewport) dialog.close();
        });
        dialog.addEventListener('click', event => {
            if (event.target === dialog) dialog.close();
        });
        dialog.addEventListener('close', () => {
            if (opener && opener.isConnected) opener.focus();
            opener = null;
        });
    })();
`;
