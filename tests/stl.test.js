import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFont } from '../src/lib/font.js';
import { textToStl, textRings, extrude, STL_DEFAULTS } from '../src/lib/stl.js';

const line = (x0, y0, x1, y1, size = 60) => ({
  size,
  pen: false,
  points: Array.from({ length: 20 }, (_, i) => [x0 + ((x1 - x0) * i) / 19, y0 + ((y1 - y0) * i) / 19, 0.5]),
});
const circle = (cx, cy, r) => ({
  size: 70,
  pen: false,
  points: Array.from({ length: 41 }, (_, i) => [cx + r * Math.cos((i / 40) * 2 * Math.PI), cy + r * Math.sin((i / 40) * 2 * Math.PI), 0.5]),
});

const glyphs = {
  A: { strokes: [line(100, 750, 300, 100), line(300, 100, 500, 750), line(180, 500, 420, 500)] },
  o: { strokes: [circle(250, 600, 140)] },
  i: { strokes: [line(150, 450, 150, 750), line(150, 300, 152, 302)] },
  // A wide stroke: with negative spacing it overlaps its neighbour.
  W: { strokes: [line(0, 750, 700, 100, 120)] },
};
const font = buildFont('Test Hand', glyphs);

function parseStl(buf) {
  const view = new DataView(buf);
  const n = view.getUint32(80, true);
  assert.equal(buf.byteLength, 84 + n * 50);
  const tris = [];
  for (let k = 0, o = 84; k < n; k++, o += 50) {
    const v = [];
    for (let j = 0; j < 4; j++) v.push([0, 1, 2].map((q) => view.getFloat32(o + j * 12 + q * 4, true)));
    tris.push(v);
  }
  return tris;
}

// Closed and consistently oriented: every directed edge occurs once, and its reverse once.
function assertWatertight(tris) {
  const edges = new Map();
  for (const t of tris) {
    for (let k = 0; k < 3; k++) {
      const key = `${t[k]}|${t[(k + 1) % 3]}`;
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  for (const [key, n] of edges) {
    assert.equal(n, 1, `edge used ${n} times: ${key}`);
    const [a, b] = key.split('|');
    assert.ok(edges.has(`${b}|${a}`), `open edge ${key}`);
  }
}

function volume(tris) {
  let v = 0;
  for (const [a, b, c] of tris) {
    v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return v;
}

test('STL of the text is a closed solid with outward faces', () => {
  const tris = parseStl(textToStl(font, 'Ao iW\nAAoo')).map((t) => t.slice(1));
  assert.ok(tris.length > 100);
  assertWatertight(tris);
  assert.ok(volume(tris) > 0, 'positive volume means the normals point outwards');
  const zs = tris.flat().map((p) => p[2]);
  assert.equal(Math.min(...zs), 0);
  assert.equal(Math.max(...zs), STL_DEFAULTS.base + STL_DEFAULTS.letterHeight);
});

test('stored normals agree with the winding', () => {
  for (const [n, a, b, c] of parseStl(textToStl(font, 'Ao'))) {
    const u = b.map((q, i) => q - a[i]);
    const w = c.map((q, i) => q - a[i]);
    const cross = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...cross);
    if (len > 1e-6) assert.ok((cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2]) / len > 0.99);
  }
});

test('the counter of an o stays open', () => {
  const { rings } = textRings(font, 'o');
  assert.equal(rings.length, 2, 'outer ring and hole');
  const tris = extrude(rings);
  const top = STL_DEFAULTS.base + STL_DEFAULTS.letterHeight;
  // Centre of the o, in mm: no letter top above it, only the plate.
  const xs = rings[1].map((p) => p[0]);
  const ys = rings[1].map((p) => p[1]);
  const c = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const covers = (z) => tris.some((t) => t.every((p) => p[2] === z) && pointInTri(c, t));
  assert.ok(!covers(top), 'no letter material in the counter');
  assert.ok(covers(STL_DEFAULTS.base), 'plate visible in the counter');
});

test('loose letters without a plate are closed too', () => {
  const { rings } = textRings(font, 'oi Ao');
  const tris = extrude(rings, { base: 0 });
  assertWatertight(tris.map((t) => t.map((p) => p.join(','))).map((t) => t.map((s) => s.split(',').map(Number))));
  assert.ok(volume(tris) > 0);
});

test('long text wraps to fit the printer bed', () => {
  const { rings, lines } = textRings(font, 'Ao '.repeat(40), { maxWidth: 180 });
  assert.ok(lines > 1);
  const xs = rings.flat().map((p) => p[0]);
  assert.ok(Math.max(...xs) - Math.min(...xs) <= 185);
});

function pointInTri([px, py], [a, b, c]) {
  const s = (p, q) => (q[0] - p[0]) * (py - p[1]) - (q[1] - p[1]) * (px - p[0]);
  const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}
