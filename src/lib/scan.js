// Reads a photo of a filled-in template (see sheet.js) and turns every box into letter outlines.
// Everything runs on this device: find the four corner blocks, undo the perspective, read the page code,
// separate ink from paper per box (also under uneven light), and trace the ink into smooth outlines.
//
// Images here are grayscale: { width, height, data } with one value per pixel, 0 (black) to 255 (white).
import polygonClipping from 'polygon-clipping';
import { MARKERS, MARKER, CELL, CODE_SLOTS, CODE_SIZE, PAPER_SPOT, PAGE_W, PAGE_H, pageCells, pageFromBits } from './sheet.js';
import { EM, BASELINE, X_HEIGHT, CAP_HEIGHT } from './font.js';

/** Grayscale from RGBA pixels (canvas ImageData). */
export function toGray({ width, height, data }) {
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8;
  return { width, height, data: out };
}

/** Box-averaged smaller copy, at most maxSide pixels on its longest side. */
export function downscale(img, maxSide) {
  const f = Math.max(1, Math.ceil(Math.max(img.width, img.height) / maxSide));
  if (f === 1) return { ...img, scale: 1 };
  const w = Math.floor(img.width / f);
  const h = Math.floor(img.height / f);
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < f; dy++) {
        const row = (y * f + dy) * img.width + x * f;
        for (let dx = 0; dx < f; dx++) sum += img.data[row + dx];
      }
      out[y * w + x] = sum / (f * f);
    }
  }
  return { width: w, height: h, data: out, scale: f };
}

/** Pixels clearly darker than their surroundings (adaptive threshold with an integral image). */
function darkMask(img, win, k = 0.72) {
  const { width: w, height: h, data } = img;
  const W = w + 1;
  const sum = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x];
      sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row;
    }
  }
  const r = win >> 1;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const s = sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0];
      const mean = s / ((x1 - x0) * (y1 - y0));
      if (data[y * w + x] < mean * k) mask[y * w + x] = 1;
    }
  }
  return mask;
}

/** Solid, square-ish dark blobs: candidates for the corner blocks. */
function solidBlobs(mask, w, h) {
  const seen = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  const blobs = [];
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    let area = 0;
    let sx = 0;
    let sy = 0;
    // Extreme points in 8 directions, for a quick convex outline of the blob.
    const ext = new Array(8).fill(null);
    const best = new Float64Array(8).fill(-Infinity);
    const dirs = [[-1, 0], [-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1]];
    while (top) {
      const i = stack[--top];
      const x = i % w;
      const y = (i - x) / w;
      area++;
      sx += x;
      sy += y;
      for (let d = 0; d < 8; d++) {
        const v = dirs[d][0] * x + dirs[d][1] * y;
        if (v > best[d]) { best[d] = v; ext[d] = [x, y]; }
      }
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y < h - 1 && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (area < 20 || area > w * h * 0.02) continue;
    const bw = ext[4][0] - ext[0][0] + 1;
    const bh = ext[6][1] - ext[2][1] + 1;
    if (Math.max(bw, bh) / Math.min(bw, bh) > 2.5) continue;
    // Solid and convex: the blob fills (almost) all of its own convex outline.
    const hull = polyArea(ext) + polyPerimeter(ext) / 2 + 1;
    if (area / hull < 0.85) continue;
    blobs.push({ x: sx / area + 0.5, y: sy / area + 0.5, area });
  }
  return blobs;
}

/**
 * The centres of the four corner blocks in the image, clockwise starting top left, or null.
 * @returns {number[][] | null}
 */
export function findMarkers(img) {
  const small = downscale(img, 900);
  const win = Math.max(31, Math.round(Math.max(small.width, small.height) / 8) | 1);
  const blobs = solidBlobs(darkMask(small, win), small.width, small.height)
    .sort((a, b) => b.area - a.area)
    .slice(0, 18);
  let best = null;
  let bestArea = 0;
  const n = blobs.length;
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++) {
          const four = [blobs[a], blobs[b], blobs[c], blobs[d]];
          const areas = four.map((q) => q.area);
          if (Math.max(...areas) / Math.min(...areas) > 4) continue;
          const quad = clockwise(four.map((q) => [q.x, q.y]));
          if (!isConvex(quad)) continue;
          const area = Math.abs(polyArea(quad));
          // The blocks themselves must be small next to the page they span.
          if (area < Math.max(...areas) * 40) continue;
          if (area > bestArea) { bestArea = area; best = quad; }
        }
  if (!best) return null;
  return best.map(([x, y]) => [x * small.scale, y * small.scale]);
}

/** Points in clockwise order (on screen, y down), starting with the one nearest the top left. */
function clockwise(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const sorted = [...pts].sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
  let first = 0;
  sorted.forEach((p, i) => { if (p[0] + p[1] < sorted[first][0] + sorted[first][1]) first = i; });
  return [...sorted.slice(first), ...sorted.slice(0, first)];
}

function isConvex(q) {
  let sign = 0;
  for (let i = 0; i < q.length; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % q.length];
    const [cx, cy] = q[(i + 2) % q.length];
    const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
    if (Math.abs(cross) < 1e-9) return false;
    if (sign && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}

function polyArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

function polyPerimeter(pts) {
  let p = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    p += Math.hypot(x1 - x0, y1 - y0);
  }
  return p;
}

// ---- Perspective ----

/** 3x3 projective transform (9 numbers, row by row) that maps each src point onto its dst point. */
export function homography(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  // Gaussian elimination with partial pivoting.
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]];
    [b[col], b[piv]] = [b[piv], b[col]];
    if (Math.abs(A[col][col]) < 1e-12) throw new Error('degenerate corners');
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      if (!f) continue;
      for (let c = col; c < 8; c++) A[r][c] -= f * A[col][c];
      b[r] -= f * b[col];
    }
  }
  return [...b.map((v, i) => v / A[i][i]), 1];
}

export function applyH(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

/** Bilinear sample; outside the image counts as black, so it never looks like paper. */
function sample(img, x, y) {
  const { width: w, height: h, data } = img;
  x -= 0.5;
  y -= 0.5;
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(x0 + 1, w - 1);
  const y1 = Math.min(y0 + 1, h - 1);
  const fx = x - x0;
  const fy = y - y0;
  const top = data[y0 * w + x0] * (1 - fx) + data[y0 * w + x1] * fx;
  const bot = data[y1 * w + x0] * (1 - fx) + data[y1 * w + x1] * fx;
  return top * (1 - fy) + bot * fy;
}

/** Mean brightness of a square around a page position (in points). */
function meanAround(img, H, [px, py], half) {
  let s = 0;
  let k = 0;
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const [x, y] = applyH(H, px + (i * half) / 2, py + (j * half) / 2);
      s += sample(img, x, y);
      k++;
    }
  return s / k;
}

/** Reads the page code; returns the page number (or -1) and how clearly the blocks stood out (0-1). */
export function readCode(img, H) {
  const black = Math.max(...MARKERS.map((m) => meanAround(img, H, m, MARKER * 0.3)));
  const white = meanAround(img, H, PAPER_SPOT, MARKER * 0.3);
  if (white - black < 30) return { page: -1, clarity: 0 };
  const mid = (black + white) / 2;
  const values = CODE_SLOTS.map((p) => meanAround(img, H, p, CODE_SIZE * 0.25));
  const bits = values.map((v) => (v < mid ? 1 : 0));
  const clarity = Math.min(...values.map((v) => Math.abs(v - mid))) / ((white - black) / 2);
  return { page: pageFromBits(bits), clarity };
}

/**
 * Finds the page in a photo and how it lies: the transform from page points to image pixels and the page number.
 * Tries all four ways the page can be turned and keeps the one whose page code reads clearly.
 */
export function locatePage(img) {
  const corners = findMarkers(img);
  if (!corners) return { error: 'markers' };
  let best = null;
  for (let r = 0; r < 4; r++) {
    const turned = [0, 1, 2, 3].map((i) => corners[(i + r) % 4]);
    let H;
    try {
      H = homography(MARKERS, turned);
    } catch {
      continue;
    }
    const code = readCode(img, H);
    if (code.page >= 0 && (!best || code.clarity > best.clarity)) best = { H, page: code.page, clarity: code.clarity, corners: turned };
  }
  if (!best || best.clarity < 0.2) return { error: 'code', corners };
  return best;
}

// ---- From box to outlines ----

const ISO = 0.55; // ink is darker than 55% of the local paper brightness
const LINE_DARKEST = 0.3; // a printed guide line is never as dark as pen ink
const SIZE = 320; // pixels per box side when the box is straightened

/**
 * One box, straightened, as brightness relative to the paper around it: 1 is paper, 0 is black.
 * Lighting can change across a box, so the paper level is measured in blocks and smoothed.
 */
export function boxField(img, H, cell, size = SIZE) {
  const raw = new Float32Array(size * size);
  const s = CELL / size;
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      const [x, y] = applyH(H, cell.x + (px + 0.5) * s, cell.y + (py + 0.5) * s);
      raw[py * size + px] = sample(img, x, y);
    }
  }
  const B = 8;
  const bs = size / B;
  const level = new Float32Array(B * B);
  const hist = new Uint32Array(256);
  for (let by = 0; by < B; by++)
    for (let bx = 0; bx < B; bx++) {
      hist.fill(0);
      let count = 0;
      for (let y = Math.floor(by * bs); y < Math.floor((by + 1) * bs); y++)
        for (let x = Math.floor(bx * bs); x < Math.floor((bx + 1) * bs); x++) {
          hist[Math.max(0, Math.min(255, Math.round(raw[y * size + x])))]++;
          count++;
        }
      // 80th percentile: paper, even when part of the block is ink.
      let acc = 0;
      let v = 255;
      for (; v > 0; v--) {
        acc += hist[v];
        if (acc >= count * 0.2) break;
      }
      level[by * B + bx] = v;
    }
  // A block that is mostly ink borrows the paper level of its brightest neighbour.
  const paper = new Float32Array(B * B);
  for (let by = 0; by < B; by++)
    for (let bx = 0; bx < B; bx++) {
      let m = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const yy = by + dy;
          const xx = bx + dx;
          if (yy >= 0 && yy < B && xx >= 0 && xx < B) m = Math.max(m, level[yy * B + xx]);
        }
      paper[by * B + bx] = Math.max(m, 1);
    }
  const field = new Float32Array(size * size);
  const inset = Math.round(size * 0.035); // keep the printed box line out
  for (let py = 0; py < size; py++) {
    const gy = Math.max(0, Math.min(B - 1.001, (py + 0.5) / bs - 0.5));
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    for (let px = 0; px < size; px++) {
      if (px < inset || py < inset || px >= size - inset || py >= size - inset) {
        field[py * size + px] = 1;
        continue;
      }
      const gx = Math.max(0, Math.min(B - 1.001, (px + 0.5) / bs - 0.5));
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const p =
        (paper[y0 * B + x0] * (1 - fx) + paper[y0 * B + x0 + 1] * fx) * (1 - fy) +
        (paper[(y0 + 1) * B + x0] * (1 - fx) + paper[(y0 + 1) * B + x0 + 1] * fx) * fy;
      field[py * size + px] = raw[py * size + px] / p;
    }
  }
  eraseGuideLines(field, size);
  return field;
}

// The printed guide lines (cap height, x-height, baseline), in drawing units.
const GUIDES = [BASELINE - CAP_HEIGHT, BASELINE - X_HEIGHT, BASELINE];

/**
 * Some printers and cameras make the light grey guide lines dark enough to pass for ink. Along each line,
 * a dark run that is only as thick as the printed line, and not as dark as real ink, is paper again.
 * Strokes that cross the line are much thicker there, so they stay.
 */
function eraseGuideLines(field, size) {
  const band = Math.ceil(size * 0.02);
  const thin = Math.max(3, Math.round(size * 0.022));
  for (const g of GUIDES) {
    const ly = Math.round((g / EM) * size - 0.5);
    for (let x = 0; x < size; x++) {
      for (let y = Math.max(0, ly - band); y <= Math.min(size - 1, ly + band); y++) {
        if (field[y * size + x] >= ISO) continue;
        let top = y;
        let bot = y;
        while (top > 0 && field[(top - 1) * size + x] < ISO) top--;
        while (bot < size - 1 && field[(bot + 1) * size + x] < ISO) bot++;
        let darkest = 1;
        for (let k = top; k <= bot; k++) darkest = Math.min(darkest, field[k * size + x]);
        if (bot - top + 1 <= thin && darkest > LINE_DARKEST) for (let k = top; k <= bot; k++) field[k * size + x] = 1;
        y = bot;
      }
    }
  }
}

/**
 * Closed outlines where the field crosses the ink level (marching squares, with sub-pixel positions).
 * @returns {number[][][]} rings in pixel coordinates
 */
export function traceContours(field, size, iso = ISO) {
  const next = new Int32Array(size * size * 2).fill(-1);
  const H = (x, y) => (y * size + x) * 2;
  const V = (x, y) => (y * size + x) * 2 + 1;
  const inside = (x, y) => field[y * size + x] < iso;
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c = [inside(x, y), inside(x + 1, y), inside(x + 1, y + 1), inside(x, y + 1)];
      if (c[0] === c[1] && c[1] === c[2] && c[2] === c[3]) continue;
      // Edges clockwise: top, right, bottom, left. A crossing "enters" ink or "exits" it, going clockwise.
      const edges = [H(x, y), V(x + 1, y), H(x, y + 1), V(x, y)];
      const list = [];
      for (let k = 0; k < 4; k++) if (c[k] !== c[(k + 1) % 4]) list.push({ edge: edges[k], enter: c[(k + 1) % 4] });
      if (list.length === 2) {
        const [p, q] = list[0].enter ? list : [list[1], list[0]];
        next[p.edge] = q.edge;
      } else {
        // Saddle: the centre value decides whether the two ink corners touch.
        const centre = (field[y * size + x] + field[y * size + x + 1] + field[(y + 1) * size + x] + field[(y + 1) * size + x + 1]) / 4;
        const joined = centre < iso;
        for (let i = 0; i < 4; i++) if (list[i].enter) next[list[i].edge] = list[(i + (joined ? 3 : 1)) % 4].edge;
      }
    }
  }
  const point = (e) => {
    const cell = e >> 1;
    const x = cell % size;
    const y = (cell - x) / size;
    const a = field[cell];
    const b = e & 1 ? field[cell + size] : field[cell + 1];
    const t = a === b ? 0.5 : (iso - a) / (b - a);
    return e & 1 ? [x, y + t] : [x + t, y];
  };
  const rings = [];
  for (let start = 0; start < next.length; start++) {
    if (next[start] < 0) continue;
    const ring = [];
    let e = start;
    do {
      ring.push(point(e));
      const n = next[e];
      next[e] = -1;
      e = n;
    } while (e >= 0 && e !== start);
    if (ring.length >= 3) rings.push(ring);
  }
  return rings;
}

/** A flat sliver lying on a guide line: a leftover of the printed line, not handwriting. */
function isLinePiece(ring, size, thin) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of ring) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const h = y1 - y0;
  if (h > thin || x1 - x0 < h * 3) return false;
  const mid = ((y0 + y1) / 2 + 0.5) / size * EM;
  return GUIDES.some((g) => Math.abs(mid - g) < EM * 0.02);
}

/**
 * Removes leftover pieces of printed guide lines from ink that was read before this check existed.
 * @param {any[]} ink  multipolygon in drawing units
 */
export function dropLinePieces(ink) {
  if (!Array.isArray(ink)) return ink;
  const thin = EM * 0.022 + EM / SIZE; // the same limit as when reading, in drawing units
  return ink.filter((polygon) => !isLinePiece(polygon[0].map(([x, y]) => [(x * SIZE) / EM - 0.5, (y * SIZE) / EM - 0.5]), SIZE, (thin * SIZE) / EM));
}

/** Fewer points along a closed ring, keeping its shape within the tolerance (Ramer-Douglas-Peucker). */
export function simplifyRing(ring, tol) {
  if (ring.length < 8) return ring;
  let far = 0;
  let fi = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = Math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]);
    if (d > far) { far = d; fi = i; }
  }
  const a = rdp(ring.slice(0, fi + 1), tol);
  const b = rdp([...ring.slice(fi), ring[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function rdp(pts, tol) {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = 0;
    let fi = -1;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const len = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len;
      if (d > far) { far = d; fi = i; }
    }
    if (fi > 0 && far > tol) {
      keep[fi] = 1;
      stack.push([a, fi], [fi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * The ink in one box as outlines in drawing coordinates (0-1000, same as the drawing screen),
 * as a polygon-clipping multipolygon: [[outer, hole, …], …] with closed rings. Empty when the box is blank.
 */
export function boxInk(field, size = SIZE) {
  let dark = 0;
  for (let i = 0; i < field.length; i++) if (field[i] < ISO) dark++;
  if (dark < size * size * 0.0008) return [];
  const unit = EM / size;
  const minArea = 40; // pixels²: dust and specks
  const thin = Math.max(3, Math.round(size * 0.022)) + 1;
  const rings = traceContours(field, size)
    .filter((r) => Math.abs(polyArea(r)) >= minArea && !isLinePiece(r, size, thin))
    .map((r) => simplifyRing(r, 0.45).map(([x, y]) => [Math.round((x + 0.5) * unit * 10) / 10, Math.round((y + 0.5) * unit * 10) / 10]))
    .filter((r) => r.length >= 3);
  if (!rings.length) return [];
  // Even-odd: rings inside rings are holes (the counter of an o), rings inside those are ink again.
  try {
    return polygonClipping.xor(...rings.map((r) => [[...r, r[0]]]));
  } catch {
    return rings.map((r) => [[...r, r[0]]]);
  }
}

/**
 * Everything in one photo: which page it is and the ink of every box.
 * @returns {{error: string} | {page: number, corners: number[][], letters: {char: string, ink: any[]}[], H: number[]}}
 */
export function readSheet(img, chars) {
  const found = locatePage(img);
  if (found.error) return found;
  const cells = pageCells(found.page, chars);
  if (!cells.length) return { error: 'code' };
  const letters = cells.map((cell) => ({ char: cell.char, ink: boxInk(boxField(img, found.H, cell)) }));
  return { page: found.page, corners: found.corners, H: found.H, letters };
}

/** The straightened page, small, as grayscale: shows the user what was read. */
export function straightPage(img, H, width = 300) {
  const height = Math.round((width * PAGE_H) / PAGE_W);
  const data = new Uint8ClampedArray(width * height);
  const s = PAGE_W / width;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [ix, iy] = applyH(H, (x + 0.5) * s, (y + 0.5) * s);
      data[y * width + x] = sample(img, ix, iy);
    }
  return { width, height, data };
}
