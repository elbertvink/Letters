// A variable font with a weight axis (Light 300 to Bold 700, Regular 400 as default).
// Variable outlines must have the same points in every master, so here each stroke stays its own contour
// (overlaps are fine with the nonzero fill rule) and is resampled to a fixed number of points.
import { Font } from 'fonteditor-core';
import { buildFont, toOtf, strokeOutline, BASELINE } from './font.js';
import { shiftRing } from './inkweight.js';

const SIDE_BEARING = 40;
const AXIS = { min: 300, def: 400, max: 700 };
const NAME_WEIGHT = 256;
const NAME_LIGHT = 257;
const NAME_BOLD = 258;

/**
 * @param {string} familyName
 * @param {Record<string, {strokes: any[]}>} glyphs
 * @param {{taper?: boolean, straighten?: number, light?: number, bold?: number}} style
 * @returns {ArrayBuffer} TrueType variable font
 */
export function buildVariableFont(familyName, glyphs, { taper = true, straighten = 0, light = 0.6, bold = 1.5 } = {}) {
  const family = `${(familyName || 'Mijn Handschrift').trim()} Variable`;
  const weights = [light, 1, bold];

  // Compatible contours per character, for each master (Light, Regular, Bold).
  const masters = new Map();
  for (const [char, g] of Object.entries(glyphs)) {
    const m = compatibleMasters(g.strokes || [], weights, { taper, straighten }, g.ink);
    if (m) masters.set(char.codePointAt(0), m);
  }

  // Start from the regular static font for all the standard tables, then swap in the compatible outlines.
  const font = Font.create(toOtf(buildFont(family, glyphs, { style: { taper, straighten, weight: 1 } })), { type: 'otf' });
  const ttf = font.get();
  const variations = [];
  ttf.glyf.forEach((glyph, index) => {
    const m = glyph.unicode && glyph.unicode.map((u) => masters.get(u)).find(Boolean);
    if (!m) return;
    const reg = m[1];
    glyph.contours = reg.contours.map((c) => c.map(([x, y]) => ({ x, y, onCurve: false })));
    glyph.advanceWidth = reg.advance;
    glyph.leftSideBearing = reg.box.xMin;
    Object.assign(glyph, reg.box);
    variations[index] = [m[0], m[2]].map((other) => deltasBetween(reg, other));
  });
  ttf['OS/2'].usWeightClass = AXIS.def;
  const base = font.write({ type: 'ttf', toBuffer: false });
  const buffer = base instanceof ArrayBuffer ? base : base.buffer.slice(base.byteOffset, base.byteOffset + base.byteLength);

  const tables = readTables(buffer);
  const glyphCount = new DataView(tables.maxp.buffer, tables.maxp.byteOffset).getUint16(4);
  tables.name = nameTable(family);
  tables.fvar = fvarTable();
  tables.gvar = gvarTable(glyphCount, variations);
  tables.STAT = statTable();
  return writeFont(tables);
}

/** Outlines for each weight with identical point structure, or null when a letter has no ink. */
function compatibleMasters(strokes, weights, style, ink = []) {
  const perWeight = weights.map(() => []);
  // Ink from a photo: every master has the same points, moved onto the thinner or bolder outline.
  for (const polygon of Array.isArray(ink) ? ink : []) {
    polygon.forEach((closed, k) => {
      const own = closed.slice(0, -1);
      if (own.length < 3) return;
      let rings = weights.map((w) => (w === 1 ? own : shiftRing(ink, own, w)).map(([x, y]) => [x, BASELINE - y]));
      // TrueType: outer contours clockwise (negative area with y up), holes the other way. Decide on the regular
      // master and turn all masters the same way, so they stay compatible.
      if (k === 0 ? area(rings[1]) > 0 : area(rings[1]) < 0) rings = rings.map((r) => [...r].reverse());
      rings.forEach((r, i) => perWeight[i].push(r));
    });
  }
  for (const stroke of strokes) {
    const outlines = weights.map((weight) => strokeOutline(stroke, { ...style, weight }));
    if (outlines.some((o) => o.length < 3)) continue;
    const n = Math.max(12, Math.min(240, Math.round(perimeter(outlines[1]) / 20)));
    let rings = outlines.map((o) => resample(o, n).map(([x, y]) => [x, BASELINE - y]));
    // TrueType wants outer contours clockwise; decide on the regular master so all masters stay compatible.
    if (area(rings[1]) > 0) rings = rings.map((r) => [r[0], ...r.slice(1).reverse()]);
    rings.forEach((r, i) => perWeight[i].push(r));
  }
  if (!perWeight[1].length) return null;
  return perWeight.map((contours) => {
    let minX = Infinity;
    let maxX = -Infinity;
    for (const c of contours) for (const [x] of c) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
    const shift = SIDE_BEARING - minX;
    const placed = contours.map((c) => c.map(([x, y]) => [Math.round(x + shift), Math.round(y)]));
    const xs = placed.flat().map((p) => p[0]);
    const ys = placed.flat().map((p) => p[1]);
    const box = { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) };
    return { contours: placed, advance: Math.round(maxX - minX + SIDE_BEARING * 2), box };
  });
}

/** x and y deltas from the regular master to another one, including the 4 phantom points. */
function deltasBetween(reg, other) {
  const dx = [];
  const dy = [];
  reg.contours.forEach((c, i) => c.forEach(([x, y], j) => {
    dx.push(other.contours[i][j][0] - x);
    dy.push(other.contours[i][j][1] - y);
  }));
  // Phantom points: left side (origin), advance width, top, bottom.
  dx.push(0, other.advance - reg.advance, 0, 0);
  dy.push(0, 0, 0, 0);
  return { dx, dy };
}

function perimeter(pts) {
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    len += Math.hypot(x1 - x0, y1 - y0);
  }
  return len;
}

function area(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

/** n points evenly spaced along a closed polygon, starting at its first point. */
function resample(pts, n) {
  const total = perimeter(pts);
  const out = [];
  let seg = 0;
  let segStart = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / n) * total;
    let [x0, y0] = pts[seg];
    let [x1, y1] = pts[(seg + 1) % pts.length];
    let len = Math.hypot(x1 - x0, y1 - y0);
    while (segStart + len < target && seg < pts.length - 1) {
      segStart += len;
      seg++;
      [x0, y0] = pts[seg];
      [x1, y1] = pts[(seg + 1) % pts.length];
      len = Math.hypot(x1 - x0, y1 - y0);
    }
    const t = len ? (target - segStart) / len : 0;
    out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]);
  }
  return out;
}

// ---- Binary tables -------------------------------------------------------------------------------

class Writer {
  constructor() { this.bytes = []; }
  u8(v) { this.bytes.push(v & 255); return this; }
  u16(v) { return this.u8(v >> 8).u8(v); }
  i16(v) { return this.u16(v < 0 ? v + 65536 : v); }
  u32(v) { return this.u16(Math.floor(v / 65536) & 0xffff).u16(v & 0xffff); }
  fixed(v) { return this.u32(Math.round(v * 65536) >>> 0); }
  tag(s) { for (const ch of s) this.u8(ch.charCodeAt(0)); return this; }
  raw(arr) { for (const b of arr) this.u8(b); return this; }
  get length() { return this.bytes.length; }
  done() { return new Uint8Array(this.bytes); }
}

function nameTable(family) {
  const ps = family.replace(/[^A-Za-z0-9-]/g, '') || 'Handwriting';
  const records = [
    [1, family], [2, 'Regular'], [3, `${ps}-Regular;Letters`], [4, `${family} Regular`], [5, 'Version 1.000'],
    [6, `${ps}-Regular`], [9, 'Made with Letters'], [13, 'This font was made by its owner with Letters. The owner holds all rights.'],
    [25, ps], [NAME_WEIGHT, 'Weight'], [NAME_LIGHT, 'Light'], [NAME_BOLD, 'Bold'],
  ];
  const strings = records.map(([, s]) => { const w = new Writer(); for (const ch of s) w.u16(ch.charCodeAt(0)); return w.done(); });
  const w = new Writer().u16(0).u16(records.length).u16(6 + records.length * 12);
  let offset = 0;
  records.forEach(([id], i) => {
    w.u16(3).u16(1).u16(0x409).u16(id).u16(strings[i].length).u16(offset);
    offset += strings[i].length;
  });
  strings.forEach((s) => w.raw(s));
  return w.done();
}

function fvarTable() {
  const w = new Writer().u16(1).u16(0).u16(16).u16(2).u16(1).u16(20).u16(3).u16(8);
  w.tag('wght').fixed(AXIS.min).fixed(AXIS.def).fixed(AXIS.max).u16(0).u16(NAME_WEIGHT);
  for (const [nameId, value] of [[NAME_LIGHT, AXIS.min], [2, AXIS.def], [NAME_BOLD, AXIS.max]]) w.u16(nameId).u16(0).fixed(value);
  return w.done();
}

function statTable() {
  const values = [[NAME_LIGHT, AXIS.min, 0], [2, AXIS.def, 2 /* elidable */], [NAME_BOLD, AXIS.max, 0]];
  const w = new Writer().u16(1).u16(1).u16(8).u16(1).u32(20).u16(values.length).u32(28).u16(2);
  w.tag('wght').u16(NAME_WEIGHT).u16(0); // design axis record (20..28)
  values.forEach((_, i) => w.u16(values.length * 2 + i * 12)); // offsets from the offsets array
  for (const [nameId, value, flags] of values) w.u16(1).u16(0).u16(flags).u16(nameId).fixed(value);
  return w.done();
}

/** Packed deltas: runs of up to 64 16-bit words. */
function packDeltas(w, values) {
  for (let i = 0; i < values.length; i += 64) {
    const run = values.slice(i, i + 64);
    w.u8(0x40 | (run.length - 1));
    run.forEach((v) => w.i16(v));
  }
}

function gvarTable(glyphCount, variations) {
  const data = [];
  for (let i = 0; i < glyphCount; i++) {
    const v = variations[i];
    if (!v) { data.push(new Uint8Array(0)); continue; }
    const tuples = v.map(({ dx, dy }) => { const t = new Writer(); packDeltas(t, dx); packDeltas(t, dy); return t.done(); });
    const peaks = [-1, 1];
    const headerSize = 4 + tuples.length * 6;
    const w = new Writer().u16(0x8000 | tuples.length).u16(headerSize);
    tuples.forEach((t, k) => w.u16(t.length).u16(0x8000).i16(peaks[k] * 16384));
    w.u8(0); // shared point numbers: 0 means all points
    tuples.forEach((t) => w.raw(t));
    if (w.length % 2) w.u8(0);
    data.push(w.done());
  }
  const offsetsSize = (glyphCount + 1) * 4;
  const dataStart = 20 + offsetsSize;
  const w = new Writer().u16(1).u16(0).u16(1).u16(0).u32(dataStart).u16(glyphCount).u16(1).u32(dataStart);
  let off = 0;
  for (const d of data) { w.u32(off); off += d.length; }
  w.u32(off);
  data.forEach((d) => w.raw(d));
  return w.done();
}

function readTables(buffer) {
  const view = new DataView(buffer);
  const count = view.getUint16(4);
  const tables = {};
  for (let i = 0; i < count; i++) {
    const rec = 12 + i * 16;
    const tag = String.fromCharCode(...new Uint8Array(buffer, rec, 4));
    tables[tag] = new Uint8Array(buffer, view.getUint32(rec + 8), view.getUint32(rec + 12)).slice();
  }
  return tables;
}

function checksum(bytes) {
  let sum = 0;
  for (let i = 0; i < bytes.length; i += 4) {
    sum = (sum + ((bytes[i] << 24) | ((bytes[i + 1] || 0) << 16) | ((bytes[i + 2] || 0) << 8) | (bytes[i + 3] || 0))) >>> 0;
  }
  return sum;
}

function writeFont(tables) {
  const tags = Object.keys(tables).sort();
  const n = tags.length;
  const maxPow = 2 ** Math.floor(Math.log2(n));
  tables.head[8] = tables.head[9] = tables.head[10] = tables.head[11] = 0; // checkSumAdjustment, set below
  let offset = 12 + n * 16;
  const layout = tags.map((tag) => {
    const entry = { tag, offset, data: tables[tag] };
    offset += (tables[tag].length + 3) & ~3;
    return entry;
  });
  const out = new Uint8Array(offset);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x00010000);
  view.setUint16(4, n);
  view.setUint16(6, maxPow * 16);
  view.setUint16(8, Math.log2(maxPow));
  view.setUint16(10, n * 16 - maxPow * 16);
  layout.forEach(({ tag, offset: o, data }, i) => {
    const rec = 12 + i * 16;
    for (let k = 0; k < 4; k++) out[rec + k] = tag.charCodeAt(k);
    view.setUint32(rec + 4, checksum(data));
    view.setUint32(rec + 8, o);
    view.setUint32(rec + 12, data.length);
    out.set(data, o);
  });
  const head = layout.find((e) => e.tag === 'head').offset;
  view.setUint32(head + 8, (0xb1b0afba - checksum(out)) >>> 0);
  return out.buffer;
}
