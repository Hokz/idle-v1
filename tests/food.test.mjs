// M17: food. Each food regenerates HP and mana every 2 s for its own time; the
// time adds up to a ceiling (60 min), past which "You are full."; usable items
// (potions and food) go on the hotkey bar and are used from the bag too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/food.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import {
  createCharacter, step, useItem, useHotkey, setHotkey, addItemToHotbar, removeItemFromHotbar, hotbarView, view, STATE_VERSION,
} from '../src/engine/engine.js';
import { addItem, countOf, maxHpOf } from '../src/engine/items.js';
import { fedMs } from '../src/engine/food.js';
import { migrate } from '../src/save/save.js';
import { tuningGroups, applyTuning } from '../src/data/tuning.js';

const MIN = 60000;
const char = (vocation = 'knight', level = 8) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed: 5 });
  s.settings.autoEquip = false;
  return s;
};
const noAutoFood = (s) => {
  for (const e of s.hotbar.slots) if (e?.kind === 'item' && ITEMS[e.id].kind === 'food') e.auto = false;
  return s;
};

test('cheese: 5 HP and 5 mana every 2 s for 5 minutes; drops from rats', () => {
  assert.deepEqual([F.FOODS.cheese.hp, F.FOODS.cheese.mana, F.FOODS.cheese.durationMs], [5, 5, 5 * MIN]);
  assert.equal(F.FOOD_TICK_MS, 2000);
  assert.equal(F.FOOD_MAX_MS, 60 * MIN);
  assert.equal(ITEMS.cheese.kind, 'food');
  assert.ok(MONSTERS.rat.loot.some((l) => l.id === 'cheese'));
});

test('eating regenerates every 2 s, in the city too, and ends with the food time', () => {
  applyTuning({ alimentacao: { NATURAL_REGEN_ON: 0 } });
  try {
    let s = noAutoFood(char('sorcerer', 20));
    addItem(s, 'cheese', 1);
    s.player.hp = 10;
    s.player.mana = 10;
    s = useItem(s, 'cheese');
    assert.equal(countOf(s, 'cheese'), 0);
    assert.equal(fedMs(s), 5 * MIN);
    assert.ok(s.log.at(-1).text.includes('Cheese'));
    s = step(s, 1900);
    assert.equal(s.player.hp, 10, 'nothing before 2 s');
    s = step(s, 100);
    assert.deepEqual([s.player.hp, s.player.mana], [15, 15]);
    s = step(s, 10000);
    assert.deepEqual([s.player.hp, s.player.mana], [40, 40]);
    s = step(s, 5 * MIN);
    assert.equal(fedMs(s), 0);
    const hp = s.player.hp;
    assert.equal(hp, Math.min(maxHpOf(s), 10 + 5 * 150), '150 ticks in 5 minutes, up to the maximum');
    s = step(s, MIN);
    assert.equal(s.player.hp, hp, 'hungry: no regeneration');
  } finally {
    applyTuning({});
  }
});

test('food time adds up to 60 minutes; past that, "You are full."', () => {
  let s = noAutoFood(char());
  addItem(s, 'cheese', 20);
  for (let i = 0; i < 11; i++) s = useItem(s, 'cheese');
  assert.equal(fedMs(s), 55 * MIN);
  s = useItem(s, 'cheese'); // 55 + 5 >= 60
  assert.equal(fedMs(s), 55 * MIN);
  assert.equal(countOf(s, 'cheese'), 9, 'the cheese is not eaten');
  assert.equal(s.log.at(-1).text, 'You are full.');
  s = step(s, 1000);
  s = useItem(s, 'cheese');
  assert.equal(fedMs(s), 60 * MIN - 1000, 'just under the ceiling: eaten');
  assert.equal(view(s).food.maxMs, 60 * MIN);
});

test('food on the bar is eaten on its own when the character gets hungry', () => {
  let s = char();
  assert.ok(s.hotbar.slots.some((e) => e?.kind === 'item' && e.id === 'cheese' && e.auto), 'cheese on the default bar');
  addItem(s, 'cheese', 2);
  s = step(s, 100);
  assert.equal(countOf(s, 'cheese'), 1, 'eats one when hungry');
  s = step(s, 4 * MIN);
  assert.equal(countOf(s, 'cheese'), 1, 'still fed: does not eat');
  s = step(s, MIN + 200);
  assert.equal(countOf(s, 'cheese'), 0, 'eats the next one when the first ends');
});

test('usable items go on and off the bar; the bar uses them; the bag uses them', () => {
  let s = char();
  s = removeItemFromHotbar(s, 'cheese');
  assert.ok(!s.hotbar.slots.some((e) => e?.id === 'cheese'));
  assert.equal(s.hotbar.custom, true);
  s = addItemToHotbar(s, 'cheese');
  const i = s.hotbar.slots.findIndex((e) => e?.id === 'cheese');
  assert.ok(i >= 0);
  s = addItemToHotbar(s, 'cheese');
  assert.equal(s.hotbar.slots.filter((e) => e?.id === 'cheese').length, 1, 'only once');
  assert.match(s.log.at(-1).text, /já está na barra/);
  s.hotbar.slots[i].auto = false;
  addItem(s, 'cheese', 1);
  s = useHotkey(s, i);
  assert.equal(fedMs(s), 5 * MIN);
  s = setHotkey(s, 0, { kind: 'item', id: 'health_potion' });
  assert.equal(s.hotbar.slots[0].kind, 'item');
  s = setHotkey(s, 1, { kind: 'potion', id: 'mana_potion' }); // M15 name still accepted
  assert.equal(s.hotbar.slots[1].kind, 'item');
  s = setHotkey(s, 2, { kind: 'item', id: 'green_dragon_scale' });
  assert.notEqual(s.hotbar.slots[2]?.id, 'green_dragon_scale', 'loot is not usable');
  const hv = hotbarView(s).slots[i];
  assert.equal(hv.itemKind, 'food');
  assert.equal(hv.count, 0);
  addItem(s, 'health_potion', 1);
  s.player.hp = 50;
  s = useItem(s, 'health_potion');
  assert.ok(s.player.hp > 50);
});

test('with only food regenerating, a hungry character does not regenerate out of combat', () => {
  applyTuning({ alimentacao: { NATURAL_REGEN_ON: 0 } });
  try {
    let s = noAutoFood(char());
    s.player.hp = 1;
    s = step(s, 1000);
    assert.equal(s.player.hp, 1);
  } finally {
    applyTuning({});
  }
  let s = char();
  s.player.hp = 1;
  s = step(s, 1000);
  assert.ok(s.player.hp > 1, 'natural regeneration on by default');
  assert.ok(s.player.hp <= maxHpOf(s));
});

test('food numbers are on the Ajustes screen', () => {
  const g = tuningGroups().find((x) => x.id === 'alimentacao');
  assert.ok(g);
  for (const k of ['FOOD_TICK_MS', 'FOOD_MAX_MS', 'NATURAL_REGEN_ON', 'cheese.hp', 'cheese.mana', 'cheese.durationMs']) assert.ok(k in g.fields, k);
  applyTuning({ alimentacao: { 'cheese.hp': 9 } });
  assert.equal(F.FOODS.cheese.hp, 9);
  applyTuning({});
  assert.equal(F.FOODS.cheese.hp, 5);
});

test('save v16: potion slots become item slots and the character is not fed', () => {
  const s = char();
  s.version = 16;
  delete s.food;
  s.hotbar.slots = s.hotbar.slots.map((e) => (e?.kind === 'item' && e.id !== 'cheese' ? { ...e, kind: 'potion' } : e?.id === 'cheese' ? null : e));
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.food, { line: [], tickMs: 0 });
  assert.ok(!m.hotbar.slots.some((e) => e?.kind === 'potion'));
  const after = step(m, 100);
  assert.ok(after.hotbar.slots.some((e) => e?.id === 'cheese'), 'default bar rebuilt with the cheese');
});

test('C3.1: the foods the creatures drop, with the global time (Canary foods.lua x 12 s)', () => {
  const S = 1000;
  const want = { cherry: 12, cookie: 24, green_mushroom: 60, fish: 144, meat: 180, ham: 360, fire_mushroom: 432, dragon_ham: 720 };
  for (const [id, sec] of Object.entries(want)) {
    assert.deepEqual([F.FOODS[id].hp, F.FOODS[id].mana, F.FOODS[id].durationMs], [5, 5, sec * S], id);
    assert.equal(ITEMS[id].kind, 'food', `${id} is eaten, not auto-sold`);
    assert.ok(Object.values(MONSTERS).some((m) => m.loot.some((l) => l.id === id)), `${id} drops from a creature`);
  }
  let s = noAutoFood(char());
  addItem(s, 'dragon_ham', 1);
  s = useItem(s, 'dragon_ham');
  assert.equal(fedMs(s), 720 * S);
});
