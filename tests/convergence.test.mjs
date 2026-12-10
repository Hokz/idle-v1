// M10.5: Convergence (class 4) and the Exaltation Overload event.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/forge.js';
import { createCharacter, selectHunt } from '../src/engine/engine.js';
import { addItem, countOf } from '../src/engine/items.js';
import { convergenceFuse, convergenceFusionQuote, convergenceTransfer, convergenceTransferQuote } from '../src/engine/forge.js';
import * as Influence from '../src/engine/influence.js';
import * as TierFx from '../src/engine/tier-effects.js';

const kk = 1e6, kkk = 1e9;
const rich = () => {
  const s = createCharacter({ name: 'Teste', vocation: 'knight', level: 200, seed: 2 });
  s.settings.autoEquip = false;
  s.gold = 1e13;
  s.forge.dust = 4600;
  s.forge.dustLimit = 4600;
  return s;
};
const overload = (fn) => {
  const r1 = Influence.configure({ EXALTATION_OVERLOAD_ACTIVE: true });
  const r2 = TierFx.configure({ EXALTATION_OVERLOAD_ACTIVE: true });
  try { return fn(); } finally { r1(); r2(); }
};

test('convergence gold and cores match the global tables', () => {
  assert.deepEqual(F.CONVERGENCE_FUSION_GOLD, { 1: 55 * kk, 2: 110 * kk, 3: 170 * kk, 4: 300 * kk, 5: 875 * kk, 6: 2.35 * kkk, 7: 6.95 * kkk, 8: 21.25 * kkk, 9: 50 * kkk, 10: 125 * kkk });
  assert.deepEqual(F.CONVERGENCE_TRANSFER_GOLD, { 1: 65 * kk, 2: 165 * kk, 3: 375 * kk, 4: 800 * kk, 5: 2 * kkk, 6: 5.25 * kkk, 7: 14.5 * kkk, 8: 42.5 * kkk, 9: 100 * kkk, 10: 300 * kkk });
  assert.deepEqual(F.CONVERGENCE_TRANSFER_CORES, { 1: 1, 2: 2, 3: 5, 4: 10, 5: 15, 6: 25, 7: 35, 8: 50, 9: 60, 10: 85 });
  assert.equal(F.CONVERGENCE_FUSION_DUST, 130);
  assert.equal(F.CONVERGENCE_TRANSFER_DUST, 160);
});

test('convergence costs match the user table row by row (what the forge actually charges)', () => {
  // tier alvo | fusion gold | transfer gold | cores transf.
  const rows = [
    [1, 55 * kk, 65 * kk, 1], [2, 110 * kk, 165 * kk, 2], [3, 170 * kk, 375 * kk, 5], [4, 300 * kk, 800 * kk, 10],
    [5, 875 * kk, 2 * kkk, 15], [6, 2.35 * kkk, 5.25 * kkk, 25], [7, 6.95 * kkk, 14.5 * kkk, 35],
    [8, 21.25 * kkk, 42.5 * kkk, 50], [9, 50 * kkk, 100 * kkk, 60], [10, 125 * kkk, 300 * kkk, 85],
  ];
  for (const [tier, fusionGold, transferGold, cores] of rows) {
    const s = rich();
    addItem(s, 'umbral_blade', 1, tier - 1);
    addItem(s, 'giant_sword', 1, tier - 1);
    const f = convergenceFusionQuote(s, 'umbral_blade', 'giant_sword', tier - 1);
    assert.equal(f.problem, undefined, `fusion to ${tier}`);
    assert.equal(f.gold, fusionGold, `fusion gold to ${tier}`);
    assert.equal(f.dust, 130);
    const t = rich();
    addItem(t, 'umbral_blade', 1, tier);
    addItem(t, 'magic_plate_armor', 1, 0);
    addItem(t, F.CORE_ID, cores);
    const q = convergenceTransferQuote(t, 'umbral_blade', tier, 'magic_plate_armor');
    assert.equal(q.problem, undefined, `transfer to ${tier}`);
    assert.equal(q.gold, transferGold, `transfer gold to ${tier}`);
    assert.equal(q.cores, cores, `transfer cores to ${tier}`);
    assert.equal(q.dust, 160);
  }
});

test('Convergence Fusion: different class 4 items of the same slot and tier; always works; 130 dust + gold', () => {
  for (let i = 0; i < 100; i++) {
    let s = rich();
    addItem(s, 'umbral_blade', 1, 4);
    addItem(s, 'giant_sword', 1, 4);
    const g = s.gold;
    s = convergenceFuse(s, 'umbral_blade', 'giant_sword', 4);
    assert.equal(countOf(s, 'umbral_blade', 5), 1);
    assert.equal(countOf(s, 'giant_sword', 4), 0);
    assert.equal(s.forge.dust, 4470);
    assert.equal(s.gold, g - 875 * kk);
    assert.equal(s.forge.last.success, true);
    assert.equal(s.forge.last.bonus, undefined, 'no bonus');
  }
});

test('Convergence Fusion refuses: same item, other slot, other class, other tier', () => {
  const s = rich();
  addItem(s, 'umbral_blade', 2, 1);
  addItem(s, 'magic_plate_armor', 1, 1);
  addItem(s, 'morning_star', 1, 1);
  addItem(s, 'giant_sword', 1, 2);
  assert.match(convergenceFusionQuote(s, 'umbral_blade', 'umbral_blade', 1).problem, /diferentes/);
  assert.match(convergenceFusionQuote(s, 'umbral_blade', 'magic_plate_armor', 1).problem, /mesmo slot/);
  assert.match(convergenceFusionQuote(s, 'umbral_blade', 'morning_star', 1).problem, /classe 4/);
  assert.match(convergenceFusionQuote(s, 'umbral_blade', 'giant_sword', 1).problem, /tier 1/);
});

test('Convergence Transfer: no tier lost, any slot, source destroyed; 160 dust + cores + gold', () => {
  let s = rich();
  addItem(s, 'umbral_blade', 1, 6);
  addItem(s, 'magic_plate_armor', 1, 0);
  addItem(s, F.CORE_ID, 25);
  const g = s.gold;
  assert.equal(convergenceTransferQuote(s, 'umbral_blade', 6, 'magic_plate_armor').cores, 25);
  s = convergenceTransfer(s, 'umbral_blade', 6, 'magic_plate_armor');
  assert.equal(countOf(s, 'magic_plate_armor', 6), 1);
  assert.equal(countOf(s, 'umbral_blade', 6), 0);
  assert.equal(countOf(s, F.CORE_ID), 0);
  assert.equal(s.forge.dust, 4440);
  assert.equal(s.gold, g - 5.25 * kkk);
  const t = rich();
  addItem(t, 'morning_star', 1, 3);
  addItem(t, 'knight_armor', 1, 0);
  addItem(t, F.CORE_ID, 10);
  assert.match(convergenceTransferQuote(t, 'morning_star', 3, 'knight_armor').problem, /classe 4/);
});

test('Exaltation Overload is off by default', () => {
  assert.equal(F.EXALTATION_OVERLOAD_ACTIVE, 0);
  assert.equal(TierFx.overloadOn(), false);
});

test('Overload: influenced twice as often, twice the fiendish per room, XP 50% per stack', () => {
  const s = selectHunt(rich(), 'dragons');
  const count = (fn) => {
    let infl = 0, n = 0;
    for (let k = 0; k < 2000; k++) {
      s.creatures = Array.from({ length: 10 }, (_, i) => ({ uid: i, id: 'dragon', hp: 100, maxHp: 100 }));
      fn();
      infl += s.creatures.filter((c) => c.stacks).length;
      n += 10;
    }
    return infl / n;
  };
  const normal = count(() => Influence.onRoomPopulated(s));
  const ev = overload(() => count(() => Influence.onRoomPopulated(s)));
  assert.ok(Math.abs(normal - 0.15) < 0.015 && Math.abs(ev - 0.3) < 0.02, `${normal} ${ev}`);
  const r = Influence.configure({ FIENDISH_ROOM_CHANCE: 1, INFLUENCED_CHANCE: 0 });
  try {
    s.creatures = Array.from({ length: 10 }, (_, i) => ({ uid: i, id: 'dragon', hp: 100, maxHp: 100 }));
    Influence.onRoomPopulated(s);
    assert.equal(s.creatures.filter((c) => c.fiendish).length, 1);
    overload(() => {
      s.creatures = Array.from({ length: 10 }, (_, i) => ({ uid: i, id: 'dragon', hp: 100, maxHp: 100 }));
      Influence.onRoomPopulated(s);
    });
    assert.equal(s.creatures.filter((c) => c.fiendish).length, 2);
  } finally { r(); }
  assert.equal(Influence.xpFactor({ stacks: 3 }), 1.3);
  assert.equal(Influence.xpFactor({ fiendish: true }), 2.5);
  overload(() => {
    assert.equal(Influence.xpFactor({ stacks: 3 }), 2.5);
    assert.equal(Influence.xpFactor({ fiendish: true }), 8.5);
    assert.equal(Influence.xpFactor({}), 1);
  });
});

test('Overload: Onslaught +4% and Transcendence +1% for everyone, on top of gear', () => {
  const s = rich();
  overload(() => {
    assert.equal(TierFx.effectChance(s, 'onslaught'), 0.04);
    assert.equal(TierFx.effectChance(s, 'transcendence'), 0.01);
    assert.equal(TierFx.effectChance(s, 'ruse'), 0);
    s.equipment.weapon = 'umbral_blade';
    s.equipmentTier.weapon = 5;
    assert.ok(Math.abs(TierFx.effectChance(s, 'onslaught') - (0.033 + 0.04)) < 1e-12);
  });
});
