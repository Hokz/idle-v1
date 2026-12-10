// Q1: bows and crossbows shoot only the ammunition kept in a quiver (the 'ammo'
// slot); the paladin starts with a spear and a dwarven shield.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step, buy, STATE_VERSION } from '../src/engine/engine.js';
import { addItem, countOf, quiverRoom, canShoot, equipBest, bagUsed, handCount, equipItem, unequipItem } from '../src/engine/items.js';
import { view } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

const MIN = 60000;
const archer = (weapon = 'bow', quiver = [{ id: 'arrow', count: 600 }]) => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', level: 20, seed: 4 });
  Object.assign(s.equipment, { weapon, shield: null, ammo: 'quiver' });
  s.quiver = structuredClone(quiver);
  s.settings.autoEquip = false;
  return s;
};

test('quivers hold their slots x 100 [CANARY containersize]; ammunition never takes the bag', () => {
  assert.deepEqual(['quiver', 'jungle_quiver', 'alicorn_quiver'].map((id) => ITEMS[id].quiverSlots * 100), [600, 800, 1200]);
  const s = archer('bow', []);
  const bag = bagUsed(s);
  assert.equal(quiverRoom(s, 'arrow'), 600);
  assert.equal(addItem(s, 'arrow', 450), 450);
  assert.equal(addItem(s, 'bolt', 300), 100, 'arrows use 5 slots, one left for bolts');
  assert.equal(addItem(s, 'arrow', 99), 50, 'the arrows fill their last stack');
  assert.equal(countOf(s, 'arrow'), 500);
  assert.equal(bagUsed(s), bag);
  s.equipment.ammo = null;
  assert.equal(addItem(s, 'arrow', 1), 0, 'no quiver, no room');
  assert.equal(countOf(s, 'arrow'), 500, 'the content stays');
});

test('a bow shoots one arrow per attack, hit or miss; a crossbow does not shoot arrows', () => {
  const s = step(selectHunt(archer(), 'rats'), 2 * MIN);
  assert.ok(s.session.attacks > 0);
  assert.equal(600 - countOf(s, 'arrow'), s.session.attacks);
  assert.equal(s.session.spent, s.session.attacks * 3, 'arrows count as supplies');
  assert.ok(!canShoot(archer('crossbow')));
  assert.ok(canShoot(archer('crossbow', [{ id: 'bolt', count: 1 }])));
  assert.ok(canShoot(archer('spear', [])), 'throwing weapons need no quiver');
});

test('out of arrows: back to the lobby to refill and straight back to the hunt', () => {
  let s = archer('bow', [{ id: 'arrow', count: 3 }]);
  s.gold = 10000;
  s.settings.refillList = [{ id: 'arrow', qty: 600 }];
  s = step(selectHunt(s, 'rats'), MIN);
  assert.equal(s.huntId, 'rats');
  assert.ok(countOf(s, 'arrow') > 500, 'refilled');
  assert.ok(s.gold < 10000, 'paid for them');
});

test('out of arrows with no way to refill: stays in the lobby, says why', () => {
  let s = archer('bow', [{ id: 'arrow', count: 2 }]);
  s.gold = 0;
  s = step(selectHunt(s, 'rats'), MIN);
  assert.equal(s.huntId, null);
  assert.ok(s.log.some((l) => /não deu para comprar mais: tenha um quiver, Arrow/.test(l.text ?? l)));
});

test('buying ammunition: only what fits in the quiver is paid', () => {
  let s = archer('bow', [{ id: 'arrow', count: 590 }]);
  s.gold = 1000;
  s = buy(s, 'arrow', 100);
  assert.equal(countOf(s, 'arrow'), 600);
  assert.equal(s.gold, 1000 - 30);
  s.equipment.ammo = null;
  assert.equal(buy(s, 'bolt', 10).gold, s.gold, 'no quiver: nothing bought');
});

test('auto-equip does not trade a spear for a bow with no arrows; wears the bigger quiver', () => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', level: 20, seed: 4 });
  addItem(s, 'elvish_bow', 1);
  equipBest(s);
  assert.equal(s.equipment.weapon, 'spear');
  addItem(s, 'quiver', 1);
  equipBest(s);
  assert.equal(s.equipment.ammo, 'quiver');
});

test('a new paladin starts with spear and dwarven shield [CANARY send_first_items.lua]', () => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', seed: 1 });
  assert.deepEqual([s.equipment.weapon, s.equipment.shield, s.equipment.ammo], ['spear', 'dwarven_shield', null]);
  assert.deepEqual(s.quiver, []);
});

test('save v31: a bow gets a full quiver and arrows on the refill list; looted bolts move into the quiver', () => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', level: 30, seed: 1 });
  s.version = 31;
  delete s.quiver;
  delete s.equipment.ammo;
  delete s.equipmentTier.ammo;
  delete s.equipmentUid.ammo;
  s.equipment.weapon = 'bow';
  s.equipment.shield = null;
  s.inventory.push({ id: 'bolt', count: 7, uid: 'x' });
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.equipment.ammo, 'quiver');
  assert.ok(m.equipmentUid.ammo);
  assert.deepEqual(m.quiver, [{ id: 'bolt', count: 7 }, { id: 'arrow', count: 600 }]);
  assert.ok(m.settings.refillList.some((x) => x.id === 'arrow' && x.qty === 600));
  assert.ok(!m.inventory.some((e) => e.id === 'bolt'));
  const knight = createCharacter({ name: 'K', vocation: 'knight', seed: 1 });
  knight.version = 31;
  delete knight.quiver;
  delete knight.equipment.ammo;
  const k = migrate(JSON.parse(JSON.stringify(knight)));
  assert.equal(k.equipment.ammo, null);
  assert.deepEqual(k.quiver, []);
});

// --- Q2: spears break [CANARY items.xml breakChance 3] --------------------------

// hand = how many spears are stacked in the hand (Q3)
const thrower = (hand, gold = 0) => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', level: 20, seed: 4 });
  s.inventory = s.inventory.filter((e) => e.id !== 'spear');
  s.weaponCount = hand;
  s.gold = gold;
  s.settings.autoEquip = false;
  return s;
};

test('a new paladin holds 10 spears in the hand and keeps them on the refill list', () => {
  const s = createCharacter({ name: 'T', vocation: 'paladin', seed: 1 });
  assert.deepEqual([s.equipment.weapon, handCount(s), countOf(s, 'spear')], ['spear', 10, 0]);
  assert.deepEqual(s.settings.refillList[0], { id: 'spear', qty: 10 });
});

test('spears stack in the hand up to 100: equipping takes the stack, unequipping gives it back', () => {
  const s = thrower(1);
  addItem(s, 'spear', 150);
  equipItem(s, 'spear'); // the worn stack goes to the bag, the whole stack comes back
  assert.equal(handCount(s), 100);
  assert.equal(countOf(s, 'spear'), 51);
  assert.equal(unequipItem(s, 'weapon'), null);
  assert.deepEqual([s.equipment.weapon, handCount(s), countOf(s, 'spear')], [null, 0, 151]);
});

test('spears break about 3% of the throws, one by one from the stack in the hand', () => {
  const s = step(selectHunt(thrower(100), 'rats'), 10 * MIN);
  const broke = 100 - handCount(s);
  assert.equal(s.equipment.weapon, 'spear');
  assert.ok(broke > 0, 'some broke');
  assert.ok(broke / s.session.attacks > 0.01 && broke / s.session.attacks < 0.06, `${broke} of ${s.session.attacks}`);
  assert.equal(s.session.spent, broke * 5, 'a broken spear counts as a supply');
});

test('the last spear breaks: warned on the map, lobby, buys by the list, back to the hunt', () => {
  let s = thrower(1, 1000);
  s.settings.refillList = [{ id: 'spear', qty: 10 }];
  s = selectHunt(s, 'rats'); // the lobby refill already fills the hand
  assert.equal(handCount(s), 10);
  s.weaponCount = 1;
  let warned = false;
  for (let i = 0; i < 600 && !warned; i++) { s = step(s, 1000); warned = /Acabaram as Spears \(a última quebrou\): reabastecido/.test(view(s).banner ?? ''); }
  assert.ok(warned, 'banner on the map');
  assert.deepEqual([s.huntId, s.equipment.weapon, handCount(s)], ['rats', 'spear', 10]);
});

test('the last spear breaks and nothing can be bought: stays in the lobby with a notice', () => {
  const none = thrower(1, 0);
  none.settings.refillList = [];
  const poor = step(selectHunt(none, 'rats'), 10 * MIN);
  assert.deepEqual([poor.huntId, poor.equipment.weapon], [null, null]);
  assert.match(view(poor).notice, /Acabaram as Spears .*coloque Spear na lista de reabastecimento/);
  assert.equal(view(selectHunt(poor, 'rats')).notice, null, 'gone once it goes hunting');
});

test('save v33: the spares in the bag go into the hand', () => {
  const s = thrower(1);
  addItem(s, 'spear', 9);
  delete s.weaponCount;
  s.version = 33;
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([handCount(m), countOf(m, 'spear')], [10, 0]);
});

test('save v32: a spear in hand gets spares on the refill list', () => {
  const s = thrower(1);
  s.settings.refillList = [{ id: 'health_potion', qty: 20 }];
  s.version = 32;
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(m.settings.refillList.map((x) => x.id), ['spear', 'health_potion']);
});
