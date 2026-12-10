// The character "casts" like in Tibia: the spell words in orange over its head;
// a potion says "Aaaah..." with blue sparkles [CANARY potions.lua, OTCLIENT statictext.cpp].
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, setHotkey, useHotkey, selectHunt, step } from '../src/engine/engine.js';
import { HOTBAR_SIZE } from '../src/data/hotbar.js';
import { SPELLS } from '../src/data/spells.js';
import { addSay, sayTick, sayMs, SAY_COLORS, effectFrame } from '../src/ui/fx.js';
import { parseGameAssets, resolve } from '../src/assets/catalog.mjs';

function barWith(s, entries) {
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  entries.forEach((e, i) => { s = setHotkey(s, i, e); });
  return s;
}
const newFx = (s, seen) => s.fx.filter((f) => f.id > seen);

test('a healing spell says its words and sparkles blue; a potion says "Aaaah..."', () => {
  let s = createCharacter({ name: 'T', vocation: 'knight', seed: 1, level: 100 });
  s = barWith(s, [{ kind: 'spell', id: 'wound_cleansing' }, { kind: 'item', id: 'health_potion' }]);
  s.inventory.push({ id: 'health_potion', count: 5 });
  s.player.hp = 100;
  s.player.mana = 1000;
  let seen = s.fxSeq;
  s = useHotkey(s, 0);
  let fx = newFx(s, seen);
  assert.deepEqual(fx.filter((f) => f.on === 'say').map((f) => f.text), ['exura ico']);
  assert.equal(fx.find((f) => f.on === 'say').kind, 'spell');
  assert.deepEqual(fx.filter((f) => f.on === 'magic').map((f) => f.effect), ['magic_blue']);
  seen = s.fxSeq;
  s = useHotkey(s, 1);
  fx = newFx(s, seen);
  assert.deepEqual(fx.filter((f) => f.on === 'say').map((f) => f.text), ['Aaaah...']);
  assert.equal(fx.find((f) => f.on === 'say').kind, 'potion');
  assert.deepEqual(fx.filter((f) => f.on === 'magic').map((f) => f.effect), ['magic_blue']);
});

test('every attack spell cast in a hunt says its own words', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'sorcerer', seed: 5, level: 30 }), 'cyclops');
  let seen = 0, said = 0;
  for (let i = 0; i < 300 && said < 3; i++) {
    s = step(s, 1000);
    for (const f of newFx(s, seen)) if (f.on === 'say' && f.text !== 'Aaaah...') {
      assert.ok(Object.values(SPELLS).some((sp) => sp.words === f.text), f.text);
      said++;
    }
    seen = s.fxSeq;
  }
  assert.ok(said >= 3, 'spells were cast and said');
});

test('speech: client timing, stacking on one SQM and order of leaving', () => {
  assert.equal(SAY_COLORS.spell, '#EFEF00', 'spell words: yellow, like the player speaking');
  assert.equal(SAY_COLORS.potion, '#FE6500', '"Aaaah...": orange');
  assert.equal(sayMs('exura'), 3000, 'minimum 3 s');
  assert.equal(sayMs('x'.repeat(60)), 3600, '60 ms per character');
  const list = [];
  addSay(list, 'exori', { x: 1, y: 1 }, 0);
  addSay(list, 'exura', { x: 1, y: 1 }, 1000);
  addSay(list, 'exura', { x: 2, y: 1 }, 1000);
  assert.equal(list.length, 2, 'one block per SQM');
  assert.deepEqual(list[0].lines.map((l) => l.text), ['exori', 'exura']);
  addSay(list, 'Aaaah...', { x: 1, y: 1 }, 1000, SAY_COLORS.potion);
  assert.deepEqual(list[0].lines.map((l) => l.color), [SAY_COLORS.spell, SAY_COLORS.spell, SAY_COLORS.potion], 'each line keeps its colour');
  list[0].lines.pop();
  sayTick(list, 3000);
  assert.deepEqual(list[0].lines.map((l) => l.text), ['exura'], 'the oldest line leaves first');
  sayTick(list, 4000);
  assert.equal(list.length, 0);
  for (let i = 0; i < 15; i++) addSay(list, `l${i}`, { x: 0, y: 0 }, 0);
  assert.equal(list[0].lines.length, 11, 'the client keeps at most 11 lines');
});

test('effect.magic_blue exists in the repository art and animates 75 ms a frame', () => {
  const doc = JSON.parse(readFileSync(new URL('../assets/catalog/game-assets.json', import.meta.url)));
  const pack = JSON.parse(readFileSync(new URL('../assets/packs/gi-original/pack.json', import.meta.url)));
  const cat = parseGameAssets(doc, { packManifests: { 'gi-original': pack } });
  const r = resolve(cat, 'effect.magic_blue');
  assert.equal(r.status, 'ok');
  assert.equal(r.pack.provenance.author, 'Global Idle project', 'own art, never client art');
  assert.equal(effectFrame(0, 6), 0);
  assert.equal(effectFrame(449, 6), 5);
  assert.equal(effectFrame(450, 6), null);
});
