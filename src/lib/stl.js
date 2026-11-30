// Turns the sample text into a 3D-printable model: the letters stand up from a thin base plate.
// Everything happens on the device. The result is one closed (watertight) solid as a binary STL.
import earcut from 'earcut';
import polygonClipping from 'polygon-clipping';
import { ASCENDER, EM, wrapText } from './font.js';

/**
 * Defaults in millimetres, chosen for a normal FDM printer:
 * - em: the font's em size; capitals end up about 20 mm tall, strokes about 1.5 mm wide.
 * - maxWidth: lines wrap before this, so the model fits on a 220 mm bed.
 * - letterHeight: how far the letters stand above the plate.
 * - base: thickness of the plate (0 gives loose letters without a plate).
 * - margin: plate border around the text.
 */
export const STL_DEFAULTS = { em: 30, maxWidth: 180, letterHeight: 3, base: 2, margin: 5 };

const NO_KERN = { kerning: false };
const CURVE_STEPS = 4; // line pieces per quadratic curve
const GRID = 1000; // coordinates are snapped to 0.001 mm

const snap = (v) => Math.round(v * GRID) / GRID;

/** Flattens an opentype.js path into closed rings (y up, millimetres). */
function pathRings(path, scale) {
  const rings = [];
  let ring = null;
  let x = 0;
  let y = 0;
  const add = (px, py) => ring.push([snap(px * scale), snap(-py * scale)]);
  for (const c of path.commands) {
    if (c.type === 'M') {
      if (ring?.length >= 3) rings.push(ring);
      ring = [];
      add(c.x, c.y);
    } else if (c.type === 'L') add(c.x, c.y);
    else if (c.type === 'Q') {
      for (let s = 1; s <= CURVE_STEPS; s++) {
        const t = s / CURVE_STEPS;
        const u = 1 - t;
        add(u * u * x + 2 * u * t * c.x1 + t * t * c.x, u * u * y + 2 * u * t * c.y1 + t * t * c.y);
      }
    } else if (c.type === 'C') {
      for (let s = 1; s <= CURVE_STEPS * 2; s++) {
        const t = s / (CURVE_STEPS * 2);
        const u = 1 - t;
        add(
          u * u * u * x + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t * t * t * c.x,
          u * u * u * y + 3 * u * u * t * c.y1 + 3 * u * t * t * c.y2 + t * t * t * c.y,
        );
      }
    } else if (c.type === 'Z') {
      if (ring?.length >= 3) rings.push(ring);
      ring = null;
    }
    if (c.x !== undefined) { x = c.x; y = c.y; }
  }
  if (ring?.length >= 3) rings.push(ring);
  return rings;
}

function signedArea(r) {
  let a = 0;
  for (let i = 0; i < r.length; i++) {
    const [x0, y0] = r[i];
    const [x1, y1] = r[(i + 1) % r.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

function inside([px, py], r) {
  let hit = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i];
    const [xj, yj] = r[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Drops repeated points, including a closing point equal to the first. */
function clean(r) {
  const out = [];
  for (const p of r) {
    const q = out[out.length - 1];
    if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p);
  }
  while (out.length > 1 && out[0][0] === out[out.length - 1][0] && out[0][1] === out[out.length - 1][1]) out.pop();
  // Points on a straight line between their neighbours only give the triangulation slivers.
  for (let i = 0; out.length > 3 && i < out.length; ) {
    const a = out[(i + out.length - 1) % out.length];
    const b = out[i];
    const c = out[(i + 1) % out.length];
    if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-7) out.splice(i, 1);
    else i++;
  }
  return out;
}

/**
 * The letter outlines of the text as non-overlapping rings (mm, y up, origin at the top-left of the text).
 * Overlapping letters are merged, so the model has no inner walls.
 */
export function textRings(font, text, { em = STL_DEFAULTS.em, maxWidth = STL_DEFAULTS.maxWidth } = {}) {
  const scale = em / EM; // mm per font unit
  const size = EM; // lay out in font units, convert to mm afterwards
  const lineHeight = size * 1.25;
  const lines = wrapText(font, text, size, maxWidth / scale);
  // Per letter: its rings never cross, so outer rings and holes follow from how they nest.
  // Letters can overlap each other; the union afterwards merges them into one shape.
  const polys = [];
  lines.forEach((line, i) => {
    for (const path of font.getPaths(line, 0, ASCENDER + i * lineHeight, size, NO_KERN)) {
      const rings = pathRings(path, scale).map(clean).filter((c) => c.length >= 3 && Math.abs(signedArea(c)) > 1e-4);
      polys.push(...filledPolys(rings));
    }
  });
  if (!polys.length) return { rings: [], lines: lines.length };
  let merged;
  try {
    merged = polygonClipping.union(...polys);
  } catch {
    merged = polys; // extremely rare numeric failure: keep the letters as they are
  }
  const rings = merged.flat().map((r) => clean(r.map(([x, y]) => [snap(x), snap(y)]))).filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1e-4);
  return { rings, lines: lines.length };
}

// Groups the rings of one letter into filled polygons: an outer ring with the rings directly inside it as holes.
function filledPolys(rings) {
  const { depth, parent } = nesting(rings);
  const out = [];
  rings.forEach((r, i) => {
    if (depth[i] % 2) return;
    const holes = rings.filter((_, j) => parent[j] === i);
    out.push([r, ...holes].map((x) => [...x, x[0]]));
  });
  return out;
}

/** For each ring: how many rings contain it, and which one directly. Rings must not cross. */
function nesting(rings) {
  const area = rings.map((r) => Math.abs(signedArea(r)));
  const parent = rings.map(() => -1);
  const depth = rings.map(() => 0);
  rings.forEach((r, i) => {
    const probe = r[0];
    let best = -1;
    rings.forEach((s, j) => {
      if (j === i || area[j] <= area[i] || !inside(probe, s)) return;
      depth[i]++;
      if (best < 0 || area[j] < area[best]) best = j;
    });
    parent[i] = best;
  });
  return { depth, parent };
}

/**
 * The 3D model as a list of triangles (each three [x, y, z] points, counter-clockwise seen from outside).
 * @param {[number, number][][]} rings  non-crossing letter rings in mm
 */
export function extrude(rings, { letterHeight = STL_DEFAULTS.letterHeight, base = STL_DEFAULTS.base, margin = STL_DEFAULTS.margin } = {}) {
  const tris = [];
  if (!rings.length) return tris;
  const { depth, parent } = nesting(rings);
  // Material of the letters: inside rings of even depth, outside those of odd depth.
  // Even rings run counter-clockwise, odd ones clockwise; the walls then face outwards.
  const oriented = rings.map((r, i) => ((signedArea(r) > 0) === (depth[i] % 2 === 0) ? r : [...r].reverse()));
  const children = (i) => oriented.filter((_, j) => parent[j] === i);
  const z0 = base;
  const z1 = base + letterHeight;

  // Caps: a ring with its direct children as holes, triangulated flat at height z.
  const cap = (outer, holes, z, up) => {
    const flat = [];
    const holeIdx = [];
    const pts = [];
    for (const r of [outer, ...holes]) {
      if (r !== outer) holeIdx.push(pts.length);
      for (const p of r) { pts.push(p); flat.push(p[0], p[1]); }
    }
    const idx = earcut(flat, holeIdx);
    for (let k = 0; k < idx.length; k += 3) {
      let [a, b, c] = [pts[idx[k]], pts[idx[k + 1]], pts[idx[k + 2]]];
      const ccw = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
      if (ccw !== up) [b, c] = [c, b];
      tris.push([[a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z]]);
    }
  };
  const walls = (r, za, zb) => {
    for (let k = 0; k < r.length; k++) {
      const [ax, ay] = r[k];
      const [bx, by] = r[(k + 1) % r.length];
      tris.push([[ax, ay, za], [bx, by, za], [bx, by, zb]], [[ax, ay, za], [bx, by, zb], [ax, ay, zb]]);
    }
  };

  oriented.forEach((r, i) => {
    walls(r, z0, z1);
    if (depth[i] % 2 === 0) {
      cap(r, children(i), z1, true);
      if (!base) cap(r, children(i), z0, false);
    } else if (base) {
      cap(r, children(i), z0, true); // the plate shows through a counter, like the inside of an o
    }
  });

  if (base) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const r of rings) for (const [x, y] of r) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    const rect = [[minX - margin, minY - margin], [maxX + margin, minY - margin], [maxX + margin, maxY + margin], [minX - margin, maxY + margin]];
    cap(rect, oriented.filter((_, i) => depth[i] === 0), z0, true);
    cap(rect, [], 0, false);
    walls(rect, 0, z0);
  }
  return tris;
}

/** Binary STL with the model moved so it starts at the origin. */
export function toBinaryStl(tris, name = 'Letters') {
  let minX = Infinity, minY = Infinity;
  for (const t of tris) for (const [x, y] of t) { minX = Math.min(minX, x); minY = Math.min(minY, y); }
  const buf = new ArrayBuffer(84 + tris.length * 50);
  const view = new DataView(buf);
  const header = `${name} - made with Letters`.slice(0, 80);
  for (let i = 0; i < header.length; i++) view.setUint8(i, header.charCodeAt(i) & 0x7f);
  view.setUint32(80, tris.length, true);
  let o = 84;
  for (const t of tris) {
    const [a, b, c] = t.map(([x, y, z]) => [x - minX, y - minY, z]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n);
    n = len > 1e-12 ? n.map((q) => q / len) : [0, 0, 0];
    for (const q of [...n, ...a, ...b, ...c]) { view.setFloat32(o, q, true); o += 4; }
    view.setUint16(o, 0, true);
    o += 2;
  }
  return buf;
}

/** The text set in the font as a printable STL (ArrayBuffer). */
export function textToStl(font, text, options = {}) {
  const opts = { ...STL_DEFAULTS, ...options };
  const { rings } = textRings(font, text, opts);
  return toBinaryStl(extrude(rings, opts), opts.name);
}
