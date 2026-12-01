import { test } from 'node:test';
import assert from 'node:assert/strict';
import opentype from 'opentype.js';
import { buildFont, toOtf, toTtf, strokeOutline as strokeOutlinePoints, glyphRings, textToSvg, wrapText } from '../src/lib/font.js';

const line = (x0, y0, x1, y1) => ({
  size: 60,
  pen: false,
  points: Array.from({ length: 20 }, (_, i) => [x0 + ((x1 - x0) * i) / 19, y0 + ((y1 - y0) * i) / 19, 0.5]),
});

const glyphs = {
  A: { strokes: [line(100, 750, 300, 100), line(300, 100, 500, 750), line(180, 500, 420, 500)] },
  o: { strokes: [line(100, 500, 300, 700)] },
  b: { strokes: [] },
};

test('builds a valid OTF with only drawn glyphs', () => {
  const font = opentype.parse(toOtf(buildFont('Test Hand', glyphs)));
  assert.equal(font.getEnglishName('fontFamily'), 'Test Hand');
  assert.ok(font.charToGlyph('A').path.commands.length > 0);
  assert.equal(font.charToGlyph('b').index, 0, 'empty letters fall back to .notdef');
  assert.ok(font.charToGlyph('A').advanceWidth > 400);
  assert.ok(!/\s/.test(font.getEnglishName('postScriptName')), 'PostScript name has no spaces');
});

test('converts to a valid TrueType font', async () => {
  const ttf = await toTtf(buildFont('Test Hand', glyphs));
  const font = opentype.parse(ttf);
  assert.equal(font.outlinesFormat, 'truetype');
  assert.ok(font.charToGlyph('A').path.commands.length > 0);
});

// Winding number of a point against a glyph's contours (curves flattened into short lines).
function winding(glyph, [px, py]) {
  let w = 0;
  let start = null;
  let prev = null;
  const edge = (a, b) => {
    if (a[1] <= py && b[1] > py && (b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1]) > 0) w++;
    else if (a[1] > py && b[1] <= py && (b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1]) < 0) w--;
  };
  for (const c of glyph.path.commands) {
    if (c.type === 'M') { start = prev = [c.x, c.y]; }
    else if (c.type === 'Z') { edge(prev, start); prev = start; }
    else {
      // Sample the curve so the check follows the real outline, not just its end points.
      const steps = c.type === 'L' ? 1 : 8;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const u = 1 - t;
        let p;
        if (c.type === 'C') {
          p = [
            u * u * u * prev[0] + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
            u * u * u * prev[1] + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y,
          ];
        } else if (c.type === 'Q') {
          p = [u * u * prev[0] + 2 * u * t * c.x1 + t * t * c.x, u * u * prev[1] + 2 * u * t * c.y1 + t * t * c.y];
        } else {
          p = [c.x, c.y];
        }
        edge(prev, p);
        prev = p;
      }
    }
  }
  return w;
}

// Winding number of a point against plain polygons.
function ringWinding(rings, [px, py]) {
  let w = 0;
  for (const r of rings) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i];
      const b = r[(i + 1) % r.length];
      const c = (b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1]);
      if (a[1] <= py && b[1] > py && c > 0) w++;
      else if (a[1] > py && b[1] <= py && c < 0) w--;
    }
  }
  return w;
}

// Small deterministic random generator so failures are reproducible.
function rng(seed) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

test('every point under the pen is ink, also where strokes overlap', () => {
  const rand = rng(42);
  for (let round = 0; round < 40; round++) {
    const strokes = [];
    for (let s = 0; s < 4; s++) {
      // Wobbly strokes with sudden turns and uneven speed, like real hand drawing.
      let x = 150 + rand() * 600;
      let y = 150 + rand() * 500;
      let angle = rand() * Math.PI * 2;
      const points = [];
      const n = 3 + Math.floor(rand() * 25);
      for (let i = 0; i < n; i++) {
        points.push([x, y, 0.5]);
        angle += (rand() - 0.5) * (i < 3 ? 3 : 1);
        const step = 5 + rand() * 40;
        x = Math.min(950, Math.max(50, x + Math.cos(angle) * step));
        y = Math.min(950, Math.max(50, y + Math.sin(angle) * step));
      }
      strokes.push({ size: 40 + rand() * 80, pen: false, points });
    }
    const glyph = opentype.parse(toOtf(buildFont('Test', { A: { strokes } }))).charToGlyph('A');
    // What the drawing pad shows: each stroke outline filled on its own (nonzero rule).
    const outlines = strokes.map((st) => strokeOutlinePoints(st));
    const shown = (p) => outlines.some((o) => ringWinding([o], p) !== 0);
    // The horizontal shift the font applies to every letter.
    let minX = Infinity;
    for (const r of glyphRings(strokes)) for (const [x] of r) minX = Math.min(minX, x);
    const shift = 40 - minX; // the font starts every letter at a 40-unit side bearing
    for (let gx = 0; gx <= 1000; gx += 10) {
      for (let gy = 0; gy <= 1000; gy += 10) {
        // Only points clearly inside the ink, so curve smoothing at the edges does not matter.
        const deep = [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([dx, dy]) => shown([gx + dx, gy + dy]));
        if (!deep) continue;
        assert.notEqual(winding(glyph, [gx + shift, 750 - gy]), 0, `round ${round}: ${gx},${gy} is drawn but missing from the font`);
      }
    }
  }
});

test('exports text as a standalone SVG with real outlines', () => {
  const font = buildFont('Test Hand', glyphs);
  const svg = textToSvg(font, 'Ao\nA', { size: 100, color: '#123456' });
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  assert.match(svg, /fill="#123456"/);
  assert.equal((svg.match(/<path /g) || []).length, 2, 'one path per line');
  assert.ok(!/NaN/.test(svg));
});

test('wraps long text by width and keeps newlines', () => {
  const font = buildFont('Test Hand', glyphs);
  const w = font.getAdvanceWidth('A A', 100, { kerning: false });
  assert.deepEqual(wrapText(font, 'A A A A', 100, w + 1), ['A A', 'A A']);
  assert.deepEqual(wrapText(font, 'A\n\nA', 100, 9999), ['A', '', 'A']);
});

test('straightening pulls a wobbly line onto a straight one', async () => {
  const { straightenPoints } = await import('../src/lib/font.js');
  const wobbly = Array.from({ length: 40 }, (_, i) => [100 + i * 20, 500 + (i % 2 ? 12 : -12), 0.5]);
  const straight = straightenPoints(wobbly, 1);
  assert.ok(straight.every(([, y]) => Math.abs(y - 500) <= 13), 'stays on the line between the end points');
  // Every point lies on the line from the first to the last point.
  const [[x0, y0], [x1, y1]] = [straight[0], straight[straight.length - 1]];
  assert.ok(straight.every(([x, y]) => Math.abs(y - (y0 + ((y1 - y0) * (x - x0)) / (x1 - x0))) < 0.5), 'no wobble left');
  assert.deepEqual(straightenPoints(wobbly, 0), wobbly, 'strength 0 leaves the stroke alone');
  const corner = [...Array.from({ length: 20 }, (_, i) => [100, 100 + i * 20, 0.5]), ...Array.from({ length: 20 }, (_, i) => [100 + i * 20, 500, 0.5])];
  assert.ok(straightenPoints(corner, 1).some(([x, y]) => x === 100 && y >= 480), 'a real corner is kept');
});

test('Light and Bold variants are thinner and thicker, with the right weight class', () => {
  const area = (font) => {
    const b = font.charToGlyph('o').getBoundingBox();
    return (b.x2 - b.x1) * (b.y2 - b.y1);
  };
  const make = (variant, weight) => opentype.parse(toOtf(buildFont('Test Hand', glyphs, { variant, style: { taper: true, straighten: 0, weight } })));
  const light = make('Light', 0.6);
  const regular = make('Regular', 1);
  const bold = make('Bold', 1.6);
  assert.equal(light.tables.os2.usWeightClass, 300);
  assert.equal(bold.tables.os2.usWeightClass, 700);
  assert.equal(bold.getEnglishName('fontSubfamily'), 'Bold');
  assert.ok(area(light) < area(regular) && area(regular) < area(bold));
});

test('taper off gives an even stroke width', () => {
  const s = { size: 60, pen: false, points: Array.from({ length: 30 }, (_, i) => [100 + i * 25, 500 - (i * i) % 7, 0.5]) };
  const widthAt = (outline) => {
    const ys = outline.filter(([x]) => Math.abs(x - 450) < 15).map(([, y]) => y);
    return Math.max(...ys) - Math.min(...ys);
  };
  const even = strokeOutlinePoints(s, { taper: false, straighten: 0, weight: 1 });
  assert.ok(Math.abs(widthAt(even) - 60) < 8, `even width close to pen size, got ${widthAt(even)}`);
});

test('the family zip has Light, Regular and Bold as TTF and OTF, plus a working variable font', async () => {
  const { buildFamilyZip } = await import('../src/lib/family.js');
  const { unzipSync } = await import('fflate');
  const { zip, files } = await buildFamilyZip('Test Hand', glyphs, { taper: true, straighten: 0, light: 0.5, bold: 2 });
  assert.deepEqual(files.sort(), ['Test-Hand-Bold.otf', 'Test-Hand-Bold.ttf', 'Test-Hand-Light.otf', 'Test-Hand-Light.ttf', 'Test-Hand-Regular.otf', 'Test-Hand-Regular.ttf', 'Test-Hand-Variable.ttf']);
  const out = unzipSync(zip);
  const vf = out['Test-Hand/Test-Hand-Variable.ttf'];
  const font = opentype.parse(vf.buffer.slice(vf.byteOffset, vf.byteOffset + vf.byteLength));
  assert.ok(font.tables.fvar, 'has an fvar table');
  assert.equal(font.tables.fvar.axes[0].tag, 'wght');
  assert.deepEqual([font.tables.fvar.axes[0].minValue, font.tables.fvar.axes[0].defaultValue, font.tables.fvar.axes[0].maxValue], [300, 400, 700]);
  assert.ok(font.tables.gvar, 'has a gvar table');
  assert.ok(font.charToGlyph('A').path.commands.length > 0);
  const bold = opentype.parse(out['Test-Hand/Test-Hand-Bold.ttf'].slice().buffer);
  assert.equal(bold.tables.os2.usWeightClass, 700);
});

test('letters from a photo (ink outlines) go into every font of the family, also next to drawn strokes', async () => {
  const { buildFamilyZip } = await import('../src/lib/family.js');
  const { unzipSync } = await import('fflate');
  const square = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
  // A ring with a hole: outer square and an inner square, as polygon-clipping gives it.
  const ink = [[square(200, 300, 600, 750), square(300, 400, 500, 650)]];
  const mixed = { ...glyphs, O: { strokes: [], ink }, Q: { strokes: [line(450, 600, 650, 800)], ink } };
  const { zip } = await buildFamilyZip('Scan Hand', mixed, { taper: true, straighten: 0, light: 0.5, bold: 2 });
  const out = unzipSync(zip);
  for (const name of ['Regular.otf', 'Regular.ttf', 'Bold.ttf', 'Variable.ttf']) {
    const f = out[`Scan-Hand/Scan-Hand-${name}`];
    const font = opentype.parse(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
    const O = font.charToGlyph('O');
    assert.ok(O.index > 0 && O.path.commands.length > 0, `O in ${name}`);
    // Bold and Light move the outline, so look from the middle of the letter and just inside its left edge.
    const box = O.getBoundingBox();
    assert.equal(winding(O, [(box.x1 + box.x2) / 2, 225]), 0, `the hole of O stays open in ${name}`);
    assert.notEqual(winding(O, [box.x1 + 20, 225]), 0, `the ring of O is ink in ${name}`);
    assert.ok(font.charToGlyph('Q').index > 0, `Q in ${name}`);
  }
});
