// M14.2: defense, armor, mitigation and blocks (TibiaWiki Formulae, Canary).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/engine/combat.js';
import { createCharacter, selectHunt, step, combatStats } from '../src/engine/engine.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { MONSTERS } from '../src/data/monsters.js';


test('armor 9 [WIKI] takes 4 to 7 off', () => {
  assert.deepEqual(C.armorRange(9), [4, 7]);
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 9, level: 8 });
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(100 - C.blockHit(s, 100, { armor: 9 }, { armor: true }).dmg);
  assert.deepEqual([...seen].sort((a, b) => a - b), [4, 5, 6, 7]);
});

test('protections 5% and 6% on 200 [WIKI]: 190, then 178', () => {
  assert.equal(C.applyProtections(200, [5]), 190);
  assert.equal(C.applyProtections(200, [5, 6]), 178);
});

test('defense with a shield [WIKI]: shield 30 + modifier 2, shielding 70 -> 64', () => {
  const skillOf = (k) => ({ shielding: 70 })[k] ?? 10;
  assert.equal(C.playerDefense(skillOf, { type: 'melee', defense: 12, extraDefense: 2 }, { defense: 30 }), 64);
  assert.equal(C.defenseValue(32, 70), 64);
  // without a shield: the weapon's defense, no modifier, weapon skill
  assert.equal(C.playerDefense((k) => ({ sword: 70 })[k], { type: 'melee', skill: 'sword', defense: 12, extraDefense: 2 }, null), Math.floor(12 * 80 / 40));
});

test('defense and armor never leave the damage negative', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 });
  for (let i = 0; i < 300; i++) {
    const r = C.blockHit(s, i % 20, { defense: 60, armor: 40, mitigation: 30 }, { defense: true, armor: true, blocks: true });
    assert.ok(r.dmg >= 0);
    if (r.dmg === 0 && i % 20) assert.ok(['defense', 'armor'].includes(r.block));
  }
});

test('blocks [WIKI]: the defense works against 2 creatures per round', () => {
  const s = { timeMs: 0 }, who = {};
  assert.equal(C.canBlock(s, who, 1), true);
  assert.equal(C.canBlock(s, who, 2), true);
  assert.equal(C.canBlock(s, who, 3), false, 'third creature in the round');
  assert.equal(C.canBlock(s, who, 1), true, 'the same creature again');
  s.timeMs = 2000;
  assert.equal(C.canBlock(s, who, 3), true, 'next round');
});

test('mitigation [CANARY]: knight, shielding 80, Steel Shield 21 and Sword (12 + 1) -> 1.87%', () => {
  const m = C.playerMitigation(80, VOCATIONS.knight.mitigation, { type: 'melee', defense: 12, extraDefense: 1 }, false, { defense: 21 });
  assert.equal(m, 1.87);
  // a bow: equipment multiplier secondaryShield
  const p = C.playerMitigation(50, VOCATIONS.paladin.mitigation, { type: 'distance', ammo: 'arrow' }, true, null);
  assert.equal(p, Math.ceil(50 * 1.28 / 100 * 1.2 * 100) / 100);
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
  const d = C.creatureDefense(MONSTERS.demon, {});
  assert.equal(d.mitigation, Math.min(45, 2.76 * 1.5));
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
