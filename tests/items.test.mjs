// M2: loot, bag, equipment rules and equipment in combat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { ITEMS, SLOTS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { createCharacter, selectHunt, step, equip, unequip, discard, setAutoEquip, setSetting, setRefillList, combatStats, view } from '../src/engine/engine.js';
import { addItem, rollLoot, countOf, bagUsed } from '../src/engine/items.js';
import { resolve } from '../src/assets/catalog.mjs';
import { loadCatalog } from './helpers.mjs';

const MIN = 60000;
const char = (vocation = 'knight', level = 8, seed = 1) => createCharacter({ name: 'Teste', vocation, level, seed });
// without the starting weapon (M13)
const bare = (s) => { for (const k of Object.keys(s.equipment)) s.equipment[k] = null; return s; };
const withItems = (s, ...ids) => {
  const c = structuredClone(s);
  for (const id of ids) addItem(c, id);
  return c;
};

test('every item points to an existing assetKey that resolves; equipment has a valid slot', async () => {
  const cat = await loadCatalog();
  for (const it of Object.values(ITEMS)) {
    assert.ok(cat.assets[it.assetKey], `${it.id}: ${it.assetKey} missing`);
    assert.equal(resolve(cat, it.assetKey).status, 'ok', it.assetKey);
    if (it.kind === 'equipment') {
      assert.ok(SLOTS.includes(it.slot), `${it.id} slot`);
      for (const v of it.vocations ?? []) assert.ok(VOCATIONS[v], `${it.id} vocation ${v}`);
    }
  }
});

test('loot tables point to existing items with chances in (0, 1]', () => {
  for (const m of Object.values(MONSTERS)) {
    if (m.id !== 'snake') assert.ok(m.loot?.length, `${m.id} has no loot`); // the wiki's Snake drops nothing
    for (const l of m.loot) {
      assert.ok(ITEMS[l.id], `${m.id}: ${l.id}`);
      assert.ok(l.chance > 0 && l.chance <= 1, `${m.id}: ${l.id} chance`);
      assert.ok(l.min <= l.max, `${m.id}: ${l.id} min/max`);
    }
  }
});

test('loot is deterministic with the seed and drop rates follow the chances', () => {
  const a = step(selectHunt(char('knight', 8, 11), 'rats'), 20 * MIN);
  const b = step(selectHunt(char('knight', 8, 11), 'rats'), 20 * MIN);
  assert.deepEqual([a.gold, a.inventory, a.equipment], [b.gold, b.inventory, b.equipment]);
  // many rolls of the Rat table
  const s = { rng: 12345 };
  const n = 20000;
  let cheese = 0, gold = 0;
  for (let i = 0; i < n; i++) {
    for (const { id, count } of rollLoot(s, MONSTERS.rat)) {
      if (id === 'cheese') cheese += count;
      if (id === 'gold_coin') gold += count;
    }
  }
  const want = MONSTERS.rat.loot.find((l) => l.id === 'cheese').chance; // the wiki's loot statistics (M22.4)
  assert.ok(Math.abs(cheese / n - want) < 0.02, `cheese rate ${cheese / n} vs ${want}`);
  const g = MONSTERS.rat.loot.find((l) => l.id === 'gold_coin');
  assert.ok(Math.abs(gold / n - g.chance * (g.min + g.max) / 2) < 0.1, `gold per rat ${gold / n}`);
});

test('kills give gold and loot; the session counts them', () => {
  // level 20 so it does not die (dying costs gold)
  const s = step(selectHunt(setRefillList(setSetting(char('knight', 20), 'autoSell', false), []), 'rats'), 4 * MIN);
  assert.ok(s.gold > 0);
  if (!s.session.deaths) assert.equal(s.session.gold, s.gold);
  else assert.ok(s.session.gold > s.gold, 'dying took some of it');
  assert.ok(countOf(s, 'cheese') > 0);
  assert.ok(s.log.some((l) => l.kind === 'loot') || s.session.items > 0);
});

test('equip rules: vocation, level, bag', () => {
  let s = withItems(bare(char('knight', 15)), 'sword', 'bow', 'giant_sword', 'wand_of_dragonbreath');
  s = setAutoEquip(s, false);
  assert.equal(equip(s, 'bow').equipment.weapon, null, 'paladin weapon on a knight');
  assert.equal(equip(s, 'wand_of_dragonbreath').equipment.weapon, null);
  assert.equal(equip(s, 'giant_sword').equipment.weapon, null, 'level 55 item (Tibia) at level 15');
  assert.equal(equip(s, 'leather_armor').equipment.armor, null, 'not in the bag');
  const e = equip(s, 'sword');
  assert.equal(e.equipment.weapon, 'sword');
  assert.equal(countOf(e, 'sword'), 0);
  const u = unequip(e, 'weapon');
  assert.equal(u.equipment.weapon, null);
  assert.equal(countOf(u, 'sword'), 1);
});

test('two-handed weapon takes the shield off, and a shield takes it off', () => {
  let s = setAutoEquip(withItems(bare(char('paladin', 15)), 'spear', 'wooden_shield', 'bow'), false);
  s = equip(equip(s, 'spear'), 'wooden_shield');
  assert.deepEqual([s.equipment.weapon, s.equipment.shield], ['spear', 'wooden_shield']);
  s = equip(s, 'bow');
  assert.deepEqual([s.equipment.weapon, s.equipment.shield], ['bow', null]);
  assert.equal(countOf(s, 'wooden_shield'), 1);
  assert.equal(countOf(s, 'spear'), 11); // + the 10 spares of a new paladin (Q2)
  s = equip(s, 'wooden_shield');
  assert.deepEqual([s.equipment.weapon, s.equipment.shield], [null, 'wooden_shield']);
  assert.equal(countOf(s, 'bow'), 1);
});

test('auto-equip wears the best usable items and can be turned off', () => {
  let s = withItems(char('knight', 15), 'dagger', 'sword', 'leather_armor', 'chain_armor', 'wooden_shield', 'red_robe');
  s = setAutoEquip(s, true);
  assert.equal(s.equipment.weapon, 'sword');
  assert.equal(s.equipment.armor, 'chain_armor');
  assert.equal(s.equipment.shield, 'wooden_shield');
  assert.equal(countOf(s, 'red_robe'), 1, 'mage robe stays in the bag');
  // turned off: a better item stays in the bag
  let off = setAutoEquip(bare(char('knight', 15)), false);
  off = withItems(off, 'sword');
  off = step(selectHunt(off, 'rats'), MIN);
  assert.equal(off.equipment.weapon, null);
});

test('stacks share one bag slot; coins and gems take none; a full bag drops new kinds', () => {
  let s = char();
  addItem(s, 'cheese', 3);
  addItem(s, 'cheese', 2);
  addItem(s, 'small_ruby');
  addItem(s, 'platinum_coin', 2);
  assert.equal(countOf(s, 'cheese'), 5);
  assert.equal(bagUsed(s), 1);
  assert.equal(s.gold, 200);
  const kinds = Object.values(ITEMS).filter((i) => i.kind !== 'coin' && !i.free).map((i) => i.id);
  for (const id of kinds.slice(0, B.BAG_SLOTS)) addItem(s, id);
  assert.equal(bagUsed(s), B.BAG_SLOTS);
  assert.equal(addItem(s, kinds[B.BAG_SLOTS]), 0, 'new kind does not fit');
  assert.ok(addItem(s, 'cheese') > 0, 'a stack still grows');
  s = discard(s, 'cheese');
  assert.equal(countOf(s, 'cheese'), 0);
});

test('equipment changes damage, damage taken and max HP/mana', () => {
  const naked = setAutoEquip(bare(char('knight', 30)), false);
  const geared = equip(equip(equip(withItems(naked, 'longsword', 'plate_armor', 'protection_amulet'), 'longsword'), 'plate_armor'), 'protection_amulet');
  const a = combatStats(naked), b = combatStats(geared);
  // Canary melee (M23.1): max = round(0.085 * 0.75 (balanced) * attack * skill + level/5), level/5 = 6
  const sk = naked.player.skills.sword.value; // longsword: sword fighting
  assert.equal(a.maxHit, Math.round(0.085 * 0.75 * 7 * naked.player.skills.fist.value + 6));
  assert.equal(b.maxHit, Math.round(0.085 * 0.75 * 17 * sk + 6));
  assert.equal(b.armorTotal - a.armorTotal, 10, 'plate armor 10 (Tibia)');
  assert.ok(b.defense > a.defense, 'longsword defense 14 vs fists 7');
  assert.equal(b.maxHp, a.maxHp, 'no real item gives % of HP (M22.3)');
  assert.deepEqual(b.protections.physical, [6], 'protection amulet: physical 6% [CANARY items.xml]');
  const mage = equip(withItems(setAutoEquip(char('sorcerer', 30), false), 'blue_robe'), 'blue_robe');
  assert.equal(view(mage).maxMana, B.maxMana(VOCATIONS.sorcerer, 30), 'blue robe: armor 11, no mana bonus in Tibia (M22.3)');
});

test('state with bag and equipment stays plain JSON', () => {
  const s = step(selectHunt(char('druid', 8, 4), 'rats'), 15 * MIN);
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy, s);
  assert.deepEqual(step(copy, MIN), step(s, MIN));
});
