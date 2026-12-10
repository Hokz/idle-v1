// Basic attack by weapon type (M13): melee, distance and wands/rods.
//
// SOURCE: Canary (Hokz/canary f6b81a8, 2026-09-18), the modern combat model of
// Tibia global 15.25:
//   src/items/weapons/weapons.cpp  Weapons::getMaxWeaponDamage, WeaponMelee,
//     WeaponDistance (hit chance), WeaponWand, Weapon::useFist
//   src/creatures/players/player.cpp  getAttackFactor() by fight mode (M23.1: Canary
//     main 666a60f6, no 120% weapon compensation there)
//   data/items/items.xml  attack, range, hit chance, wand damage and mana
//   config.lua.dist  wandManaGenerationPercent = 100
//
// This file holds the weapons' data (raw item values). The formulas are in
// src/engine/combat.js and their constants in src/data/balance.js (M14).
// Wand/rod: each shot gives the item's mana back (15.25, Canary
// wandManaGenerationPercent; user kept it, 2026-12-09).
// Hit chance (M14): the wiki table by distance and skill (src/engine/combat.js),
// plus the bow's modifier (hitBonus).
// Optional element of a weapon or ammunition: element + elementAttack (raw).
//
// Since M22.3 every weapon is a real Tibia item with its own numbers.
// Who uses what (user, 2026-12-09): knights melee, paladins distance, sorcerers
// wands, druids rods (the `vocations` of each item in items.js).
import { defineTuningLeaves, leaves } from './tuning.js';
import { ITEMS } from './items.js';
import { LOOT_WEAPONS } from './loot-items.js';
import * as B from './balance.js';

export const WEAPON_SOURCE = 'Canary (Hokz/canary f6b81a8): weapons.cpp, items.xml';

// Attack of each ammunition (Q1: the arrows and bolts are items carried in the
// quiver, src/data/items.js; a bow without its ammunition there does not shoot).
// sprite of each ammunition, shown (faded) in the equipment panel (M21.4)
export const AMMO_ASSETS = { arrow: 'item.arrow', bolt: 'item.bolt' };
export const AMMO = {
  arrow: { name: 'Arrow', attack: 25 },
  bolt: { name: 'Bolt', attack: 30 },
};

// Real Tibia weapons (M22.3): TibiaWiki docs/ref/tibiawiki_weapons_2026-12-09.json
// (post 15.25 values), Canary items.xml where the wiki has no value; the wiki wins.
// level: required level (0 = none). Wands/rods: damage range, mana given back per
// shot (the wiki's "mana cost"), range and element.
export const WEAPONS = {
  // knight (melee)
  dagger: { type: 'melee', skill: 'sword', level: 0, attack: 8, defense: 6 },
  short_sword: { type: 'melee', skill: 'sword', level: 0, attack: 11, defense: 11 },
  sword: { type: 'melee', skill: 'sword', level: 0, attack: 14, defense: 12, extraDefense: 1 },
  axe: { type: 'melee', skill: 'axe', level: 0, attack: 12, defense: 6 },
  mace: { type: 'melee', skill: 'club', level: 0, attack: 16, defense: 11 },
  longsword: { type: 'melee', skill: 'sword', level: 0, attack: 17, defense: 14 },
  battle_axe: { type: 'melee', skill: 'axe', level: 0, attack: 25, defense: 10 },
  morning_star: { type: 'melee', skill: 'club', level: 0, attack: 25, defense: 11 },
  giant_sword: { type: 'melee', skill: 'sword', level: 55, attack: 46, defense: 22 },
  umbral_blade: { type: 'melee', skill: 'sword', level: 120, attack: 50, defense: 29, extraDefense: 2 },
  // paladin (distance). Throwing weapons: their own attack and hit chance.
  // Bows: attack of the bow (0 for the old ones) + the ammunition, hit chance of
  // the ammunition + the bow's bonus.
  spear: { type: 'distance', level: 0, attack: 25, range: 3, breakChance: 3 },
  bow: { type: 'distance', level: 0, attack: 0, ammo: 'arrow', range: 6, hitBonus: 0 },
  crossbow: { type: 'distance', level: 0, attack: 0, ammo: 'bolt', range: 5, hitBonus: 0 },
  elvish_bow: { type: 'distance', level: 0, attack: 0, ammo: 'arrow', range: 6, hitBonus: 3 },
  assassin_star: { type: 'distance', level: 80, attack: 65, range: 4, breakChance: 33 },
  // mages (wand / rod)
  scorcher: { type: 'wand', level: 0, min: 6, max: 10, mana: 1, range: 3, element: 'fire' },
  chiller: { type: 'wand', level: 0, min: 6, max: 10, mana: 1, range: 3, element: 'ice' },
  wand_vortex: { type: 'wand', level: 6, min: 8, max: 18, mana: 2, range: 3, element: 'energy' },
  snakebite_rod: { type: 'wand', level: 6, min: 8, max: 18, mana: 1, range: 3, element: 'earth' },
  wand_of_dragonbreath: { type: 'wand', level: 13, min: 13, max: 25, mana: 3, range: 4, element: 'fire' },
  wand_of_everblazing: { type: 'wand', level: 65, min: 75, max: 95, mana: 17, range: 4, element: 'fire' },
  wand_inferno: { type: 'wand', level: 33, min: 56, max: 74, mana: 13, range: 3, element: 'fire' },
  moonlight_rod: { type: 'wand', level: 13, min: 13, max: 25, mana: 3, range: 3, element: 'ice' },
  glacial_rod: { type: 'wand', level: 65, min: 75, max: 95, mana: 17, range: 4, element: 'ice' },
  jungle_rod: { type: 'wand', level: 150, min: 80, max: 100, mana: 19, range: 4, element: 'ice' },
};

// Weapon a new character starts with (Canary data/scripts/creaturescripts/player/
// send_first_items.lua: wand of vortex, snakebite rod, spear; the knight's steel
// axe does not exist here, so the closest weapon of the game).
export const STARTER_WEAPON = { knight: 'short_sword', paladin: 'spear', sorcerer: 'wand_vortex', druid: 'snakebite_rod' };

// What a new character (level 1) wears (M16), from Dawnport [CANARY
// dawnport_vocation_trial.lua]: the trial weapon and off-hand of the vocation
// (the paladin: spear and dwarven shield, user 2026-12-10 [CANARY send_first_items.lua]),
// plus a leather set (the global gives leather helmet, coat, leather legs and
// leather boots; the user asked for a leather set, so leather armor instead of coat).
export const STARTER_KIT = {
  knight: { weapon: 'dagger', shield: 'wooden_shield' },
  paladin: { weapon: 'spear', shield: 'dwarven_shield' },
  sorcerer: { weapon: 'scorcher', shield: 'spellbook_novice' },
  druid: { weapon: 'chiller', shield: 'spellbook_novice' },
};
export const STARTER_ARMOR = { head: 'leather_cap', armor: 'leather_armor', legs: 'leather_legs', boots: 'leather_boots' };

// The skill a weapon trains and hits with [CANARY Player::getWeaponSkill]:
// sword/axe/club by the weapon, distance, fist without a weapon; wands use magic.
export function weaponSkill(w) {
  if (w.fist) return 'fist';
  if (w.type === 'distance') return 'distance';
  if (w.type === 'wand') return 'magic';
  return w.skill ?? 'sword';
}

// Combat data of the weapon worn (null = fists).
export function weaponOf(itemId) {
  if (!itemId) return { type: 'melee', attack: B.FIST_ATTACK, fist: true, range: B.MELEE_RANGE };
  const w = WEAPONS[itemId];
  if (!w) return { type: 'melee', attack: B.FIST_ATTACK, fist: true, range: B.MELEE_RANGE };
  if (w.type === 'melee') return { ...w, range: B.MELEE_RANGE };
  if (w.type === 'distance' && w.ammo) {
    const a = AMMO[w.ammo];
    // Canary WeaponDistance::getWeaponDamage: ammunition + bow (+ ammunition element)
    return { ...w, attack: w.attack + a.attack, elementAttack: a.elementAttack ?? 0, element: a.element, hitKind: 'bow', hitBonus: w.hitBonus ?? 0 };
  }
  if (w.type === 'distance') return { ...w, hitKind: 'throw', hitBonus: w.hitBonus ?? 0 }; // throwing weapon
  return { ...w };
}

// weapons that only come from the creatures' loot (M22.4, generated)
Object.assign(WEAPONS, LOOT_WEAPONS);
// Throwing weapons break: % per throw, hit or miss [CANARY items.xml breakChance,
// weapons.cpp onUsedWeapon]. A spare one from the bag takes its place (Q2).
WEAPONS.royal_spear.breakChance = 3;

// How strong a weapon is, for auto-equip and comparisons: attack (bows: with
// their ammunition) or the average damage of a wand.
export function weaponPower(id) {
  const w = WEAPONS[id];
  if (!w) return 0;
  if (w.type === 'wand') return (w.min + w.max) / 2;
  return w.attack + (w.ammo ? AMMO[w.ammo].attack : 0);
}

// The item's required level and attack are the weapon's (editable here, read by
// the bag, the equip rules and the spell formulas through ITEMS[id]).
for (const id of Object.keys(WEAPONS)) {
  if (!ITEMS[id]) continue;
  Object.defineProperty(ITEMS[id], 'level', { get: () => WEAPONS[id].level, enumerable: true, configurable: true });
  Object.defineProperty(ITEMS[id], 'attack', { get: () => weaponPower(id), enumerable: true, configurable: true });
}

// --- Editable numbers (Ajustes) ----------------------------------------------
const NUM = (label, min, max, step) => ({ label, unit: '', min, max, step });
const FIELDS = {
  defense: NUM('defesa', 0, 1000, 1), extraDefense: NUM('modificador de defesa (com escudo)', 0, 100, 1),
  level: NUM('level mínimo', 0, 2000, 1),
  attack: NUM('ataque', 0, 1000, 1), range: NUM('alcance (SQM)', 1, 10, 1), hitBonus: NUM('acerto a mais (%)', 0, 100, 1), min: NUM('dano mínimo', 0, 10000, 1), max: NUM('dano máximo', 0, 10000, 1), mana: NUM('mana devolvida por tiro', 0, 1000, 1), elementAttack: NUM('ataque elemental', 0, 1000, 1), breakChance: NUM('chance de quebrar por arremesso (%)', 0, 100, 1),
};
defineTuningLeaves({
  id: 'armas',
  title: 'Armas: ataque, alcance, acerto e wands',
  items: [
    ...leaves('AMMO', AMMO, ([a, k]) => ({ ...FIELDS[k], label: `${AMMO[a].name}: ${FIELDS[k].label}` })),
    ...leaves('WEAPONS', WEAPONS, ([w, k]) => ({ ...FIELDS[k], label: `${ITEMS[w]?.name ?? w}: ${FIELDS[k].label}` })),
  ],
});

// E4: the missile a ranged attack shows (missile.<name>, CONST_ANI_*): Canary
// items.xml shootType of the weapon, or of the ammunition for a bow or crossbow.
// null = melee (nothing flies).
export const WEAPON_MISSILES = {'spear':  'spear',  'royal_spear':  'royalspear',  'assassin_star':  'redstar',  'scorcher':  'fire',  'chiller':  'smallice',  'wand_vortex':  'energy',  'snakebite_rod':  'smallearth',  'wand_of_dragonbreath':  'fire',  'wand_of_everblazing':  'fire',  'wand_inferno':  'fire',  'moonlight_rod':  'smallice',  'glacial_rod':  'smallice',  'jungle_rod':  'smallice',  'necrotic_rod':  'death',  'arrow':  'arrow',  'bolt':  'bolt'};
export function missileOf(weaponId) {
  const w = WEAPONS[weaponId];
  if (!w || w.type === 'melee') return null;
  return WEAPON_MISSILES[w.ammo ?? weaponId] ?? null;
}
