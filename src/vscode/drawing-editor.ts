import { drawingSource } from '../generator/drawing';

const icon = (paths: string): string =>
    `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const tools = [
    ['select', 'Select (V)', '<path d="M6 3l12 9-6 1-3 6z"/>'],
    ['rectangle', 'Rectangle (R)', '<rect x="4" y="6" width="16" height="12" rx="1"/>'],
    ['ellipse', 'Ellipse (O)', '<ellipse cx="12" cy="12" rx="9" ry="7"/>'],
    ['arrow', 'Arrow (A)', '<path d="M5 19L19 5M10 5h9v9"/>'],
    ['pen', 'Pen (P)', '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>'],
    ['text', 'Text (T)', '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>']
].map(([tool, title, paths]) => `<button type="button" data-tool="${tool}" title="${title}" aria-label="${title}">${icon(paths)}</button>`).join('');

const swatches = (key: 'fill' | 'stroke'): string => ['none', '#ffffff', '#000000', '#e03131', '#f08c00', '#2f9e44', '#1971c2', '#9c36b5']
    .map(color => `<button type="button" class="sd-swatch${color === 'none' ? ' sd-none' : ''}" data-key="${key}" data-color="${color}" title="${color === 'none' ? 'None' : color}" aria-label="${key} ${color}"${color === 'none' ? '' : ` style="background: ${color}"`}></button>`)
    .join('') + `<input id="sd-picture-${key}" type="color" title="Custom colour" aria-label="Custom ${key} colour">`;

const command = (name: string, label: string, title: string): string =>
    `<button type="button" id="sd-picture-${name}" data-command="${name}" title="${title}">${label}</button>`;

export const drawingEditorMarkup = `
<style>
#sd-picture-editor { position: fixed; inset: 8px; z-index: 99999; display: flex; flex-direction: column; overflow: hidden; background: var(--vscode-editor-background, #1e1e1e); color: var(--vscode-foreground, #ddd); border: 1px solid var(--vscode-panel-border, #555); border-radius: 8px; box-shadow: 0 8px 32px rgba(0,0,0,.5); font: 12px var(--vscode-font-family, sans-serif); text-align: left; }
#sd-picture-editor[hidden], #sd-picture-editor [hidden] { display: none !important; }
#sd-picture-editor button { font: inherit; color: inherit; background: transparent; border: 1px solid transparent; border-radius: 6px; padding: 5px 8px; cursor: pointer; }
#sd-picture-editor button:hover:not(:disabled) { background: var(--vscode-toolbar-hoverBackground, rgba(128,128,128,.25)); }
#sd-picture-editor button[aria-pressed=true], #sd-picture-editor button.sd-primary { background: var(--vscode-button-background, #0e639c); color: var(--vscode-button-foreground, #fff); }
#sd-picture-editor button:disabled { opacity: .35; cursor: default; }
#sd-picture-editor input[type=text], #sd-picture-editor input[type=number], #sd-picture-editor textarea { font: inherit; box-sizing: border-box; width: 100%; padding: 4px 6px; background: var(--vscode-input-background, #333); color: var(--vscode-input-foreground, #ddd); border: 1px solid var(--vscode-input-border, #555); border-radius: 4px; }
#sd-picture-editor header, #sd-picture-editor footer { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px; border-bottom: 1px solid var(--vscode-panel-border, #555); }
#sd-picture-editor footer { border: 0; border-top: 1px solid var(--vscode-panel-border, #555); }
#sd-picture-editor .sd-spacer { flex: 1; }
#sd-picture-editor main { flex: 1; display: flex; min-height: 0; }
#sd-picture-editor nav { display: flex; flex-direction: column; gap: 4px; padding: 6px; overflow: auto; border-right: 1px solid var(--vscode-panel-border, #555); }
#sd-picture-editor nav button { width: 34px; height: 34px; flex: none; padding: 0; display: grid; place-items: center; }
#sd-picture-editor .sd-stage { flex: 1; min-width: 0; overflow: auto; display: flex; padding: 16px; background: var(--vscode-sideBar-background, #252526); }
#sd-picture-canvas { margin: auto; flex: none; height: auto; background: repeating-conic-gradient(#e4e4e4 0% 25%, #fff 0% 50%) 0 0 / 20px 20px; box-shadow: 0 2px 12px rgba(0,0,0,.35); touch-action: none; outline: none; user-select: none; }
#sd-picture-canvas .sd-picture-outline { fill: none; stroke: #007acc; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; pointer-events: none; }
#sd-picture-canvas .sd-picture-handle { fill: #fff; stroke: #007acc; vector-effect: non-scaling-stroke; stroke-width: 2; cursor: nwse-resize; }
#sd-picture-editor aside { width: 210px; flex: none; overflow: auto; padding: 4px 10px 10px; border-left: 1px solid var(--vscode-panel-border, #555); }
#sd-picture-editor aside h4 { margin: 10px 0 6px; font: 600 11px var(--vscode-font-family, sans-serif); text-transform: uppercase; opacity: .7; }
#sd-picture-editor aside label { display: flex; align-items: center; gap: 8px; margin: 6px 0; white-space: nowrap; }
#sd-picture-editor aside input[type=range] { flex: 1; min-width: 0; }
#sd-picture-editor .sd-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
#sd-picture-editor .sd-swatch { width: 20px; height: 20px; padding: 0; border: 1px solid #888; border-radius: 50%; }
#sd-picture-editor .sd-swatch:hover:not(:disabled) { filter: brightness(1.2); }
#sd-picture-editor .sd-swatch.sd-none { background: linear-gradient(135deg, #fff 45%, #e03131 45% 55%, #fff 55%); }
#sd-picture-editor .sd-swatch[aria-pressed=true] { outline: 2px solid var(--vscode-focusBorder, #007acc); outline-offset: 2px; }
#sd-picture-editor input[type=color] { width: 28px; height: 22px; padding: 0; border: 0; background: none; }
@media (max-width: 600px) { #sd-picture-editor aside { width: 160px; } }
</style>
<div id="sd-picture-editor" role="dialog" aria-modal="true" aria-label="Drawing editor" hidden>
  <header>
    <strong>Drawing</strong>
    ${command('undo', '↶ Undo', 'Undo (Ctrl+Z)')}${command('redo', '↷ Redo', 'Redo (Ctrl+Shift+Z)')}
    ${command('group', 'Group', 'Group selection (Ctrl+G)')}${command('ungroup', 'Ungroup', 'Ungroup (Ctrl+Shift+G)')}
    ${command('duplicate', 'Duplicate', 'Duplicate selection (Ctrl+D)')}${command('front', 'To front', 'Bring to front')}${command('back', 'To back', 'Send to back')}
    ${command('delete', 'Delete', 'Delete selection (Delete)')}
    <span class="sd-spacer"></span>
    ${command('source-button', 'Show source', 'Show or hide the DSL source')}${command('cancel', 'Discard', 'Discard changes and close')}
    <button type="button" class="sd-primary" data-command="save" title="Save to the presentation (Ctrl+S)">Save drawing</button>
  </header>
  <main>
    <nav aria-label="Tools">${tools}</nav>
    <div class="sd-stage"><svg id="sd-picture-canvas" xmlns="http://www.w3.org/2000/svg" tabindex="0" aria-label="Drawing canvas"></svg></div>
    <aside aria-label="Properties">
      <section id="sd-picture-text-section">
        <h4>Text</h4>
        <input id="sd-picture-text" type="text" aria-label="Text content" maxlength="2000">
        <label>Size <input id="sd-picture-font" type="number" min="1" max="500"></label>
      </section>
      <section id="sd-picture-fill-section">
        <h4>Fill</h4>
        <div class="sd-row">${swatches('fill')}</div>
        <label>Opacity <input id="sd-picture-fill-opacity" type="range" min="0" max="1" step="0.05"></label>
      </section>
      <section id="sd-picture-border-section">
        <h4>Border</h4>
        <div class="sd-row">${swatches('stroke')}</div>
        <label>Opacity <input id="sd-picture-stroke-opacity" type="range" min="0" max="1" step="0.05"></label>
        <label>Width <input id="sd-picture-stroke-width" type="number" min="0" max="100" step="0.5"></label>
        <div class="sd-row">
          <button type="button" data-line="solid">Solid</button><button type="button" data-line="dashed">Dashed</button><button type="button" data-line="dotted">Dotted</button>
        </div>
      </section>
      <section id="sd-picture-canvas-section">
        <h4>Canvas</h4>
        <label>Width <input id="sd-picture-width" type="number" min="1" max="10000"></label>
        <label>Height <input id="sd-picture-height" type="number" min="1" max="10000"></label>
        <h4>Alt text</h4>
        <input id="sd-picture-alt" type="text" aria-label="Alt text" maxlength="1000">
      </section>
    </aside>
  </main>
  <textarea id="sd-picture-source" aria-label="Drawing source" readonly hidden wrap="off" style="height: 30%; flex: none; font-family: monospace"></textarea>
  <footer><span id="sd-picture-status" role="status"></span></footer>
</div>`;

// Runs inside the preview bridge, sharing its VS Code API and slide navigation.
export const drawingEditorScript = `
    const pictureEditor = document.getElementById('sd-picture-editor');
    const pictureButton = document.getElementById('sd-insert-drawing');
    if (pictureEditor && pictureButton) {
        const sourceText = ${drawingSource.toString()};
        const el = name => document.getElementById('sd-picture-' + name);
        const canvas = el('canvas');
        const ns = 'http://www.w3.org/2000/svg';
        const hint = 'Drag to draw or select. Shift+click adds to the selection. Ctrl+Z undoes, Delete removes.';
        const toolKeys = { v: 'select', r: 'rectangle', o: 'ellipse', a: 'arrow', p: 'pen', t: 'text' };
        const baseStyle = { fill: 'none', fillOpacity: 1, stroke: '#000000', strokeOpacity: 1, strokeWidth: 3, strokeStyle: 'solid' };
        let shapeStyle = Object.assign({}, baseStyle);
        let textStyle = Object.assign({}, baseStyle, { fill: '#000000', stroke: 'none' });
        let textValue = 'Text', fontSize = 24;
        let session = null, selection = [], tool = 'select', action = null, history = [], future = [], pending = false, gesture = null;
        const clone = value => JSON.parse(JSON.stringify(value));
        const limit = (value, min, max) => Math.min(max, Math.max(min, value));
        const round = value => limit(Math.round(value * 10) / 10, -10000, 10000);
        const newId = prefix => prefix + Math.random().toString(36).slice(2, 6);
        const selected = () => selection.map(i => session.drawing.shapes[i]);
        function state() {
            const old = typeof vscode.getState === 'function' ? vscode.getState() || {} : {};
            if (typeof vscode.setState === 'function') vscode.setState(Object.assign({}, old, { picture: session }));
        }
        function commit() { state(); render(); }
        function record(before) {
            if (JSON.stringify(before) === JSON.stringify(session.drawing)) return;
            history.push(before);
            if (history.length > 100) history.shift();
            future = [];
        }
        function change(apply) {
            if (!session || pending || action) return;
            const before = clone(session.drawing);
            gesture = null; apply(); record(before); commit();
        }
        // Successive input events of one control form a single undo step.
        function edit(name, apply) {
            if (!session || pending || action) return;
            if (gesture !== name) { history.push(clone(session.drawing)); future = []; gesture = name; }
            apply(); commit();
        }
        function svg(tag, attrs, parent) {
            const node = document.createElementNS(ns, tag);
            for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
            parent.appendChild(node);
            return node;
        }
        function bounds(s) {
            if (s.type === 'rectangle' || s.type === 'ellipse') return { x: s.x, y: s.y, width: s.width, height: s.height };
            if (s.type === 'text') return { x: s.x, y: s.y - s.fontSize, width: Math.max(1, s.text.length * 0.55) * s.fontSize, height: s.fontSize * 1.25 };
            const points = s.type === 'pen' ? s.points : [s.from, s.to];
            const x = Math.min(...points.map(p => p.x)), y = Math.min(...points.map(p => p.y));
            return { x, y, width: Math.max(...points.map(p => p.x)) - x, height: Math.max(...points.map(p => p.y)) - y };
        }
        function union(boxes) {
            const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
            return { x, y, width: Math.max(...boxes.map(b => b.x + b.width)) - x, height: Math.max(...boxes.map(b => b.y + b.height)) - y };
        }
        function withGroup(indices) {
            const groups = new Set(indices.map(i => session.drawing.shapes[i].group).filter(Boolean));
            return session.drawing.shapes.map((s, i) => i).filter(i => indices.includes(i) || groups.has(session.drawing.shapes[i].group));
        }
        function drawShape(s, i) {
            const st = s.style;
            const attrs = { fill: s.type === 'arrow' || s.type === 'pen' ? 'none' : st.fill,
                'fill-opacity': st.fillOpacity, stroke: st.stroke, 'stroke-opacity': st.strokeOpacity,
                'stroke-width': st.strokeWidth, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
                'data-shape': i, 'pointer-events': 'all' };
            if (st.strokeStyle === 'dashed') attrs['stroke-dasharray'] = (st.strokeWidth * 4) + ' ' + (st.strokeWidth * 2);
            if (st.strokeStyle === 'dotted') attrs['stroke-dasharray'] = '0 ' + (st.strokeWidth * 2);
            if (s.type === 'rectangle') svg('rect', Object.assign(attrs, { x: s.x, y: s.y, width: s.width, height: s.height }), canvas);
            else if (s.type === 'ellipse') svg('ellipse', Object.assign(attrs, { cx: s.x + s.width / 2, cy: s.y + s.height / 2, rx: s.width / 2, ry: s.height / 2 }), canvas);
            else if (s.type === 'text') svg('text', Object.assign(attrs, { x: s.x, y: s.y, 'font-size': s.fontSize, 'font-family': 'sans-serif' }), canvas).textContent = s.text;
            else if (s.type === 'pen') svg('polyline', Object.assign(attrs, { points: s.points.map(p => p.x + ',' + p.y).join(' ') }), canvas);
            else {
                const a = Math.atan2(s.to.y - s.from.y, s.to.x - s.from.x), size = Math.max(12, st.strokeWidth * 4);
                const lx = s.to.x - size * Math.cos(a - 0.45), ly = s.to.y - size * Math.sin(a - 0.45);
                const rx = s.to.x - size * Math.cos(a + 0.45), ry = s.to.y - size * Math.sin(a + 0.45);
                svg('path', Object.assign(attrs, { d: 'M ' + s.from.x + ' ' + s.from.y + ' L ' + s.to.x + ' ' + s.to.y + ' M ' + lx + ' ' + ly + ' L ' + s.to.x + ' ' + s.to.y + ' L ' + rx + ' ' + ry }), canvas);
            }
        }
        function render() {
            if (!session) return;
            const d = session.drawing;
            canvas.setAttribute('viewBox', '0 0 ' + d.width + ' ' + d.height);
            canvas.setAttribute('width', d.width); canvas.setAttribute('height', d.height);
            canvas.style.width = 'min(100%, ' + Math.max(d.width, 800) + 'px)';
            canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
            canvas.replaceChildren();
            d.shapes.forEach(drawShape);
            const unit = d.width / (canvas.getBoundingClientRect().width || d.width);
            const outline = b => svg('rect', { x: b.x - 4 * unit, y: b.y - 4 * unit, width: b.width + 8 * unit, height: b.height + 8 * unit, class: 'sd-picture-outline' }, canvas);
            const handle = (name, x, y) => svg('circle', { cx: x, cy: y, r: 6 * unit, class: 'sd-picture-handle', 'data-handle': name }, canvas);
            const shapes = selected();
            if (shapes.length === 1 && shapes[0].type === 'arrow') {
                handle('from', shapes[0].from.x, shapes[0].from.y); handle('to', shapes[0].to.x, shapes[0].to.y);
            } else if (shapes.length) {
                if (shapes.length > 1) shapes.forEach(s => outline(bounds(s)));
                const box = union(shapes.map(bounds));
                outline(box); handle('resize', box.x + box.width, box.y + box.height);
            }
            if (action && action.kind === 'marquee') svg('rect', Object.assign(union([action.start, action.end].map(p => ({ x: p.x, y: p.y, width: 0, height: 0 }))), { class: 'sd-picture-outline' }), canvas);
            sync(shapes);
        }
        function setValue(name, value) {
            const node = el(name);
            if (document.activeElement !== node) node.value = value;
        }
        function sync(shapes) {
            const d = session.drawing;
            const types = shapes.length ? shapes.map(s => s.type) : tool === 'select' ? [] : [tool];
            const style = shapes.length ? shapes[0].style : tool === 'text' ? textStyle : shapeStyle;
            const text = shapes.find(s => s.type === 'text');
            el('text-section').hidden = !types.includes('text');
            el('fill-section').hidden = !types.some(type => type !== 'arrow' && type !== 'pen');
            el('border-section').hidden = !types.length;
            el('canvas-section').hidden = types.length > 0;
            setValue('text', text ? text.text : textValue);
            setValue('font', text ? text.fontSize : fontSize);
            for (const key of ['fill', 'stroke']) if (style[key] !== 'none') setValue(key, style[key]);
            setValue('fill-opacity', style.fillOpacity); setValue('stroke-opacity', style.strokeOpacity);
            setValue('stroke-width', style.strokeWidth);
            setValue('width', d.width); setValue('height', d.height); setValue('alt', d.alt);
            pictureEditor.querySelectorAll('[data-color]').forEach(node => node.setAttribute('aria-pressed', String(style[node.dataset.key] === node.dataset.color)));
            pictureEditor.querySelectorAll('[data-line]').forEach(node => node.setAttribute('aria-pressed', String(style.strokeStyle === node.dataset.line)));
            pictureEditor.querySelectorAll('[data-tool]').forEach(node => node.setAttribute('aria-pressed', String(tool === node.dataset.tool)));
            el('undo').disabled = !history.length; el('redo').disabled = !future.length;
            for (const name of ['delete', 'duplicate', 'front', 'back']) el(name).disabled = !shapes.length;
            el('group').disabled = shapes.length < 2 || shapes.every(s => s.group && s.group === shapes[0].group);
            el('ungroup').disabled = !shapes.some(s => s.group);
            if (!el('source').hidden) el('source').value = sourceText(d, '\\n');
        }
        function setStyle(key, value) {
            for (const style of selection.length ? selected().map(s => s.style) : [tool === 'text' ? textStyle : shapeStyle]) style[key] = value;
            // New shapes keep the last chosen look.
            if (selection.length) {
                if (selected().some(s => s.type === 'text')) textStyle[key] = value;
                if (selected().some(s => s.type !== 'text')) shapeStyle[key] = value;
            }
        }
        function setTool(name) {
            tool = name; gesture = null;
            if (name !== 'select') selection = [];
            render();
        }
        function transform(target, original, map, sx, sy) {
            if (target.type === 'arrow') { target.from = map(original.from); target.to = map(original.to); }
            else if (target.type === 'pen') target.points = original.points.map(map);
            else {
                Object.assign(target, map({ x: original.x, y: original.y }));
                if (target.type === 'text') target.fontSize = limit(round(original.fontSize * sy), 1, 500);
                else { target.width = limit(round(original.width * sx), 0.1, 10000); target.height = limit(round(original.height * sy), 0.1, 10000); }
            }
        }
        function move(dx, dy) {
            selected().forEach(s => transform(s, clone(s), p => ({ x: round(p.x + dx), y: round(p.y + dy) }), 1, 1));
        }
        function restore(from, to) {
            if (!session || pending || action || !from.length) return;
            to.push(session.drawing); session.drawing = from.pop(); selection = []; gesture = null; commit();
        }
        function reorder(front) {
            change(() => {
                const moved = selected(), others = session.drawing.shapes.filter((s, i) => !selection.includes(i));
                session.drawing.shapes = front ? others.concat(moved) : moved.concat(others);
                selection = moved.map(s => session.drawing.shapes.indexOf(s));
            });
        }
        const commands = {
            undo: () => restore(history, future),
            redo: () => restore(future, history),
            delete: () => change(() => {
                session.drawing.shapes = session.drawing.shapes.filter((s, i) => !selection.includes(i)); selection = [];
            }),
            duplicate: () => change(() => {
                if (!selection.length || session.drawing.shapes.length + selection.length > 500) return;
                const groups = new Map();
                const copies = selected().map(original => {
                    const copy = clone(original);
                    copy.id = newId('s');
                    if (copy.group) { if (!groups.has(copy.group)) groups.set(copy.group, newId('g')); copy.group = groups.get(copy.group); }
                    return copy;
                });
                const start = session.drawing.shapes.length;
                session.drawing.shapes.push(...copies); selection = copies.map((s, i) => start + i);
                move(12, 12);
            }),
            group: () => change(() => {
                if (selection.length < 2) return;
                const group = newId('g');
                selected().forEach(s => { s.group = group; });
            }),
            ungroup: () => change(() => selected().forEach(s => { delete s.group; })),
            front: () => reorder(true),
            back: () => reorder(false),
            'source-button': () => {
                const source = el('source');
                source.hidden = !source.hidden;
                el('source-button').textContent = source.hidden ? 'Show source' : 'Hide source';
                el('source-button').setAttribute('aria-pressed', String(!source.hidden));
                render();
            },
            cancel: () => { session = null; state(); pictureEditor.hidden = true; },
            save: () => {
                if (!session || pending || action) return;
                pending = true;
                vscode.postMessage({ type: 'saveDrawing', drawing: session.drawing, id: session.id, slide: session.slide, version: session.version, revision: previewRevision });
            }
        };
        function coords(event) {
            const rect = canvas.getBoundingClientRect();
            return { x: round((event.clientX - rect.left) * session.drawing.width / rect.width),
                y: round((event.clientY - rect.top) * session.drawing.height / rect.height) };
        }
        function open(s) {
            session = s; selection = []; tool = 'select'; action = null; gesture = null; history = []; future = []; pending = false;
            // Matches the data-id the generator derives for shapes without an id, so later copies keep pairing.
            s.drawing.shapes.forEach((shape, i) => { if (!shape.id) shape.id = shape.type + '-' + (i + 1); });
            el('status').textContent = hint;
            pictureEditor.hidden = false; state(); render(); canvas.focus();
        }
        function canOpen() {
            if (strokes.length || drawing || saving) {
                vscode.postMessage({ type: 'layoutError', text: 'Save or clear your annotation drafts before editing a drawing.' });
                return false;
            }
            return true;
        }
        pictureButton.addEventListener('click', () => {
            if (!canOpen()) return;
            const slide = currentIndex();
            if (slide === null) return;
            vscode.postMessage({ type: 'openDrawing', id: null, slide, revision: previewRevision });
        });
        document.addEventListener('dblclick', event => {
            const target = event.target instanceof Element ? event.target.closest('[data-sd-drawing]') : null;
            if (!target || layoutMode) return;
            event.stopImmediatePropagation();
            if (!canOpen()) return;
            const slide = currentIndex();
            if (slide === null) return;
            vscode.postMessage({ type: 'openDrawing', id: Number(target.dataset.sdDrawing), slide, revision: previewRevision });
        }, true);
        window.addEventListener('message', event => {
            const m = event.data;
            if (m.type === 'drawingOpened') open({ drawing: m.drawing, id: m.id, slide: m.slide, version: m.version });
            else if (m.type === 'drawingSaved') { session = null; state(); pictureEditor.hidden = true; pending = false; }
            else if (m.type === 'drawingSaveFailed') pending = false;
        });
        const saved = typeof vscode.getState === 'function' ? vscode.getState() : null;
        if (saved && saved.picture) open(saved.picture);
        pictureEditor.addEventListener('click', event => {
            const button = event.target.closest('button');
            if (!button || !session) return;
            const data = button.dataset;
            if (data.command) commands[data.command]();
            else if (data.tool) setTool(data.tool);
            else if (data.color) change(() => setStyle(data.key, data.color));
            else if (data.line) change(() => setStyle('strokeStyle', data.line));
        });
        const inputs = {
            fill: value => setStyle('fill', value), stroke: value => setStyle('stroke', value),
            'fill-opacity': value => setStyle('fillOpacity', Number(value)), 'stroke-opacity': value => setStyle('strokeOpacity', Number(value)),
            'stroke-width': value => setStyle('strokeWidth', limit(Number(value), 0, 100)),
            text: value => { textValue = value; selected().forEach(s => { if (s.type === 'text') s.text = value; }); },
            font: value => {
                if (!(Number(value) >= 1)) return;
                fontSize = Math.min(Number(value), 500); selected().forEach(s => { if (s.type === 'text') s.fontSize = fontSize; });
            },
            width: value => { if (Number(value) >= 1) session.drawing.width = Math.min(Number(value), 10000); },
            height: value => { if (Number(value) >= 1) session.drawing.height = Math.min(Number(value), 10000); },
            alt: value => { session.drawing.alt = value; }
        };
        for (const [name, apply] of Object.entries(inputs)) {
            el(name).addEventListener('input', () => edit(name, () => apply(el(name).value)));
            el(name).addEventListener('change', () => { gesture = null; });
            el(name).addEventListener('blur', () => { gesture = null; render(); });
        }
        canvas.addEventListener('pointerdown', event => {
            if (!session || event.button !== 0 || pending) return;
            event.preventDefault(); event.stopPropagation();
            // Keyboard shortcuts must act on the canvas, not on a previously focused field.
            canvas.focus({ preventScroll: true });
            gesture = null;
            const p = coords(event), hit = event.target.getAttribute('data-shape'), handle = event.target.getAttribute('data-handle');
            const before = clone(session.drawing);
            const begin = kind => { action = { kind, start: p, end: p, before, originals: clone(selected()), box: selection.length ? union(selected().map(bounds)) : null }; };
            if (tool === 'select') {
                if (handle) begin(handle);
                else if (hit !== null) {
                    const group = withGroup([Number(hit)]);
                    if (event.shiftKey) {
                        selection = selection.includes(Number(hit)) ? selection.filter(i => !group.includes(i)) : Array.from(new Set(selection.concat(group)));
                    } else if (!selection.includes(Number(hit))) selection = group;
                    if (selection.includes(Number(hit))) begin('move');
                } else {
                    if (!event.shiftKey) selection = [];
                    begin('marquee'); action.base = selection.slice();
                }
            } else {
                if (session.drawing.shapes.length >= 500) { el('status').textContent = 'A drawing can contain at most 500 shapes.'; return; }
                const id = newId('s');
                let shape;
                if (tool === 'text') shape = { type: 'text', id, x: p.x, y: p.y, text: textValue, fontSize, style: clone(textStyle) };
                else if (tool === 'pen') shape = { type: 'pen', id, points: [p, p], style: clone(shapeStyle) };
                else if (tool === 'arrow') shape = { type: 'arrow', id, from: p, to: p, style: clone(shapeStyle) };
                else shape = { type: tool, id, x: p.x, y: p.y, width: 0.1, height: 0.1, style: clone(shapeStyle) };
                session.drawing.shapes.push(shape); selection = [session.drawing.shapes.length - 1];
                if (tool === 'text') {
                    tool = 'select'; record(before); commit();
                    el('text').focus(); el('text').select();
                    return;
                }
                begin('draw');
            }
            if (action) canvas.setPointerCapture(event.pointerId);
            commit();
        });
        canvas.addEventListener('pointermove', event => {
            if (!action || !session) return;
            event.preventDefault(); event.stopPropagation();
            const p = coords(event), start = action.start, dx = p.x - start.x, dy = p.y - start.y;
            const s = session.drawing.shapes[selection[0]];
            action.end = p;
            if (action.kind === 'draw') {
                if (s.type === 'pen') { if (s.points.length < 2000) s.points.push(p); }
                else if (s.type === 'arrow') s.to = p;
                else { s.x = Math.min(p.x, start.x); s.y = Math.min(p.y, start.y); s.width = Math.max(0.1, round(Math.abs(dx))); s.height = Math.max(0.1, round(Math.abs(dy))); }
            } else if (action.kind === 'from' || action.kind === 'to') s[action.kind] = p;
            else if (action.kind === 'move') {
                selected().forEach((target, i) => transform(target, action.originals[i], q => ({ x: round(q.x + dx), y: round(q.y + dy) }), 1, 1));
            } else if (action.kind === 'resize') {
                const box = action.box;
                let sx = box.width ? Math.max(0.01, (box.width + dx) / box.width) : 1;
                let sy = box.height ? Math.max(0.01, (box.height + dy) / box.height) : 1;
                if (event.shiftKey) sy = sx;
                selected().forEach((target, i) => transform(target, action.originals[i], q => ({ x: round(box.x + (q.x - box.x) * sx), y: round(box.y + (q.y - box.y) * sy) }), sx, sy));
            } else {
                const area = union([start, p].map(q => ({ x: q.x, y: q.y, width: 0, height: 0 })));
                const inside = session.drawing.shapes.map((shape, i) => i).filter(i => {
                    const b = bounds(session.drawing.shapes[i]);
                    return b.x >= area.x && b.y >= area.y && b.x + b.width <= area.x + area.width && b.y + b.height <= area.y + area.height;
                });
                selection = Array.from(new Set(action.base.concat(withGroup(inside))));
            }
            commit();
        });
        canvas.addEventListener('pointerup', () => {
            if (!action || !session) return;
            const done = action;
            action = null;
            if (done.kind === 'draw') {
                // A click without dragging still produces a usable shape.
                const s = session.drawing.shapes[selection[0]];
                if ((s.type === 'rectangle' || s.type === 'ellipse') && s.width < 3 && s.height < 3) { s.width = 100; s.height = 60; }
                if (s.type === 'arrow' && Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y) < 3) s.to = { x: round(s.from.x + 80), y: s.from.y };
                if (s.type !== 'pen') tool = 'select';
                else selection = [];
            }
            record(done.before); commit();
        });
        canvas.addEventListener('pointercancel', () => {
            if (!action) return;
            session.drawing = action.before; selection = []; action = null; commit();
        });
        canvas.addEventListener('dblclick', () => {
            if (selection.length === 1 && selected()[0].type === 'text') { el('text').focus(); el('text').select(); }
        });
        // Capture at window level so reveal.js navigation and VS Code undo never see editor keys.
        window.addEventListener('keydown', event => {
            if (!session || pictureEditor.hidden) return;
            const target = event.target, modifier = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
            const typing = target && (target.tagName === 'TEXTAREA' || (target.tagName === 'INPUT' && (target.type === 'text' || target.type === 'number')));
            if (typing && !(modifier && key === 's')) {
                if (!modifier) {
                    event.stopPropagation();
                    if (key === 'escape' || (key === 'enter' && target.tagName === 'INPUT')) target.blur();
                }
                return;
            }
            const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
            if (target && target.type === 'range' && arrows[key]) { event.stopPropagation(); return; }
            let run = null;
            if (modifier) {
                if (key === 'z') run = event.shiftKey ? commands.redo : commands.undo;
                else if (key === 'y') run = commands.redo;
                else if (key === 's') run = commands.save;
                else if (key === 'd') run = commands.duplicate;
                else if (key === 'g') run = event.shiftKey ? commands.ungroup : commands.group;
                else if (key === 'a') run = () => { tool = 'select'; selection = session.drawing.shapes.map((s, i) => i); render(); };
                if (!run) return;
            } else {
                if (key === 'delete' || key === 'backspace') run = commands.delete;
                else if (key === 'escape') run = () => { selection = []; setTool('select'); };
                else if (arrows[key]) run = () => change(() => { const step = event.shiftKey ? 10 : 1; move(arrows[key][0] * step, arrows[key][1] * step); });
                else if (toolKeys[key]) run = () => setTool(toolKeys[key]);
            }
            event.stopPropagation();
            if (run) { event.preventDefault(); run(); }
        }, true);
    }
`;
