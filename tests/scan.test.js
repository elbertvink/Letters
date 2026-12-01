import { test } from 'node:test';
import assert from 'node:assert/strict';
import { templatePdf, pageCells, pageCount, codeBits, pageFromBits, MARKERS, MARKER, CODE_SLOTS, CODE_SIZE, CELL, PAGE_W, PAGE_H } from '../src/lib/sheet.js';
import { readSheet, homography, applyH, traceContours } from '../src/lib/scan.js';
import { buildFont, toOtf, glyphRings } from '../src/lib/font.js';
import { ALL_CHARS } from '../src/lib/charsets.js';
import opentype from 'opentype.js';

const TEXTS = { title: 'Letters', page: 'Blad {page} van {total}', howto: 'Schrijf één letter per vak (€).', howto2: 'Fotografeer recht van boven.' };

test('template is a PDF with one page per 36 characters', () => {
  const pdf = templatePdf(TEXTS);
  const text = new TextDecoder('latin1').decode(pdf);
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
  assert.equal(pageCount(), Math.ceil(ALL_CHARS.length / 36));
  assert.match(text, new RegExp(`/Count ${pageCount()}`));
  // The xref offsets point at the objects.
  const xref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.ok(text.slice(xref).startsWith('xref'));
  const first = text.slice(xref).split('\n')[3].slice(0, 10);
  assert.ok(text.slice(Number(first)).startsWith('1 0 obj'));
  // Every character has its box, once.
  const all = Array.from({ length: pageCount() }, (_, p) => pageCells(p).map((c) => c.char)).flat();
  assert.deepEqual(all, ALL_CHARS);
});

test('page codes read back, and damaged codes are refused', () => {
  for (let p = 0; p < 8; p++) assert.equal(pageFromBits(codeBits(p)), p);
  const bad = codeBits(2);
  bad[2] ^= 1;
  assert.equal(pageFromBits(bad), -1);
  assert.equal(pageFromBits([...codeBits(1)].reverse()), -1);
});

// ---- A fake photo: the printed page drawn at 3 px per point, then seen in perspective on a dark table. ----

const PX = 3;

function printedPage(page, ink, lines = 170) {
  const w = Math.round(PAGE_W * PX);
  const h = Math.round(PAGE_H * PX);
  const data = new Uint8ClampedArray(w * h).fill(235);
  const box = (x, y, bw, bh, v) => {
    for (let yy = Math.round(y * PX); yy < Math.round((y + bh) * PX); yy++)
      for (let xx = Math.round(x * PX); xx < Math.round((x + bw) * PX); xx++) data[yy * w + xx] = v;
  };
  for (const [cx, cy] of MARKERS) box(cx - MARKER / 2, cy - MARKER / 2, MARKER, MARKER, 25);
  codeBits(page).forEach((bit, i) => bit && box(CODE_SLOTS[i][0] - CODE_SIZE / 2, CODE_SLOTS[i][1] - CODE_SIZE / 2, CODE_SIZE, CODE_SIZE, 25));
  for (const { char, x, y } of pageCells(page)) {
    box(x, y, CELL, 0.7, lines); // box lines, light grey
    box(x, y + CELL, CELL, 0.7, lines);
    box(x, y, 0.7, CELL, lines);
    box(x + CELL, y, 0.7, CELL, lines);
    box(x, y + CELL * 0.75, CELL, 0.7, lines + 5); // baseline
    box(x, y + CELL * 0.3, CELL, 0.5, lines + 15); // x-height
    box(x, y + CELL * 0.1, CELL, 0.5, lines + 15); // cap height
    box(x + 2, y - 10, 6, 7, 30); // the printed label above the box
    // Ink, given in drawing units (0-1000) inside the box.
    for (const [ux, uy, uw, uh] of ink[char] || []) box(x + (ux * CELL) / 1000, y + (uy * CELL) / 1000, (uw * CELL) / 1000, (uh * CELL) / 1000, 40);
  }
  return { width: w, height: h, data };
}

function photo(page, corners, { width = 1500, height = 2000, ink = {}, lines } = {}) {
  const src = printedPage(page, ink, lines);
  // Page points → photo pixels via the four corner blocks; then sample the print back.
  const H = homography(MARKERS, corners);
  const inv = homography(corners, MARKERS);
  const data = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [px, py] = applyH(inv, x + 0.5, y + 0.5);
      const sx = Math.floor(px * PX);
      const sy = Math.floor(py * PX);
      let v = 60; // table
      if (sx >= 0 && sy >= 0 && sx < src.width && sy < src.height) v = src.data[sy * src.width + sx];
      const light = 0.7 + (0.3 * x) / width; // light falls off to the left
      data[y * width + x] = v * light + ((x * 7 + y * 13) % 9) - 4;
    }
  return { img: { width, height, data }, H };
}

// An L in box "A" and an o (a ring, with a hole) in box "B"; "C" stays empty.
const INK = {
  A: [[300, 150, 90, 600], [300, 660, 400, 90]],
  B: [[300, 400, 300, 60], [300, 640, 300, 60], [300, 400, 60, 300], [540, 400, 60, 300]],
};

function bounds(ink) {
  const pts = ink.flat(2);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

test('reads a photographed page in perspective under uneven light', () => {
  const corners = [[250, 260], [1290, 330], [1360, 1800], [170, 1730]].map(([x, y]) => [x, y]);
  // Corner block centres in the photo, clockwise from top left.
  const { img } = photo(0, corners, { ink: INK });
  const res = readSheet(img);
  assert.ok(!res.error, `read failed: ${res.error}`);
  assert.equal(res.page, 0);
  const byChar = Object.fromEntries(res.letters.map((l) => [l.char, l.ink]));
  assert.ok(byChar.A.length, 'A has ink');
  const [x0, y0, x1, y1] = bounds(byChar.A);
  for (const [got, want] of [[x0, 300], [y0, 150], [x1, 700], [y1, 750]]) assert.ok(Math.abs(got - want) < 15, `A bounds ${[x0, y0, x1, y1]}`);
  assert.equal(byChar.B.length, 1, 'o is one shape');
  assert.equal(byChar.B[0].length, 2, 'o has a hole');
  assert.equal(byChar.C.length, 0, 'empty box stays empty');
  const blanks = res.letters.filter((l) => !INK[l.char] && l.ink.length).map((l) => l.char);
  assert.deepEqual(blanks, [], 'no ink found in empty boxes');
});

test('reads a page photographed upside down, and knows which page it is', () => {
  const corners = [[1300, 1750], [200, 1780], [230, 250], [1270, 220]];
  const { img } = photo(1, corners, { ink: { [pageCells(1)[0].char]: [[400, 200, 100, 550]] } });
  const res = readSheet(img);
  assert.ok(!res.error, `read failed: ${res.error}`);
  assert.equal(res.page, 1);
  const first = res.letters[0];
  const [x0, y0, x1, y1] = bounds(first.ink);
  assert.ok(Math.abs(x0 - 400) < 15 && Math.abs(x1 - 500) < 15 && Math.abs(y0 - 200) < 15 && Math.abs(y1 - 750) < 15, `bounds ${[x0, y0, x1, y1]}`);
});

test('a photo without the template is refused', () => {
  const data = new Uint8ClampedArray(800 * 600).fill(200);
  const res = readSheet({ width: 800, height: 600, data });
  assert.equal(res.error, 'markers');
});

test('traced rings are closed loops around the ink', () => {
  const size = 20;
  const field = new Float32Array(size * size).fill(1);
  for (let y = 5; y < 15; y++) for (let x = 5; x < 15; x++) field[y * size + x] = 0;
  const rings = traceContours(field, size);
  assert.equal(rings.length, 1);
  const xs = rings[0].map((p) => p[0]);
  assert.ok(Math.min(...xs) > 4 && Math.max(...xs) < 15);
});

test('scanned ink ends up in the font', () => {
  const corners = [[250, 260], [1290, 330], [1360, 1800], [170, 1730]];
  const { img } = photo(0, corners, { ink: INK });
  const res = readSheet(img);
  const glyphs = Object.fromEntries(res.letters.filter((l) => l.ink.length).map((l) => [l.char, { strokes: [], ink: l.ink }]));
  assert.ok(glyphRings([], undefined, glyphs.B.ink).length === 2);
  const font = opentype.parse(toOtf(buildFont('Scan', glyphs)));
  const A = font.charToGlyph('A');
  assert.ok(A.path.commands.length > 4);
  const box = A.getBoundingBox();
  assert.ok(Math.abs(box.y1 - 0) < 15 && Math.abs(box.y2 - 600) < 15, `A sits on the baseline: ${box.y1}..${box.y2}`);
});

test('printed guide lines that come out dark are not taken for ink', () => {
  // Some printers and cameras make the grey lines much darker than intended.
  const corners = [[250, 260], [1290, 330], [1360, 1800], [170, 1730]];
  const { img } = photo(0, corners, { ink: INK, lines: 95 });
  const res = readSheet(img);
  assert.ok(!res.error, `read failed: ${res.error}`);
  const byChar = Object.fromEntries(res.letters.map((l) => [l.char, l.ink]));
  const blanks = res.letters.filter((l) => !INK[l.char] && l.ink.length).map((l) => l.char);
  assert.deepEqual(blanks, [], 'no line pieces in empty boxes');
  const [x0, , x1] = bounds(byChar.A);
  assert.ok(Math.abs(x0 - 300) < 15 && Math.abs(x1 - 700) < 15, `A keeps its own width: ${x0}..${x1}`);
  const [bx0, , bx1] = bounds(byChar.B);
  assert.ok(Math.abs(bx0 - 300) < 15 && Math.abs(bx1 - 600) < 15, `o keeps its own width: ${bx0}..${bx1}`);
});

test('loose guide-line pieces are removed from ink read earlier', async () => {
  const { dropLinePieces } = await import('../src/lib/scan.js');
  const rect = (x0, y0, x1, y1) => [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]];
  const letter = rect(300, 300, 400, 750);
  const sliver = rect(420, 745, 700, 755); // a piece of the baseline
  const dot = rect(500, 700, 540, 750); // a full stop on the baseline stays
  assert.deepEqual(dropLinePieces([letter, sliver, dot]), [letter, dot]);
});
