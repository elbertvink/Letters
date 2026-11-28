// The whole font family in one zip: Light, Regular and Bold as TTF and OTF, plus a variable font.
import { zipSync } from 'fflate';
import { buildFont, toOtf, toTtf, fileBaseName } from './font.js';
import { buildVariableFont } from './variable.js';

/**
 * @param {string} name  family name
 * @param {Record<string, {strokes: any[]}>} glyphs
 * @param {{taper: boolean, straighten: number, light: number, bold: number}} settings
 * @returns {Promise<{zip: Uint8Array, files: string[]}>}
 */
export async function buildFamilyZip(name, glyphs, { taper = true, straighten = 0, light = 0.6, bold = 1.5 } = {}) {
  const base = fileBaseName(name);
  const files = {};
  for (const [variant, weight] of [['Light', light], ['Regular', 1], ['Bold', bold]]) {
    const font = buildFont(name, glyphs, { style: { taper, straighten, weight }, variant });
    files[`${base}-${variant}.otf`] = new Uint8Array(toOtf(font));
    files[`${base}-${variant}.ttf`] = new Uint8Array(await toTtf(font));
  }
  files[`${base}-Variable.ttf`] = new Uint8Array(buildVariableFont(name, glyphs, { taper, straighten, light, bold }));
  // Fonts are already compact; storing keeps zipping fast on phones.
  const zip = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [`${base}/${k}`, [v, { level: 0 }]])));
  return { zip, files: Object.keys(files) };
}
