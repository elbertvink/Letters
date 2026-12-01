// The printable template: A4 pages with a box per character, four black corner blocks to find the page in a
// photo, and a small code of blocks along the bottom that says which page it is. Built as a PDF right here,
// without any library or server. All positions are in PDF points (1/72 inch), measured from the top left.
import { ALL_CHARS } from './charsets.js';
import { BASELINE, X_HEIGHT, CAP_HEIGHT, EM } from './font.js';

export const PAGE_W = 595.28;
export const PAGE_H = 841.89;
export const MARGIN = 28;
export const MARKER = 28;
export const COLS = 6;
export const ROWS = 6;
export const PER_PAGE = COLS * ROWS;
export const CELL = 80;
const GRID_TOP = 122;
const ROW_PITCH = 106;
const LABEL_GAP = 13;

/** Centres of the four corner blocks, clockwise from top left. */
export const MARKERS = [
  [MARGIN + MARKER / 2, MARGIN + MARKER / 2],
  [PAGE_W - MARGIN - MARKER / 2, MARGIN + MARKER / 2],
  [PAGE_W - MARGIN - MARKER / 2, PAGE_H - MARGIN - MARKER / 2],
  [MARGIN + MARKER / 2, PAGE_H - MARGIN - MARKER / 2],
];

// The page code: 6 small blocks between the bottom corner blocks. Slot 0 is always black, slot 5 always white,
// slots 1-3 hold the page number (0-7) and slot 4 makes the count of black blocks in slots 1-4 even.
export const CODE_SIZE = 12;
const CODE_PITCH = 22;
export const CODE_SLOTS = Array.from({ length: 6 }, (_, i) => [PAGE_W / 2 + (i - 2.5) * CODE_PITCH, PAGE_H - MARGIN - MARKER / 2]);
/** A known blank spot in the left margin, to compare the code blocks with. */
export const PAPER_SPOT = [MARGIN + MARKER / 2, PAGE_H / 2];

export function codeBits(page) {
  const b = [(page >> 2) & 1, (page >> 1) & 1, page & 1];
  const parity = (b[0] + b[1] + b[2]) % 2;
  return [1, ...b, parity, 0];
}

/** Page number from the 6 code bits, or -1 when they do not form a valid code. */
export function pageFromBits(bits) {
  if (bits.length !== 6 || bits[0] !== 1 || bits[5] !== 0) return -1;
  if ((bits[1] + bits[2] + bits[3] + bits[4]) % 2) return -1;
  return bits[1] * 4 + bits[2] * 2 + bits[3];
}

export const pageCount = (chars = ALL_CHARS) => Math.ceil(chars.length / PER_PAGE);

/** The boxes on one page: character and the box's top-left corner. */
export function pageCells(page, chars = ALL_CHARS) {
  const gap = (PAGE_W - 2 * 40 - COLS * CELL) / (COLS - 1);
  return chars.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((char, i) => ({
    char,
    x: 40 + (i % COLS) * (CELL + gap),
    y: GRID_TOP + Math.floor(i / COLS) * ROW_PITCH + LABEL_GAP,
  }));
}

// ---- PDF writing ----

// Helvetica in WinAnsi covers our accented letters and the euro sign; everything else becomes "?".
const WIN_EXTRA = { '€': 0x80, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '–': 0x96, '—': 0x97, '…': 0x85, '·': 0xb7 };
function pdfString(text) {
  let out = '(';
  for (const ch of text) {
    let code = WIN_EXTRA[ch] ?? ch.codePointAt(0);
    if (code > 255) code = 63;
    if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch;
    else if (code < 32 || code > 126) out += '\\' + code.toString(8).padStart(3, '0');
    else out += ch;
  }
  return out + ')';
}

const n = (v) => (Math.round(v * 100) / 100).toString();
const fy = (y) => PAGE_H - y; // top-left layout → PDF's bottom-left origin

// Rough Helvetica widths (per 1000), enough to centre short labels.
const textWidth = (text, size) => [...text].length * size * 0.56;

function pageContent(page, chars, texts) {
  const total = pageCount(chars);
  const ops = [];
  const text = (str, x, y, size, font = 'F1', gray = 0) => {
    ops.push(`${n(gray)} g BT /${font} ${n(size)} Tf ${n(x)} ${n(fy(y))} Td ${pdfString(str)} Tj ET`);
  };
  const rect = (x, y, w, h) => ops.push(`${n(x)} ${n(fy(y + h))} ${n(w)} ${n(h)} re f`);

  // Corner blocks and page code.
  ops.push('0 g');
  for (const [cx, cy] of MARKERS) rect(cx - MARKER / 2, cy - MARKER / 2, MARKER, MARKER);
  codeBits(page).forEach((bit, i) => {
    const [cx, cy] = CODE_SLOTS[i];
    if (bit) rect(cx - CODE_SIZE / 2, cy - CODE_SIZE / 2, CODE_SIZE, CODE_SIZE);
  });

  // Header, between the top corner blocks.
  const left = MARGIN + MARKER + 14;
  text(texts.title, left, MARGIN + 19, 17, 'F2');
  text(texts.page.replace('{page}', page + 1).replace('{total}', total), left, MARGIN + 36, 10, 'F1', 0.3);
  text(texts.howto, 40, 88, 9.5, 'F1', 0.25);
  text(texts.howto2, 40, 101, 9.5, 'F1', 0.25);
  if (texts.name) text(texts.name, PAGE_W - MARGIN - MARKER - 14 - textWidth(texts.name, 10), MARGIN + 19, 10, 'F1', 0.3);

  for (const { char, x, y } of pageCells(page, chars)) {
    text(char, x + 1, y - 4, 10, 'F2');
    // Light guide lines (cap height, x-height, baseline), the same as in the drawing screen.
    const s = CELL / EM;
    ops.push('0.5 w 0.84 G [2 2] 0 d');
    for (const ly of [BASELINE - CAP_HEIGHT, BASELINE - X_HEIGHT]) ops.push(`${n(x)} ${n(fy(y + ly * s))} m ${n(x + CELL)} ${n(fy(y + ly * s))} l S`);
    ops.push('[] 0 d 0.6 w 0.78 G');
    ops.push(`${n(x)} ${n(fy(y + BASELINE * s))} m ${n(x + CELL)} ${n(fy(y + BASELINE * s))} l S`);
    ops.push(`${n(x)} ${n(fy(y + CELL))} ${n(CELL)} ${n(CELL)} re S`);
  }
  return ops.join('\n');
}

/**
 * The template as a PDF file.
 * @param {{title: string, page: string, howto: string, howto2: string, name?: string}} texts  page uses {page} and {total}
 * @returns {Uint8Array}
 */
export function templatePdf(texts, chars = ALL_CHARS) {
  const pages = pageCount(chars);
  const objects = [];
  const add = (body) => objects.push(body); // object number = index + 1
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // pages tree, filled in below
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (let p = 0; p < pages; p++) {
    const content = latin1(pageContent(p, chars, texts));
    objects.push({ stream: content });
    const contentNo = objects.length;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(PAGE_W)} ${n(PAGE_H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentNo} 0 R >>`,
    );
    kids.push(`${objects.length} 0 R`);
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`;

  const chunks = [];
  let length = 0;
  const push = (bytes) => {
    chunks.push(bytes);
    length += bytes.length;
  };
  push(latin1('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'));
  const offsets = [];
  objects.forEach((obj, i) => {
    offsets.push(length);
    if (typeof obj === 'string') push(latin1(`${i + 1} 0 obj\n${obj}\nendobj\n`));
    else {
      push(latin1(`${i + 1} 0 obj\n<< /Length ${obj.stream.length} >>\nstream\n`));
      push(obj.stream);
      push(latin1('\nendstream\nendobj\n'));
    }
  });
  const xref = length;
  let tail = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) tail += `${String(o).padStart(10, '0')} 00000 n \n`;
  tail += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  push(latin1(tail));

  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

function latin1(str) {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) out[i] = str.charCodeAt(i) & 255;
  return out;
}
