// M10.3: fusion and transfer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/forge.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter } from '../src/engine/engine.js';
import { addItem, countOf, maxTier } from '../src/engine/items.js';
import { fuse, fusionQuote, fusionGold, transfer, transferQuote, transferGold, configure } from '../src/engine/forge.js';

// item ids (M20.2) are not part of what these tests compare
const noUid = (list) => list.map(({ uid, ...e }) => e);

const k = 1000, kk = 1e6, kkk = 1e9;
const rich = (seed = 1) => {
  const s = createCharacter({ name: 'Teste', vocation: 'knight', level: 200, seed });
  s.settings.autoEquip = false;
  s.gold = 1e12;
  s.forge.dust = 325;
  s.forge.dustLimit = 325;
  return s;
};
const total = (s, id) => s.inventory.filter((e) => e.id === id).reduce((a, e) => a + e.count, 0);

const BONUS_KEYS = {
  dustKept: 'FUSION_BONUS_DUST_KEPT', coresKept: 'FUSION_BONUS_CORES_KEPT', goldKept: 'FUSION_BONUS_GOLD_KEPT',
  dustFilled: 'FUSION_BONUS_DUST_FILLED', secondSame: 'FUSION_BONUS_SECOND_SAME', secondLower: 'FUSION_BONUS_SECOND_LOWER',
  secondHigher: 'FUSION_BONUS_SECOND_HIGHER', twoTiers: 'FUSION_BONUS_TWO_TIERS',
};
const ITEM_BONUS = ['secondSame', 'secondLower', 'secondHigher', 'twoTiers'];
const zeroBonuses = () => Object.fromEntries(Object.values(BONUS_KEYS).map((k) => [k, 0]));

// The base rules, without the bonuses in the way.
const noBonus = (fn) => { const r = configure(zeroBonuses()); try { fn(); } finally { r(); } };

test('fusion gold matches the table, line by line', () => {
  const table = {
    0: [25 * k, 750 * k, 4 * kk, 8 * kk], 1: [null, 5 * kk, 10 * kk, 20 * kk], 2: [null, null, 20 * kk, 40 * kk],
    3: [null, null, null, 65 * kk], 4: [null, null, null, 100 * kk], 5: [null, null, null, 250 * kk],
    6: [null, null, null, 750 * kk], 7: [null, null, null, 2.5 * kkk], 8: [null, null, null, 8 * kkk], 9: [null, null, null, 15 * kkk],
  };
  const sample = { 1: 'sword', 2: 'longsword', 3: 'morning_star', 4: 'umbral_blade' };
  for (const [tier, row] of Object.entries(table)) {
    row.forEach((gold, i) => assert.equal(fusionGold(sample[i + 1], Number(tier)), gold, `class ${i + 1}, tier ${tier} -> ${Number(tier) + 1}`));
  }
});

test('transfer gold matches the table, line by line', () => {
  const table = {
    2: [5 * kk, 10 * kk, 20 * kk], 3: [null, 20 * kk, 40 * kk], 4: [null, null, 65 * kk], 5: [null, null, 100 * kk],
    6: [null, null, 250 * kk], 7: [null, null, 750 * kk], 8: [null, null, 2.5 * kkk], 9: [null, null, 8 * kkk], 10: [null, null, 15 * kkk],
  };
  const sample = { 2: 'longsword', 3: 'morning_star', 4: 'umbral_blade' };
  for (const [tier, row] of Object.entries(table)) {
    row.forEach((gold, i) => assert.equal(transferGold(sample[i + 2], Number(tier)), gold, `class ${i + 2}, tier ${tier} -> ${Number(tier) - 1}`));
  }
});

test('fusion refuses different items, different tiers, a single item, or tier at the class maximum', () => {
  let s = rich();
  addItem(s, 'sword', 1, 0);
  addItem(s, 'axe', 1, 0);
  assert.match(fusionQuote(s, 'sword', 0).problem, /2 itens iguais/);
  addItem(s, 'sword', 1, 1);
  assert.match(fusionQuote(s, 'sword', 0).problem, /2 itens iguais/, 'sword tier 0 + sword tier 1');
  const before = structuredClone(s.inventory);
  s = fuse(s, 'sword', 0);
  assert.deepEqual(s.inventory, before, 'nothing changes');
  assert.equal(s.forge.dust, 325);
  addItem(s, 'sword', 1, 1);
  assert.match(fusionQuote(s, 'sword', 1).problem, /tier máximo/, 'class 1 stops at tier 1');
  addItem(s, 'cheese', 2);
  assert.match(fusionQuote(s, 'cheese', 0).problem, /equipamento/);
});

test('tier never passes the class maximum through fusion', () => {
  for (const id of ['sword', 'longsword', 'morning_star', 'umbral_blade']) {
    let s = rich(3);
    const max = maxTier(id);
    for (let t = 0; t <= max; t++) addItem(s, id, 40, t);
    for (let i = 0; i < 300; i++) for (let t = 0; t < max; t++) if (countOf(s, id, t) >= 2) { s.forge.dust = 325; s = fuse(s, id, t); }
    assert.ok(s.inventory.every((e) => e.id !== id || e.tier <= max), id);
    assert.ok(fusionQuote(s, id, max).problem);
  }
});

test('fusion costs 100 dust + gold of the table + cores; refused without them', () => {
  let s = rich();
  addItem(s, 'longsword', 2, 1);
  addItem(s, F.CORE_ID, 2);
  const gold = s.gold;
  s = fuse(s, 'longsword', 1, { successCore: true, protectCore: true });
  assert.equal(s.forge.dust, 225);
  assert.equal(s.gold, gold - 5 * kk);
  assert.equal(countOf(s, F.CORE_ID), 0);
  let p = rich();
  addItem(p, 'longsword', 2, 0);
  p.forge.dust = 99;
  assert.match(fusionQuote(p, 'longsword', 0).problem, /100 Dust/);
  p.forge.dust = 100;
  p.gold = 750 * k - 1;
  assert.match(fusionQuote(p, 'longsword', 0).problem, /gold/);
  p.gold = 750 * k;
  assert.match(fusionQuote(p, 'longsword', 0, { successCore: true }).problem, /Exalted Core/);
  assert.equal(fusionQuote(p, 'longsword', 0).problem, undefined);
});

test('10.000 fusions with a fixed seed: ~50% without core, ~65% with core (2 points)', () => { noBonus(() => {
  for (const [core, want] of [[false, 0.5], [true, 0.65]]) {
    let s = rich(42);
    let wins = 0;
    const N = 10000;
    for (let i = 0; i < N; i++) {
      s.inventory = [{ id: 'umbral_blade', count: 2, tier: 3 }];
      if (core) addItem(s, F.CORE_ID, 1);
      s.forge.dust = 100;
      s = fuse(s, 'umbral_blade', 3, { successCore: core });
      if (s.forge.last.success) {
        wins++;
        assert.deepEqual(noUid(s.inventory.filter((e) => e.id === 'umbral_blade')), [{ id: 'umbral_blade', count: 1, tier: 4 }], 'one up a tier, the other consumed');
      }
    }
    assert.ok(Math.abs(wins / N - want) <= 0.02, `core=${core}: ${wins / N}`);
  }
});
});

test('failure at tier 0 destroys exactly one item; above 0 one item loses a tier', () => {
  let s = rich(5);
  let fails = 0;
  for (let i = 0; i < 400; i++) {
    s.inventory = [{ id: 'umbral_blade', count: 2, tier: 0 }];
    s.forge.dust = 100;
    s = fuse(s, 'umbral_blade', 0);
    if (s.forge.last.success) continue;
    fails++;
    assert.equal(s.forge.last.lost, 'item');
    assert.deepEqual(noUid(s.inventory), [{ id: 'umbral_blade', count: 1, tier: 0 }]);
  }
  assert.ok(fails > 100);
  for (let i = 0; i < 100; i++) {
    s.inventory = [{ id: 'umbral_blade', count: 2, tier: 5 }];
    s.forge.dust = 100;
    s = fuse(s, 'umbral_blade', 5);
    if (s.forge.last.success) continue;
    assert.equal(s.forge.last.lost, 'tier');
    assert.equal(countOf(s, 'umbral_blade', 5), 1);
    assert.equal(countOf(s, 'umbral_blade', 4), 1);
    assert.equal(total(s, 'umbral_blade'), 2);
  }
});

test('protection core avoids the loss in ~50% of failures; the two cores are independent', () => { noBonus(() => {
  let s = rich(9);
  let fails = 0, saved = 0, wins = 0;
  const N = 10000;
  for (let i = 0; i < N; i++) {
    s.inventory = [{ id: 'umbral_blade', count: 2, tier: 0 }, { id: F.CORE_ID, count: 2 }];
    s.forge.dust = 100;
    s = fuse(s, 'umbral_blade', 0, { successCore: true, protectCore: true });
    assert.equal(countOf(s, F.CORE_ID), 0, 'both cores are spent');
    if (s.forge.last.success) { wins++; continue; }
    fails++;
    if (s.forge.last.protected) {
      saved++;
      assert.deepEqual(noUid(s.inventory), [{ id: 'umbral_blade', count: 2, tier: 0 }]);
    } else assert.equal(total(s, 'umbral_blade'), 1);
  }
  assert.ok(Math.abs(wins / N - 0.65) <= 0.02, 'success core still works with the protection core');
  assert.ok(Math.abs(saved / fails - 0.5) <= 0.02, `protected ${saved / fails}`);
  // protection alone does not change the success chance
  let p = rich(10);
  let w = 0;
  for (let i = 0; i < N; i++) {
    p.inventory = [{ id: 'umbral_blade', count: 2, tier: 0 }, { id: F.CORE_ID, count: 1 }];
    p.forge.dust = 100;
    p = fuse(p, 'umbral_blade', 0, { protectCore: true });
    if (p.forge.last.success) w++;
  }
  assert.ok(Math.abs(w / N - 0.5) <= 0.02);
});
});

test('fusion bonus chances (source: Canary, src/utils/tools.cpp): one constant each; dust filled 0', () => {
  const want = { dustKept: 0.16, coresKept: 0.05, secondSame: 0.04, goldKept: 0.0025, secondLower: 0.0025, secondHigher: 0.0025, twoTiers: 0.0025, dustFilled: 0 };
  for (const [kind, ch] of Object.entries(want)) assert.equal(F[BONUS_KEYS[kind]], ch, kind);
  assert.equal(F.FUSION_SECOND_LOWER_BY, 1);
  assert.equal(F.FUSION_SECOND_HIGHER_BY, 1);
});

test('each bonus does what it says', () => {
  const cases = {
    dustKept: (s) => assert.equal(s.forge.dust, 325),
    goldKept: (s, g) => assert.equal(s.gold, g),
    coresKept: (s) => assert.equal(countOf(s, F.CORE_ID), 1),
    dustFilled: (s) => assert.equal(s.forge.dust, s.forge.dustLimit),
    secondLower: (s) => { assert.equal(countOf(s, 'umbral_blade', 2), 1); assert.equal(countOf(s, 'umbral_blade', 4), 1); },
    secondSame: (s) => { assert.equal(countOf(s, 'umbral_blade', 3), 1); assert.equal(countOf(s, 'umbral_blade', 4), 1); },
    secondHigher: (s) => { assert.equal(countOf(s, 'umbral_blade', 4), 2); },
    twoTiers: (s) => { assert.equal(countOf(s, 'umbral_blade', 5), 1); assert.equal(countOf(s, 'umbral_blade', 4), 0); assert.equal(countOf(s, 'umbral_blade', 3), 0); },
  };
  for (const [kind, check] of Object.entries(cases)) {
    const restore = configure({ ...zeroBonuses(), [BONUS_KEYS[kind]]: 1, FUSION_SUCCESS: 1, FUSION_SUCCESS_WITH_CORE: 1, FUSION_SECOND_LOWER_BY: 1, FUSION_SECOND_HIGHER_BY: 1 });
    try {
      let s = rich();
      addItem(s, 'umbral_blade', 2, 3);
      addItem(s, F.CORE_ID, 1);
      const g = s.gold;
      s = fuse(s, 'umbral_blade', 3, { successCore: true });
      assert.equal(s.forge.last.bonus, kind);
      assert.match(s.forge.last.text, /Bônus:/, 'the screen shows the bonus');
      check(s, g);
    } finally { restore(); }
  }
});

// 1.000.000 attempts, fixed seed, always a success and a core, so every bonus can come.
test('1.000.000 fusions: each bonus within 10% of its chance (dust filled never), never two at once', () => {
  const restore = configure({ FUSION_SUCCESS: 1, FUSION_SUCCESS_WITH_CORE: 1, FUSION_SECOND_LOWER_BY: 1, FUSION_SECOND_HIGHER_BY: 1 });
  try {
    const N = 1_000_000;
    const seen = Object.fromEntries(Object.keys(BONUS_KEYS).map((k) => [k, 0]));
    let s = rich(77);
    s.log = [];
    for (let i = 0; i < N; i++) {
      s.inventory = [{ id: 'umbral_blade', count: 2, tier: 3 }, { id: F.CORE_ID, count: 1 }];
      s.forge.dust = 200;
      s.gold = 1e12;
      s.log.length = 0;
      s = fuse(s, 'umbral_blade', 3, { successCore: true });
      const b = s.forge.last.bonus;
      if (b) {
        seen[b]++;
        // never two: the bag shows exactly one bonus effect
        const items = s.inventory.filter((e) => e.id === 'umbral_blade').reduce((a, e) => a + e.count, 0);
        assert.equal(items, ITEM_BONUS.includes(b) && b !== 'twoTiers' ? 2 : 1);
      }
    }
    for (const [kind, n] of Object.entries(seen)) {
      const ch = F[BONUS_KEYS[kind]];
      assert.ok(Math.abs(n / N - ch) <= ch * 0.1, `${kind}: ${n / N} vs ${ch}`);
    }
  } finally { restore(); }
});

test('no bonus at all on a failure', () => {
  const restore = configure({ FUSION_SUCCESS: 0, FUSION_SUCCESS_WITH_CORE: 0 });
  try {
    let s = rich(5);
    for (let i = 0; i < 100_000; i++) {
      s.inventory = [{ id: 'umbral_blade', count: 2, tier: 3 }, { id: F.CORE_ID, count: 1 }];
      s.forge.dust = 200;
      s.gold = 1e12;
      s.log.length = 0;
      s = fuse(s, 'umbral_blade', 3, { successCore: true });
      assert.equal(s.forge.last.success, false);
      assert.equal(s.forge.last.bonus, null);
    }
  } finally { restore(); }
});

test('tier lower on a tier 0 item keeps the second item at tier 0', () => {
  const restore = configure({ ...zeroBonuses(), FUSION_BONUS_SECOND_LOWER: 1, FUSION_SUCCESS: 1 });
  try {
    let s = rich();
    addItem(s, 'umbral_blade', 2, 0);
    s = fuse(s, 'umbral_blade', 0);
    assert.equal(s.forge.last.bonus, 'secondLower');
    assert.equal(countOf(s, 'umbral_blade', 1), 1);
    assert.equal(countOf(s, 'umbral_blade', 0), 1);
  } finally { restore(); }
});

test('cores kept only if a core was used; 2 tiers respects the class maximum', () => {
  let restore = configure({ ...zeroBonuses(), FUSION_BONUS_CORES_KEPT: 1, FUSION_SUCCESS: 1 });
  try {
    let s = rich();
    addItem(s, 'umbral_blade', 2, 3);
    s = fuse(s, 'umbral_blade', 3);
    assert.equal(s.forge.last.bonus, null);
  } finally { restore(); }
  restore = configure({ ...zeroBonuses(), FUSION_BONUS_TWO_TIERS: 1, FUSION_SUCCESS: 1 });
  try {
    let s = rich();
    addItem(s, 'umbral_blade', 2, 9);
    s = fuse(s, 'umbral_blade', 9);
    assert.equal(s.forge.last.bonus, null, '9 -> 11 is over the class 4 maximum: it goes up 1');
    assert.equal(countOf(s, 'umbral_blade', 10), 1);
  } finally { restore(); }
});

test('with the 8 chances at zero the result is identical to before the bonuses', () => {
  const run = (over) => {
    const restore = configure(over);
    try {
      let s = rich(9);
      for (let i = 0; i < 300; i++) {
        s.inventory = [{ id: 'umbral_blade', count: 2, tier: 2 }, { id: F.CORE_ID, count: 2 }];
        s.forge.dust = 300;
        s = fuse(s, 'umbral_blade', 2, { successCore: i % 2 === 0, protectCore: i % 3 === 0 });
      }
      return s;
    } finally { restore(); }
  };
  const nulls = Object.fromEntries(Object.values(BONUS_KEYS).map((k) => [k, null]));
  assert.deepEqual(run(zeroBonuses()), run(nulls));
});

test('transfer cores (user table) row by row: 2->1: 1 | 3->2: 2 | 4->3: 5 | 5->4: 10 | 6->5: 15 | 7->6: 25 | 8->7: 35 | 9->8: 50 | 10->9: 60', () => {
  const want = { 2: 1, 3: 2, 4: 5, 5: 10, 6: 15, 7: 25, 8: 35, 9: 50, 10: 60 };
  for (const [from, cores] of Object.entries(want)) {
    const s = rich();
    addItem(s, 'umbral_blade', 1, Number(from));
    addItem(s, 'magic_plate_armor', 1, 0);
    assert.equal(transferQuote(s, 'umbral_blade', Number(from), 'magic_plate_armor').cores, cores, `${from} -> ${from - 1}`);
    addItem(s, F.CORE_ID, cores - 1);
    assert.match(transferQuote(s, 'umbral_blade', Number(from), 'magic_plate_armor').problem, /Exalted Core/, 'one core short');
    addItem(s, F.CORE_ID, 1);
    const t = transfer(s, 'umbral_blade', Number(from), 'magic_plate_armor');
    assert.equal(countOf(t, F.CORE_ID), 0, 'all cores spent');
    assert.equal(countOf(t, 'magic_plate_armor', Number(from) - 1), 1);
  }
});

test('transfer: target gets source tier - 1, source destroyed; costs 100 dust + cores + gold; never fails', () => {
  for (let i = 0; i < 200; i++) {
    let s = rich(i);
    addItem(s, 'umbral_blade', 1, 6);
    addItem(s, 'magic_plate_armor', 1, 0);
    addItem(s, F.CORE_ID, 15);
    const g = s.gold;
    s = transfer(s, 'umbral_blade', 6, 'magic_plate_armor');
    assert.equal(countOf(s, 'magic_plate_armor', 5), 1);
    assert.equal(countOf(s, 'magic_plate_armor', 0), 0);
    assert.equal(total(s, 'umbral_blade'), 0);
    assert.equal(s.forge.dust, 225);
    assert.equal(countOf(s, F.CORE_ID), 0);
    assert.equal(s.gold, g - 250 * kk);
    assert.equal(s.forge.last.success, true);
  }
});

test('transfer refuses: source below tier 2, target not tier 0, different class, no core', () => {
  const s = rich();
  addItem(s, F.CORE_ID, 2);
  addItem(s, 'umbral_blade', 1, 1);
  addItem(s, 'giant_sword', 1, 0);
  assert.match(transferQuote(s, 'umbral_blade', 1, 'giant_sword').problem, /tier 2/);
  addItem(s, 'umbral_blade', 1, 3);
  addItem(s, 'knight_armor', 1, 0); // class 3
  assert.match(transferQuote(s, 'umbral_blade', 3, 'knight_armor').problem, /mesma classe/);
  assert.match(transferQuote(s, 'umbral_blade', 3, 'magic_plate_armor').problem, /destino/, 'no tier 0 target');
  assert.equal(transferQuote(s, 'umbral_blade', 3, 'giant_sword').problem, undefined);
  s.inventory = s.inventory.filter((e) => e.id !== F.CORE_ID);
  assert.match(transferQuote(s, 'umbral_blade', 3, 'giant_sword').problem, /Exalted Core/);
  addItem(s, F.CORE_ID, 2);
  assert.equal(transferQuote(s, 'umbral_blade', 3, 'giant_sword').problem, undefined, '3 -> 2 takes 2 cores');
  assert.equal(ITEMS.giant_sword.forgeClass, ITEMS.umbral_blade.forgeClass);
});
