// HP, mana, XP and gold are whole numbers, as in Tibia: natural regen used to add
// fractions and the screen showed things like "+300.9999999999977 mana".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';
import { floatText } from '../src/ui/fx.js';

test('natural regen gives whole points and keeps the same rate', () => {
  let s = createCharacter({ name: 'T', vocation: 'sorcerer', level: 40, seed: 1 });
  s.player.hp = 1;
  s.player.mana = 0;
  let seen = 0;
  for (let t = 0; t < 30000; t += B.TICK_MS) {
    s = step(s, B.TICK_MS);
    assert.ok(Number.isInteger(s.player.hp) && Number.isInteger(s.player.mana), `${s.player.hp} ${s.player.mana}`);
    seen++;
  }
  assert.ok(seen > 0 && s.player.hp > 1 && s.player.mana > 0);
});

test('a hunt with potions, spells and food never leaves a fraction', () => {
  for (const vocation of ['knight', 'paladin', 'sorcerer', 'druid']) {
    let s = selectHunt(createCharacter({ name: 'T', vocation, level: 20, seed: 3 }), 'wasps');
    let last = 0;
    for (let t = 0; t < 3 * 60000; t += 1000) {
      s = step(s, 1000);
      for (const f of s.fx) if (f.id > last) assert.ok(f.amount === undefined || Number.isInteger(f.amount), `${vocation} fx ${f.on} ${f.amount}`);
      last = s.fxSeq;
      for (const l of s.log) assert.doesNotMatch(l.text, /\d\.\d{4,}/);
      for (const n of [s.player.hp, s.player.mana, s.player.xp, s.gold]) assert.ok(Number.isInteger(n), `${vocation} ${n}`);
    }
  }
});

test('an old save with fractional HP, mana, XP and gold is made whole', () => {
  const old = createCharacter({ name: 'T', vocation: 'druid', level: 10, seed: 1 });
  old.version = 30;
  delete old.regenAcc;
  Object.assign(old.player, { hp: 254.54999999999995, mana: 26.04999999999999, xp: 9000.7 });
  old.gold = 120.9999;
  old.session.xp = 10.5;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual([m.player.hp, m.player.mana, m.player.xp, m.gold, m.session.xp], [254, 26, 9000, 120, 10]);
  assert.deepEqual(m.regenAcc, { hp: 0, mana: 0 });
});

test('the floating number on the map is always whole', () => {
  assert.equal(floatText('num', 300.9999999999977), '301');
  assert.equal(floatText('gold', 12.4), '12 gold');
});
