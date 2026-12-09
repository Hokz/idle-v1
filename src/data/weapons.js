// Basic attack by weapon type (M13): melee, distance and wands/rods.
//
// SOURCE: Canary (Hokz/canary f6b81a8, 2026-09-18), the modern combat model of
// Tibia global 15.25:
//   src/items/weapons/weapons.cpp  Weapons::getMaxWeaponDamage, WeaponMelee,
//     WeaponDistance (hit chance), WeaponWand, Weapon::useFist
//   src/creatures/combat/effective_combat_values.hpp  weapon attack counts 120%
//   src/creatures/players/player.cpp  getAttackFactor() = 1.0 on the modern model
//   data/items/items.xml  attack, range, hit chance, wand damage and mana
//   config.lua.dist  wandManaGenerationPercent = 100
//
// Melee:    max = 0.085 * attackFactor * attack * skill + level/5, min = level/5
// Distance: max = 0.09  * attackFactor * attack * skill + level/5, min = level/5
//           (bows and crossbows: attack = bow + ammunition), hit chance per weapon
// Fist (no weapon, melee): attack 7, not compensated; skill = START fist skill.
// Wand/rod: damage between min and max of the item; each shot GIVES the mana the
//           wand used to cost (15.25), and spends none (no magic level training).
// `attack` below is the raw item value; WEAPON_ATTACK_PERCENT turns it into the
// effective one. Damage from melee and distance is physical and blocked by armor;
// wands are elemental and are not.
//
// Weapons of this game that Tibia does not have use, as reference, the Tibia
// weapon of the closest level (`ref`), proposed 2026-12-09. Weapons that exist in
// Tibia (wand of vortex, snakebite rod, wand of inferno, the melee ones, spear,
// bow, crossbow) use their own real numbers (user, 2026-12-09).
// Who uses what (user, 2026-12-09): knights melee, paladins distance, sorcerers
// wands, druids rods (the `vocations` of each item in items.js).
import { defineTuningLeaves, leaves } from './tuning.js';
import { ITEMS } from './items.js';

export const WEAPON_SOURCE = 'Canary (Hokz/canary f6b81a8): weapons.cpp, items.xml';

// Ammunition the game gives bows and crossbows (the game has no ammo slot).
export const AMMO = {
  arrow: { name: 'Arrow', attack: 25, hitChance: 91 },
  bolt: { name: 'Bolt', attack: 30, hitChance: 87 },
};

// level: minimum level to use it, from Canary items.xml (no level there = 0);
// weapons without a Tibia namesake take the level of their `ref`.
export const WEAPONS = {
  // knight (melee)
  dagger: { type: 'melee', level: 0, attack: 8, defense: 6 },
  short_sword: { type: 'melee', level: 0, attack: 11, defense: 11 },
  sword: { type: 'melee', level: 0, attack: 14, defense: 12, extraDefense: 1 },
  axe: { type: 'melee', level: 0, attack: 12, defense: 6 },
  mace: { type: 'melee', level: 0, attack: 16, defense: 11 },
  longsword: { type: 'melee', level: 0, attack: 17, defense: 14 },
  battle_axe: { type: 'melee', level: 0, attack: 25, defense: 10 },
  morning_star: { type: 'melee', level: 0, attack: 25, defense: 11 },
  giant_sword: { type: 'melee', level: 55, attack: 46, defense: 22 },
  dark_blade: { type: 'melee', level: 120, attack: 50, defense: 29, extraDefense: 2, ref: 'umbral blade' },
  // paladin (distance). Throwing weapons: their own attack and hit chance.
  // Bows: attack of the bow (0 for the old ones) + the ammunition, hit chance of
  // the ammunition + the bow's bonus.
  spear: { type: 'distance', level: 0, attack: 25, range: 3, hitChance: 76 },
  bow: { type: 'distance', level: 0, attack: 0, ammo: 'arrow', range: 6, hitBonus: 0 },
  crossbow: { type: 'distance', level: 0, attack: 0, ammo: 'bolt', range: 5, hitBonus: 0 },
  elven_bow: { type: 'distance', level: 0, attack: 0, ammo: 'arrow', range: 6, hitBonus: 5, ref: 'elvish bow' },
  royal_trident: { type: 'distance', level: 80, attack: 65, range: 4, hitChance: 96, ref: 'assassin star' },
  // mages (wand / rod): damage, mana it used to cost (now given back), element
  wand_vortex: { type: 'wand', level: 6, min: 8, max: 18, mana: 1, range: 3, element: 'energy' },
  snakebite_rod: { type: 'wand', level: 6, min: 8, max: 18, mana: 2, range: 3, element: 'earth' },
  wand_spark: { type: 'wand', level: 13, min: 13, max: 25, mana: 3, range: 3, element: 'fire', ref: 'wand of dragonbreath' },
  wand_flame: { type: 'wand', level: 65, min: 75, max: 95, mana: 17, range: 4, element: 'fire', ref: 'wand of everblazing' },
  wand_inferno: { type: 'wand', level: 33, min: 56, max: 74, mana: 8, range: 3, element: 'fire' },
  rod_moss: { type: 'wand', level: 13, min: 13, max: 25, mana: 3, range: 3, element: 'ice', ref: 'moonlight rod' },
  rod_frost: { type: 'wand', level: 65, min: 75, max: 95, mana: 17, range: 4, element: 'ice', ref: 'glacial rod' },
  rod_thorn: { type: 'wand', level: 150, min: 80, max: 100, mana: 19, range: 4, element: 'ice', ref: 'jungle rod' },
};

// Weapon a new character starts with (Canary data/scripts/creaturescripts/player/
// send_first_items.lua: wand of vortex, snakebite rod, spear; the knight's steel
// axe does not exist here, so the closest weapon of the game).
export const STARTER_WEAPON = { knight: 'short_sword', paladin: 'spear', sorcerer: 'wand_vortex', druid: 'snakebite_rod' };

export let MELEE_FACTOR = 0.085;
export let DISTANCE_FACTOR = 0.09;
export let ATTACK_FACTOR = 1; // fight mode; 1.0 on the modern model (no fight modes)
export let WEAPON_ATTACK_PERCENT = 1.2; // 15.25 compensation of the weapon attack
export let FIST_ATTACK = 7;
export let FIST_SKILL = 10; // the game has no fist skill: the starting value of skills
export let MELEE_RANGE = 1;
export let WAND_MANA_GENERATION = 1; // share of the old mana cost given back per shot
// Multiplier over the Tibia formulas (1 = as they are), for the user's rebalance.
export let WEAPON_DAMAGE_FACTOR = 1;

// Combat data of the weapon worn (null = fists).
export function weaponOf(itemId) {
  if (!itemId) return { type: 'melee', attack: FIST_ATTACK, fist: true, range: MELEE_RANGE };
  const w = WEAPONS[itemId];
  if (!w) return { type: 'melee', attack: FIST_ATTACK, fist: true, range: MELEE_RANGE };
  if (w.type === 'melee') return { ...w, range: MELEE_RANGE };
  if (w.type === 'distance' && w.ammo) {
    const a = AMMO[w.ammo];
    return { ...w, attack: w.attack + a.attack, hitChance: a.hitChance + (w.hitBonus ?? 0) };
  }
  return { ...w };
}

// The item's required level is the weapon's (editable here, read by the bag and
// the equip rules through ITEMS[id].level).
for (const id of Object.keys(WEAPONS)) {
  if (ITEMS[id]) Object.defineProperty(ITEMS[id], 'level', { get: () => WEAPONS[id].level, enumerable: true, configurable: true });
}

// --- Editable numbers (Ajustes) ----------------------------------------------
const NUM = (label, min, max, step) => ({ label, unit: '', min, max, step });
const FIELDS = {
  defense: NUM('defesa', 0, 1000, 1), extraDefense: NUM('defesa extra (com escudo)', 0, 100, 1),
  level: NUM('level mínimo', 0, 2000, 1),
  attack: NUM('ataque', 0, 1000, 1), range: NUM('alcance (SQM)', 1, 10, 1), hitChance: NUM('chance de acerto (%)', 0, 100, 1),
  hitBonus: NUM('acerto a mais (%)', 0, 100, 1), min: NUM('dano mínimo', 0, 10000, 1), max: NUM('dano máximo', 0, 10000, 1), mana: NUM('mana devolvida por tiro', 0, 1000, 1),
};
defineTuningLeaves({
  id: 'armas',
  title: 'Ataque básico: melee, distance e wands',
  items: [
    { key: 'MELEE_FACTOR', field: NUM('Melee: fator da fórmula (0,085)', 0, 10, 0.001), get: () => MELEE_FACTOR, set: (x) => { MELEE_FACTOR = x; } },
    { key: 'DISTANCE_FACTOR', field: NUM('Distance: fator da fórmula (0,09)', 0, 10, 0.001), get: () => DISTANCE_FACTOR, set: (x) => { DISTANCE_FACTOR = x; } },
    { key: 'ATTACK_FACTOR', field: NUM('Fator do modo de luta', 0, 10, 0.05), get: () => ATTACK_FACTOR, set: (x) => { ATTACK_FACTOR = x; } },
    { key: 'WEAPON_ATTACK_PERCENT', field: NUM('Ataque da arma conta (multiplicador, 15.25: 1,2)', 0, 10, 0.05), get: () => WEAPON_ATTACK_PERCENT, set: (x) => { WEAPON_ATTACK_PERCENT = x; } },
    { key: 'FIST_ATTACK', field: NUM('Punho: ataque', 0, 1000, 1), get: () => FIST_ATTACK, set: (x) => { FIST_ATTACK = x; } },
    { key: 'FIST_SKILL', field: NUM('Punho: skill (o jogo não tem fist)', 0, 200, 1), get: () => FIST_SKILL, set: (x) => { FIST_SKILL = x; } },
    { key: 'WAND_MANA_GENERATION', field: { label: 'Wand: mana devolvida (parte do custo antigo)', unit: '%', min: 0, max: 10, step: 0.05 }, get: () => WAND_MANA_GENERATION, set: (x) => { WAND_MANA_GENERATION = x; } },
    { key: 'WEAPON_DAMAGE_FACTOR', field: NUM('Multiplicador do dano do ataque básico', 0, 100, 0.1), get: () => WEAPON_DAMAGE_FACTOR, set: (x) => { WEAPON_DAMAGE_FACTOR = x; } },
    ...leaves('AMMO', AMMO, ([a, k]) => ({ ...FIELDS[k], label: `${AMMO[a].name}: ${FIELDS[k].label}` })),
    ...leaves('WEAPONS', WEAPONS, ([w, k]) => ({ ...FIELDS[k], label: `${ITEMS[w]?.name ?? w}: ${FIELDS[k].label}` })),
  ],
});
