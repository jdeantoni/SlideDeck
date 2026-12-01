const assert = require('assert');
const path = require('path');
const vm = require('vm');
const { CompilerService } = require('../out/services/compiler-service');
const { DevServer } = require('../out/dev-server/server');

async function main() {
    const source = [
        '{',
        'author: "A"',
        'title: "T"',
        'cover-image: "examples/templates/template2/assets/image_logo.png"',
        '}',
        '===',
        '# Images',
        '![Picture](examples/templates/template2/assets/image_logo.png)',
        '::: {animate: "fade-in"}',
        '![QR] "https://example.com"',
        '::: end'
    ].join('\n');
    const compiler = new CompilerService();
    const result = await compiler.compile(source, undefined, path.resolve('talk.slidedeck'));
    assert.ifError(result.error);
    assert.ok(result.html.includes('<dialog id="sd-image-lightbox"'));
    assert.ok(result.html.includes('class="sd-cover-image"'));
    assert.ok(result.html.includes('class="qr-code-standalone"'));
    const script = result.html.match(/<script>\s*(\(\(\) => \{[\s\S]*?new MutationObserver[\s\S]*?\}\)\(\);)\s*<\/script>/);
    assert.ok(script, 'Missing lightbox runtime');
    const preview = await compiler.compile(source, undefined, path.resolve('talk.slidedeck'), { imageLightbox: false });
    assert.ifError(preview.error);
    assert.ok(!preview.html.includes('sd-image-lightbox'));
    const devPreview = await new DevServer({ port: 0 }).compilePreview('# Preview');
    assert.ifError(devPreview.error);
    assert.ok(!devPreview.html.includes('sd-image-lightbox'));

    class Element {
        constructor() { this.handlers = {}; this.attributes = {}; this.style = {}; this.isConnected = true; }
        addEventListener(type, handler) { this.handlers[type] = handler; }
        setAttribute(name, value) { this.attributes[name] = value; }
        focus() { this.focused = true; }
        closest() { return null; }
        querySelectorAll() { return []; }
    }
    class HTMLImageElement extends Element {
        constructor(alt, blocked = false) {
            super();
            this.alt = alt;
            this.currentSrc = 'data:image/png;base64,AAAA';
            this.src = this.currentSrc;
            this.parentElement = { closest: () => blocked ? {} : null };
        }
        closest(selector) { return selector === '.slides section' ? {} : null; }
    }
    const photo = new HTMLImageElement('Diagram');
    const linked = new HTMLImageElement('Linked', true);
    const slides = new Element();
    slides.querySelectorAll = () => [photo, linked];
    const viewport = new Element();
    viewport.clientWidth = 800;
    viewport.clientHeight = 600;
    const zoom = new Element();
    const close = new Element();
    const enlarged = new HTMLImageElement('');
    enlarged.naturalWidth = 200;
    enlarged.naturalHeight = 100;
    let actualSize = false;
    viewport.classList = {
        contains: () => actualSize,
        remove: () => { actualSize = false; },
        toggle: () => { actualSize = !actualSize; return actualSize; }
    };
    const dialog = new Element();
    dialog.open = false;
    dialog.querySelector = selector => ({
        '.sd-lightbox-viewport': viewport,
        '.sd-lightbox-image': enlarged,
        '.sd-lightbox-zoom': zoom,
        '.sd-lightbox-close': close
    })[selector];
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.handlers.close(); };
    const document = new Element();
    document.querySelector = () => slides;
    document.getElementById = () => dialog;
    let mutation;
    class MutationObserver {
        constructor(callback) { mutation = callback; }
        observe() {}
    }
    const reveal = { isOverview: () => false };
    vm.runInNewContext(script[1], { document, window: { Reveal: reveal, addEventListener() {} }, Reveal: reveal, Element, HTMLImageElement, MutationObserver });
    assert.strictEqual(photo.attributes.role, 'button');
    assert.strictEqual(photo.attributes['aria-label'], 'Enlarge image: Diagram');
    assert.strictEqual(linked.attributes.role, undefined);
    const event = target => ({ target, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; } });
    const click = event(photo);
    slides.handlers.click(click);
    assert.ok(dialog.open && click.prevented && click.stopped && close.focused);
    assert.strictEqual(enlarged.src, photo.src);
    assert.strictEqual(enlarged.alt, 'Diagram');
    assert.strictEqual(enlarged.style.width, '800px');
    assert.strictEqual(enlarged.style.height, '400px');
    zoom.handlers.click();
    assert.ok(actualSize);
    assert.strictEqual(enlarged.style.width, '');
    assert.strictEqual(zoom.attributes['aria-pressed'], 'true');
    enlarged.handlers.click();
    assert.ok(!actualSize);
    const escape = { key: 'Escape', preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    document.handlers.keydown(escape);
    assert.ok(!dialog.open && photo.focused && escape.prevented && escape.stopped);
    slides.handlers.click(event(linked));
    assert.ok(!dialog.open);
    const added = new HTMLImageElement('New');
    mutation([{ addedNodes: [added] }]);
    assert.strictEqual(added.attributes.role, 'button');
    slides.handlers.keydown({ ...event(added), key: 'Enter' });
    assert.ok(dialog.open);
    close.handlers.click();
    reveal.isOverview = () => true;
    slides.handlers.click(event(photo));
    assert.ok(!dialog.open);
    console.log('Image lightbox tests passed');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
