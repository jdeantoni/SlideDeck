const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { CompilerService } = require('../out/services/compiler-service');

async function main() {
    const root = path.resolve(__dirname, '..');
    const manifest = require('../package.json');
    const skillPath = 'skills/slidedeck/SKILL.md';
    assert.ok(manifest.contributes.chatSkills.some(skill => skill.path === `./${skillPath}`));
    const skill = fs.readFileSync(path.join(root, skillPath), 'utf8');
    assert.match(skill, /^---\nname: slidedeck\ndescription: .+\n---/);
    const files = [...skill.matchAll(/\]\(([^)]+)\)/g)].map(([, target]) =>
        path.relative(root, path.resolve(root, path.dirname(skillPath), target)).replace(/\\/g, '/'));
    const packaged = new Set(execFileSync(process.execPath, [
        path.join(root, 'node_modules/@vscode/vsce/vsce'), 'ls', '--no-dependencies'
    ], { cwd: root, encoding: 'utf8' }).trim().split(/\r?\n/));
    for (const file of [skillPath, 'out/cli/main.js', ...files]) {
        assert.ok(packaged.has(file), `Skill resource missing from extension: ${file}`);
    }

    const compiler = new CompilerService();
    for (const file of files.filter(file => file.startsWith('examples/sdml/'))) {
        const source = path.join(root, file);
        const result = await compiler.compile(fs.readFileSync(source, 'utf8'), undefined, source);
        assert.ifError(result.error);
        assert.ok(result.slideCount > 0, `Example has no slides: ${file}`);
    }
    console.log('Agent skill tests passed');
}

main().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
