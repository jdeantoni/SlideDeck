import * as fs from 'fs';
import * as path from 'path';
import { DefaultCompletionProvider, LangiumDocument, LangiumServices } from 'langium';
import { getCSSLanguageService, newCSSDataProvider } from 'vscode-css-languageservice';
import { CompletionItem, CompletionItemKind, CompletionList, CompletionParams, InsertTextFormat, TextEdit } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { drawingBodyStart, drawingCompletions } from './drawing-completion';

interface Snippet {
    prefix: string;
    body: string | string[];
    description: string;
}

const snippets: Record<string, Snippet> = JSON.parse(fs.readFileSync(
    path.join(__dirname, '../../vscode/slidedeck.code-snippets'), 'utf8'
));
const metadataKeys = [
    'author', 'title', 'theme', 'logo', 'css', 'footer', 'cover-image', 'transition',
    'chalkboard', 'chalkboard-theme', 'chalkboard-boardmarker-width', 'chalkboard-chalk-width',
    'chalkboard-chalk-effect', 'chalkboard-src', 'chalkboard-readonly', 'chalkboard-buttons',
    'chalkboard-transition'
];
const css = getCSSLanguageService({
    customDataProviders: [newCSSDataProvider({
        version: 1.1,
        properties: [
            { name: '--sd-card-padding', description: 'Inner spacing of built-in cards.', restrictions: ['length', 'percentage'] },
            { name: '--sd-card-radius', description: 'Corner radius of built-in cards.', restrictions: ['length', 'percentage'] },
            { name: '--sd-card-color', description: 'Text color of built-in cards.', restrictions: ['color'] },
            { name: '--sd-card-background', description: 'Background of built-in cards.', restrictions: ['color', 'image'] },
            { name: '--sd-card-shadow', description: 'Shadow of built-in cards; outline cards have no shadow.' },
            { name: '--sd-card-accent', description: 'Border color of accent, outline, and light-paper cards.', restrictions: ['color'] },
            { name: '--sd-card-status-accent', description: 'Border color of info, success, warning, and failure cards.', restrictions: ['color'] }
        ]
    })]
});
const transitions = ['none', 'fade', 'slide', 'convex', 'concave', 'zoom'];
const fragmentAnimations = ['fade-in', 'fade-out', 'fade-up', 'fade-down', 'fade-left', 'fade-right',
    'fade-in-then-out', 'fade-in-then-semi-out', 'grow', 'shrink', 'highlight-red', 'highlight-green', 'highlight-blue'];

function valueCompletions(doc: TextDocument, offset: number, beforeValue: string, values: string[]): CompletionList {
    const suffix = doc.getText().slice(offset).match(/^[^'"\r\n}]*/)?.[0].length || 0;
    return CompletionList.create(values.map(label => ({
        label, kind: CompletionItemKind.Value,
        textEdit: TextEdit.replace({ start: doc.positionAt(offset - beforeValue.length), end: doc.positionAt(offset + suffix) }, label)
    })), false);
}

function metadataBounds(text: string): { start: number; end: number } | undefined {
    const header = /^(?:\s|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*(?:@template\s*|@import[ \t]+"(?:\\.|[^"\\])*"\s*)?\{/.exec(text);
    if (!header) return undefined;
    const start = header[0].length - 1;
    if (!/@(?:template|import)\b/.test(text.slice(0, start))
        && /^\s*(?:auto-animate\b|transition\s*:)/.test(text.slice(start + 1))) return undefined;
    let quote = false;
    for (let i = start + 1; i < text.length; i++) {
        if (quote && text[i] === '\\') i++;
        else if (text[i] === '"') quote = !quote;
        else if (!quote && text[i] === '}') return { start, end: i };
        else if (!quote && text.startsWith('===', i)) return { start, end: i };
    }
    return { start, end: text.length };
}

function inCodeOrComment(text: string): boolean {
    let fence = false;
    let blockComment = false;
    for (const line of text.split(/\r?\n/)) {
        if (fence) {
            if (/^\s*```/.test(line)) fence = false;
        } else if (blockComment) {
            if (line.includes('*/')) blockComment = false;
        } else if (/^\s*```/.test(line)) {
            fence = true;
        } else if (/^\s*\/\*/.test(line) && !line.includes('*/')) {
            blockComment = true;
        }
    }
    return fence || blockComment || /^\s*\/\//.test(text.slice(text.lastIndexOf('\n') + 1));
}

function snippetItem(snippet: Snippet, doc: TextDocument, offset: number): CompletionItem {
    const prefix = doc.getText().slice(0, offset).match(/sdml-[\w-]*$/)?.[0] || '';
    const suffix = prefix ? doc.getText().slice(offset).match(/^[\w-]*/)?.[0].length || 0 : 0;
    return {
        label: snippet.prefix,
        kind: CompletionItemKind.Snippet,
        detail: snippet.description,
        textEdit: TextEdit.replace(
            { start: doc.positionAt(offset - prefix.length), end: doc.positionAt(offset + suffix) },
            Array.isArray(snippet.body) ? snippet.body.join('\n') : snippet.body
        ),
        insertTextFormat: InsertTextFormat.Snippet
    };
}

export class SlideDeckCompletionProvider extends DefaultCompletionProvider {
    constructor(services: LangiumServices) {
        super(services);
    }

    override async getCompletion(document: LangiumDocument, params: CompletionParams): Promise<CompletionList> {
        const doc = document.textDocument;
        const text = doc.getText();
        const offset = doc.offsetAt(params.position);
        const before = text.slice(0, offset);
        const lineStart = before.lastIndexOf('\n') + 1;
        const lineEnd = text.indexOf('\n', offset);
        const line = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd);
        const lineBefore = text.slice(lineStart, offset);
        const bounds = metadataBounds(text);
        if (bounds && offset > bounds.start && offset <= bounds.end) {
            const cssValue = /\bcss\s*:\s*"/g;
            let match: RegExpExecArray | null;
            while ((match = cssValue.exec(text.slice(bounds.start, bounds.end)))) {
                const start = bounds.start + match.index + match[0].length;
                let end = start;
                while (end < bounds.end && text[end] !== '"') {
                    if (text[end] === '\\') end++;
                    end++;
                }
                if (offset >= start && offset <= end) {
                    return this.cssCompletions(doc, start, end, offset, false);
                }
            }
            return this.metadataCompletions(doc, bounds, offset);
        }
        const drawing = drawingBodyStart(before);
        if (drawing !== undefined && !inCodeOrComment(before.slice(0, before.lastIndexOf(':::drawing')))) {
            return drawingCompletions(doc, drawing, offset);
        }
        if (inCodeOrComment(before)) return CompletionList.create([], false);

        const transitionValue = /^\s*\{transition:\s*['"]([^'"]*)$/.exec(lineBefore);
        if (transitionValue) return valueCompletions(doc, offset, transitionValue[1], transitions);

        const block = /^\s*:{3,4}\s*\{/.exec(line);
        const inline = /]\s*\{/g;
        let inlineMatch: RegExpExecArray | null;
        let styleStart = block ? lineStart + block[0].length : -1;
        while ((inlineMatch = inline.exec(line)) && lineStart + inlineMatch.index < offset) {
            styleStart = lineStart + inlineMatch.index + inlineMatch[0].length;
        }
        if (styleStart >= 0 && offset >= styleStart) {
            const endBrace = text.indexOf('}', styleStart);
            const end = Math.min(endBrace < 0 ? text.length : endBrace, lineEnd < 0 ? text.length : lineEnd);
            if (offset <= end) {
                const current = text.slice(styleStart, offset).split(/[;,]/).pop() || '';
                if (block && /^\s*(?:\.[\w-]+\s+)*\.[\w-]*$/.test(current)) {
                    const prefix = current.match(/\.[\w-]*$/)![0];
                    const suffix = text.slice(offset, end).match(/^[\w-]*/)?.[0].length || 0;
                    const items = ['sd-card', 'sd-card--simple', 'sd-card--accent', 'sd-card--outline', 'sd-card--glass',
                        'sd-card--light-paper', 'sd-card--light-pastel', 'sd-card--dark-aurora', 'sd-card--dark-glass',
                        'sd-card--info', 'sd-card--success', 'sd-card--warning', 'sd-card--failure', 'sd-card--no-hover']
                        .map(name => ({
                            label: `.${name}`, kind: CompletionItemKind.Class,
                            textEdit: TextEdit.replace({
                                start: doc.positionAt(offset - prefix.length), end: doc.positionAt(offset + suffix)
                            }, `.${name}`)
                        }));
                    return CompletionList.create(items, false);
                }
                const animationValue = /^\s*animate\s*:\s*['"]([^'"]*)$/.exec(current);
                if (block && animationValue) return valueCompletions(doc, offset, animationValue[1], fragmentAnimations);
                if (/^\s*(?:animate|index|data-id|note|footnote)\s*:/.test(current)) {
                    return CompletionList.create([], false);
                }
                return this.cssCompletions(doc, styleStart, end, offset, true, !!block);
            }
        }

        const inlineSnippetNames = new Set(['Image or video', 'Hyperlink', 'QR code', 'Inline style', 'Hover note', 'Footnote']);
        if (!/^\s*(?:sdml-[\w-]*|[{}:\w-]*)?$/.test(lineBefore)) {
            if (/sdml-[\w-]*$/.test(lineBefore)) {
                return CompletionList.create(Object.entries(snippets)
                    .filter(([name]) => inlineSnippetNames.has(name))
                    .map(([, snippet]) => snippetItem(snippet, doc, offset)), false);
            }
            return CompletionList.create([], false);
        }
        const previous = before.slice(0, lineStart);
        const separators = Array.from(previous.matchAll(/^===[ \t]*\r?\n/gm));
        const lastSeparator = separators[separators.length - 1];
        const slidePrefix = lastSeparator
            ? previous.slice(lastSeparator.index! + lastSeparator[0].length)
            : previous.slice(bounds ? bounds.end + 1 : 0);
        const quizStart = slidePrefix.search(/^\s*:::quiz\b/m);
        if (quizStart >= 0 && !/^\s*:::[ \t]*$/m.test(slidePrefix.slice(quizStart))) {
            return (await super.getCompletion(document, params)) || CompletionList.create([], false);
        }
        const atSlideStart = !slidePrefix.replace(/\{(?:auto-animate|transition:\s*["'][^"']*["'])\}/g, '').trim();
        const metadataSnippetNames = new Set(['Presentation metadata', 'Metadata author', 'Metadata title', 'Metadata theme', 'Metadata transition']);
        const items = Object.entries(snippets)
            .filter(([name]) => (!metadataSnippetNames.has(name) || (name === 'Presentation metadata' && !previous.trim()))
                && (name !== 'Slide transition' || (atSlideStart && !slidePrefix.includes('{transition:')))
                && (name !== 'Auto-Animate' || (atSlideStart && !slidePrefix.includes('{auto-animate}'))))
            .map(([, snippet]) => snippetItem(snippet, doc, offset));
        if (atSlideStart && !slidePrefix.includes('{auto-animate}')) {
            const partial = lineBefore.match(/\{[\w-]*$/)?.[0] || '';
            const suffix = partial ? line.slice(offset - lineStart).match(/^[\w-]*\}?/)?.[0].length || 0 : 0;
            items.push({
                label: '{auto-animate}',
                kind: CompletionItemKind.Keyword,
                detail: 'Enable Reveal.js Auto-Animate for this slide',
                textEdit: TextEdit.replace({
                    start: doc.positionAt(offset - partial.length), end: doc.positionAt(offset + suffix)
                }, '{auto-animate}')
            });
        }
        const defaultItems = await super.getCompletion(document, params);
        return CompletionList.create(items.concat(defaultItems?.items || []), false);
    }

    private metadataCompletions(doc: TextDocument, bounds: { start: number; end: number }, offset: number): CompletionList {
        const text = doc.getText();
        const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
        const lineEnd = text.indexOf('\n', offset);
        const currentLine = text.slice(lineStart, lineEnd < 0 ? text.length : lineEnd);
        const prefix = text.slice(bounds.start, offset);
        const value = /(?:^|[\s{])([\w-]+)\s*:\s*"((?:\\.|[^"\\])*)$/.exec(prefix);
        if (value) {
            const options: Record<string, string[]> = {
                transition: transitions,
                theme: ['black', 'white', 'league', 'beige', 'sky', 'night', 'serif', 'simple', 'solarized', 'blood', 'moon'],
                footer: ['true', 'false'], chalkboard: ['true', 'false'],
                'chalkboard-readonly': ['true', 'false'], 'chalkboard-buttons': ['true', 'false'],
                'chalkboard-theme': ['chalkboard', 'whiteboard']
            };
            const start = offset - value[2].length;
            const suffix = currentLine.slice(offset - lineStart).match(/^[^"]*/)?.[0].length || 0;
            return CompletionList.create((options[value[1]] || []).map(label => ({
                label, kind: CompletionItemKind.Value,
                textEdit: TextEdit.replace({ start: doc.positionAt(start), end: doc.positionAt(offset + suffix) }, label)
            })), false);
        }
        const wordLength = prefix.match(/[\w-]*$/)?.[0].length || 0;
        const wordEnd = currentLine.slice(offset - lineStart).match(/^[\w-]*/)?.[0].length || 0;
        if (!/[\s{]$/.test(prefix.slice(0, prefix.length - wordLength))) return CompletionList.create([], false);
        const before = text.slice(bounds.start + 1, offset - wordLength);
        const after = text.slice(offset + wordEnd, bounds.end);
        const keys = (value: string) => Array.from(value.matchAll(/(?:^|[\s{])([\w-]+)\s*:\s*"(?:\\.|[^"\\])*"/g), m => m[1])
            .map(key => metadataKeys.indexOf(key)).filter(index => index >= 0);
        const prior = keys(before);
        const following = keys(after);
        const min = prior.length ? Math.max(...prior) + 1 : 0;
        const max = following.length ? Math.min(...following) : metadataKeys.length;
        const isOverride = /@(?:template|import)\b/.test(text.slice(0, bounds.start));
        const allowed = !isOverride && min < 2 ? Math.min(max, min + 1) : max;
        const items: CompletionItem[] = metadataKeys.slice(min, allowed).map(key => ({
            label: key, kind: CompletionItemKind.Property,
            textEdit: TextEdit.replace({ start: doc.positionAt(offset - wordLength), end: doc.positionAt(offset + wordEnd) }, `${key}: "$1"`),
            insertTextFormat: InsertTextFormat.Snippet
        }));
        const snippetKeys: Record<string, string> = {
            'Metadata author': 'author', 'Metadata title': 'title',
            'Metadata theme': 'theme', 'Metadata transition': 'transition'
        };
        for (const [name, key] of Object.entries(snippetKeys)) {
            if (metadataKeys.indexOf(key) >= min && metadataKeys.indexOf(key) < allowed) {
                items.push(snippetItem(snippets[name], doc, offset));
            }
        }
        return CompletionList.create(items, false);
    }

    private cssCompletions(doc: TextDocument, start: number, end: number, offset: number, declarations: boolean, block = false): CompletionList {
        let content = doc.getText().slice(start, end);
        if (declarations) {
            content = content.replace(/(['"])([^'"]*)\1/g, (_, quote: string, value: string) => ` ${value} `)
                .replace(/(['"])([^'"]*)$/, (_, quote: string, value: string) => ` ${value}`)
                .replace(/,(?=\s*[\w-]+\s*:)/g, ';');
        }
        const prefix = declarations ? 'x{' : '';
        const virtual = TextDocument.create('file:///slidedeck-completion.css', 'css', 0,
            prefix + content + (declarations ? '}' : ''));
        const result = css.doComplete(virtual, virtual.positionAt(prefix.length + offset - start), css.parseStylesheet(virtual));
        const items: CompletionItem[] = result.items.flatMap(item => {
            if (!item.textEdit || !('range' in item.textEdit)) return [];
            const edit = item.textEdit;
            const from = virtual.offsetAt(edit.range.start) - prefix.length;
            const to = virtual.offsetAt(edit.range.end) - prefix.length;
            if (from < 0 || to > content.length) return [];
            return [{ ...item, textEdit: TextEdit.replace({ start: doc.positionAt(start + from), end: doc.positionAt(start + to) }, edit.newText), additionalTextEdits: undefined }];
        });
        const currentProperty = doc.getText().slice(start, offset).split(/;|,(?=\s*[\w-]+\s*:)/).pop() || '';
        if (declarations && !currentProperty.includes(':')) {
            const keys = block
                ? ['data-id', 'calque', 'horizontal-margin', 'vertical-margin', 'transparency', 'rotate', 'scale', 'translate-x', 'translate-y', 'skew', 'columns', 'gap']
                : ['note', 'footnote'];
            if (block && !doc.getText().slice(start, offset).trim().replace(/[\w-]+$/, '').trim()) keys.push('animate');
            const suffix = doc.getText().slice(offset, end).match(/^[\w-]*/)?.[0].length || 0;
            for (const key of keys) {
                items.push({ label: key, kind: CompletionItemKind.Property, textEdit: TextEdit.replace(
                    { start: doc.positionAt(offset - (doc.getText().slice(start, offset).match(/[\w-]*$/)?.[0].length || 0)), end: doc.positionAt(offset + suffix) },
                    ['data-id', 'note', 'footnote', 'animate'].includes(key) ? `${key}: '$1'` : `${key}: $1`
                ), insertTextFormat: InsertTextFormat.Snippet });
            }
        }
        return CompletionList.create(items, result.isIncomplete);
    }
}
