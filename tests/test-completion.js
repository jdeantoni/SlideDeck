const assert = require('assert');
const { NodeFileSystem } = require('langium/node');
const { TextDocument } = require('vscode-languageserver-textdocument');
const { createSlideDeckServices } = require('../out/language/slide-deck-module');
const { spawn } = require('child_process');
const { createMessageConnection, StreamMessageReader, StreamMessageWriter } = require('vscode-jsonrpc/node');
const fs = require('fs');
const path = require('path');

const services = createSlideDeckServices(NodeFileSystem).SlideDeck;

async function complete(source) {
    const offset = source.indexOf('|');
    assert.notStrictEqual(offset, -1);
    const text = source.slice(0, offset) + source.slice(offset + 1);
    const document = TextDocument.create('file:///completion.slidedeck', 'slidedeck', 1, text);
    const result = await services.lsp.CompletionProvider.getCompletion({
        textDocument: document,
        parseResult: services.parser.LangiumParser.parse(text)
    }, { textDocument: { uri: document.uri }, position: document.positionAt(offset) });
    return { document, items: result.items };
}

function item(result, label) {
    const found = result.items.find(candidate => candidate.label === label);
    assert.ok(found, `Missing ${label}`);
    return found;
}

function apply(result, label) {
    const edit = item(result, label).textEdit;
    assert.ok(edit && edit.range, `Missing text edit for ${label}`);
    const text = result.document.getText();
    return text.slice(0, result.document.offsetAt(edit.range.start))
        + edit.newText
        + text.slice(result.document.offsetAt(edit.range.end));
}

async function checkLanguageServer() {
    const child = spawn(process.execPath, [path.join(__dirname, '../out/language/main.js'), '--stdio'], {
        stdio: ['pipe', 'pipe', 'pipe']
    });
    let errors = '';
    child.stderr.on('data', data => { errors += data; });
    const connection = createMessageConnection(new StreamMessageReader(child.stdout), new StreamMessageWriter(child.stdin));
    const failure = new Promise((_, reject) => {
        child.once('exit', code => reject(new Error(`Language server exited (${code}): ${errors}`)));
    });
    const timeout = setTimeout(() => child.kill(), 10000);
    connection.onRequest('client/registerCapability', () => null);
    connection.listen();
    try {
        await Promise.race([connection.sendRequest('initialize', { processId: process.pid, rootUri: null, capabilities: {} }), failure]);
        connection.sendNotification('initialized', {});
        const uri = 'file:///completion-integration.slidedeck';
        const text = '===\n::: {color: re}';
        connection.sendNotification('textDocument/didOpen', {
            textDocument: { uri, languageId: 'slidedeck', version: 1, text }
        });
        const result = await Promise.race([connection.sendRequest('textDocument/completion', {
            textDocument: { uri }, position: { line: 1, character: 14 }
        }), failure]);
        assert.ok(result.items.some(candidate => candidate.label === 'red'), errors || 'No CSS value from language server');
        const cssText = '@template\n{\n css: ".reveal .sd-card { --sd-card-ac }"\n}';
        connection.sendNotification('textDocument/didChange', {
            textDocument: { uri, version: 2 }, contentChanges: [{ text: cssText }]
        });
        const cssResult = await Promise.race([connection.sendRequest('textDocument/completion', {
            textDocument: { uri }, position: { line: 2, character: cssText.split('\n')[2].indexOf(' }') }
        }), failure]);
        assert.ok(cssResult.items.some(candidate => candidate.label === '--sd-card-accent'), errors || 'No card variable from language server');
        await Promise.race([connection.sendRequest('shutdown'), failure]);
        connection.sendNotification('exit');
    } finally {
        clearTimeout(timeout);
        connection.dispose();
        if (child.exitCode === null) child.kill();
    }
}

async function main() {
    let result = await complete('{\n  |\n}');
    item(result, 'author');
    assert.ok(!result.items.some(candidate => candidate.label === 'theme'));
    result = await complete('{\n  author: "A"\n  ti|tle\n  theme: "white"\n}');
    assert.strictEqual(apply(result, 'title'), '{\n  author: "A"\n  title: "$1"\n  theme: "white"\n}');
    assert.ok(!result.items.some(candidate => candidate.label === 'author' || candidate.label === 'logo'));
    result = await complete('{ author: "A" ti|tle theme: "white" }');
    assert.strictEqual(apply(result, 'title'), '{ author: "A" title: "$1" theme: "white" }');
    result = await complete('@template\n{\n  |\n}');
    item(result, 'theme');
    result = await complete('@template\n{\n transition: "fa|"\n}');
    item(result, 'fade');
    result = await complete('{\n author: "A"\n title: "B"\n transition: "fa|"\n}');
    assert.strictEqual(apply(result, 'fade'), '{\n author: "A"\n title: "B"\n transition: "fade"\n}');

    result = await complete('===\n::: {back|}');
    assert.match(apply(result, 'background-color'), /background-color: \$0;/);
    item(result, 'data-id');
    result = await complete('===\n::: {.sd-card .sd-card--a|}');
    assert.strictEqual(apply(result, '.sd-card--accent'), '===\n::: {.sd-card .sd-card--accent}');
    result = await complete('===\n::: {.sd-card .sd-card--dark-|}');
    assert.strictEqual(apply(result, '.sd-card--dark-aurora'), '===\n::: {.sd-card .sd-card--dark-aurora}');
    item(result, '.sd-card--dark-glass');
    result = await complete('===\n::: {.sd-card .sd-card--|}');
    for (const name of ['info', 'success', 'warning', 'failure', 'no-hover']) item(result, `.sd-card--${name}`);
    assert.strictEqual(apply(result, '.sd-card--warning'), '===\n::: {.sd-card .sd-card--warning}');
    result = await complete("===\n::: {color: '.sd-|'}");
    assert.ok(!result.items.some(candidate => candidate.label === '.sd-card'));
    result = await complete("===\n::: {color: 're|'}");
    assert.strictEqual(apply(result, 'red'), "===\n::: {color: 'red'}");
    result = await complete("===\n::: {color: 're|");
    assert.strictEqual(apply(result, 'red'), "===\n::: {color: 'red");
    result = await complete('===\nText [word]{font-w|}');
    item(result, 'font-weight');
    assert.ok(!result.items.some(candidate => candidate.label === 'data-id'));
    result = await complete('===\nText [word]{no|}');
    item(result, 'note');
    result = await complete('===\n::: {animate: "fade-|"}');
    assert.strictEqual(apply(result, 'fade-up'), '===\n::: {animate: "fade-up"}');
    result = await complete('===\n{transition: "fa|"}');
    assert.strictEqual(apply(result, 'fade'), '===\n{transition: "fade"}');
    result = await complete('{\n author: "A"\n title: "B"\n css: "h1 { col| }"\n}');
    item(result, 'color');
    result = await complete('@template\n{\n css: ".reveal .sd-card { --sd-card-ac|cent: teal; }"\n}');
    assert.strictEqual(apply(result, '--sd-card-accent'), '@template\n{\n css: ".reveal .sd-card { --sd-card-accent: teal; }"\n}');
    assert.match(item(result, '--sd-card-accent').documentation.value, /Border color/);
    result = await complete('{\n author: "A"\n title: "B"\n css: ".reveal .sd-card { --sd-c| }"\n}');
    const supportedVariables = [...new Set(fs.readFileSync(path.join(__dirname, '../assets/cards.css'), 'utf8')
        .match(/--sd-card-[\w-]+/g))];
    for (const variable of supportedVariables) item(result, variable);
    assert.match(apply(result, '--sd-card-radius'), /--sd-card-radius: \$0;/);
    result = await complete('{\n author: "A"\n title: "B"\n css: ".reveal .sd-card { --sd-card-accent: co| }"\n}');
    assert.strictEqual(apply(result, 'coral'), '{\n author: "A"\n title: "B"\n css: ".reveal .sd-card { --sd-card-accent: coral }"\n}');
    result = await complete('{\n author: "A"\n title: "B"\n css: ".reveal .sd-card { color: re| }"\n}');
    assert.ok(!result.items.some(candidate => candidate.label === '--sd-card-radius' && candidate.textEdit.newText.includes(':')));
    result = await complete("===\n::: {data-id: 'ca|'}");
    assert.strictEqual(result.items.length, 0);

    result = await complete('===\nsdml-|');
    item(result, 'sdml-auto-animate');
    item(result, 'sdml-slide');
    item(result, 'sdml-card');
    result = await complete('===\n{auto-|imate}');
    assert.strictEqual(apply(result, '{auto-animate}'), '===\n{auto-animate}');
    result = await complete('===\n# Title\nsdml-|');
    assert.ok(!result.items.some(candidate => candidate.label === 'sdml-auto-animate'));
    result = await complete('===\nText sdml-|');
    item(result, 'sdml-link');
    assert.ok(!result.items.some(candidate => candidate.label === 'sdml-slide'));
    result = await complete('===\n```js\nsdml-|');
    assert.strictEqual(result.items.length, 0);
    result = await complete('===\n// sdml-|');
    assert.strictEqual(result.items.length, 0);
    result = await complete('===\n:::quiz "Quiz"\nquestion: "Q"\n|');
    item(result, 'choice');
    assert.ok(!result.items.some(candidate => candidate.label === 'sdml-slide'));
    const labels = () => result.items.map(candidate => candidate.label);
    const drawing = body => complete(`===\n:::drawing\n${body}\n::: end`);
    result = await drawing('{\n  "width": 600,\n  |\n}');
    assert.deepStrictEqual(labels().slice(0, 3), ['height', 'alt', 'shapes']);
    result = await drawing('{ "shapes": [\n  { "type": "arrow", "fr|" }\n] }');
    assert.deepStrictEqual(labels(), ['from', 'to', 'style', 'id', 'group']);
    assert.match(apply(result, 'from'), /"type": "arrow", "from": \{ "x": \$\{1:0\}/);
    result = await drawing('{ "shapes": [{ "type": "text", "style": { "fi|": "none" } }] }');
    assert.match(apply(result, 'fill'), /"style": \{ "fill": "none" \}/);
    result = await drawing('{ "shapes": [{ "type": "pen", "style": { "strokeStyle": "da|" } }] }');
    assert.match(apply(result, 'dashed'), /"strokeStyle": "dashed" \}/);
    result = await drawing('{ "shapes": [{ "type": "text", "text": "sdml-|" }] }');
    assert.deepStrictEqual(labels(), []);
    result = await complete('===\n:::drawing\n{}\n::: end\nsdml-|');
    item(result, 'sdml-drawing');
    await checkLanguageServer();
    console.log('Completion tests passed');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
