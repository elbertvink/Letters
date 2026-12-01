// Turns drawn strokes into a real font file (OTF via opentype.js, TTF via fonteditor-core).
import opentype from 'opentype.js';
import { getStroke } from 'perfect-freehand';
import polygonClipping from 'polygon-clipping';
import { weighInk, weighInkRings } from './inkweight.js';

// Drawing box is 1000 x 1000 units, same as the font's unitsPerEm.
export const EM = 1000;
export const BASELINE = 750; // canvas y of the baseline
export const X_HEIGHT = 450; // height of lowercase x above baseline (font units)
export const CAP_HEIGHT = 650; // height of capitals above baseline (font units)
export const ASCENDER = BASELINE; // font units above baseline
export const DESCENDER = BASELINE - EM; // negative: font units below baseline
const SIDE_BEARING = 40;
const SPACE_WIDTH = 280;

/**
 * How strokes are turned into ink. These apply to every letter at once, so they can be changed afterwards.
 * - taper: lines go thin to thick with drawing speed (or pen pressure); off gives an even width.
 * - straighten: 0 to 1, how strongly wobbly lines are pulled straight.
 * - weight: multiplies the pen size, for Light and Bold variants.
 */
export const DEFAULT_STYLE = { taper: true, straighten: 0, weight: 1 };

export function strokeOptions(stroke, style = DEFAULT_STYLE) {
  const { taper = true, weight = 1 } = style;
  return {
    size: stroke.size * weight,
    thinning: taper ? 0.6 : 0,
    smoothing: 0.5,
    streamline: 0.4,
    simulatePressure: taper && !stroke.pen,
    last: true,
  };
}

/** Outline polygon (canvas coordinates) for one stroke. */
export function strokeOutline(stroke, style = DEFAULT_STYLE) {
  const points = style.straighten > 0 ? straightenPoints(stroke.points, style.straighten) : stroke.points;
  return getStroke(points, strokeOptions(stroke, style));
}

// Largest deviation (in 1000-unit canvas coordinates) that straightening removes at full strength.
const MAX_STRAIGHTEN = 60;
const RESAMPLE_STEP = 6;

/**
 * Pulls a stroke straight: wobbles smaller than the tolerance disappear (Ramer-Douglas-Peucker), and the
 * remaining corners are joined by straight lines. The result is resampled so the ink stays smooth.
 * @param {number[][]} points  [x, y, pressure]
 * @param {number} strength  0 (off) to 1 (strong)
 */
export function straightenPoints(points, strength) {
  if (points.length < 3 || strength <= 0) return points;
  const tolerance = Math.min(1, strength) * MAX_STRAIGHTEN;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let worst = -1;
    let far = 0;
    for (let i = a + 1; i < b; i++) {
      const d = distToSegment(points[i], points[a], points[b]);
      if (d > far) { far = d; worst = i; }
    }
    if (worst > 0 && far > tolerance) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  const corners = points.filter((_, i) => keep[i]);
  const out = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const [x0, y0, p0 = 0.5] = corners[i - 1];
    const [x1, y1, p1 = 0.5] = corners[i];
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / RESAMPLE_STEP));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, p0 + (p1 - p0) * t]);
    }
  }
  return out;
}

function distToSegment([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** SVG path data for an outline polygon, smoothed with quadratic curves. */
export function outlineToSvg(pts) {
  if (pts.length < 3) return '';
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}Q`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % n];
    d += `${x0.toFixed(1)},${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)},${((y0 + y1) / 2).toFixed(1)} `;
  }
  return d + 'Z';
}

/**
 * Merges all strokes of a letter into clean, non-overlapping rings (canvas coordinates).
 * Stroke outlines can overlap each other and even themselves; without a real union those
 * overlaps show up as white gaps where the fill rule cancels out.
 */
export function glyphRings(strokes, style = DEFAULT_STYLE, ink = []) {
  // Only ink from a photo: its outlines are already clean (no overlaps), so they need no merging.
  if (!strokes.length && Array.isArray(ink) && ink.length) return weighInkRings(ink, style.weight ?? 1);
  const polys = strokes
    .map((s) => strokeOutline(s, style))
    .filter((o) => o.length >= 3)
    .map((o) => [[...o.map(([x, y]) => [x, y]), [o[0][0], o[0][1]]]]);
  // Ink from a photographed template (see scan.js) is already a clean multipolygon in the same coordinates.
  // Light and Bold move its outline in or out, as much as the pen size changes for drawn letters.
  if (Array.isArray(ink)) polys.push(...weighInk(ink, style.weight ?? 1));
  if (!polys.length) return [];
  let merged;
  try {
    merged = polygonClipping.union(...polys);
  } catch {
    merged = polys; // extremely rare numeric failure: fall back to the raw outlines
  }
  // polygon-clipping returns closed rings (last point = first point); drop the duplicate.
  // Also drop zero-area slivers, which would otherwise disturb the letter's width.
  return merged
    .flat()
    .map((ring) => ring.slice(0, -1))
    .filter((r) => r.length >= 3 && Math.abs(signedArea(r)) > 1);
}

function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    a += x0 * y1 - x1 * y0;
  }
  return a / 2;
}

/** One SVG path for a whole letter. */
export function glyphSvg(strokes, style = DEFAULT_STYLE, ink = []) {
  return glyphRings(strokes, style, ink).map(outlineToSvg).join('');
}

/** Builds an opentype.js glyph from the strokes of one character. */
function buildGlyph(char, strokes, style, ink) {
  const rings = glyphRings(strokes, style, ink);
  if (!rings.length) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  for (const r of rings) for (const [x] of r) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
  const shift = SIDE_BEARING - minX;

  const path = new opentype.Path();
  for (const ring of rings) {
    // Font coordinates: y goes up from the baseline. Flipping every ring keeps the
    // outer/hole orientation from the union consistent.
    const o = ring.map(([x, y]) => [Math.round((x + shift) * 10) / 10, Math.round((BASELINE - y) * 10) / 10]);
    const n = o.length;
    path.moveTo(o[0][0], o[0][1]);
    for (let i = 0; i < n; i++) {
      const [x0, y0] = o[i];
      const [x1, y1] = o[(i + 1) % n];
      path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
    }
    path.close();
  }

  return new opentype.Glyph({
    name: glyphName(char),
    unicode: char.codePointAt(0),
    advanceWidth: Math.round(maxX - minX + SIDE_BEARING * 2),
    path,
  });
}

function glyphName(char) {
  const cp = char.codePointAt(0);
  if (/[A-Za-z0-9]/.test(char)) return char === char.toUpperCase() && /[a-z]/i.test(char) ? char : char;
  return 'uni' + cp.toString(16).toUpperCase().padStart(4, '0');
}

// Variants of one family and their OS/2 weight class (opentype.js sets the bold flags from it).
export const VARIANTS = { Light: { weightClass: 300 }, Regular: { weightClass: 400 }, Bold: { weightClass: 700 } };

/**
 * @param {string} familyName
 * @param {Record<string, {strokes: any[], ink?: any[]}>} glyphs  keyed by character; ink: outlines from a photo
 * @param {{style?: object, variant?: 'Light'|'Regular'|'Bold'}} [options]
 * @returns {opentype.Font}
 */
export function buildFont(familyName, glyphs, { style = DEFAULT_STYLE, variant = 'Regular' } = {}) {
  const list = [
    new opentype.Glyph({ name: '.notdef', advanceWidth: 500, path: new opentype.Path() }),
    new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: SPACE_WIDTH, path: new opentype.Path() }),
  ];
  for (const [char, g] of Object.entries(glyphs)) {
    if (char === ' ') continue;
    const glyph = buildGlyph(char, g.strokes || [], style, g.ink);
    if (glyph) list.push(glyph);
  }
  const v = VARIANTS[variant] ?? VARIANTS.Regular;
  return new opentype.Font({
    familyName: familyName || 'Mijn Handschrift',
    styleName: variant in VARIANTS ? variant : 'Regular',
    weightClass: v.weightClass,
    unitsPerEm: EM,
    ascender: ASCENDER,
    descender: DESCENDER,
    designer: 'Made with Letters',
    license: 'This font was made by its owner with Letters. The owner holds all rights.',
    glyphs: list,
  });
}

/** OTF (CFF outlines) as ArrayBuffer. */
export function toOtf(font) {
  return font.toArrayBuffer();
}

/** TTF (TrueType outlines) as ArrayBuffer, converted from the OTF. */
export async function toTtf(font) {
  const { Font } = await import('fonteditor-core');
  const otf = toOtf(font);
  const f = Font.create(otf, { type: 'otf' });
  const out = f.write({ type: 'ttf', toBuffer: false });
  return out instanceof ArrayBuffer ? out : out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

export function fileBaseName(familyName) {
  return (familyName || 'mijn-handschrift').trim().replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'lettertype';
}

// Our fonts have no kerning table, so opentype.js must not look for one.
const NO_KERN = { kerning: false };

/** Split text into lines no wider than maxWidth (in px at the given size); respects existing newlines. */
export function wrapText(font, text, size, maxWidth) {
  const lines = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && font.getAdvanceWidth(next, size, NO_KERN) > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

/**
 * The text set in the user's font as a standalone SVG: real vector outlines, no font file needed.
 * @param {opentype.Font} font
 * @returns {string} SVG document
 */
export function textToSvg(font, text, { size = 96, color = '#1e2430', maxWidth = 1600, padding = 40 } = {}) {
  const lineHeight = size * 1.25;
  const lines = wrapText(font, text, size, maxWidth);
  const ascent = (ASCENDER / EM) * size;
  let width = 0;
  const paths = lines.map((line, i) => {
    width = Math.max(width, font.getAdvanceWidth(line, size, NO_KERN));
    return font.getPath(line, padding, padding + ascent + i * lineHeight, size, NO_KERN).toPathData(2);
  });
  const w = Math.ceil(width + padding * 2);
  const h = Math.ceil(padding * 2 + ascent + (lines.length - 1) * lineHeight + (-DESCENDER / EM) * size);
  const body = paths.filter(Boolean).map((d) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><g fill="${color}">${body}</g></svg>`;
}
