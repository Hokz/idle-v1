// M15: hotkey bar. 12 slots with spells or potions; order = priority of the
// automatic use; the player can use a slot; cooldowns are respected.
import { ITEMS } from '../src/data/items.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS } from '../src/data/spells.js';
import { HOTBAR_SIZE, HOTBAR_KEYS } from '../src/data/hotbar.js';
import {
  createCharacter, selectHunt, step, useHotkey, setHotkey, moveHotkey, setHotkeyAuto, resetHotbar, hotbarView, STATE_VERSION,
} from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';
import { countOf } from '../src/engine/items.js';

const char = (vocation = 'sorcerer', level = 60, seed = 3) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed });
  s.settings.autoEquip = false;
  return s;
};
const ids = (s) => s.hotbar.slots.map((e) => e?.id ?? null);

test('a new character gets the default bar: heals, potions, food, then attacks; 12 slots, F1..F12', () => {
  const s = char();
  assert.equal(s.hotbar.slots.length, HOTBAR_SIZE);
  assert.equal(HOTBAR_KEYS.length, HOTBAR_SIZE);
  assert.equal(s.hotbar.custom, false);
  const kinds = s.hotbar.slots.map((e) => (e.kind === 'item' ? (ITEMS[e.id].kind === 'food' ? 'f' : 'p') : SPELLS[e.id].group[0]));
  assert.match(kinds.join(''), /^h+p+f+a+$/);
  assert.ok(s.hotbar.slots.every((e) => e.auto));
});

test('the default bar follows the level until the player edits it', () => {
  let s = char('sorcerer', 8);
  assert.ok(!ids(s).includes('intense_healing'));
  s.player.level = 20;
  s = step(s, 100);
  assert.ok(ids(s).includes('intense_healing'));
  s = setHotkey(s, 0, null);
  assert.equal(s.hotbar.custom, true);
  s.player.level = 30;
  s = step(s, 100);
  assert.ok(!ids(s).includes('ultimate_healing'), 'edited bar is kept as the player left it');
  s = resetHotbar(s);
  assert.ok(ids(s).includes('ultimate_healing'));
});

test('editing: set, move, auto off, invalid entries refused', () => {
  let s = char();
  s = setHotkey(s, 11, { kind: 'spell', id: 'buzz' });
  assert.equal(s.hotbar.slots[11].id, 'buzz');
  s = moveHotkey(s, 11, 0);
  assert.equal(s.hotbar.slots[0].id, 'buzz');
  s = setHotkeyAuto(s, 0, false);
  assert.equal(s.hotbar.slots[0].auto, false);
  const before = JSON.stringify(s.hotbar.slots);
  s = setHotkey(s, 1, { kind: 'spell', id: 'brutal_strike' }); // knight spell
  s = setHotkey(s, 1, { kind: 'potion', id: 'nope' });
  assert.equal(JSON.stringify(s.hotbar.slots), before);
});

test('a spell not on the bar is never cast on its own', () => {
  let s = char();
  s = setHotkey(s, 0, null);
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  s = setHotkey(s, 0, { kind: 'spell', id: 'buzz' });
  s = selectHunt(s, 'cyclops', { ignoreLevel: true });
  s = step(s, 120000);
  const used = new Set(s.log.filter((l) => /^Você usa /.test(l.text)).map((l) => l.text.match(/^Você usa ([^(]+) \(/)[1].trim()));
  assert.ok(used.size > 0, 'buzz was cast');
  assert.deepEqual([...used], ['Buzz']);
});

test('order is priority: of two ready attacks the first slot goes first', () => {
  const run = (first, second) => {
    let s = char();
    for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
    s = setHotkey(s, 0, { kind: 'spell', id: first });
    s = setHotkey(s, 1, { kind: 'spell', id: second });
    s = selectHunt(s, 'cyclops', { ignoreLevel: true });
    s = step(s, 60000);
    return s.log.find((l) => /^Você usa /.test(l.text))?.text;
  };
  assert.match(run('energy_strike', 'flame_strike'), /Energy Strike/);
  assert.match(run('flame_strike', 'energy_strike'), /Flame Strike/);
});

test('a slot on manual only is not used on its own', () => {
  let s = char();
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  s = setHotkey(s, 0, { kind: 'spell', id: 'buzz', auto: false });
  s = selectHunt(s, 'cyclops', { ignoreLevel: true });
  s = step(s, 60000);
  assert.ok(!s.log.some((l) => /Buzz/.test(l.text)));
});

test('manual use: heal anytime, then the cooldown counts down to zero', () => {
  let s = char();
  s.player.hp = 100;
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  s = setHotkey(s, 0, { kind: 'spell', id: 'ultimate_healing' });
  s = useHotkey(s, 0);
  assert.ok(s.player.hp > 100);
  let v = hotbarView(s).slots[0];
  assert.equal(v.leftMs, SPELLS.ultimate_healing.cooldownMs);
  const hp = s.player.hp;
  s = useHotkey(s, 0);
  assert.equal(s.player.hp, hp, 'on cooldown: nothing happens');
  assert.match(hotbarView(s).msg, /espere/);
  s = step(s, SPELLS.ultimate_healing.cooldownMs);
  v = hotbarView(s).slots[0];
  assert.equal(v.leftMs, 0);
});

test('manual attack needs a creature; potions are drunk from the bag', () => {
  let s = char();
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  s = setHotkey(s, 0, { kind: 'spell', id: 'buzz' });
  s = useHotkey(s, 0);
  assert.match(hotbarView(s).msg, /nenhuma criatura/);
  s = setHotkey(s, 1, { kind: 'potion', id: 'mana_potion' });
  assert.equal(hotbarView(s).slots[1].problem, 'acabou');
  s.inventory.push({ id: 'mana_potion', count: 3 });
  s.player.mana = 0;
  s = useHotkey(s, 1);
  assert.equal(countOf(s, 'mana_potion'), 2);
  assert.ok(s.player.mana > 0);
  assert.ok(hotbarView(s).slots[1].leftMs > 0);
});

test('refill no longer follows the bar: it buys the refill list (M21.2)', () => {
  let s = char();
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  s.gold = 100000;
  s.settings.refillList = [{ id: 'mana_potion', qty: 15 }];
  s = setHotkey(s, 0, { kind: 'potion', id: 'health_potion' });
  s = selectHunt(s, 'cyclops', { ignoreLevel: true });
  assert.equal(countOf(s, 'mana_potion'), 15);
  assert.equal(countOf(s, 'health_potion'), 0, 'on the bar but not on the list');
});

test('old saves get the default bar', () => {
  const s = char();
  const old = structuredClone(s);
  old.version = 15;
  delete old.hotbar;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  const after = step(m, 100);
  assert.deepEqual(ids(after), ids(s));
});
