// M24.2: floating numbers like the Tibia client: Canary colours (8-bit index
// -> RGB as OTClient), physical by the target's race, OTClient animation and
// joining, the client's font with a fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { from8bit, DAMAGE_COLORS, RACE_COLORS, TEXTCOLOR } from '../src/data/colors.js';
import { floatFor, floatPos, addFloat, FLOAT_MS, MERGE_MS } from '../src/ui/fx.js';
import { parseOtfont, glyphWidths, DEFAULTS } from '../src/ui/client-font.js';
import { MONSTERS } from '../src/data/monsters.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';

test('8-bit colour -> RGB (OTClient Color::from8bit) and the table of the spec', () => {
  assert.equal(from8bit(154), '#CC33CC');
  assert.equal(from8bit(215), '#FFFFFF');
  assert.equal(from8bit(0), '#000000');
  assert.deepEqual(
    ['energy', 'earth', 'fire', 'ice', 'holy', 'death', 'drown', 'lifedrain', 'agony', 'neutral', 'heal', 'mana', 'manaLoss', 'xp', 'gold'].map((k) => DAMAGE_COLORS[k]),
    ['#CC33CC', '#00FF00', '#FF9900', '#99FFFF', '#FFFF00', '#990000', '#00FFFF', '#FF0000', '#663300', '#990033', '#FF6666', '#6699FF', '#0000FF', '#FFFFFF', '#FFD34D']);
  assert.deepEqual(Object.values(RACE_COLORS), ['#FF0000', '#00FF00', '#999999', '#FF9900', '#CC33CC', '#999999', '#999999', '#990000']);
  assert.equal(TEXTCOLOR.NEUTRALDAMAGE, 109);
});

test('colour by element and by race; heal #FF6666, mana #6699FF, manadrain blue', () => {
  assert.equal(floatFor({ on: 'monster', amount: 9, element: 'physical', race: 'undead' }).color, '#999999');
  assert.equal(floatFor({ on: 'spellhit', amount: 9, element: 'physical', race: 'venom' }).color, '#00FF00');
  assert.equal(floatFor({ on: 'monster', amount: 9, element: 'physical', race: 'fire' }).color, '#FF9900');
  assert.equal(floatFor({ on: 'player', amount: 9, element: 'physical', race: 'undead' }).color, '#FF0000', 'the character bleeds red');
  assert.equal(floatFor({ on: 'monster', amount: 9, element: 'ice', race: 'undead' }).color, '#99FFFF');
  assert.equal(floatFor({ on: 'heal', amount: 9 }).color, '#FF6666');
  assert.equal(floatFor({ on: 'mana', amount: 9 }).color, '#6699FF');
  assert.equal(floatFor({ on: 'player', amount: 9, element: 'manadrain' }).color, '#0000FF');
  for (const on of ['monster', 'spellhit', 'player', 'heal', 'mana', 'xp']) {
    const fl = floatFor({ on, amount: 5, element: 'fire' });
    assert.ok(!/^[+-]/.test(fl.text), fl.text);
  }
});

test('the race comes from the Canary script; hits on creatures carry it', () => {
  assert.equal(MONSTERS.rat.race, 'blood');
  assert.ok(Object.values(MONSTERS).some((m) => m.race === 'undead'));
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 30, seed: 3 }), 'skeletons');
  const hits = [];
  for (let i = 0; i < 120 && hits.length < 3; i++) {
    const before = s.fxSeq;
    s = step(s, 1000);
    hits.push(...s.fx.filter((f) => f.id > before && f.on === 'monster' && f.amount));
  }
  assert.ok(hits.length > 0);
  for (const f of hits) assert.ok(RACE_COLORS[f.race], JSON.stringify(f));
});

test('animation: rises 48 px in 1 s from the top of the SQM + 8, fades after 833 ms', () => {
  const at = (t) => floatPos(t, 100, 200, 32, 20);
  assert.deepEqual(at(0), { x: 106, y: 208, alpha: 1 });
  assert.deepEqual(at(500), { x: 106, y: 184, alpha: 1 });
  const end = at(1000);
  assert.deepEqual([end.x, end.y], [106, 160]);
  assert.equal(end.alpha, 0);
  assert.equal(at(833).alpha, 1);
  assert.ok(at(900).alpha > 0 && at(900).alpha < 1);
  assert.equal(FLOAT_MS, 1000);
});

test('joining: same colour on the same SQM within 400 ms sums; later or other colour does not', () => {
  const list = [];
  const hit = (amount, element, t, x = 3) => addFloat(list, floatFor({ on: 'monster', amount, element, race: 'blood' }), { x, y: 4 }, t);
  hit(10, 'physical', 0);
  hit(5, 'physical', 399);
  assert.deepEqual(list.map((f) => f.text), ['15']);
  hit(7, 'fire', 100);
  assert.deepEqual(list.map((f) => f.text), ['15', '7'], 'physical + fire of one weapon = two numbers');
  hit(2, 'physical', MERGE_MS + 1);
  assert.deepEqual(list.map((f) => f.text), ['15', '7', '2'], 'after 400 ms a new number');
  hit(4, 'physical', 450, 9);
  assert.equal(list.length, 4, 'other SQM: new number');
  assert.equal(MERGE_MS, 400);
});

test('client font: otfont settings, glyph widths from the texture, defaults of the spec', () => {
  assert.deepEqual(DEFAULTS, { glyphW: 16, glyphH: 16, height: 16, spacing: -3, spaceWidth: 4, firstGlyph: 32 });
  const meta = parseOtfont('Font\n  name: verdana-11px-rounded\n  texture: x\n  height: 16\n  glyph-size: 16 16\n  space-width: 4\n  spacing: -3 0\n');
  assert.deepEqual([meta.glyphW, meta.glyphH, meta.height, meta.spacing, meta.spaceWidth, meta.firstGlyph], [16, 16, 16, -3, 4, 32]);
  // a 32x32 texture: 2 glyphs per row; glyph 33 ('!') uses columns 0..4 of its cell
  const alphaAt = (x, y) => (x >= 16 && x <= 20 && y < 10 ? 255 : 0);
  const { widths, perRow } = glyphWidths(meta, 32, 32, alphaAt);
  assert.equal(perRow, 2);
  assert.equal(widths[33], 5);
  assert.equal(widths[32], 4, 'space');
});

test('numbers of different types on one SQM rise in order, one after the other; the same type sums', async () => {
  const { FLOAT_STAGGER } = await import('../src/ui/fx.js');
  const list = [];
  const at = { x: 7, y: 5 };
  const add = (f, t) => addFloat(list, floatFor(f), at, t);
  add({ on: 'player', amount: 10, element: 'physical' }, 0);
  add({ on: 'player', amount: 6, element: 'fire' }, 0);
  add({ on: 'heal', amount: 30 }, 0);
  add({ on: 'player', amount: 4, element: 'fire' }, 50); // fire again before its turn: joins it
  add({ on: 'player', amount: 5, element: 'physical' }, 80); // physical within 400 ms: joins
  assert.deepEqual(list.map((f) => [f.text, f.t0]), [['15', 0], ['10', FLOAT_STAGGER], ['30', 2 * FLOAT_STAGGER]]);
  // apart on screen: at any moment two numbers of the SQM are at least 12 px apart while both show
  for (let t = 0; t < 1500; t += 10) {
    const ys = list.filter((f) => t - f.t0 >= 0 && t - f.t0 < FLOAT_MS).map((f) => floatPos(t - f.t0, 0, 0, 32, 10).y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= 11, `t=${t}: ${ys}`);
  }
  assert.equal(FLOAT_STAGGER, 250);
});
