// Character groups the user can draw, in the order they appear in the overview.
export const GROUPS = [
  { id: 'upper', chars: [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'] },
  { id: 'lower', chars: [...'abcdefghijklmnopqrstuvwxyz'] },
  { id: 'digits', chars: [...'0123456789'] },
  { id: 'punct', chars: [...'.,!?\'"-:;()&@€+=/'] },
  { id: 'accents', chars: [...'éëèêáàäïíóöüúçñ'] },
];

export const ALL_CHARS = GROUPS.flatMap((g) => g.chars);
