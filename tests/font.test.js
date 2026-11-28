import { test } from 'node:test';
import assert from 'node:assert/strict';
import opentype from 'opentype.js';
import { buildFont, toOtf, toTtf } from '../src/lib/font.js';

const line = (x0, y0, x1, y1) => ({
  size: 60,
  pen: false,
  points: Array.from({ length: 20 }, (_, i) => [x0 + ((x1 - x0) * i) / 19, y0 + ((y1 - y0) * i) / 19, 0.5]),
});

const glyphs = {
  A: { strokes: [line(100, 750, 300, 100), line(300, 100, 500, 750), line(180, 500, 420, 500)] },
  o: { strokes: [line(100, 500, 300, 700)] },
  b: { strokes: [] },
};

test('builds a valid OTF with only drawn glyphs', () => {
  const font = opentype.parse(toOtf(buildFont('Test Hand', glyphs)));
  assert.equal(font.getEnglishName('fontFamily'), 'Test Hand');
  assert.ok(font.charToGlyph('A').path.commands.length > 0);
  assert.equal(font.charToGlyph('b').index, 0, 'empty letters fall back to .notdef');
  assert.ok(font.charToGlyph('A').advanceWidth > 400);
  assert.ok(!/\s/.test(font.getEnglishName('postScriptName')), 'PostScript name has no spaces');
});

test('converts to a valid TrueType font', async () => {
  const ttf = await toTtf(buildFont('Test Hand', glyphs));
  const font = opentype.parse(ttf);
  assert.equal(font.outlinesFormat, 'truetype');
  assert.ok(font.charToGlyph('A').path.commands.length > 0);
});
