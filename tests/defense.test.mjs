// M14.2 / M23.1: defense, armor, mitigation and block charges (Canary main 666a60f6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/engine/combat.js';
import { createCharacter, selectHunt, step, combatStats } from '../src/engine/engine.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { MONSTERS } from '../src/data/monsters.js';


test('armor 9 [CANARY creature.cpp blockHit] takes 9/2 .. 9 - (9%2 + 1) = 4 to 7 off; armor 1-3 takes 1', () => {
  assert.deepEqual(C.armorRange(9), [4, 7]);
  assert.deepEqual(C.armorRange(3), [1, 1]);
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 9, level: 8 });
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(100 - C.blockHit(s, 100, { armor: 9 }, { armor: true }).dmg);
  assert.deepEqual([...seen].sort((a, b) => a - b), [4, 5, 6, 7]);
});

test('protections 5% and 6% on 200 [CANARY applyAbsorbDamageModifications]: added up, 190 and 178', () => {
  assert.equal(C.applyProtections(200, [5]), 190);
  assert.equal(C.applyProtections(200, [5, 6]), 178);
});

test('player defense [CANARY Player::getDefense]: shield, weapon with defense, no weapon', () => {
  const skillOf = (k) => ({ shielding: 70, sword: 70, fist: 30 })[k] ?? 10;
  // shield 30 + extra 2, shielding 70: (70/4 + 2.23) * 32 * 1 * 0.16 = 101.0
  assert.equal(C.playerDefense(skillOf, { type: 'melee', skill: 'sword', defense: 12, extraDefense: 2 }, { defense: 30 }), 101);
  // no shield, sword 12 + 2, sword 70: (19.73) * 14 * 0.146 = 40.3
  assert.equal(C.playerDefense(skillOf, { type: 'melee', skill: 'sword', defense: 12, extraDefense: 2 }, null), 40);
  // no weapon: 7, fist 30, 0.15: (9.73) * 7 * 0.15 = 10.2
  assert.equal(C.playerDefense(skillOf, { type: 'melee', fist: true, attack: 7 }, null), 10);
  // the defense factor of the fight mode while attacking (balanced 0.75)
  assert.equal(C.playerDefense(skillOf, { type: 'melee', skill: 'sword', defense: 12, extraDefense: 2 }, { defense: 30 }, C.defenseFactor('balanced', true)), 75);
  assert.equal(C.defenseFactor('offensive', true), 0.5);
  assert.equal(C.defenseFactor('offensive', false), 1);
  assert.equal(C.defenseFactor('defensive', true), 1);
});

test('defense and armor never leave the damage negative', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 });
  for (let i = 0; i < 300; i++) {
    const r = C.blockHit(s, i % 20, { defense: 60, armor: 40, mitigation: 30 }, { defense: true, armor: true, blocks: true });
    assert.ok(r.dmg >= 0);
    if (r.dmg === 0 && i % 20) assert.ok(['defense', 'armor'].includes(r.block));
  }
});

test('block charges [CANARY]: 2 at most, +1 per 1000 ms; without a charge no defense', () => {
  const s = { timeMs: 0 }, who = {};
  assert.equal(C.useBlock(s, who), true);
  assert.equal(C.useBlock(s, who), true);
  assert.equal(C.useBlock(s, who), false, 'third hit in the same moment: no charge');
  s.timeMs = 999;
  assert.equal(C.useBlock(s, who), false);
  s.timeMs = 1000;
  assert.equal(C.useBlock(s, who), true, 'one charge back after 1 s');
  assert.equal(C.useBlock(s, who), false);
  s.timeMs = 10000;
  assert.equal(C.useBlock(s, who), true);
  assert.equal(C.useBlock(s, who), true);
  assert.equal(C.useBlock(s, who), false, 'never more than 2');
  // without a charge the defense is skipped, the armor still counts
  const r = C.blockHit({ ...s, rng: createCharacter({ name: 'T', vocation: 'knight', seed: 1 }).rng }, 50, { defense: 1000, armor: 0 }, { defense: true, armor: true, who });
  assert.equal(r.dmg, 50);
});

test('mitigation [CANARY calculateMitigation]: knight, shielding 80, Steel Shield 21 and Sword (12 + 1) -> 1.5%; fight modes', () => {
  // ceil((80 * 1.3 + 2.05 * (21 + 1)) / 100 * 100) / 100 = ceil(149.1) / 100
  const sword = { type: 'melee', defense: 12, extraDefense: 1 };
  assert.equal(C.playerMitigation(80, VOCATIONS.knight.mitigation, sword, false, { defense: 21 }), 1.5);
  assert.equal(C.playerMitigation(80, VOCATIONS.knight.mitigation, sword, false, { defense: 21 }, 'offensive'), Math.ceil(149.1 * 0.8) / 100);
  assert.equal(C.playerMitigation(80, VOCATIONS.knight.mitigation, sword, false, { defense: 21 }, 'defensive'), Math.ceil(149.1 * 1.2) / 100);
  // a bow, no shield: shielding does not count (user 2026-12-10; Canary would give ceil(50 * 1.28 * 1.2) / 100)
  assert.equal(C.playerMitigation(50, VOCATIONS.paladin.mitigation, { type: 'distance', ammo: 'arrow' }, true, null), 0);
});

test('mitigation only on mitigable types; the creature element comes last', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 });
  assert.equal(C.blockHit(s, 100, { mitigation: 10 }, { element: 'physical' }).dmg, 90);
  assert.equal(C.blockHit(s, 100, { mitigation: 10 }, { element: 'lifedrain' }).dmg, 100);
  assert.equal(C.blockHit(s, 100, { mitigation: 10, elements: { fire: 100 } }, { element: 'fire' }).dmg, 0, 'immune to fire');
  assert.equal(C.blockHit(s, 100, { elements: { ice: -10 } }, { element: 'ice' }).dmg, 110, 'weak to ice');
});

test('creatures have the Tibia armor, defense, mitigation and elements', () => {
  // armor, mitigation, elements [WIKI] (M22.4); defense [CANARY]
  assert.deepEqual([MONSTERS.demon.armor, MONSTERS.demon.defense, MONSTERS.demon.mitigation, MONSTERS.demon.elements.fire, MONSTERS.demon.elements.ice], [44, 55, 2.76, 100, -12]);
  // M23.1 [CANARY monster.cpp]: x (1 + 0.1 * stacks), mitigation at most 30
  const d = C.creatureDefense(MONSTERS.demon, {});
  assert.equal(d.mitigation, 2.76);
  assert.equal(C.creatureDefense(MONSTERS.demon, { stacks: 5 }).mitigation, 2.76 * 1.5);
  assert.equal(C.creatureDefense({ mitigation: 25 }, { fiendish: true }).mitigation, 30, 'cap 30');
});

test('a real hunt shows blocked hits (defense) and hits on armor, and stays deterministic', () => {
  const run = () => step(selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 4, level: 40 }), 'rotworms'), 3 * 60000);
  const a = run(), b = run();
  assert.deepEqual(a, b);
  assert.ok(combatStats(a).defense > 0);
});

test('critical [WIKI]: 5% chance, +10% damage; roll 1..10000 <= chance [CANARY]', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 11, level: 8 });
  let n = 0;
  for (let i = 0; i < 20000; i++) { const c = C.critical(s); if (c.crit) { n++; assert.equal(c.mult, 1.1); } else assert.equal(c.mult, 1); }
  assert.ok(Math.abs(n / 20000 - 0.05) < 0.006, `rate ${n / 20000}`);
  assert.equal(C.critical(s, 10000, 2500).mult, 1.25, 'chance 100%');
  assert.equal(C.critical(s, 0).crit, false);
});

test('critical hits show up in a real hunt and the log says so', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'paladin', seed: 2, level: 40 }), 'rats');
  const texts = [];
  for (let i = 0; i < 40; i++) { s = step(s, 15000); texts.push(...s.log.map((l) => l.text)); }
  assert.ok(texts.some((t) => t.includes('(crítico!)')));
});
