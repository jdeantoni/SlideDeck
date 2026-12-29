export interface DrawingPoint { x: number; y: number }
export interface DrawingStyle {
    fill: string;
    fillOpacity: number;
    stroke: string;
    strokeOpacity: number;
    strokeWidth: number;
    strokeStyle: 'solid' | 'dashed' | 'dotted';
}
export type DrawingShape = {
    /** Pairs shapes between auto-animate slides. */
    id?: string;
    group?: string;
    style: DrawingStyle;
} & (
    | { type: 'rectangle'; x: number; y: number; width: number; height: number }
    | { type: 'ellipse'; x: number; y: number; width: number; height: number }
    | { type: 'arrow'; from: DrawingPoint; to: DrawingPoint }
    | { type: 'pen'; points: DrawingPoint[] }
    | { type: 'text'; x: number; y: number; text: string; fontSize: number }
);
export interface Drawing {
    width: number;
    height: number;
    alt: string;
    shapes: DrawingShape[];
    displayWidth?: number;
    displayHeight?: number;
    offsetX?: number;
    offsetY?: number;
}

const defaultStyle: DrawingStyle = { fill: 'none', fillOpacity: 1, stroke: '#000000', strokeOpacity: 1, strokeWidth: 3, strokeStyle: 'solid' };
const styleKeys = Object.keys(defaultStyle);

function object(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function keys(value: Record<string, unknown>, required: string[], optional: string[] = []): boolean {
    return Object.keys(value).every(key => required.includes(key) || optional.includes(key)) && required.every(key => key in value);
}

function finite(value: unknown, min: number, max: number): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function xmlText(value: string): boolean {
    return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(value);
}

function name(value: unknown): boolean {
    return value === undefined || typeof value === 'string' && /^[\w-]{1,64}$/.test(value);
}

function point(value: unknown): value is DrawingPoint {
    return object(value) && keys(value, ['x', 'y']) && finite(value.x, -10000, 10000) && finite(value.y, -10000, 10000);
}

function style(value: unknown): boolean {
    if (value === undefined) return true;
    if (!object(value) || !keys(value, [], styleKeys)) return false;
    const s: Record<string, unknown> = { ...defaultStyle, ...value };
    return typeof s.fill === 'string' && /^(none|#[0-9a-f]{6})$/i.test(s.fill) &&
        typeof s.stroke === 'string' && /^(none|#[0-9a-f]{6})$/i.test(s.stroke) &&
        finite(s.fillOpacity, 0, 1) && finite(s.strokeOpacity, 0, 1) &&
        finite(s.strokeWidth, 0, 100) &&
        (s.strokeStyle === 'solid' || s.strokeStyle === 'dashed' || s.strokeStyle === 'dotted');
}

function shape(value: unknown): boolean {
    if (!object(value) || !style(value.style) || !name(value.id) || !name(value.group)) return false;
    const common = ['style', 'id', 'group'];
    if (value.type === 'rectangle' || value.type === 'ellipse') {
        return keys(value, ['type', 'x', 'y', 'width', 'height'], common) &&
            finite(value.x, -10000, 10000) && finite(value.y, -10000, 10000) &&
            finite(value.width, 0.1, 10000) && finite(value.height, 0.1, 10000);
    }
    if (value.type === 'arrow') {
        return keys(value, ['type', 'from', 'to'], common) && point(value.from) && point(value.to);
    }
    if (value.type === 'pen') {
        return keys(value, ['type', 'points'], common) && Array.isArray(value.points) &&
            value.points.length >= 2 && value.points.length <= 2000 && value.points.every(point);
    }
    if (value.type === 'text') {
        return keys(value, ['type', 'x', 'y', 'text'], [...common, 'fontSize']) &&
            finite(value.x, -10000, 10000) && finite(value.y, -10000, 10000) &&
            typeof value.text === 'string' && value.text.length <= 2000 && xmlText(value.text) &&
            (value.fontSize === undefined || finite(value.fontSize, 1, 500));
    }
    return false;
}

export function validateDrawing(value: unknown): value is Drawing {
    return object(value) && keys(value, ['width', 'height', 'shapes'], ['alt', 'displayWidth', 'displayHeight', 'offsetX', 'offsetY']) &&
        finite(value.width, 1, 10000) && finite(value.height, 1, 10000) &&
        (value.alt === undefined || typeof value.alt === 'string' && value.alt.length <= 1000) &&
        (value.displayWidth === undefined || finite(value.displayWidth, 1, 10000)) &&
        (value.displayHeight === undefined || finite(value.displayHeight, 1, 10000)) &&
        (value.offsetX === undefined || finite(value.offsetX, -10000, 10000)) &&
        (value.offsetY === undefined || finite(value.offsetY, -10000, 10000)) &&
        Array.isArray(value.shapes) && value.shapes.length <= 500 && value.shapes.every(shape);
}

/** Fills the values that the source is allowed to omit. */
function normalizeDrawing(drawing: Drawing): Drawing {
    return {
        ...drawing,
        alt: drawing.alt ?? 'Drawing',
        shapes: drawing.shapes.map(item => {
            const defaults: DrawingStyle = item.type === 'text' ? { ...defaultStyle, fill: '#000000', stroke: 'none' } : defaultStyle;
            const full = { ...item, style: { ...defaults, ...item.style } };
            if (full.type === 'text') full.fontSize ??= 24;
            return full;
        })
    };
}

export function parseDrawing(content: string): Drawing {
    const match = /^:::drawing[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*:::[ \t]+end\b$/.exec(content);
    if (!match) throw new Error('Invalid drawing block.');
    let value: unknown;
    try {
        value = JSON.parse(match[1]);
    } catch (error) {
        throw new Error(`Invalid drawing JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (!validateDrawing(value)) throw new Error('Invalid drawing: check dimensions, shapes and styles.');
    return normalizeDrawing(value);
}

/**
 * Writes the DSL block without default values, one shape per line.
 * The preview editor embeds this function's source, so it must stay self-contained.
 */
export function drawingSource(drawing: Drawing, newline: string): string {
    const inline = (value: unknown): string => {
        if (Array.isArray(value)) return '[' + value.map(inline).join(', ') + ']';
        if (typeof value !== 'object' || value === null) return JSON.stringify(value);
        const record = value as Record<string, unknown>;
        return '{ ' + Object.keys(record).map(key => JSON.stringify(key) + ': ' + inline(record[key])).join(', ') + ' }';
    };
    const shapes = drawing.shapes.map(item => {
        const defaults: Record<string, unknown> = { fill: item.type === 'text' ? '#000000' : 'none', fillOpacity: 1,
            stroke: item.type === 'text' ? 'none' : '#000000', strokeOpacity: 1, strokeWidth: 3, strokeStyle: 'solid' };
        const style: Record<string, unknown> = {};
        const open = item.type === 'arrow' || item.type === 'pen';
        for (const [key, value] of Object.entries(item.style || {})) {
            if (value !== defaults[key] && !(open && (key === 'fill' || key === 'fillOpacity'))) style[key] = value;
        }
        const compact: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(item)) {
            if (key !== 'style' && value !== undefined && !(key === 'fontSize' && value === 24)) compact[key] = value;
        }
        if (Object.keys(style).length) compact.style = style;
        return '    ' + inline(compact);
    });
    const lines: string[] = [];
    for (const [key, value] of Object.entries(drawing)) {
        if (key === 'shapes' || value === undefined || (key === 'alt' && value === 'Drawing') ||
            ((key === 'offsetX' || key === 'offsetY') && value === 0)) continue;
        lines.push('  ' + JSON.stringify(key) + ': ' + JSON.stringify(value));
    }
    lines.push('  "shapes": [' + (shapes.length ? newline + shapes.join(',' + newline) + newline + '  ' : '') + ']');
    return [':::drawing', '{', lines.join(',' + newline), '}', '::: end'].join(newline);
}

export function serializeDrawing(drawing: Drawing, newline = '\n'): string {
    if (!validateDrawing(drawing)) throw new Error('Cannot save invalid drawing.');
    return drawingSource(drawing, newline);
}

function escapeXml(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

interface Box { x: number; y: number; width: number; height: number }

/** Geometry only: paint is inherited from the wrapper so auto-animate can transition it. */
function shapeGeometry(item: DrawingShape): { markup: string; box: Box } {
    const around = (points: DrawingPoint[]): Box => {
        const x = Math.min(...points.map(p => p.x)), y = Math.min(...points.map(p => p.y));
        return { x, y, width: Math.max(...points.map(p => p.x)) - x, height: Math.max(...points.map(p => p.y)) - y };
    };
    if (item.type === 'rectangle') return { box: item,
        markup: `<rect x="${item.x}" y="${item.y}" width="${item.width}" height="${item.height}"/>` };
    if (item.type === 'ellipse') return { box: item,
        markup: `<ellipse cx="${item.x + item.width / 2}" cy="${item.y + item.height / 2}" rx="${item.width / 2}" ry="${item.height / 2}"/>` };
    if (item.type === 'text') return {
        box: { x: item.x, y: item.y - item.fontSize, width: Math.max(1, item.text.length * 0.6) * item.fontSize, height: item.fontSize * 1.25 },
        markup: `<text x="${item.x}" y="${item.y}" font-size="${item.fontSize}" font-family="sans-serif">${escapeXml(item.text)}</text>`
    };
    if (item.type === 'pen') return { box: around(item.points),
        markup: `<polyline points="${item.points.map(p => `${p.x},${p.y}`).join(' ')}"/>` };
    const angle = Math.atan2(item.to.y - item.from.y, item.to.x - item.from.x);
    const size = Math.max(12, item.style.strokeWidth * 4);
    const left = { x: item.to.x - size * Math.cos(angle - 0.45), y: item.to.y - size * Math.sin(angle - 0.45) };
    const right = { x: item.to.x - size * Math.cos(angle + 0.45), y: item.to.y - size * Math.sin(angle + 0.45) };
    return { box: around([item.from, item.to, left, right]),
        markup: `<path d="M ${item.from.x} ${item.from.y} L ${item.to.x} ${item.to.y} M ${left.x} ${left.y} L ${item.to.x} ${item.to.y} L ${right.x} ${right.y}"/>` };
}

/** One positioned element per shape: reveal.js can only auto-animate HTML elements matched by data-id. */
export function drawingHtml(value: Drawing, attributes = ''): string {
    if (!validateDrawing(value)) throw new Error('Cannot render invalid drawing.');
    const drawing = normalizeDrawing(value);
    const percent = (part: number, total: number): string => `${Math.round(part / total * 1000000) / 10000}%`;
    const shapes = drawing.shapes.map((item, index) => {
        const s = item.style;
        const { markup, box } = shapeGeometry(item);
        const pad = s.strokeWidth / 2 + 1;
        const x = box.x - pad, y = box.y - pad, width = box.width + pad * 2, height = box.height + pad * 2;
        const dash = s.strokeStyle === 'dashed' ? `${s.strokeWidth * 4} ${s.strokeWidth * 2}` :
            s.strokeStyle === 'dotted' ? `0 ${s.strokeWidth * 2}` : 'none';
        const fill = item.type === 'arrow' || item.type === 'pen' ? 'none' : s.fill;
        const css = `position: absolute; left: ${percent(x, drawing.width)}; top: ${percent(y, drawing.height)}; ` +
            `width: ${percent(width, drawing.width)}; height: ${percent(height, drawing.height)}; ` +
            `fill: ${fill}; fill-opacity: ${s.fillOpacity}; stroke: ${s.stroke}; stroke-opacity: ${s.strokeOpacity}; ` +
            `stroke-width: ${s.strokeWidth}px; stroke-dasharray: ${dash}; stroke-linecap: round; stroke-linejoin: round`;
        return `<div class="sd-shape" data-id="sd-shape-${item.id ?? `${item.type}-${index + 1}`}" style="${css}">` +
            `<svg viewBox="${x} ${y} ${width} ${height}" preserveAspectRatio="none" width="100%" height="100%" style="display: block; overflow: visible">${markup}</svg></div>`;
    });
    const width = drawing.displayWidth ?? drawing.width;
    const height = drawing.displayHeight ?? drawing.height;
    const css = `display: inline-block; position: relative; vertical-align: middle; margin: 20px 0; line-height: 0; ` +
        `text-transform: none; letter-spacing: normal; width: ${width}px; max-width: 95%; aspect-ratio: ${width} / ${height}; ` +
        `translate: ${drawing.offsetX ?? 0}px ${drawing.offsetY ?? 0}px`;
    return `<div class="sd-drawing" role="img" aria-label="${escapeXml(drawing.alt)}" style="${css}"${attributes}>${shapes.join('')}</div>`;
}
