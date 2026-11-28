// The user's font project, saved automatically in this browser.
const KEY = 'letters.project.v1';

// A new font gets a playful random name, such as "Zonnige Vulpen".
const ADJECTIVES = ['Zonnige', 'Vrolijke', 'Zachte', 'Dappere', 'Kleine', 'Wilde', 'Lieve', 'Speelse', 'Rustige', 'Zwierige', 'Snelle', 'Verse', 'Warme', 'Gouden', 'Blije'];
const NOUNS = ['Vulpen', 'Krul', 'Inktvis', 'Pluim', 'Zwaluw', 'Wolk', 'Golf', 'Kiezel', 'Veer', 'Ster', 'Mus', 'Tulp', 'Krijt', 'Letter', 'Lus'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
export const randomName = () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
const OLD_DEFAULT_NAME = 'Mijn Handschrift';

function empty() {
  return { version: 1, name: randomName(), size: 60, glyphs: {} };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = { ...empty(), ...JSON.parse(raw) };
      if (saved.name === OLD_DEFAULT_NAME) saved.name = randomName();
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
  if (!g?.strokes.length) return;
  g.strokes.pop();
  if (!g.strokes.length) delete project.glyphs[char];
  save();
}

export function clearGlyph(char) {
  delete project.glyphs[char];
  save();
}

export function drawnCount() {
  return Object.values(project.glyphs).filter((g) => g.strokes?.length).length;
}

export function exportJson() {
  return JSON.stringify(project);
}

export function importJson(text) {
  const data = JSON.parse(text);
  if (typeof data !== 'object' || !data || typeof data.glyphs !== 'object') throw new Error('Geen geldig projectbestand');
  const next = { ...empty(), ...data };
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
