// Outlines from a grid of values (marching squares) and simplifying them. Used for photographed ink
// (scan.js) and for making that ink thinner or bolder (inkweight.js).

/**
 * Closed outlines where the field crosses the ink level (marching squares, with sub-pixel positions).
 * @returns {number[][][]} rings in pixel coordinates
 */
export function traceContours(field, size, iso) {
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
