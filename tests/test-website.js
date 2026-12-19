const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { CompilerService } = require('../out/services/compiler-service');

async function main() {
    const directory = path.resolve(__dirname, '../website');
    const workflow = fs.readFileSync(path.resolve(__dirname, '../.github/workflows/pages.yml'), 'utf8');
    assert.match(workflow, /npm run package:vsix/);
    assert.match(workflow, /npm run website:previews/);
    execFileSync(process.execPath, [path.join(directory, 'build-previews.js')], { cwd: path.dirname(directory) });
    for (const name of ['index.html', 'guide.html', 'features.html', 'tutorial.html']) {
        const html = fs.readFileSync(path.join(directory, name), 'utf8');
        assert.match(html, /<html lang="en">/);
        assert.match(html, /name="viewport"/);
        for (const [, href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
            if (/^(?:https?:|mailto:)/.test(href)) continue;
            if (href === 'slidedeck.vsix') continue;
            const [file, fragment] = href.split('#');
            const target = file ? path.join(directory, file) : path.join(directory, name);
            assert.ok(fs.existsSync(target), `${name}: missing ${href}`);
            if (fragment) {
                assert.ok(fs.readFileSync(target, 'utf8').includes(`id="${fragment}"`), `${name}: missing ${href}`);
            }
        }
    }

    const guide = fs.readFileSync(path.join(directory, 'guide.html'), 'utf8');
    const landing = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
    assert.match(landing, /href="slidedeck\.vsix" download/);
    assert.match(guide, /href="slidedeck\.vsix" download/);
    const sections = ['install', 'write', 'paste-image', 'preview', 'compile', 'export-pdf', 'present', 'source'];
    const positions = sections.map(id => guide.indexOf(`<section id="${id}">`));
    assert.ok(positions.every((position, index) => position >= 0 && (index === 0 || position > positions[index - 1])));
    for (const command of ['SlideDeck: Open Preview to the Side', 'SlideDeck: Generate HTML',
        'SlideDeck: Export PDF', 'SlideDeck: Start Presentation']) {
        assert.ok(guide.includes(command), `Missing command: ${command}`);
    }
    assert.ok(guide.includes('VS Code 1.97 or later'));
    assert.ok(guide.includes('![Image](./img/image-unique-name.png)'));
    const example = guide.match(/<pre data-example="first presentation"><code>(\{\n  author:[\s\S]*?)<\/code><\/pre>/);
    assert.ok(example, 'Missing presentation example');
    const result = await new CompilerService().compile(example[1]);
    assert.ifError(result.error);
    assert.ok(result.html.includes('<h1>Hello, SlideDeck</h1>'));
    assert.ok(result.html.includes('<strong>bold</strong>'));
    const tutorial = fs.readFileSync(path.join(directory, 'tutorial.html'), 'utf8');
    const snippets = Object.fromEntries([...tutorial.matchAll(/<pre data-example="([^"]+)"><code>([\s\S]*?)<\/code><\/pre>/g)]
        .map(([, name, text]) => [name, text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')]));
    assert.deepStrictEqual(Object.keys(snippets), ['first slide', 'image slide', 'styled text block', 'fragment slide', 'hover note']);
    const compiler = new CompilerService();
    const sourcePath = path.resolve(__dirname, '../talk.slidedeck');
    const checkTutorial = async (source, slideCount, expected) => {
        const compiled = await compiler.compile(source, undefined, sourcePath);
        assert.ifError(compiled.error);
        assert.strictEqual(compiled.slideCount, slideCount);
        for (const fragment of expected) assert.ok(compiled.html.includes(fragment), `Tutorial missing ${fragment}`);
    };
    let deck = snippets['first slide'];
    await checkTutorial(deck, 1, ['<h1>A small idea</h1>']);
    deck += '\n' + snippets['image slide'] + '\n![Image](examples/templates/template2/assets/image_logo.png)';
    await checkTutorial(deck, 2, ['<h2>An idea in pictures</h2>', 'data:image/png;base64,']);
    deck = deck.replace('image_logo.png)', "image_logo.png){offset: '20px 10px'}{size: '250px 100px'}");
    await checkTutorial(deck, 2, ['translate: 20px 10px', 'width: 250px; height: 100px']);
    deck = deck.replace('A picture helps tell the story.', snippets['styled text block']);
    await checkTutorial(deck, 2, ['background: #e2edca', 'translate: 20px 10px']);
    deck += '\n' + snippets['fragment slide'];
    await checkTutorial(deck, 3, ['class="fragment fade-in"', 'Then share it with the world.']);
    deck = deck.replace('Start with an idea.', snippets['hover note']);
    await checkTutorial(deck, 3, ['title="A little more context" data-sd-note']);
    const features = fs.readFileSync(path.join(directory, 'features.html'), 'utf8');
    const expected = {
        basics: '<strong>bold</strong>',
        lists: '<li>Gather ideas</li>',
        tables: '<td style="text-align: right">42</td>',
        links: 'class="qr-code-standalone"',
        notes: '<span style="color: blue">A <em>styled</em> explanation</span>',
        styles: 'width: 50%; margin: 0 auto',
        classes: '<span class="callout">word</span>',
        columns: '<div class="columns"',
        grid: 'grid-template-columns: 1fr 1fr; gap: 20px',
        position: 'position: absolute; left: 100px; top: 200px; z-index: 2',
        image: 'width: 250px; height: 100px; max-width: none; max-height: none; translate: 20px 10px',
        video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
        'local-video': './talk-assets/Exemple_preview.mp4',
        code: 'data-line-numbers="1|2"',
        sync: 'class="sync-item" data-sync-index="0"',
        math: 'class="latex-block"',
        animation: 'class="fragment fade-in"',
        editor: 'data-output-id="result"',
        quiz: '<h2>Quick quiz</h2>',
        chalkboard: 'RevealChalkboard',
        theme: '.reveal h1 { color: teal; }'
    };
    const examples = [...features.matchAll(/<pre data-example="([^"]+)"><code>([\s\S]*?)<\/code><\/pre>/g)];
    assert.deepStrictEqual(examples.map(match => match[1]).sort(), Object.keys(expected).sort());
    const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'slidedeck-website-'));
    try {
        for (const [, name, html] of examples) {
            const source = html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
            const output = name === 'local-video' ? path.join(temporaryDirectory, 'talk.html') : undefined;
            const compiled = await new CompilerService().compile(source, undefined, path.resolve(__dirname, '../talk.slidedeck'), undefined, output);
            assert.ifError(compiled.error);
            assert.ok(compiled.html.includes(expected[name]), `Example ${name} did not generate ${expected[name]}`);
            if (name === 'local-video') {
                assert.ok(fs.existsSync(path.join(temporaryDirectory, 'talk-assets', 'Exemple_preview.mp4')));
            }
        }
    } finally {
        const copiedVideo = path.join(temporaryDirectory, 'talk-assets', 'Exemple_preview.mp4');
        if (fs.existsSync(copiedVideo)) fs.unlinkSync(copiedVideo);
        const assetsDirectory = path.dirname(copiedVideo);
        if (fs.existsSync(assetsDirectory)) fs.rmdirSync(assetsDirectory);
        fs.rmdirSync(temporaryDirectory);
    }
    for (const page of ['guide', 'features', 'tutorial']) {
        const html = fs.readFileSync(path.join(directory, `${page}.html`), 'utf8');
        for (const [, name] of html.matchAll(/<pre data-example="([^"]+)"/g)) {
            const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            const file = path.join(directory, 'previews', `${page}-${slug}.html`);
            assert.ok(fs.existsSync(file), `Missing rendered ${page}/${name}`);
            assert.match(fs.readFileSync(file, 'utf8'), /class="reveal"/);
        }
    }
    const templatePreview = fs.readFileSync(path.join(directory, 'previews/features-template-import.html'), 'utf8');
    assert.ok(templatePreview.includes('<title>My presentation</title>'));
    assert.ok(templatePreview.includes('.reveal h1 { color: teal; }'));
    assert.ok(templatePreview.includes('<span class="sd-footer-title">My presentation</span>'));
    const cardsPreview = fs.readFileSync(path.join(directory, 'previews/tutorial-custom-cards.html'), 'utf8');
    const templateCardCss = '.reveal .sd-card { --sd-card-radius: 25px; --sd-card-accent: teal; }';
    const deckCardCss = '.reveal .sd-card { --sd-card-accent: coral; }';
    assert.ok(cardsPreview.includes(templateCardCss));
    assert.ok(cardsPreview.indexOf(templateCardCss) < cardsPreview.indexOf(deckCardCss));
    assert.ok(cardsPreview.includes('class="sd-card sd-card--accent"'));
    assert.ok(!fs.readFileSync(path.join(directory, 'previews/features-image.html'), 'utf8').includes('sd-image-lightbox'));
    assert.ok(fs.existsSync(path.join(directory, 'previews/features-local-video-assets/Exemple_preview.mp4')));
    console.log('Website tests passed');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
