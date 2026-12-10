// M18: strategy per hotkey slot: minimum creatures in the area, which creature
// to aim at, mana needed, HP for healing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOTBAR_SIZE } from '../src/data/hotbar.js';
import { createCharacter, selectHunt, step, setHotkey, setHotkeyCond, useHotkey, hotbarView } from '../src/engine/engine.js';
import { orderFoes } from '../src/engine/hotbar.js';

const bare = (vocation = 'sorcerer', level = 60) => {
  let s = createCharacter({ name: 'Teste', vocation, level, seed: 3 });
  s.settings.autoEquip = false;
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  return s;
};
const casts = (s, name) => s.log.filter((l) => l.text.startsWith(`Você usa ${name} `));

test('conditions are kept per slot, clamped, and cleared back to the default', () => {
  let s = bare();
  s = setHotkey(s, 0, { kind: 'spell', id: 'hells_core' });
  s = setHotkeyCond(s, 0, { minCreatures: 3, manaAbove: 0.5 });
  assert.deepEqual(s.hotbar.slots[0].cond, { minCreatures: 3, manaAbove: 0.5 });
  s = setHotkeyCond(s, 0, { minCreatures: 99 });
  assert.equal(s.hotbar.slots[0].cond.minCreatures, 10);
  s = setHotkeyCond(s, 0, { minCreatures: 1, manaAbove: null });
  assert.equal(s.hotbar.slots[0].cond, undefined);
  s = setHotkeyCond(s, 0, { hpBelow: 0.5 }); // not a healing spell: refused
  assert.equal(s.hotbar.slots[0].cond, undefined);
  s = setHotkey(s, 1, { kind: 'spell', id: 'ultimate_healing' });
  s = setHotkeyCond(s, 1, { hpBelow: 0.4 });
  assert.equal(s.hotbar.slots[1].cond.hpBelow, 0.4);
  assert.match(hotbarView(s).slots[1].name, /Ultimate Healing/);
});

test('an area spell waits for the minimum of creatures in its area', () => {
  const run = (min) => {
    let s = bare();
    s = setHotkey(s, 0, { kind: 'spell', id: 'hells_core' });
    s = setHotkeyCond(s, 0, { minCreatures: min });
    s = selectHunt(s, 'cyclops');
    // the log keeps only its last lines: gather the casts second by second
    const seen = [];
    for (let t = 0; t < 60; t++) {
      const before = s.log.at(-1);
      s = step(s, 1000);
      const from = s.log.lastIndexOf(before) + 1;
      seen.push(...casts({ log: s.log.slice(from) }, "Hell's Core"));
    }
    return seen;
  };
  assert.ok(run(1).length > 0);
  assert.equal(run(10).length, 0);
  // every cast with minimum 2 hit at least 2 creatures
  for (const l of run(2)) assert.ok(l.text.split(':')[1].split(',').length >= 2, l.text);
});

test('mana condition: the spell waits for the mana; healing follows its own HP limit', () => {
  let s = bare();
  s = setHotkey(s, 0, { kind: 'spell', id: 'energy_strike' });
  s = setHotkeyCond(s, 0, { manaAbove: 1 });
  s = selectHunt(s, 'cyclops');
  s.player.mana = 10;
  s = step(s, 5000);
  assert.equal(casts(s, 'Energy Strike').length, 0);

  const heal = (hpBelow) => {
    let h = bare();
    h = setHotkey(h, 0, { kind: 'spell', id: 'light_healing' });
    h = setHotkeyCond(h, 0, { hpBelow });
    h = selectHunt(h, 'cyclops');
    for (let k = 0; k < 600 && h.phase !== 'fighting'; k++) h = step(h, 100);
    h.player.hp = Math.floor(h.player.hp * 0.5);
    return casts(step(h, 100), 'Light Healing').length;
  };
  assert.equal(heal(0.2), 0);
  assert.equal(heal(0.9), 1);
});

test('target choice orders the creatures like the battle list', () => {
  const foes = [{ x: 5, y: 0, hp: 50, maxHp: 100 }, { x: 1, y: 0, hp: 90, maxHp: 100 }, { x: 3, y: 0, hp: 10, maxHp: 100 }];
  assert.equal(orderFoes(foes, 'current')[0], foes[0]);
  assert.equal(orderFoes(foes, 'nearest', { x: 0, y: 0 })[0], foes[1]);
  assert.equal(orderFoes(foes, 'lowestHp')[0], foes[2]);
  assert.equal(orderFoes(foes, 'highestHp')[0], foes[1]);
});

test('a strike aimed at the lowest HP hits that creature, manually too', () => {
  let s = bare();
  s = setHotkey(s, 0, { kind: 'spell', id: 'energy_strike', auto: false });
  s = setHotkeyCond(s, 0, { target: 'lowestHp' });
  s = selectHunt(s, 'cyclops');
  for (let k = 0; k < 600 && !(s.phase === 'fighting' && s.creatures.length); k++) s = step(s, 100);
  assert.equal(s.phase, 'fighting');
  const all = [s.monster, ...s.creatures];
  for (const f of all) f.hp = f.maxHp;
  const weak = s.creatures[0];
  weak.hp = 1;
  s = useHotkey(s, 0);
  assert.equal(casts(s, 'Energy Strike').length, 1);
  assert.ok(!s.creatures.some((c) => c.uid === weak.uid && c.hp > 0), 'the weakest creature took the strike');
});
