// M10.4: tier effects of equipped items (Tibia global tables).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/forge.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { addItem } from '../src/engine/items.js';
import { effectChance, onPlayerAttack, onMonsterAttack, onCombatTick, avatarOn } from '../src/engine/tier-effects.js';
import { applyTuning } from '../src/data/tuning.js';

const char = () => {
  const s = createCharacter({ name: 'Teste', vocation: 'knight', level: 200, seed: 11 });
  s.settings.autoEquip = false;
  return s;
};
const wear = (s, slot, id, tier) => { s.equipment[slot] = id; s.equipmentTier[slot] = tier; };

test('chance tables match the Tibia global, tier by tier', () => {
  const want = {
    onslaught: [0.50, 1.05, 1.70, 2.45, 3.30, 4.25, 5.30, 6.45, 7.70, 9.05],
    ruse: [0.50, 1.03, 1.62, 2.28, 3.00, 3.78, 4.62, 5.52, 6.48, 7.51],
    momentum: [2.00, 4.05, 6.20, 8.45, 10.80, 13.25, 15.80, 18.45, 21.20, 24.05],
    transcendence: [0.13, 0.27, 0.44, 0.64, 0.86, 1.11, 1.38, 1.68, 2.00, 2.35],
  };
  for (const [e, row] of Object.entries(want)) {
    row.forEach((pct, i) => assert.ok(Math.abs(F.TIER_EFFECT_CHANCE[e][i + 1] * 100 - pct) < 1e-9, `${e} tier ${i + 1}`));
    assert.equal(F.TIER_EFFECT_CHANCE[e][0], 0);
  }
  [2.5, 5.4, 9.1, 13.6, 18.9, 25.0, 31.9, 39.6, 48.1, 57.4].forEach((pct, i) => assert.ok(Math.abs(F.AMPLIFICATION[i + 1] * 100 - pct) < 1e-9));
  assert.equal(F.ONSLAUGHT_BONUS, 0.6);
});

test('only the equipped item counts, by its tier; Amplification multiplies the others', () => {
  const s = char();
  addItem(s, 'umbral_blade', 1, 10);
  assert.equal(effectChance(s, 'onslaught'), 0, 'in the bag: nothing');
  wear(s, 'weapon', 'umbral_blade', 0);
  assert.equal(effectChance(s, 'onslaught'), 0, 'tier 0: nothing');
  wear(s, 'weapon', 'umbral_blade', 5);
  assert.equal(effectChance(s, 'onslaught'), 0.033);
  wear(s, 'boots', 'boots_of_haste', 5);
  assert.ok(Math.abs(effectChance(s, 'onslaught') - 0.033 * 1.189) < 1e-12);
  wear(s, 'armor', 'magic_plate_armor', 10);
  assert.ok(Math.abs(effectChance(s, 'ruse') - 0.0751 * 1.189) < 1e-12);
  wear(s, 'legs', 'plate_legs', 3);
  assert.ok(Math.abs(effectChance(s, 'transcendence') - 0.0044 * 1.189) < 1e-12);
});

test('without tiered gear no effect rolls (same RNG as before the forge)', () => {
  const s = char();
  const rng = s.rng;
  for (let i = 0; i < 100; i++) {
    assert.deepEqual(onPlayerAttack(s), { factor: 1, fx: [] });
    assert.deepEqual(onMonsterAttack(s), { dodged: false, factor: 1 });
  }
  assert.equal(s.rng, rng);
});

test('Onslaught: fatal hit +60% at the table chance (tier 10, 200.000 attacks)', () => {
  const s = char();
  wear(s, 'weapon', 'umbral_blade', 10);
  let hits = 0;
  const N = 200000;
  for (let i = 0; i < N; i++) {
    const r = onPlayerAttack(s);
    if (r.fx.includes('onslaught')) { hits++; assert.equal(r.factor, 1.6); } else assert.equal(r.factor, 1);
  }
  assert.ok(Math.abs(hits / N - 0.0905) < 0.003, `${hits / N}`);
});

test('Ruse: dodges at the table chance (tier 10 with T10 boots)', () => {
  const s = char();
  wear(s, 'armor', 'magic_plate_armor', 10);
  wear(s, 'boots', 'boots_of_haste', 10);
  let d = 0;
  const N = 200000;
  for (let i = 0; i < N; i++) if (onMonsterAttack(s).dodged) d++;
  assert.ok(Math.abs(d / N - 0.0751 * 1.574) < 0.003, `${d / N}`);
});

test('Amplification: tier 4 weapon with tier 3 boots = 2,67% Onslaught', () => {
  const s = char();
  wear(s, 'weapon', 'umbral_blade', 4);
  wear(s, 'boots', 'boots_of_haste', 3);
  const c = effectChance(s, 'onslaught');
  assert.ok(Math.abs(c - 0.0245 * 1.091) < 1e-12);
  assert.equal((c * 100).toFixed(2), '2.67');
});

test('Momentum and Transcendence are checked every 2 s of combat, Transcendence only after an attack', () => {
  const s = char();
  wear(s, 'head', 'royal_helmet', 10);
  wear(s, 'legs', 'plate_legs', 10);
  const rng = s.rng;
  for (let t = 0; t < 1900; t += 100) assert.deepEqual(onCombatTick(s, 100), []);
  assert.equal(s.rng, rng, 'nothing rolled before 2 s');
  onCombatTick(s, 100);
  assert.notEqual(s.rng, rng, 'rolled at 2 s');
  assert.equal(s.tierAttacked, false, 'the attack window starts again');
});

test('Transcendence: on by default since spells (M12); off, it never triggers; on, it gives the avatar for 7 s', () => {
  assert.equal(F.TRANSCENDENCE_EFFECT_ON, 1);
  applyTuning({ 'forja-efeitos': { TRANSCENDENCE_EFFECT_ON: 0 } });
  let s = char();
  wear(s, 'legs', 'plate_legs', 10);
  for (let i = 0; i < 20000; i++) { s.tierAttacked = true; assert.ok(!onCombatTick(s, 2000).includes('transcendence')); }
  assert.equal(avatarOn(s), false);
  applyTuning({});
  try {
    s = char();
    wear(s, 'legs', 'plate_legs', 3);
    let i = 0;
    while (!avatarOn(s)) { onPlayerAttack(s); onCombatTick(s, 2000); i++; }
    assert.ok(i > 1);
    const until = s.avatarUntil;
    assert.equal(until, s.timeMs + 7000);
    assert.deepEqual(onMonsterAttack(s), { dodged: false, factor: 0.85 });
    for (let k = 0; k < 50; k++) assert.equal(onPlayerAttack(s).factor, 1.15);
    for (let k = 0; k < 50; k++) { onPlayerAttack(s); onCombatTick(s, 2000); }
    assert.equal(s.avatarUntil, until, 'not retriggered while on');
    s.timeMs = until;
    assert.equal(avatarOn(s), false);
    // without an attack in the window it never triggers
    s = char();
    wear(s, 'legs', 'plate_legs', 10);
    for (let k = 0; k < 20000; k++) onCombatTick(s, 2000);
    assert.equal(avatarOn(s), false);
  } finally { applyTuning({}); }
});

test('Momentum rolls every 2 s with the chance of its tier (the engine applies it to spells)', () => {
  assert.equal(F.MOMENTUM_COOLDOWN_MS, 2000);
  const s = char();
  wear(s, 'head', 'royal_helmet', 10);
  assert.ok(effectChance(s, 'momentum') > 0);
  let n = 0;
  const N = 20000;
  for (let i = 0; i < N; i++) if (onCombatTick(s, 2000).includes('momentum')) n++;
  assert.ok(Math.abs(n / N - 0.2405) < 0.015, `${n / N}`);
  assert.deepEqual(onPlayerAttack(s), { factor: 1, fx: [] });
});

test('in a hunt with tiered gear: Onslaught and Ruse show up in the log', () => {
  let s = char();
  wear(s, 'weapon', 'umbral_blade', 10);
  wear(s, 'armor', 'magic_plate_armor', 10);
  wear(s, 'boots', 'boots_of_haste', 10);
  s = selectHunt(s, 'cyclops');
  let onslaught = 0, ruse = 0;
  for (let i = 0; i < 20; i++) {
    s = step(s, 60000);
    onslaught += s.log.filter((l) => /Onslaught!/.test(l.text) && l.t > s.timeMs - 60000).length;
    ruse += s.log.filter((l) => /\(Ruse\)/.test(l.text) && l.t > s.timeMs - 60000).length;
  }
  assert.ok(onslaught > 0 && ruse > 0, `onslaught ${onslaught}, ruse ${ruse}`);
});

test('item description: the tier effect of an item by its slot and tier', async () => {
  const { itemTierEffect } = await import('../src/engine/tier-effects.js');
  assert.deepEqual(itemTierEffect('weapon', 1), { effect: 'onslaught', chance: 0.005 });
  assert.deepEqual(itemTierEffect('armor', 10), { effect: 'ruse', chance: 0.0751 });
  assert.deepEqual(itemTierEffect('head', 2), { effect: 'momentum', chance: 0.0405 });
  assert.deepEqual(itemTierEffect('legs', 3), { effect: 'transcendence', chance: 0.0044 });
  assert.deepEqual(itemTierEffect('boots', 3), { effect: 'amplification', bonus: 0.091 });
  assert.equal(itemTierEffect('weapon', 0), null);
  assert.equal(itemTierEffect('shield', 5), null);
});
