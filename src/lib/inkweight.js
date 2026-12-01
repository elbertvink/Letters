// Light and Bold for letters read from a photo. Drawn letters get thinner or bolder by changing the pen size;
// photographed ink has no pen, so its outline is moved inwards or outwards instead. How far depends on the
// letter's own line thickness, so Light 60% and Bold 150% mean the same as for drawn letters.
//
// The ink is drawn into a grid, and a signed distance field (negative inside the ink) tells for every spot how
// far it is from the edge. The thinner or bolder outline is where that distance equals the shift.
import polygonClipping from 'polygon-clipping';
import { traceContours, simplifyRing } from './contour.js';

const PAD = 60; // drawing units around the 0-1000 box, room for Bold to grow
const STEP = 2.5; // drawing units per grid cell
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

/** Squared distance (in cells) from every cell to the nearest cell where target is true. */
function distanceTo(target) {
  const grid = new Float64Array(N * N);
  for (let i = 0; i < grid.length; i++) grid[i] = target(i) ? 0 : FAR;
  const f = new Float64Array(N);
  const d = new Float64Array(N);
  const v = new Int32Array(N);
  const z = new Float64Array(N + 1);
  for (let x = 0; x < N; x++) {
    for (let y = 0; y < N; y++) f[y] = grid[y * N + x];
    edt1d(f, N, d, v, z);
    for (let y = 0; y < N; y++) grid[y * N + x] = d[y];
  }
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) f[x] = grid[y * N + x];
    edt1d(f, N, d, v, z);
    for (let x = 0; x < N; x++) grid[y * N + x] = d[x];
  }
  return grid;
}

// The same letter is often thickened again (every preview, every variant), so keep recent fields.
const cache = new Map();

/** Signed distance to the ink's edge in drawing units, per grid cell: negative inside, positive outside. */
function signedField(ink) {
  const key = JSON.stringify(ink);
  if (cache.has(key)) return cache.get(key);
  const inside = rasterize(ink);
  const toInk = distanceTo((i) => inside[i]);
  const toPaper = distanceTo((i) => !inside[i]);
  const field = new Float32Array(N * N);
  for (let i = 0; i < field.length; i++) {
    field[i] = (inside[i] ? -(Math.sqrt(toPaper[i]) - 0.5) : Math.sqrt(toInk[i]) - 0.5) * STEP;
  }
  // The outer edge counts as far outside, so every outline closes.
  for (let i = 0; i < N; i++) field[i] = field[(N - 1) * N + i] = field[i * N] = field[i * N + N - 1] = 1e6;
  if (cache.size > 300) cache.delete(cache.keys().next().value);
  cache.set(key, field);
  return field;
}

/** How far the outline moves (drawing units) for a weight: half the change in line thickness, on each side. */
export function inkShift(ink, weight) {
  return (inkWidth(ink) * (weight - 1)) / 2;
}

/**
 * The ink thinner (weight below 1) or bolder (above 1), as a new multipolygon.
 * @param {any[]} ink  polygon-clipping multipolygon in drawing units
 */
export function weighInk(ink, weight) {
  if (!Array.isArray(ink) || !ink.length || !weight || Math.abs(weight - 1) < 1e-3) return ink;
  const shift = inkShift(ink, weight);
  const field = signedField(ink);
  const rings = traceContours(field, N, shift)
    .map((r) => simplifyRing(r, 0.3))
    .filter((r) => r.length >= 3)
    .map((r) => r.map(([x, y]) => [Math.round((-PAD + (x + 0.5) * STEP) * 10) / 10, Math.round((-PAD + (y + 0.5) * STEP) * 10) / 10]));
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
