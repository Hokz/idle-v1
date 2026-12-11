// M3: shop, potions, refill, auto-sell and death.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { ITEMS } from '../src/data/items.js';
import { SHOP_SELLS, shopPrice } from '../src/data/shop.js';
import { createCharacter, selectHunt, step, buy, sell, usePotion, setSetting, setRefillList, refillSet, view } from '../src/engine/engine.js';
import { addItem, countOf } from '../src/engine/items.js';

const MIN = 60000;
const char = (vocation = 'knight', level = 8, seed = 1) => createCharacter({ name: 'Teste', vocation, level, seed });
const rich = (s, gold = 100000) => Object.assign(structuredClone(s), { gold });

test('shop sells only existing items, all potions, and basic gear only', () => {
  for (const { id, price } of SHOP_SELLS) {
    assert.ok(ITEMS[id], id);
    assert.ok(price > 0, id);
    if (ITEMS[id].kind === 'equipment' && !['assassin_star', 'quiver'].includes(id)) assert.ok(ITEMS[id].tier <= 1, `${id} is not basic gear`); // stars are supplies (Q2)
  }
  for (const it of Object.values(ITEMS)) if (it.kind === 'potion') assert.ok(shopPrice(it.id), `${it.id} not sold`);
});

test('buy takes gold and never leaves it negative', () => {
  let s = rich(char(), 120);
  s = buy(s, 'health_potion', 2);
  assert.equal(s.gold, 20);
  assert.equal(countOf(s, 'health_potion'), 2);
  const t = buy(s, 'health_potion', 1);
  assert.equal(t.gold, 20, 'not enough gold');
  assert.equal(countOf(t, 'health_potion'), 2);
  assert.equal(buy(s, 'demon_horn').gold, 20, 'not for sale');
});

test('sell gives the item value; potions and equipped items are not sold', () => {
  let s = char();
  addItem(s, 'green_dragon_scale', 3);
  s = sell(s, 'green_dragon_scale', 2);
  assert.equal(s.gold, 2 * ITEMS.green_dragon_scale.value);
  assert.equal(countOf(s, 'green_dragon_scale'), 1);
  addItem(s, 'health_potion', 1);
  assert.equal(sell(s, 'health_potion').gold, s.gold);
  addItem(s, 'giant_sword');
  s = setSetting(s, 'autoEquip', true);
  assert.equal(s.equipment.weapon, 'dagger', 'giant sword needs level 55 (keeps the starting weapon)');
});

test('potions heal the global amount (min to max), respect the cooldown and the level', () => {
  let s = char('knight', 60);
  addItem(s, 'strong_health_potion', 3);
  addItem(s, 'great_health_potion', 1);
  s.player.hp = 100;
  s = usePotion(s, 'strong_health_potion');
  assert.ok(s.player.hp >= 100 + 250 && s.player.hp <= 100 + 350, `strong health heals 250-350 (${s.player.hp - 100})`);
  assert.equal(countOf(s, 'strong_health_potion'), 2);
  const again = usePotion(s, 'strong_health_potion');
  assert.equal(countOf(again, 'strong_health_potion'), 2, 'cooldown');
  const later = usePotion(step(s, B.POTION_COOLDOWN_MS), 'great_health_potion');
  assert.equal(countOf(later, 'great_health_potion'), 1, 'great health needs level 80');
  const mage = usePotion(Object.assign(char('sorcerer', 60), {}), 'strong_health_potion');
  assert.ok(mage.log.at(-1).text.includes('Knight'), 'strong health is for knights and paladins');
});

test('in combat the best allowed potion is drunk below the HP setting', () => {
  let s = rich(char('knight', 15));
  s = buy(buy(s, 'health_potion', 5), 'strong_health_potion', 5);
  s = setRefillList(setSetting(s, 'potionHp', 0.999), []); // creature damage is low after the M16 balance
  s = step(selectHunt(s, 'cyclops'), 60000); // rotworms barely scratch a level 15 knight after the M16 balance
  assert.ok(countOf(s, 'health_potion') < 5, 'used health potions');
  assert.equal(countOf(s, 'strong_health_potion'), 5, 'strong needs level 50');
  assert.ok(s.session.potions > 0);
});

test('refill tops each item of the list back up to its quantity, as far as the gold goes', () => {
  const list = (n) => [{ id: 'health_potion', qty: n }, { id: 'mana_potion', qty: n }];
  let s = setRefillList(rich(char('sorcerer', 15), 10000), list(7));
  s = refillSet(s, 'health_potion', 7); // any change of the list refills
  assert.equal(countOf(s, 'health_potion'), 7);
  assert.equal(countOf(s, 'mana_potion'), 7);
  assert.equal(s.gold, 10000 - 7 * 50 - 7 * 56);
  let poor = refillSet(setRefillList(Object.assign(char('knight'), { gold: 120 }), []), 'health_potion', 20);
  assert.equal(countOf(poor, 'health_potion'), 2, 'only what the gold pays');
  poor = setRefillList(char('knight'), []);
  assert.equal(countOf(poor, 'health_potion'), 0);
  let some = buy(rich(setRefillList(char('knight'), [])), 'health_potion', 3);
  some = refillSet(some, 'health_potion', 10);
  assert.equal(countOf(some, 'health_potion'), 10, 'topped up from 3 to 10');
});

test('auto-sell turns creature loot into gold; off keeps it in the bag; food is never auto-sold', () => {
  // M23.1: Canary combat kills slower (balanced mode, block charges): 20 minutes, any creature loot
  const loot = (s) => s.inventory.filter((e) => ITEMS[e.id].kind === 'loot').length;
  const on = step(selectHunt(setRefillList(char('knight', 20, 3), []), 'rotworms'), 20 * MIN);
  assert.equal(loot(on), 0);
  const off = step(selectHunt(setSetting(setRefillList(char('knight', 20, 3), []), 'autoSell', false), 'rotworms'), 20 * MIN);
  assert.ok(loot(off) > 0);
  assert.ok(on.gold > off.gold);
  const rats = step(selectHunt(setRefillList(char('knight', 8, 3), []), 'rats'), 10 * MIN);
  assert.ok(countOf(rats, 'cheese') + rats.food.line.length > 0, 'cheese (food, M17) is kept');
});

test('G3: death keeps the gold (bank) and, with 5 blessings, the items; lastDeath tells what was lost', () => {
  let s = setRefillList(char('knight', 15, 2), []);
  s.gold = 1000;
  s.player.xp += 1000; // mid-level, so the XP loss is not clamped to 0
  addItem(s, 'green_dragon_scale', 2);
  s.player.blessings = ['wisdom_of_solitude', 'spark_of_the_phoenix', 'fire_of_the_suns', 'spiritual_shielding', 'embrace_of_tibia'];
  s = selectHunt(s, 'demons');
  for (let i = 0; i < 300 && !s.session.deaths; i++) s = step(s, 1000);
  assert.equal(s.session.deaths, 1);
  assert.equal(s.gold, 1000);
  assert.equal(countOf(s, 'green_dragon_scale'), 2);
  assert.deepEqual(s.lastDeath.itemsLost, []);
  assert.equal(s.lastDeath.blessingsLost, 5);
  assert.deepEqual(s.player.blessings, []);
  assert.ok(s.lastDeath.xpLost > 0);
  assert.ok(s.lastDeath.by);
});

test('settings are clamped and unknown ones refused', () => {
  const s = char();
  assert.equal(setSetting(s, 'potionHp', 5).settings.potionHp, 0.95);
  assert.throws(() => setSetting(s, 'refill', 5), 'the single refill number is gone (M21.2)');
  assert.throws(() => setSetting(s, 'hack', 1));
});

test('C3.1: potion amounts, levels and vocations of Tibia global (Canary potions.lua)', () => {
  const got = Object.fromEntries(Object.values(ITEMS).filter((it) => it.kind === 'potion').map((it) => [it.id, [it.restores, it.min, it.max, it.level, it.vocations]]));
  assert.deepEqual(got, {
    health_potion: ['hp', 125, 175, 0, null],
    strong_health_potion: ['hp', 250, 350, 50, ['knight', 'paladin']],
    great_health_potion: ['hp', 425, 575, 80, ['knight']],
    mana_potion: ['mana', 75, 125, 0, null],
    strong_mana_potion: ['mana', 115, 185, 50, null],
    great_mana_potion: ['mana', 150, 250, 80, ['paladin', 'sorcerer', 'druid']],
  });
  // every roll stays in the range, and the whole range comes up
  let s = char('knight', 20);
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    addItem(s, 'health_potion', 1);
    s.player.hp = 1;
    s.potionMs = 0;
    s = usePotion(s, 'health_potion');
    seen.add(s.player.hp - 1);
  }
  const all = [...seen];
  assert.ok(Math.min(...all) >= 125 && Math.max(...all) <= 175, all.join());
  assert.ok(seen.has(125) && seen.has(175), 'both ends come up');
});
