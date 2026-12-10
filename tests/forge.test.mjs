// M10.1: forge items and resources (class, tier per instance, dust, slivers, cores).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/forge.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, equip, unequip, sell, setAutoEquip, STATE_VERSION } from '../src/engine/engine.js';
import { addItem, countOf, bagUsed, maxTier, validTier, equipBest } from '../src/engine/items.js';
import { addDust, raiseCost, raiseCostTotal, convertDustToSlivers, convertSliversToCore, raiseDustLimit, forgeView } from '../src/engine/forge.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';

const char = (vocation = 'knight', level = 8) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed: 1 });
  s.settings.autoEquip = false;
  return s;
};
const dl = (f) => ({ dust: f.dust, dustLimit: f.dustLimit });
const EQUIPMENT = Object.values(ITEMS).filter((i) => i.kind === 'equipment' && i.slot !== 'ammo' && i.slot !== 'extra'); // quivers (Q1) and the Bounty Talisman (C7) are not forged

test('every equipment has a class 1-4 and the class maximum tier from the table', () => {
  assert.equal(EQUIPMENT.length, 117); // 61 of the game (Q1: dwarven shield) + 56 real items that only the creatures' loot brings (M22.4)
  for (const it of EQUIPMENT) {
    assert.ok([1, 2, 3, 4].includes(it.forgeClass), it.id);
    assert.equal(maxTier(it.id), F.MAX_TIER[it.forgeClass], it.id);
  }
  assert.deepEqual(F.MAX_TIER, { 1: 1, 2: 2, 3: 3, 4: 10 });
  const byClass = EQUIPMENT.reduce((a, i) => ({ ...a, [i.forgeClass]: (a[i.forgeClass] ?? 0) + 1 }), {});
  assert.deepEqual(byClass, { 1: 48, 2: 11, 3: 24, 4: 34 });
  assert.equal(ITEMS.sword.forgeClass, 1);
  assert.equal(ITEMS.longsword.forgeClass, 2);
  assert.equal(ITEMS.morning_star.forgeClass, 3);
  assert.equal(ITEMS.giant_sword.forgeClass, 4);
  assert.equal(ITEMS.umbral_blade.forgeClass, 4);
});

test('tier never passes the class maximum (bag refuses it)', () => {
  const s = char();
  for (const it of EQUIPMENT) {
    const max = maxTier(it.id);
    assert.ok(validTier(it.id, max) && validTier(it.id, 0));
    assert.ok(!validTier(it.id, max + 1) && !validTier(it.id, -1) && !validTier(it.id, 0.5));
    assert.throws(() => addItem(s, it.id, 1, max + 1), /invalid tier/);
  }
  assert.throws(() => addItem(s, 'cheese', 1, 1), /invalid tier/);
});

test('tier belongs to the instance: same item, different tier = different bag entry', () => {
  const s = char();
  addItem(s, 'giant_sword', 2, 0);
  addItem(s, 'giant_sword', 1, 3);
  addItem(s, 'giant_sword', 1, 3);
  assert.equal(countOf(s, 'giant_sword', 0), 2);
  assert.equal(countOf(s, 'giant_sword', 3), 2);
  assert.equal(countOf(s, 'giant_sword', 1), 0);
  assert.equal(bagUsed(s), 2);
  assert.deepEqual(s.inventory.map((e) => [e.id, e.tier, e.count]), [['giant_sword', 0, 2], ['giant_sword', 3, 2]]);
});

test('equipping keeps the tier; unequipping and swapping give it back to the bag', () => {
  let s = char('knight', 130);
  addItem(s, 'umbral_blade', 1, 4);
  addItem(s, 'umbral_blade', 1, 0);
  s = equip(s, 'umbral_blade', 4);
  assert.equal(s.equipment.weapon, 'umbral_blade');
  assert.equal(s.equipmentTier.weapon, 4);
  assert.equal(countOf(s, 'umbral_blade', 4), 0);
  s = equip(s, 'umbral_blade', 0);
  assert.equal(s.equipmentTier.weapon, 0);
  assert.equal(countOf(s, 'umbral_blade', 4), 1);
  s = unequip(s, 'weapon');
  assert.equal(s.equipment.weapon, null);
  assert.equal(countOf(s, 'umbral_blade', 0), 1);
  assert.match(s.log.at(-1).text, /Umbral Blade/);
  // a two-handed weapon sends the shield back with its tier
  addItem(s, 'steel_shield', 1, 2);
  addItem(s, 'giant_sword', 1, 1);
  s = equip(s, 'steel_shield', 2);
  s = equip(s, 'giant_sword', 1);
  assert.equal(s.equipment.shield, null);
  assert.equal(countOf(s, 'steel_shield', 2), 1);
  assert.equal(s.equipmentTier.giant_sword, undefined);
  assert.equal(s.equipmentTier.weapon, 1);
  assert.equal(s.equipmentTier.shield, 0);
});

test('auto-equip prefers the higher tier of the same item, never a worse item for a tier', () => {
  const s = char('knight', 130);
  addItem(s, 'royal_helmet', 1, 0);
  addItem(s, 'royal_helmet', 1, 5);
  addItem(s, 'crusader_helmet', 1, 3); // worse item, tier does not make it better
  equipBest(s);
  assert.equal(s.equipment.head, 'royal_helmet');
  assert.equal(s.equipmentTier.head, 5);
  // weapon and shield: same pair, higher tier wins
  addItem(s, 'umbral_blade', 1, 0);
  addItem(s, 'great_shield', 1, 0);
  equipBest(s);
  addItem(s, 'umbral_blade', 1, 2);
  equipBest(s);
  assert.equal(s.equipment.weapon, 'umbral_blade');
  assert.equal(s.equipmentTier.weapon, 2);
  assert.equal(s.equipment.shield, 'great_shield');
  // setAutoEquip goes through the same rule
  const t = setAutoEquip(s, true);
  assert.equal(t.equipmentTier.weapon, 2);
});

test('selling a tiered item takes that tier only', () => {
  let s = char();
  addItem(s, 'sword', 1, 0);
  addItem(s, 'sword', 1, 1);
  s = sell(s, 'sword', 1, 1);
  assert.equal(countOf(s, 'sword', 1), 0);
  assert.equal(countOf(s, 'sword', 0), 1);
});

test('sliver and core are bag items with no slot and no shop value', () => {
  const s = char();
  addItem(s, F.SLIVER_ID, 7);
  addItem(s, F.CORE_ID, 2);
  assert.equal(bagUsed(s), 0);
  assert.equal(ITEMS[F.SLIVER_ID].value, 0);
  assert.equal(ITEMS[F.CORE_ID].value, 0);
  assert.equal(sell(s, F.SLIVER_ID).inventory.length, 2);
});

test('dust never passes the limit', () => {
  const s = char();
  assert.deepEqual(dl(s.forge), { dust: 0, dustLimit: 100 });
  assert.equal(addDust(s, 60), 60);
  assert.equal(addDust(s, 60), 40);
  assert.equal(s.forge.dust, 100);
  assert.equal(addDust(s, 5), 0);
  assert.equal(s.forge.dust, 100);
  assert.ok(forgeView(s).dustFull);
});

test('raising the dust limit (Tibia global today): +20 per stage up to 4.600; first stage 25, then +1 each; all 225 stages 30.825', () => {
  assert.equal(raiseCost(100), 25);
  assert.equal(raiseCost(120), 26);
  assert.equal(raiseCost(4580), 249);
  assert.equal(raiseCost(4600), null);
  assert.equal(raiseCostTotal(100, 4600), 30825);
  assert.equal((4600 - 100) / 20, 225);
  let s = char();
  s.forge.dust = 100;
  s = raiseDustLimit(s);
  assert.deepEqual(dl(s.forge), { dust: 75, dustLimit: 120 });
  s.forge.dust = 25;
  s = raiseDustLimit(s);
  assert.deepEqual(dl(s.forge), { dust: 25, dustLimit: 120 }, 'not enough dust (26): nothing changes');
  s.forge = { dust: 4600, dustLimit: 4600 };
  s = raiseDustLimit(s);
  assert.deepEqual(dl(s.forge), { dust: 4600, dustLimit: 4600 });
  // walking 100 -> 4.600 one stage at a time spends exactly 30.825 and stops at the maximum
  s.forge = { dust: 0, dustLimit: 100 };
  let spent = 0, stages = 0;
  while (raiseCost(s.forge.dustLimit) !== null) {
    s.forge.dust = s.forge.dustLimit;
    const before = s.forge.dust;
    s = raiseDustLimit(s);
    spent += before - s.forge.dust;
    stages++;
  }
  assert.equal(spent, 30825);
  assert.equal(stages, 225);
  assert.equal(s.forge.dustLimit, 4600);
});

test('conversions: 60 dust -> 3 slivers; 50 slivers -> 1 core; refused without enough', () => {
  let s = char();
  s.forge.dust = 59;
  s = convertDustToSlivers(s);
  assert.equal(s.forge.dust, 59);
  assert.equal(countOf(s, F.SLIVER_ID), 0);
  s.forge.dust = 100;
  s = convertDustToSlivers(s);
  assert.equal(s.forge.dust, 40);
  assert.equal(countOf(s, F.SLIVER_ID), 3);
  s = convertSliversToCore(s);
  assert.equal(countOf(s, F.CORE_ID), 0);
  addItem(s, F.SLIVER_ID, 50);
  s = convertSliversToCore(s);
  assert.equal(countOf(s, F.SLIVER_ID), 3);
  assert.equal(countOf(s, F.CORE_ID), 1);
});

test('save: a pre-forge save migrates with everything at tier 0 and empty dust', () => {
  const s = char();
  addItem(s, 'sword', 2);
  addItem(s, 'cheese', 3);
  s.equipment.weapon = 'short_sword';
  // make it look like a version 10 save
  const old = structuredClone(s);
  old.version = 10;
  delete old.premium;
  delete old.forge;
  delete old.equipmentTier;
  for (const e of old.inventory) delete e.tier;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(dl(m.forge), { dust: 0, dustLimit: 100 });
  assert.equal(m.equipmentTier.weapon, 0);
  assert.deepEqual(m.inventory.map(({ uid, ...e }) => e), [{ id: 'sword', count: 2, tier: 0 }, { id: 'cheese', count: 3 }]);
  // round trip keeps tiers and dust
  addItem(s, 'sword', 1, 1);
  s.forge.dust = 42;
  const back = deserialize(serialize(s, 0)).state;
  assert.equal(countOf(back, 'sword', 1), 1);
  assert.equal(back.forge.dust, 42);
});
