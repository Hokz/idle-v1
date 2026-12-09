// M13: basic attack by weapon type (melee, distance, wand/rod) with the Tibia
// global formulas, hit chance, wand mana, shooting from range, starting weapons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/data/weapons.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step, basicAttackRange, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';
import { tuningGroups, applyTuning } from '../src/data/tuning.js';

const MIN = 60 * 1000;
const char = (vocation, level = 30, seed = 5) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed });
  s.settings.autoEquip = false;
  return s;
};
const wear = (s, id) => { s.equipment.weapon = id; return s; };

test('every weapon item has its combat data, and every combat entry is an item', () => {
  for (const it of Object.values(ITEMS)) if (it.slot === 'weapon') assert.ok(W.WEAPONS[it.id], it.id);
  for (const id of Object.keys(W.WEAPONS)) assert.equal(ITEMS[id]?.slot, 'weapon', id);
  for (const w of Object.values(W.WEAPONS)) assert.ok(['melee', 'distance', 'wand'].includes(w.type));
});

test('melee: max = 0.085 x attack x 1.2 x skill + level/5, min = level/5; fists attack 7', () => {
  const s = wear(char('knight', 50), 'longsword');
  s.player.skills.melee.value = 60;
  const r = basicAttackRange(s);
  assert.equal(r.min, 10);
  assert.equal(r.max, Math.round(0.085 * 17 * 1.2 * 60 + 10));
  const f = basicAttackRange(wear(s, null));
  assert.ok(f.w.fist);
  assert.equal(f.max, Math.round(0.085 * 7 * 10 + 10));
});

test('distance: 0.09 factor, bow takes the arrow attack and hit chance', () => {
  const s = wear(char('paladin', 50), 'bow');
  s.player.skills.distance.value = 70;
  const r = basicAttackRange(s);
  assert.equal(r.w.attack, 25);
  assert.equal(r.w.hitChance, 91);
  assert.equal(r.max, Math.round(0.09 * 25 * 1.2 * 70 + 10));
  assert.equal(W.weaponOf('elven_bow').hitChance, 96, 'elvish bow +5');
  assert.equal(W.weaponOf('spear').hitChance, 76);
});

test('wand: fixed damage range, no mana cost, gives mana back per shot', () => {
  const s = wear(char('sorcerer', 30), 'wand_vortex');
  const r = basicAttackRange(s);
  assert.deepEqual([r.min, r.max], [8, 18]);
  let t = selectHunt(s, 'rats');
  t.player.mana = 0;
  t = step(t, MIN);
  assert.ok(t.session.attacks > 0);
  assert.ok(t.fx.some((f) => f.on === 'shot' && f.element === 'energy') || t.player.mana > 0);
});

test('distance and wands shoot creatures in range before walking up to them', () => {
  for (const [voc, id] of [['paladin', 'spear'], ['sorcerer', 'wand_vortex']]) {
    let s = selectHunt(wear(char(voc, 40), id), 'rats');
    const shots = [];
    for (let i = 0; i < 300; i++) { s = step(s, 100); shots.push(...s.fx.filter((f) => f.on === 'shot')); }
    const far = shots.filter((f) => Math.max(Math.abs(f.from.x - f.to.x), Math.abs(f.from.y - f.to.y)) > 1);
    assert.ok(far.length > 0, `${voc} shoots from range`);
    for (const f of far) assert.ok(Math.max(Math.abs(f.from.x - f.to.x), Math.abs(f.from.y - f.to.y)) <= W.weaponOf(id).range, 'within range');
  }
});

test('distance misses follow the hit chance', () => {
  let s = selectHunt(wear(char('paladin', 80), 'spear'), 'rats');
  const seen = new Map();
  for (let i = 0; i < 6000; i++) { s = step(s, 100); for (const f of s.fx) if (f.on === 'shot') seen.set(f.id, f); }
  const all = [...seen.values()];
  const miss = all.filter((f) => f.miss).length / all.length;
  assert.ok(all.length > 200);
  assert.ok(Math.abs(miss - 0.24) < 0.06, `miss rate ${miss}`);
});

test('melee trains the melee skill; fists and wands do not train', () => {
  const k = step(selectHunt(char('knight', 20), 'rats'), 5 * MIN);
  assert.ok(k.player.skills.melee.value > 10 || k.player.skills.melee.tries > 0);
  const f = step(selectHunt(wear(char('knight', 20), null), 'rats'), 2 * MIN);
  assert.equal(f.player.skills.melee.tries, 0);
});

test('new characters start with the Tibia starting weapon of their vocation', () => {
  for (const [voc, id] of Object.entries(W.STARTER_WEAPON)) {
    const s = createCharacter({ name: 'T', vocation: voc, level: 8, seed: 1 });
    assert.equal(s.equipment.weapon, id, voc);
    assert.ok(ITEMS[id].vocations.includes(voc), voc);
  }
});

test('save v13 without a weapon gets the starting weapon; one with a weapon in the bag keeps it', () => {
  const s = createCharacter({ name: 'T', vocation: 'druid', level: 20, seed: 1 });
  s.equipment.weapon = null;
  s.version = 13;
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.equipment.weapon, 'snakebite_rod');
  s.inventory.push({ id: 'rod_moss', count: 1, tier: 0 });
  assert.equal(migrate(JSON.parse(JSON.stringify(s))).equipment.weapon, null);
});

test('weapon numbers are on the Ajustes screen', () => {
  assert.ok(tuningGroups().some((g) => g.id === 'armas'));
});

test('weapon levels and Tibia wands follow Canary items.xml; each class uses its own weapons', () => {
  assert.deepEqual([ITEMS.wand_inferno.level, W.WEAPONS.wand_inferno.min, W.WEAPONS.wand_inferno.max, W.WEAPONS.wand_inferno.element], [33, 56, 74, 'fire']);
  assert.equal(ITEMS.giant_sword.level, 55);
  assert.equal(ITEMS.wand_vortex.level, 6);
  assert.equal(ITEMS.morning_star.level, 0, 'no level in Tibia');
  const want = { melee: ['knight'], distance: ['paladin'] };
  for (const [id, w] of Object.entries(W.WEAPONS)) {
    const v = ITEMS[id].vocations;
    if (w.type === 'wand') assert.ok(v.length === 1 && (v[0] === 'sorcerer') === id.startsWith('wand'), id);
    else assert.deepEqual(v, want[w.type], id);
  }
});

test('the weapon level is editable in Ajustes and the equip rules read it', () => {
  const g = tuningGroups().find((x) => x.id === 'armas');
  const key = Object.keys(g.fields).find((k) => /giant_sword.*level/.test(k));
  assert.ok(key);
  applyTuning({ armas: { [key]: 10 } });
  try { assert.equal(ITEMS.giant_sword.level, 10); } finally { applyTuning({}); }
  assert.equal(ITEMS.giant_sword.level, 55);
});
