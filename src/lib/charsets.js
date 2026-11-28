// Character groups the user can draw, in the order they appear in the overview.
export const GROUPS = [
  { id: 'upper', label: 'Hoofdletters', chars: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'] },
  { id: 'lower', label: 'Kleine letters', chars: [...'abcdefghijklmnopqrstuvwxyz'] },
  { id: 'digits', label: 'Cijfers', chars: [...'0123456789'] },
  { id: 'punct', label: 'Leestekens', chars: [...'.,!?\'"-:;()&@€+=/'] },
  { id: 'accents', label: 'Met accent', chars: [...'éëèêáàäïíóöüúçñ'] },
];

export const ALL_CHARS = GROUPS.flatMap((g) => g.chars);

export const SAMPLE_TEXT = 'De quick brown fox springt over de luie hond. Zwijg, schrijf je mooie brief maar!';
