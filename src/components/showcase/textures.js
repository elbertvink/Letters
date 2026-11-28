// Procedural textures drawn once on a canvas, so the scenes look real without any photo assets.
// Kept separate from the app's own styling on purpose.

function hash(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Tileable value noise: period is the number of cells across the tile. */
function valueNoise(x, y, px, py, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const g = (i, j) => hash(((i % px) + px) % px, ((j % py) + py) % py, seed);
  const a = g(x0, y0), b = g(x0 + 1, y0), c = g(x0, y0 + 1), d = g(x0 + 1, y0 + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Fractal noise in 0..1 over a tile of w x h pixels. */
function fbm(u, v, cellsX, cellsY, octaves, seed) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < octaves; o++) {
    const m = 2 ** o;
    sum += amp * valueNoise(u * cellsX * m, v * cellsY * m, cellsX * m, cellsY * m, seed + o);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}

function paint(w, h, pixel) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = pixel(x / w, y / h, x, y);
      const i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = a * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return `url(${canvas.toDataURL('image/png')})`;
}

const clamp = (v) => Math.max(0, Math.min(1, v));
let cache = null;

/** Returns CSS url(...) values for every texture; generated once per page load. */
export function textures() {
  if (cache) return cache;
  cache = {
    // Fine paper fibre grain, as a dark speckle overlay.
    paperGrain: paint(256, 256, (u, v, x, y) => {
      const n = fbm(u, v, 48, 48, 2, 1) * 0.6 + hash(x, y, 9) * 0.4;
      return [90, 72, 50, clamp((n - 0.45) * 0.22)];
    }),
    // Large soft blotches for uneven tone.
    blotches: paint(384, 384, (u, v) => [0, 0, 0, clamp((fbm(u, v, 3, 3, 4, 2) - 0.45) * 0.7)]),
    // Long fibres for kraft paper.
    fibres: paint(256, 256, (u, v, x, y) => {
      // Short random flecks plus fine speckle, not long stripes.
      const fleck = fbm(u, v, 40, 90, 2, 3);
      const speck = hash(x, y, 4);
      const a = (fleck > 0.68 ? (fleck - 0.68) * 1.6 : 0) + (speck > 0.985 ? 0.35 : 0) + (speck - 0.5) * 0.06;
      return [70, 42, 18, clamp(a)];
    }),
    // Wood grain for a table top.
    wood: paint(512, 256, (u, v) => {
      const warp = fbm(u, v, 2, 3, 3, 5);
      const rings = Math.sin((v * 30 + warp * 6) * Math.PI) * 0.5 + 0.5;
      const streaks = fbm(u, v, 6, 120, 3, 6);
      const t = clamp(rings * 0.4 + streaks * 0.6);
      return [Math.round(165 - t * 55), Math.round(110 - t * 42), Math.round(62 - t * 28), 1];
    }),
    // Plaster wall with a little relief.
    plaster: paint(256, 256, (u, v) => {
      const a = fbm(u, v, 24, 24, 4, 7);
      const b = fbm(u + 1 / 256, v + 1 / 256, 24, 24, 4, 7);
      const shade = clamp(0.9 + (b - a) * 1.6 + (a - 0.5) * 0.06);
      const c = Math.round(shade * 222);
      return [c, c - 4, c - 10, 1];
    }),
    // Linen weave.
    linen: paint(128, 128, (u, v, x, y) => {
      const h = fbm(u, v, 2, 64, 2, 8), w = fbm(u, v, 64, 2, 2, 9);
      const n = (h + w) / 2 + (hash(x, y, 3) - 0.5) * 0.15;
      return [80, 74, 64, clamp((n - 0.42) * 0.5)];
    }),
  };
  return cache;
}
