const assert = require('assert');
const { CompilerService } = require('../out/services/compiler-service');
const { drawingHtml, parseDrawing, serializeDrawing, validateDrawing } = require('../out/generator/drawing');

async function main() {
    const style = { fill: '#ff0000', fillOpacity: 0.35, stroke: '#112233', strokeOpacity: 0.6, strokeWidth: 3, strokeStyle: 'dashed' };
    // Arrows and pen strokes have no fill, so none is saved for them.
    const lineStyle = { ...style, fill: 'none', fillOpacity: 1 };
    const drawing = {
        width: 600, height: 300, alt: 'Architecture & flow',
        shapes: [
            { type: 'rectangle', x: 10, y: 20, width: 100, height: 60, style },
            { type: 'ellipse', x: 200, y: 10, width: 80, height: 50, style: { ...style, fill: 'none', strokeStyle: 'dotted' } },
            { type: 'arrow', from: { x: 110, y: 50 }, to: { x: 200, y: 35 }, style: lineStyle },
            { type: 'pen', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }], style: lineStyle },
            { type: 'text', x: 15, y: 45, text: '<Client & server>', fontSize: 20, style }
        ]
    };
    const block = serializeDrawing(drawing, '\r\n');
    assert.deepStrictEqual(parseDrawing(block), drawing);
    const html = drawingHtml(drawing);
    assert.match(html, /fill: #ff0000; fill-opacity: 0.35; stroke: #112233; stroke-opacity: 0.6/);
    assert.match(html, /stroke-dasharray: 12 6/);
    assert.match(html, /stroke-dasharray: 0 6/);
    assert.match(html, /&lt;Client &amp; server&gt;/);

    // Defaults are omitted from the source and restored when parsing.
    const terse = ':::drawing\n{\n  "width": 600,\n  "height": 300,\n  "shapes": [\n' +
        '    { "type": "rectangle", "id": "box", "group": "g1", "x": 1, "y": 2, "width": 30, "height": 20 },\n' +
        '    { "type": "text", "x": 5, "y": 40, "text": "Hi" }\n  ]\n}\n::: end';
    const parsed = parseDrawing(terse);
    assert.strictEqual(parsed.shapes[0].style.stroke, '#000000');
    assert.deepStrictEqual([parsed.shapes[1].fontSize, parsed.shapes[1].style.fill, parsed.shapes[1].style.stroke], [24, '#000000', 'none']);
    assert.strictEqual(serializeDrawing(parsed), terse);
    // Shapes are paired across auto-animate slides through their data-id.
    assert.match(drawingHtml(parsed), /data-id="sd-shape-box"[\s\S]*data-id="sd-shape-text-2"/);
    assert.ok(!validateDrawing({ ...parsed, shapes: [{ ...parsed.shapes[0], id: 'a"b' }] }));
    assert.ok(!validateDrawing({ ...drawing, shapes: [{ ...drawing.shapes[0], style: { ...style, stroke: 'red" onload="bad' } }] }));
    assert.ok(!validateDrawing({ ...drawing, shapes: [{ ...drawing.shapes[0], style: { ...style, fillOpacity: 2 } }] }));
    assert.ok(!validateDrawing({ ...drawing, width: Infinity }));
    assert.ok(!validateDrawing({ ...drawing, shapes: [{ ...drawing.shapes[4], text: 'Bad\u0000text' }] }));
    assert.throws(() => parseDrawing(':::drawing\n{"width": 1}\n::: end'), /Invalid drawing/);

    const source = `# One\n${block}\n===\n::: {animate: "fade-in"}\n${block}\n::: end`;
    const compiler = new CompilerService();
    const result = await compiler.compile(source, undefined, undefined, { previewImagePositions: true });
    assert.ifError(result.error);
    assert.strictEqual(result.slideCount, 2);
    assert.strictEqual(result.drawingMappings.length, 2);
    assert.strictEqual(source.slice(result.drawingMappings[0].start, result.drawingMappings[0].end), block);
    assert.match(result.html, /data-sd-drawing="6"/);
    assert.ok(result.html.includes(html.slice(html.indexOf('<div class="sd-shape"'))));
    assert.match(result.html, /autoAnimateStyles: \[[\s\S]*'fill'/);
    const standalone = await compiler.compile(block);
    assert.ifError(standalone.error);
    assert.ok(!standalone.html.includes('data-sd-drawing='));
    const bad = await compiler.compile(':::drawing\n{"width":1}\n::: end');
    assert.match(bad.error, /Invalid drawing/);
    console.log('Drawing tests passed');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
