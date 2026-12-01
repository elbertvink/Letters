// Light and Bold for letters read from a photo. Drawn letters get thinner or bolder by changing the pen size;
// photographed ink has no pen, so its outline is moved inwards or outwards instead. How far depends on the
// letter's own line thickness, so Light 60% and Bold 150% mean the same as for drawn letters.
//
// The ink is drawn into a grid, and a signed distance field (negative inside the ink) tells for every spot how
// far it is from the edge. The thinner or bolder outline is where that distance equals the shift.
import polygonClipping from 'polygon-clipping';
import { traceContours, simplifyRing } from './contour.js';

const PAD = 60; // drawing units around the 0-1000 box, room for Bold to grow
const STEP = 4; // drawing units per grid cell
const N = Math.round((1000 + 2 * PAD) / STEP);
const FAR = 1e9;

/** Average line thickness of a letter (drawing units): twice its area divided by its outline length. */
export function inkWidth(ink) {
  let area = 0;
  let perimeter = 0;
  for (const polygon of ink) {
    polygon.forEach((ring, k) => {
      let a = 0;
      for (let i = 0; i < ring.length - 1; i++) {
        const [x0, y0] = ring[i];
        const [x1, y1] = ring[i + 1];
        a += x0 * y1 - x1 * y0;
        perimeter += Math.hypot(x1 - x0, y1 - y0);
      }
      area += (k === 0 ? 1 : -1) * Math.abs(a / 2);
    });
  }
  return perimeter > 0 ? (2 * Math.max(0, area)) / perimeter : 0;
}

/** Which grid cells lie in the ink (even-odd fill, by scanlines). */
function rasterize(ink) {
  const inside = new Uint8Array(N * N);
  const edges = [];
  for (const polygon of ink)
    for (const ring of polygon)
      for (let i = 0; i < ring.length - 1; i++) edges.push([ring[i], ring[i + 1]]);
  for (let row = 0; row < N; row++) {
    const y = -PAD + (row + 0.5) * STEP;
    const xs = [];
    for (const [[x0, y0], [x1, y1]] of edges) {
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) xs.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] + PAD) / STEP - 0.5));
      const c1 = Math.min(N - 1, Math.floor((xs[k + 1] + PAD) / STEP - 0.5));
      for (let c = c0; c <= c1; c++) inside[row * N + c] = 1;
    }
  }
  return inside;
}

// Exact squared distance transform (Felzenszwalb & Huttenlocher), one dimension at a time.
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Squared distance (in cells) from every cell of a w × h grid to the nearest cell where target is true. */
function distanceTo(target, w, h) {
  const grid = new Float64Array(w * h);
  for (let i = 0; i < grid.length; i++) grid[i] = target(i) ? 0 : FAR;
  const m = Math.max(w, h);
  const f = new Float64Array(m);
  const d = new Float64Array(m);
  const v = new Int32Array(m);
  const z = new Float64Array(m + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = grid[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[y * w + x] = d[x];
  }
  return grid;
}

// The same letter is often thickened again (every preview, every variant), so keep recent fields.
const cache = new Map();
// Bold at 250% moves the outline out by at most 3/4 of the line thickness; distances further out are never needed.
const REACH = 30; // cells

/** Signed distance to the ink's edge in drawing units, per grid cell: negative inside, positive outside. */
function signedField(ink, key = JSON.stringify(ink)) {
  if (cache.has(key)) return cache.get(key);
  const inside = rasterize(ink);
  // Only work out distances near the letter; the rest of the grid is simply far outside.
  let c0 = N, r0 = N, c1 = -1, r1 = -1;
  for (let i = 0; i < inside.length; i++) {
    if (!inside[i]) continue;
    const r = (i / N) | 0;
    const c = i - r * N;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
  }
  const field = new Float32Array(N * N).fill(1e6);
  if (c1 >= 0) {
    c0 = Math.max(1, c0 - REACH);
    r0 = Math.max(1, r0 - REACH);
    c1 = Math.min(N - 2, c1 + REACH);
    r1 = Math.min(N - 2, r1 + REACH);
    const w = c1 - c0 + 1;
    const h = r1 - r0 + 1;
    const at = (i) => (r0 + ((i / w) | 0)) * N + c0 + (i % w);
    const toInk = distanceTo((i) => inside[at(i)], w, h);
    const toPaper = distanceTo((i) => !inside[at(i)], w, h);
    for (let i = 0; i < w * h; i++) {
      const j = at(i);
      field[j] = (inside[j] ? -(Math.sqrt(toPaper[i]) - 0.5) : Math.sqrt(toInk[i]) - 0.5) * STEP;
    }
  }
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(key, field);
  return field;
}

/** How far the outline moves (drawing units) for a weight: half the change in line thickness, on each side. */
export function inkShift(ink, weight) {
  const shift = (inkWidth(ink) * (weight - 1)) / 2;
  return Math.min(shift, (REACH - 4) * STEP);
}

// Thinner or bolder outlines per letter and weight, so switching between Light, Regular and Bold is instant.
const ringCache = new Map();

/**
 * The ink thinner (weight below 1) or bolder (above 1), as open rings in drawing units. The rings never cross
 * and outer outlines and holes run in opposite directions, so they can go into a font as they are.
 * @param {any[]} ink  polygon-clipping multipolygon in drawing units
 * @returns {number[][][]}
 */
export function weighInkRings(ink, weight) {
  if (!Array.isArray(ink) || !ink.length) return [];
  if (!weight || Math.abs(weight - 1) < 1e-3) {
    // As read: holes must run against their outer outline, or they would be filled in.
    return ink.flatMap((polygon) => {
      const rings = polygon.map((r) => r.slice(0, -1)).filter((r) => r.length >= 3);
      const sign = Math.sign(ringArea(rings[0] || []));
      return rings.map((r, k) => ((k === 0) === (Math.sign(ringArea(r)) === sign) ? r : [...r].reverse()));
    });
  }
  const key = JSON.stringify(ink);
  const memo = `${Math.round(weight * 1000)}:${key}`;
  if (ringCache.has(memo)) return ringCache.get(memo);
  const shift = inkShift(ink, weight);
  const field = signedField(ink, key);

  // Only trace the part of the grid around the letter: that is where the outline can be.
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const polygon of ink)
    for (const [x, y] of polygon[0]) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  const margin = Math.max(0, shift) / STEP + 3;
  const c0 = Math.max(0, Math.floor((x0 + PAD) / STEP - margin));
  const r0 = Math.max(0, Math.floor((y0 + PAD) / STEP - margin));
  const c1 = Math.min(N - 1, Math.ceil((x1 + PAD) / STEP + margin));
  const r1 = Math.min(N - 1, Math.ceil((y1 + PAD) / STEP + margin));
  const n = Math.max(c1 - c0, r1 - r0) + 3;
  const sub = new Float32Array(n * n).fill(1e6); // the rim stays far outside, so every outline closes
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) sub[(r - r0 + 1) * n + (c - c0 + 1)] = field[r * N + c];

  const rings = traceContours(sub, n, shift)
    .map((r) => simplifyRing(r, 0.3))
    .filter((r) => r.length >= 3)
    .map((r) => r.map(([x, y]) => [
      Math.round((-PAD + (x + c0 - 1 + 0.5) * STEP) * 10) / 10,
      Math.round((-PAD + (y + r0 - 1 + 0.5) * STEP) * 10) / 10,
    ]))
    .filter((r) => Math.abs(ringArea(r)) > 1);
  if (ringCache.size > 600) ringCache.delete(ringCache.keys().next().value);
  ringCache.set(memo, rings);
  return rings;
}

function ringArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % pts.length];
    a += ax * by - bx * ay;
  }
  return a / 2;
}

/** The same as weighInkRings, as a polygon-clipping multipolygon (to combine with drawn strokes). */
export function weighInk(ink, weight) {
  if (!Array.isArray(ink) || !ink.length || !weight || Math.abs(weight - 1) < 1e-3) return ink;
  const rings = weighInkRings(ink, weight);
  if (!rings.length) return [];
  try {
    return polygonClipping.xor(...rings.map((r) => [[...r, r[0]]]));
  } catch {
    return rings.map((r) => [[...r, r[0]]]);
  }
}

function sampleField(field, x, y) {
  const gx = Math.max(0, Math.min(N - 1.001, (x + PAD) / STEP - 0.5));
  const gy = Math.max(0, Math.min(N - 1.001, (y + PAD) / STEP - 0.5));
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = gx - x0;
  const fy = gy - y0;
  const i = y0 * N + x0;
  return (field[i] * (1 - fx) + field[i + 1] * fx) * (1 - fy) + (field[i + N] * (1 - fx) + field[i + N + 1] * fx) * fy;
}

/**
 * The same points as the ink's own outline, each moved onto the thinner or bolder outline. Every weight then has
 * exactly the same points, which a variable font needs.
 * @param {number[][]} ring  open ring (no repeated first point) in drawing units
 * @returns {number[][]}
 */
export function shiftRing(ink, ring, weight) {
  const shift = inkShift(ink, weight);
  if (!shift) return ring;
  const field = signedField(ink);
  const h = STEP;
  return ring.map(([x, y]) => {
    let qx = x;
    let qy = y;
    // Walk along the distance field's slope until the distance equals the shift (a few Newton steps).
    for (let it = 0; it < 6; it++) {
      const gx = sampleField(field, qx + h, qy) - sampleField(field, qx - h, qy);
      const gy = sampleField(field, qx, qy + h) - sampleField(field, qx, qy - h);
      const len = Math.hypot(gx, gy);
      if (len < 1e-6) break;
      const err = sampleField(field, qx, qy) - shift;
      qx -= (err * gx) / len;
      qy -= (err * gy) / len;
      if (Math.abs(err) < 0.2) break;
    }
    return [Math.round(qx * 10) / 10, Math.round(qy * 10) / 10];
  });
}

/**
 * Works out the distance fields of these letters ahead of time, one letter per quiet moment, so the first
 * Light or Bold preview does not have to wait for them.
 */
export function warmInk(inks) {
  const todo = inks.filter((ink) => Array.isArray(ink) && ink.length);
  const idle = typeof requestIdleCallback === 'function' ? requestIdleCallback : (f) => setTimeout(f, 30);
  const step = () => {
    const ink = todo.shift();
    if (!ink) return;
    signedField(ink);
    idle(step);
  };
  idle(step);
}
