// The user's font project, saved automatically in this browser.
import { i18n } from './i18n.svelte.js';
import { dropLinePieces } from './scan.js';

const KEY = 'letters.project.v1';

// A new font gets a playful random name, such as "Zonnige Vulpen".
const NAMES = {
  nl: {
    adjectives: ['Zonnige', 'Vrolijke', 'Zachte', 'Dappere', 'Kleine', 'Wilde', 'Lieve', 'Speelse', 'Rustige', 'Zwierige', 'Snelle', 'Verse', 'Warme', 'Gouden', 'Blije'],
    nouns: ['Vulpen', 'Krul', 'Inktvis', 'Pluim', 'Zwaluw', 'Wolk', 'Golf', 'Kiezel', 'Veer', 'Ster', 'Mus', 'Tulp', 'Krijt', 'Letter', 'Lus'],
  },
  en: {
    adjectives: ['Sunny', 'Merry', 'Gentle', 'Brave', 'Little', 'Wild', 'Sweet', 'Playful', 'Quiet', 'Swirly', 'Swift', 'Fresh', 'Warm', 'Golden', 'Happy'],
    nouns: ['Pen', 'Curl', 'Squid', 'Plume', 'Swallow', 'Cloud', 'Wave', 'Pebble', 'Feather', 'Star', 'Sparrow', 'Tulip', 'Chalk', 'Letter', 'Loop'],
  },
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomName = () => {
  const n = NAMES[i18n.lang] ?? NAMES.nl;
  return `${pick(n.adjectives)} ${pick(n.nouns)}`;
};
const OLD_DEFAULT_NAME = 'Mijn Handschrift';

function empty() {
  // taper: thin-to-thick by speed; straighten: 0-1; light/bold: pen size factor of those variants.
  return { version: 1, name: randomName(), size: 60, taper: true, straighten: 0, light: 0.6, bold: 1.5, glyphs: {} };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = { ...empty(), ...JSON.parse(raw) };
      if (saved.name === OLD_DEFAULT_NAME) saved.name = randomName();
      // Letters read from a photo before guide-line pieces were filtered out: clean them up.
      for (const g of Object.values(saved.glyphs || {})) if (g?.ink) g.ink = dropLinePieces(g.ink);
      return saved;
    }
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return empty();
}

export const project = $state(load());

let timer;
export function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(project));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, 300);
}

/** How strokes become ink, for every letter at once (see DEFAULT_STYLE in font.js). */
export function penStyle(weight = 1) {
  return { taper: project.taper !== false, straighten: Number(project.straighten) || 0, weight };
}

export function strokesOf(char) {
  return project.glyphs[char]?.strokes ?? [];
}

export function addStroke(char, stroke) {
  if (!project.glyphs[char]) project.glyphs[char] = { strokes: [] };
  project.glyphs[char].strokes.push(stroke);
  save();
}

export function undoStroke(char) {
  const g = project.glyphs[char];
  if (!g?.strokes?.length) return;
  g.strokes.pop();
  if (!hasInk(g)) delete project.glyphs[char];
  save();
}

/** True when a letter has anything on it: drawn strokes or ink from a photographed template. */
export function hasInk(g) {
  return Boolean(g && (g.strokes?.length || g.ink?.length));
}

/**
 * Puts letters read from a photo into the project; they replace what was there before.
 * @returns {Record<string, object|null>} the letters as they were, for restoreGlyphs (undo)
 */
export function setScanned(letters) {
  const before = {};
  for (const { char, ink } of letters) {
    if (!ink?.length) continue;
    if (!(char in before)) before[char] = project.glyphs[char] ? JSON.parse(JSON.stringify(project.glyphs[char])) : null;
    project.glyphs[char] = { strokes: [], ink };
  }
  save();
  return before;
}

/** Puts letters back as they were (see setScanned). */
export function restoreGlyphs(before) {
  for (const [char, g] of Object.entries(before)) {
    if (g) project.glyphs[char] = g;
    else delete project.glyphs[char];
  }
  save();
}

export function clearGlyph(char) {
  delete project.glyphs[char];
  save();
}

export function drawnCount() {
  return Object.values(project.glyphs).filter(hasInk).length;
}

export function exportJson() {
  return JSON.stringify(project);
}

export function importJson(text) {
  const data = JSON.parse(text);
  if (typeof data !== 'object' || !data || typeof data.glyphs !== 'object') throw new Error('Geen geldig projectbestand / not a valid project file');
  const next = { ...empty(), ...data };
  for (const g of Object.values(next.glyphs)) if (g?.ink) g.ink = dropLinePieces(g.ink);
  for (const k of Object.keys(project)) delete project[k];
  Object.assign(project, next);
  save();
}

export function resetProject() {
  const next = empty();
  for (const k of Object.keys(project)) delete project[k];
  Object.assign(project, next);
  save();
}
