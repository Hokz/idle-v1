import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { VOCATIONS, SKILL_ORDER } from '../src/data/vocations.js';
import * as W from '../src/data/weapons.js';
import { createCharacter } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

test('every vocation has every Tibia skill, multipliers from the wiki table', () => {
  const want = {
    knight: [3.0, 1.1, 1.1, 1.1, 1.1, 1.4, 1.1],
    paladin: [1.4, 1.2, 1.2, 1.2, 1.2, 1.1, 1.1],
    sorcerer: [1.1, 1.5, 2.0, 2.0, 2.0, 2.0, 1.5],
    druid: [1.1, 1.5, 1.8, 1.8, 1.8, 1.8, 1.5],
  };
  // SKILL_ORDER: magic, fist, club, sword, axe, distance, shielding
  for (const [voc, b] of Object.entries(want)) {
    assert.deepEqual(SKILL_ORDER.map((k) => VOCATIONS[voc].skillMultiplier[k]), b, voc);
    const s = createCharacter({ name: 'T', vocation: voc, level: 8, seed: 1 });
    assert.deepEqual(Object.keys(s.player.skills).sort(), [...SKILL_ORDER].sort(), voc);
  }
});

test('skill cost [WIKI]: skill N = A * b^(N-11), magic level N = A * b^(N-1), rate 1x', () => {
  assert.equal(B.SKILL_RATE, 1);
  const k = VOCATIONS.knight, p = VOCATIONS.paladin;
  assert.equal(B.skillTriesFor(k, 'sword', 10), 50, 'sword 10 -> 11: 50 hits');
  assert.equal(B.skillTriesFor(k, 'sword', 11), Math.ceil(50 * 1.1));
  assert.equal(B.skillTriesFor(p, 'distance', 10), 25, 'distance A = 25');
  assert.equal(B.skillTriesFor(p, 'distance', 20), Math.ceil(25 * 1.1 ** 10));
  assert.equal(B.skillTriesFor(k, 'shielding', 10), 100);
  assert.equal(B.skillTriesFor(VOCATIONS.sorcerer, 'magic', 0), 1600, 'ML 0 -> 1: 1600 mana');
  assert.equal(B.skillTriesFor(VOCATIONS.sorcerer, 'magic', 1), Math.ceil(1600 * 1.1));
  assert.equal(B.skillTriesFor(k, 'magic', 2), Math.ceil(1600 * 3 ** 2));
});

test('weapons hit with their own skill [CANARY items.xml weaponType]', () => {
  assert.equal(W.weaponSkill(W.weaponOf('longsword')), 'sword');
  assert.equal(W.weaponSkill(W.weaponOf('battle_axe')), 'axe');
  assert.equal(W.weaponSkill(W.weaponOf('morning_star')), 'club');
  assert.equal(W.weaponSkill(W.weaponOf('bow')), 'distance');
  assert.equal(W.weaponSkill(W.weaponOf(null)), 'fist');
  for (const w of Object.values(W.WEAPONS)) if (w.type === 'melee') assert.ok(['sword', 'axe', 'club'].includes(w.skill));
});

test('save v14 -> v15: the old melee skill goes to sword, axe and club; the rest start at 10', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 1 });
  const old = structuredClone(s);
  old.version = 14;
  old.player.skills = { melee: { value: 42, tries: 7 }, shielding: { value: 30, tries: 1 }, magic: { value: 2, tries: 0 } };
  const m = migrate(old);
  assert.equal(m.version, s.version);
  for (const k of ['sword', 'axe', 'club']) assert.deepEqual(m.player.skills[k], { value: 42, tries: 7 });
  assert.deepEqual(m.player.skills.fist, { value: 10, tries: 0 });
  assert.deepEqual(m.player.skills.distance, { value: 10, tries: 0 });
  assert.deepEqual(m.player.skills.shielding, { value: 30, tries: 1 });
  assert.equal(m.player.skills.melee, undefined);
});
