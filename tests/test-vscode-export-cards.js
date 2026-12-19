const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Module = require('module');
const { cardStyles } = require('../out/generator/card-styles');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'slidedeck-export-cards-'));
let selected = { scheme: 'file', fsPath: path.join(dir, 'cards.css') };
const notices = { errors: [], info: [] };
const vscode = {
    Uri: { file: fsPath => ({ scheme: 'file', fsPath }) },
    window: {
        activeTextEditor: { document: { uri: { scheme: 'file', fsPath: path.join(dir, 'talk.slidedeck') } } },
        showSaveDialog: async options => { notices.options = options; return selected; },
        showErrorMessage: message => notices.errors.push(message),
        showInformationMessage: message => notices.info.push(message)
    }
};
const originalLoad = Module._load;
Module._load = function(request, ...args) {
    return request === 'vscode' ? vscode : originalLoad.call(this, request, ...args);
};
const { exportCardStyles } = require('../out/vscode/export-card-styles');
Module._load = originalLoad;

async function main() {
    await exportCardStyles();
    assert.strictEqual(notices.options.defaultUri.fsPath, selected.fsPath);
    assert.strictEqual(fs.readFileSync(selected.fsPath, 'utf8'), cardStyles);
    assert.match(notices.info.pop(), /Exported card styles/);
    selected = undefined;
    await exportCardStyles();
    assert.strictEqual(notices.errors.length, 0);
    selected = { scheme: 'file', fsPath: path.join(dir, 'invalid.txt') };
    await exportCardStyles();
    assert.match(notices.errors.pop(), /local \.css/);
    selected = { scheme: 'file', fsPath: path.join(dir, 'missing', 'cards.css') };
    await exportCardStyles();
    assert.match(notices.errors.pop(), /Could not export card styles/);
    console.log('VS Code card export tests passed');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(() => {
    fs.rmSync(dir, { recursive: true, force: true });
});
