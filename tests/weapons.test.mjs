// M13: basic attack by weapon type (melee, distance, wand/rod) with the Tibia
// global formulas (Canary main since M23.1), hit chance, wand mana, shooting from range, starting weapons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as W from '../src/data/weapons.js';
import * as C from '../src/engine/combat.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step, basicAttackRange, STATE_VERSION } from '../src/engine/engine.js';
import { equipProblem } from '../src/engine/items.js';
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

// M23.1: the player's damage follows Canary main 666a60f6 (weapons.cpp); fight mode
// balanced (attack factor 0.75) is the default, offensive is 1.
test('melee [CANARY getMaxWeaponDamage]: round(0.085 * factor * attack * skill + level/5), min level/5', () => {
  const r = C.meleeRange(100, 80, { attack: 40 }, 1);
  assert.deepEqual([r.min, r.max], [20, Math.round(0.085 * 40 * 80 + 20)]); // 292
  assert.deepEqual([C.meleeRange(100, 80, { attack: 40 }, 0.75).max], [Math.round(0.085 * 0.75 * 40 * 80 + 20)]);
  const s = wear(char('knight', 100), 'longsword');
  s.player.skills.sword.value = 80; // longsword is a sword [CANARY items.xml]
  s.player.fightMode = 'offensive';
  assert.equal(basicAttackRange(s).max, Math.round(0.085 * 17 * 80 + 20));
});

test('fist [CANARY Weapon::useFist]: attack 7, skill fist, normal_random(0, max)', () => {
  const s = wear(char('knight', 100), null);
  s.player.fightMode = 'offensive';
  const f = basicAttackRange(s);
  assert.ok(f.w.fist);
  assert.deepEqual([f.min, f.max], [0, Math.round(0.085 * 7 * s.player.skills.fist.value + 20)]);
});

test('an element weapon splits the roll by the attack values (10 physical + 47 energy); no physical: min 0', () => {
  const r = C.meleeRange(100, 80, { attack: 10, elementAttack: 47 }, 1);
  assert.equal(r.physicalShare, 10 / 57);
  assert.equal(r.max, Math.round(0.085 * 57 * 80 + 20));
  assert.equal(C.meleeRange(100, 80, { attack: 0, elementAttack: 47 }, 1).min, 0);
});

test('distance [CANARY WeaponDistance]: max = round(0.09 * factor * skill * (bow + arrow) + level/5); element halves', () => {
  const s = wear(char('paladin', 100), 'bow');
  s.player.skills.distance.value = 70;
  s.player.fightMode = 'offensive';
  const r = basicAttackRange(s);
  assert.equal(r.w.attack, 25);
  assert.deepEqual([r.min, r.max], [20, Math.round(0.09 * 70 * 25 + 20)]);
  const e = C.distanceRange(100, 70, { attack: 25, elementAttack: 10 }, 1);
  assert.deepEqual([e.min, e.max], [10, Math.trunc(Math.round(0.09 * 70 * 35 + 20) / 2)]);
});

test('hit chance [CANARY WeaponDistance::useWeapon]: bow at 2 SQM, skill 20 -> 64%, skill 40 -> 89%; throwing at most 75', () => {
  // M23.1: the Canary table caps the skill per distance (min(skill, 28) * 3.2 at 2 SQM), so 89 instead of the wiki's 90
  assert.equal(C.hitChance('bow', 2, 20), 64);
  assert.equal(C.hitChance('bow', 2, 40), 89);
  assert.equal(C.hitChance('throw', 1, 100), 75);
  assert.equal(C.hitChance('bow', 2, 40, 5), 94, 'elvish bow +5');
  assert.equal(W.weaponOf('elvish_bow').hitBonus, 3); // [WIKI] hit_mod +3 (M22.3)
  assert.equal(W.weaponOf('spear').hitKind, 'throw');
});

test('wand: item damage range, gives the item mana back per shot (15.25)', () => {
  const s = wear(char('sorcerer', 30), 'wand_vortex');
  const r = basicAttackRange(s);
  assert.deepEqual([r.min, r.max], [8, 18]);
  let t = selectHunt(s, 'rats');
  t.player.mana = 0;
  t = step(t, MIN);
  assert.ok(t.session.attacks > 0);
  assert.ok(t.player.mana > 0 || t.fx.some((f) => f.on === 'mana'));
});

test('normal_random stays in range and is concentrated in the middle', () => {
  const s = char('knight');
  let mid = 0;
  for (let i = 0; i < 4000; i++) { const v = C.normal(s, 0, 100); assert.ok(v >= 0 && v <= 100); if (v >= 25 && v <= 75) mid++; }
  assert.ok(mid / 4000 > 0.6, `middle half ${mid / 4000}`);
});

test('creature melee: ceil(skill * attack * 0.05 + attack * 0.5) [CANARY getMaxMeleeDamage]', () => {
  assert.equal(C.monsterMeleeMax(60, 40), Math.ceil(60 * 40 * 0.05 + 20));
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
  let s = selectHunt(wear(char('paladin', 80), 'spear'), 'cyclops'); // rats rooms hold only 4 (M16.3); the new paladin carries spare spears (Q2)
  const seen = new Map();
  for (let i = 0; i < 6000; i++) { s = step(s, 100); for (const f of s.fx) if (f.on === 'shot') seen.set(f.id, f); }
  const all = [...seen.values()];
  const miss = all.filter((f) => f.miss).length / all.length;
  assert.ok(all.length > 200);
  assert.ok(miss > 0.1 && miss < 0.6, `miss rate ${miss} (wiki table, throwing cap 75%)`);
});

test('each weapon trains its own skill [WIKI]; fists train fist; wands do not train', () => {
  const k = step(selectHunt(wear(char('knight', 20), 'mace'), 'rats'), 5 * MIN);
  const kc = k.player.skills.club;
  assert.ok(kc.value > 13 || kc.tries > 0, 'mace trains club');
  assert.equal(k.player.skills.sword.tries, 0);
  assert.equal(k.player.skills.axe.tries, 0);
  const f = step(selectHunt(wear(char('knight', 20), null), 'rats'), 2 * MIN);
  assert.ok(f.player.skills.fist.value > 10 || f.player.skills.fist.tries > 0, 'fists train fist');
  const m = step(selectHunt(char('sorcerer', 20), 'rats'), 2 * MIN);
  assert.equal(m.player.skills.distance.tries + m.player.skills.fist.tries, 0);
});

test('new characters start at level 1 with the Dawnport kit and a leather set (M16)', () => {
  const want = { knight: ['dagger', 'wooden_shield'], paladin: ['spear', 'dwarven_shield'], sorcerer: ['scorcher', 'spellbook_novice'], druid: ['chiller', 'spellbook_novice'] };
  for (const [voc, [weapon, shield]] of Object.entries(want)) {
    const s = createCharacter({ name: 'T', vocation: voc, seed: 1 });
    assert.equal(s.player.level, 1);
    assert.deepEqual([s.equipment.weapon, s.equipment.shield], [weapon, shield], voc);
    assert.deepEqual([s.equipment.head, s.equipment.armor, s.equipment.legs, s.equipment.boots], ['leather_cap', 'leather_armor', 'leather_legs', 'leather_boots']);
    for (const id of [weapon, shield]) if (id) assert.equal(equipProblem(s, id), null, `${voc} can use ${id} at level 1`);
  }
  assert.deepEqual([W.WEAPONS.scorcher.min, W.WEAPONS.scorcher.max, W.WEAPONS.scorcher.level], [6, 10, 0]); // [WIKI] (M22.3)
});

test('save v13 without a weapon gets the starting weapon; one with a weapon in the bag keeps it', () => {
  const s = createCharacter({ name: 'T', vocation: 'druid', level: 20, seed: 1 });
  s.equipment.weapon = null;
  s.version = 13;
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.equipment.weapon, 'snakebite_rod');
  s.inventory.push({ id: 'moonlight_rod', count: 1, tier: 0 });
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
    if (w.type === 'wand') assert.ok(v.length === 1 && (v[0] === 'sorcerer') === (id.startsWith('wand') || id === 'scorcher'), id);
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
