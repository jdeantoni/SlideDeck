import { CompletionItem, CompletionItemKind, CompletionList, InsertTextFormat, TextEdit } from 'vscode-languageserver';
import { TextDocument } from 'vscode-languageserver-textdocument';

const styleValue = { fill: '"${1:#4f86f7}"', stroke: '"${1:#000000}"', strokeStyle: '"${1|solid,dashed,dotted|}"' };
const point = '{ "x": ${1:0}, "y": ${2:0} }';
const colors = ['none', '#000000', '#ffffff', '#e03131', '#2f9e44', '#1971c2', '#f08c00'];
const values: Record<string, string[]> = {
    type: ['rectangle', 'ellipse', 'arrow', 'pen', 'text'],
    strokeStyle: ['solid', 'dashed', 'dotted'],
    fill: colors,
    stroke: colors
};
const box = { x: '$1', y: '$1', width: '$1', height: '$1' };
const geometry: Record<string, Record<string, string>> = {
    rectangle: box,
    ellipse: box,
    arrow: { from: point, to: point },
    pen: { points: `[${point}]` },
    text: { x: '$1', y: '$1', text: '"$1"', fontSize: '${1:24}' }
};
const topProperties = {
    width: '${1:600}', height: '${1:300}', alt: '"$1"', shapes: '[$1]',
    displayWidth: '$1', displayHeight: '$1', offsetX: '$1', offsetY: '$1'
};
const styleProperties = {
    ...styleValue, fillOpacity: '${1:0.5}', strokeOpacity: '${1:0.5}', strokeWidth: '${1:3}'
};

interface JsonObject {
    name: string;
    keys: Set<string>;
    type?: string;
}

/** Tolerant scan returning the object around the offset, even while the JSON is incomplete. */
function objectAt(json: string, offset: number): JsonObject | undefined {
    const stack: Array<JsonObject & { array: boolean }> = [];
    let found: JsonObject | undefined;
    let key = '';
    const tokens = /"((?:\\.|[^"\\\r\n])*)("?)(\s*:)?|[{}[\],]/g;
    let match: RegExpExecArray | null;
    let captured = false;
    while (true) {
        match = tokens.exec(json);
        if (!captured && (!match || match.index >= offset)) {
            const top = stack[stack.length - 1];
            found = top && !top.array ? top : undefined;
            captured = true;
        }
        if (!match) return found;
        const token = match[0];
        const top = stack[stack.length - 1];
        if (token === '{' || token === '[') {
            stack.push({ array: token === '[', name: key || (top ? top.name : ''), keys: new Set() });
            key = '';
        } else if (token === '}' || token === ']') {
            stack.pop();
        } else if (token === ',') {
            key = '';
        } else if (match[3]) {
            key = match[1];
            top?.keys.add(key);
        } else if (key === 'type' && top) {
            top.type = match[1];
        }
    }
}

/** Offset of the JSON body when the cursor is inside a drawing block. */
export function drawingBodyStart(before: string): number | undefined {
    const openings = Array.from(before.matchAll(/^[ \t]*:::drawing[ \t]*\r?\n/gm));
    const opening = openings[openings.length - 1];
    if (!opening) return undefined;
    const start = opening.index! + opening[0].length;
    return /^[ \t]*::: end\b/m.test(before.slice(start)) ? undefined : start;
}

export function drawingCompletions(doc: TextDocument, start: number, offset: number): CompletionList {
    const rest = doc.getText().slice(start);
    const end = rest.search(/^[ \t]*(?:::: end\b|===[ \t]*$)/m);
    const json = end < 0 ? rest : rest.slice(0, end);
    const before = json.slice(0, offset - start);
    const after = json.slice(offset - start);
    const replace = (length: number, suffix: number) =>
        ({ start: doc.positionAt(offset - length), end: doc.positionAt(offset + suffix) });

    const value = /"(type|strokeStyle|fill|stroke)"\s*:\s*("?)([^",{}\s]*)$/.exec(before);
    if (value) {
        const [, key, quote, partial] = value;
        const suffix = quote ? after.match(/^[^"\r\n}]*/)![0].length : 0;
        return CompletionList.create(values[key].map((label, index) => ({
            label, kind: CompletionItemKind.Value, sortText: String(index).padStart(2, '0'),
            textEdit: TextEdit.replace(replace(partial.length, suffix), quote ? label : `"${label}"`)
        })), false);
    }

    const property = /[{,]\s*("?\w*)$/.exec(before);
    const object = property && objectAt(json, offset - start);
    if (!property || !object) return CompletionList.create([], false);
    let properties: Record<string, string> = {};
    if (!object.name) properties = topProperties;
    else if (object.name === 'style') properties = styleProperties;
    else if (['from', 'to', 'points'].includes(object.name)) properties = { x: '$1', y: '$1' };
    else if (object.name === 'shapes') {
        properties = {
            type: '"${1|rectangle,ellipse,arrow,pen,text|}"', ...geometry[object.type || ''],
            style: '{ $1 }', id: '"$1"', group: '"$1"'
        };
    }
    const partial = property[1];
    const suffix = partial.startsWith('"') ? after.match(/^\w*"?/)![0].length : after.match(/^\w*/)![0].length;
    const hasColon = /^\s*:/.test(after.slice(suffix));
    // Keep offering the key under the cursor when it is already complete.
    const current = hasColon ? partial.replace('"', '') + after.match(/^\w*/)![0] : '';
    const items: CompletionItem[] = Object.entries(properties)
        .filter(([key]) => !object.keys.has(key) || key === current)
        .map(([key, snippet], index) => ({
            label: key, kind: CompletionItemKind.Property, sortText: String(index).padStart(2, '0'),
            filterText: partial.startsWith('"') ? `"${key}"` : key,
            textEdit: TextEdit.replace(replace(partial.length, suffix), hasColon ? `"${key}"` : `"${key}": ${snippet}`),
            insertTextFormat: InsertTextFormat.Snippet
        }));
    return CompletionList.create(items, false);
}
