import { test } from 'node:test';
import assert from 'node:assert/strict';
import opentype from 'opentype.js';
import { inkWidth, weighInk, shiftRing } from '../src/lib/inkweight.js';
import { buildFont, toOtf } from '../src/lib/font.js';

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
// A bar 60 units wide, and a ring (an o) whose line is 60 units thick.
const bar = [[rect(300, 150, 360, 750)]];
const ring = [[rect(200, 400, 500, 750), rect(260, 460, 440, 690)]];

function bounds(ink) {
  const pts = ink.flat(2);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

test('the line thickness of photographed ink is measured', () => {
  assert.ok(Math.abs(inkWidth(bar) - 60) < 8, `bar ${inkWidth(bar)}`);
  assert.ok(Math.abs(inkWidth(ring) - 60) < 8, `ring ${inkWidth(ring)}`);
});

test('Light makes photographed ink thinner and Bold bolder, like the pen size does', () => {
  const width = (ink) => { const [x0, , x1] = bounds(ink); return x1 - x0; };
  assert.equal(weighInk(bar, 1), bar, 'Regular stays exactly as read');
  const light = width(weighInk(bar, 0.5));
  const bold = width(weighInk(bar, 2));
  // About 60 * 0.5 and 60 * 2 (the measured thickness counts the bar's ends too, so it is a little under 60).
  assert.ok(light > 25 && light < 40, `light ${light}`);
  assert.ok(bold > 105 && bold < 125, `bold ${bold}`);
  // The hole of the o stays a hole, smaller when Bold.
  const o = weighInk(ring, 1.5);
  assert.equal(o.length, 1);
  assert.equal(o[0].length, 2, 'still has its hole');
  const [hx0, , hx1] = bounds([[o[0][1]]]);
  assert.ok(hx1 - hx0 < 180 - 20, `hole narrower: ${hx1 - hx0}`);
});

test('shifted rings keep the same points, for the variable font', () => {
  const own = bar[0][0].slice(0, -1);
  const bold = shiftRing(bar, own, 2);
  const light = shiftRing(bar, own, 0.5);
  assert.equal(bold.length, own.length);
  assert.equal(light.length, own.length);
  assert.ok(bold[0][0] < own[0][0] - 15 && light[0][0] > own[0][0] + 8, `${light[0][0]} < ${own[0][0]} < ${bold[0][0]}?`);
});

test('Light, Regular and Bold fonts differ for photographed letters', () => {
  const glyphs = { I: { strokes: [], ink: bar } };
  const adv = (weight) => opentype.parse(toOtf(buildFont('W', glyphs, { style: { taper: true, straighten: 0, weight } }))).charToGlyph('I').advanceWidth;
  const [l, r, b] = [adv(0.6), adv(1), adv(1.5)];
  assert.ok(l < r && r < b, `${l} < ${r} < ${b}`);
});
