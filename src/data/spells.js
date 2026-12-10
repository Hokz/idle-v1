// Spells (M12). Attack spells with direct damage and healing spells on oneself,
// for the four vocations, up to level 299.
//
// SOURCES (M21.5): TibiaWiki is the main source for every number a player sees
// (level, mana, cooldown, group cooldown, groups, words, premium, vocations,
// base power): docs/ref/tibia_spells_wiki.json, Infobox Spell, collected
// 2026-12-09, checked by tools/audit-spells.mjs and tests/spells-audit.test.js.
// Canary (Hokz/canary f6b81a8, 2026-09-18, data/scripts/spells/, `src` below) is
// used only for the damage and healing formulas, which the wiki does not have.
// basePower: the official strength of each spell since the Vocation Adjustments
// (15.25, June 2026); the formula base power -> damage is not public, so the
// formulas below are still Canary's (docs/ref/dano_vs_basepower.md compares them).
// Formulas there:
//   mages, paladins (magic): min = level/5 + maglevel*a + b   (healing: level*0.2)
//   knights, paladins (weapon): by skill and weapon attack, see each spell
// Each min/max below is written as
//   (lv*level + ml*magicLevel + sk*skill + at*attack + ska*skill*attack + c) * x
// (missing keys are 0, x defaults to 1). skill = the vocation weapon skill
// (melee or distance, with gear bonus), attack = attack of the equipped weapon.
// Ethereal Barrage: damage = 40*(skill/100)*(attack/10) + level/5 (Canary
// Player::calculateFlatDamageHealing is ceil(level/5) below level 500), +-10%.
//
// target: 'target' the creature being fought; 'self' area centred on the character
// (the character's own SQM is not hit); 'direction' wave/beam in front of the
// character; 'targetArea' area centred on the target; 'chain' the target and up to
// chainTargets-1 more, each within chainSqm of the previous one.
// Armor: only spells with blockArmor are reduced by the target's armor
// (scripts with COMBAT_PARAM_BLOCKARMOR); elemental damage is not. The game has no
// elemental resistances yet (BACKLOG), so every element does full damage.
// Groups: every spell has its own cooldown and puts its group (attack or healing,
// the primary groups) on cooldown; some also use a secondary group. Momentum
// (forge) takes time off the spell cooldowns and the secondary groups only.
// Left for later (BACKLOG): support spells, runes, conjuring, damage over time
// (utori), healing others/party, level 300 spells (Wheel of Destiny) and Monk.
import { defineTuningLeaves, leaves } from './tuning.js';

export const SPELL_SOURCE = 'TibiaWiki (Infobox Spell, coletado 2026-12-09); fórmulas de dano: Canary (Hokz/canary f6b81a8), data/scripts/spells/';

// E4: what each spell shows on the map, by the client's names: `effect` on every
// SQM hit (effect.<name>, CONST_ME_*) and `missile` flying from the character to
// the target (missile.<name>, CONST_ANI_*), from the Canary scripts
// (data/scripts/spells/, COMBAT_PARAM_EFFECT / COMBAT_PARAM_DISTANCEEFFECT).
// Spells Canary does not have (Ethereal/Divine Barrage, Forked Thorns/Glacier,
// Death Echo) use the closest one of their element. "weapontype" (knight
// strikes) has no missile here. Without the picture (the public link) the map
// draws its own canvas effect, as before.
export const SPELL_FX = {
  bruise_bane: { effect: 'magic_blue' },
  wound_cleansing: { effect: 'magic_blue' },
  intense_wound_cleansing: { effect: 'magic_blue' },
  magic_patch: { effect: 'magic_blue' },
  light_healing: { effect: 'magic_blue' },
  intense_healing: { effect: 'magic_blue' },
  divine_healing: { effect: 'magic_blue' },
  salvation: { effect: 'magic_blue' },
  ultimate_healing: { effect: 'magic_blue' },
  lesser_front_sweep: { effect: 'hitarea' },
  brutal_strike: { effect: 'hitarea' },
  whirlwind_throw: { effect: 'hitarea' },
  groundshaker: { effect: 'groundshaker' },
  berserk: { effect: 'hitarea' },
  front_sweep: { effect: 'hitarea' },
  fierce_berserk: { effect: 'hitarea' },
  annihilation: { effect: 'hitarea' },
  lesser_ethereal_spear: { effect: 'hitarea', missile: 'etherealspear' },
  ethereal_spear: { effect: 'hitarea', missile: 'etherealspear' },
  divine_missile: { effect: 'holydamage', missile: 'smallholy' },
  divine_caldera: { effect: 'holyarea' },
  ethereal_barrage: { effect: 'hitarea', missile: 'etherealspear' },
  divine_barrage: { effect: 'holyarea', missile: 'smallholy' },
  strong_ethereal_spear: { effect: 'hitarea', missile: 'etherealspear' },
  buzz: { effect: 'energyarea', missile: 'energy' },
  scorch: { effect: 'hitbyfire' },
  chill_out: { effect: 'icearea' },
  mud_attack: { effect: 'carniphila', missile: 'smallearth' },
  apprentices_strike: { effect: 'fireattack', missile: 'fire' },
  energy_strike: { effect: 'energyarea', missile: 'energy' },
  terra_strike: { effect: 'carniphila', missile: 'smallearth' },
  flame_strike: { effect: 'fireattack', missile: 'fire' },
  ice_strike: { effect: 'iceattack', missile: 'smallice' },
  death_strike: { effect: 'mortarea', missile: 'death' },
  physical_strike: { effect: 'explosionarea', missile: 'explosion' },
  fire_wave: { effect: 'hitbyfire' },
  ice_wave: { effect: 'icearea' },
  energy_beam: { effect: 'energyhit' },
  great_energy_beam: { effect: 'energyarea' },
  energy_wave: { effect: 'energyarea', missile: 'energy' },
  great_fire_wave: { effect: 'hitbyfire' },
  terra_wave: { effect: 'smallplants' },
  strong_ice_wave: { effect: 'icearea' },
  lightning: { effect: 'energyarea', missile: 'energy' },
  rage_of_the_skies: { effect: 'bigclouds' },
  wrath_of_nature: { effect: 'smallplants' },
  hells_core: { effect: 'firearea' },
  eternal_winter: { effect: 'icetornado' },
  great_death_beam: { effect: 'mortarea' },
  strong_flame_strike: { effect: 'fireattack', missile: 'fire' },
  strong_terra_strike: { effect: 'carniphila', missile: 'smallearth' },
  strong_energy_strike: { effect: 'energyarea', missile: 'energy' },
  strong_ice_strike: { effect: 'iceattack', missile: 'smallice' },
  forked_thorns: { effect: 'smallplants', missile: 'smallearth' },
  forked_glacier: { effect: 'icearea', missile: 'smallice' },
  ultimate_flame_strike: { effect: 'fireattack', missile: 'fire' },
  ultimate_terra_strike: { effect: 'carniphila', missile: 'smallearth' },
  ultimate_energy_strike: { effect: 'energyarea', missile: 'energy' },
  ultimate_ice_strike: { effect: 'iceattack', missile: 'smallice' },
  death_echo: { effect: 'mortarea', missile: 'death' },
};

// Every spell is in exactly one primary group and at most one secondary group
// (TibiaWiki: Cooldown). The time a group stays blocked is the spell's own
// (groupMs / secondaryMs), never a default of the group.
export const PRIMARY_GROUPS = ['attack', 'healing', 'support'];
export const SECONDARY_GROUPS = ['special', 'crippling', 'focus', 'ultimatestrikes', 'greatbeams', 'burstsofnature', 'virtue', 'stance'];
export const GROUP_NAMES = {
  attack: 'Ataque', healing: 'Cura', support: 'Suporte',
  special: 'Special', crippling: 'Crippling', focus: 'Focus', ultimatestrikes: 'Ultimate Strikes', greatbeams: 'Great Beams', burstsofnature: 'Bursts of Nature', virtue: 'Virtue', stance: 'Stance',
};
export const ELEMENT_NAMES = { physical: 'físico', fire: 'fogo', energy: 'energia', earth: 'terra', ice: 'gelo', holy: 'sagrado', death: 'morte', heal: 'cura' };

// Areas (Canary data/scripts/lib/register_spells.lua; DIAMOND5 is the area written
// in divine_barrage.lua / ethereal_barrage.lua). 1 = hit, 3 = centre: the
// character (not hit) for 'self' and 'direction', the target (hit) for 'targetArea'.
// Waves and beams are drawn with the character at the bottom, looking up (north).
// A cooldownMs of 0 is allowed (runes, later: they only block their group).
export const AREAS = {
  SQUARE1X1: ['111', '131', '111'],
  CIRCLE2X2: ['01110', '11111', '11311', '11111', '01110'],
  CIRCLE3X3: ['0011100', '0111110', '1111111', '1113111', '1111111', '0111110', '0011100'],
  CIRCLE5X5: ['00000100000', '00001110000', '00011111000', '00111111100', '01111111110', '11111311111', '01111111110', '00111111100', '00011111000', '00001110000', '00000100000'],
  CIRCLE6X6: ['0000001000000', '0000011100000', '0000111110000', '0001111111000', '0011111111100', '0111111111110', '1111113111111', '0111111111110', '0011111111100', '0001111111000', '0000111110000', '0000011100000', '0000001000000'],
  DIAMOND5: ['01110', '11111', '11311', '11111', '01110'],
  WAVE4: ['11111', '01110', '01110', '00300'],
  FRONT3: ['111', '030'], // Front Sweep / Lesser Front Sweep: the 3 SQM in front of the knight (M21.5)
  WAVE7: ['11111', '11111', '01110', '01110', '00300'],
  SQUAREWAVE5: ['111', '111', '111', '010', '030'],
  SHORTWAVE3: ['111', '111', '030'],
  BEAM5: ['1', '1', '1', '1', '3'],
  BEAM6: ['1', '1', '1', '1', '1', '3'],
  BEAM8: ['1', '1', '1', '1', '1', '1', '1', '3'],
};

export const SPELLS = {
  bruise_bane: { name: "Bruise Bane", words: 'exura infir ico', vocations: ['knight'], group: 'healing', level: 1, mana: 10, premium: false, cooldownMs: 1000, groupMs: 2000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 1.795 }, max: { lv: 0.2, ml: 1.795, c: 5 }, basePower: 15, src: "healing/bruise_bane.lua" },
  wound_cleansing: { name: "Wound Cleansing", words: 'exura ico', vocations: ['knight'], group: 'healing', level: 8, mana: 40, premium: false, cooldownMs: 1000, groupMs: 2000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 4, c: 25 }, max: { lv: 0.2, ml: 7.95, c: 51 }, basePower: 70, src: "healing/wound_cleansing.lua" },
  intense_wound_cleansing: { name: "Intense Wound Cleansing", words: 'exura gran ico', vocations: ['knight'], group: 'healing', level: 80, mana: 200, premium: true, cooldownMs: 120000, groupMs: 2000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 70, c: 438 }, max: { lv: 0.2, ml: 92, c: 544 }, basePower: 500, src: "healing/intense_wound_cleansing.lua" },
  magic_patch: { name: "Magic Patch", words: 'exura infir', vocations: ['paladin', 'sorcerer', 'druid'], group: 'healing', level: 1, mana: 6, premium: false, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0, ml: 0.1614, c: 8 }, max: { lv: 0, ml: 0.2468, c: 15 }, basePower: null, src: "healing/magic_patch.lua" },
  light_healing: { name: "Light Healing", words: 'exura', vocations: ['paladin', 'sorcerer', 'druid'], group: 'healing', level: 8, mana: 20, premium: false, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 1.4, c: 8 }, max: { lv: 0.2, ml: 1.795, c: 11 }, basePower: 40, src: "healing/light_healing.lua" },
  intense_healing: { name: "Intense Healing", words: 'exura gran', vocations: ['paladin', 'sorcerer', 'druid'], group: 'healing', level: 20, mana: 70, premium: false, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 3.184, c: 20 }, max: { lv: 0.2, ml: 5.59, c: 35 }, basePower: 120, src: "healing/intense_healing.lua" },
  divine_healing: { name: "Divine Healing", words: 'exura san', vocations: ['paladin'], group: 'healing', level: 35, mana: 160, premium: false, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 7.22, c: 44 }, max: { lv: 0.2, ml: 12.79, c: 79 }, basePower: 250, src: "healing/divine_healing.lua" },
  salvation: { name: "Salvation", words: 'exura gran san', vocations: ['paladin'], group: 'healing', level: 60, mana: 210, premium: true, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 12, c: 75 }, max: { lv: 0.2, ml: 20, c: 125 }, basePower: 500, src: "healing/salvation.lua" },
  ultimate_healing: { name: "Ultimate Healing", words: 'exura vita', vocations: ['sorcerer', 'druid'], group: 'healing', level: 30, mana: 160, premium: false, cooldownMs: 1000, groupMs: 1000, element: 'heal', target: 'self', min: { lv: 0.2, ml: 6.8, c: 42 }, max: { lv: 0.2, ml: 12.9, c: 90 }, basePower: 250, src: "healing/ultimate_healing.lua" },
  lesser_front_sweep: { name: "Lesser Front Sweep", words: 'exori infir min', vocations: ['knight'], group: 'attack', level: 1, mana: 6, premium: false, needsWeapon: true, cooldownMs: 6000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'direction', area: 'FRONT3', min: { ska: 0.02, c: 7, lv: 0.2, x: 1.1 }, max: { ska: 0.04, c: 14, lv: 0.2, x: 1.1 }, basePower: 14, src: "attack/lesser_front_sweep.lua" },
  brutal_strike: { name: "Brutal Strike", words: 'exori ico', vocations: ['knight'], group: 'attack', level: 16, mana: 30, premium: false, needsWeapon: true, cooldownMs: 6000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { ska: 0.02, c: 4, lv: 0.2, x: 1.28 }, max: { ska: 0.04, c: 9, lv: 0.2, x: 1.28 }, basePower: 39, src: "attack/brutal_strike.lua" },
  whirlwind_throw: { name: "Whirlwind Throw", words: 'exori hur', vocations: ['knight'], group: 'attack', level: 28, mana: 40, premium: true, needsWeapon: true, cooldownMs: 6000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { lv: 0.2, sk: 0.333333, at: 0.333333, x: 1.28 }, max: { lv: 0.2, sk: 1, at: 1, x: 1.28 }, basePower: 32, src: "attack/whirlwind_throw.lua" },
  groundshaker: { name: "Groundshaker", words: 'exori mas', vocations: ['knight'], group: 'attack', level: 33, mana: 200, premium: true, needsWeapon: true, cooldownMs: 8000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'self', area: 'CIRCLE3X3', min: { lv: 0.2, sk: 0.5, at: 0.5, x: 1.28 }, max: { lv: 0.2, sk: 1.1, at: 1.1, x: 1.28 }, basePower: 32, src: "attack/groundshaker.lua" },
  berserk: { name: "Berserk", words: 'exori', vocations: ['knight'], group: 'attack', level: 35, mana: 125, premium: true, needsWeapon: true, cooldownMs: 4000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'self', area: 'SQUARE1X1', min: { lv: 0.2, sk: 0.5, at: 0.5, x: 1.1 }, max: { lv: 0.2, sk: 1.5, at: 1.5, x: 1.1 }, basePower: 44, src: "attack/berserk.lua" },
  front_sweep: { name: "Front Sweep", words: 'exori min', vocations: ['knight'], group: 'attack', level: 70, mana: 200, premium: true, needsWeapon: true, cooldownMs: 6000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'direction', area: 'FRONT3', min: { ska: 0.04, c: 31, lv: 0.2, x: 1.1 }, max: { ska: 0.08, c: 45, lv: 0.2, x: 1.1 }, basePower: 80, src: "attack/front_sweep.lua" },
  fierce_berserk: { name: "Fierce Berserk", words: 'exori gran', vocations: ['knight'], group: 'attack', level: 90, mana: 360, premium: true, needsWeapon: true, cooldownMs: 6000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'self', area: 'SQUARE1X1', min: { lv: 0.2, sk: 1.1, at: 2.2, x: 1.1 }, max: { lv: 0.2, sk: 3, at: 6, x: 1.1 }, basePower: 92, src: "attack/fierce_berserk.lua" },
  annihilation: { name: "Annihilation", words: 'exori gran ico', vocations: ['knight'], group: 'attack', level: 110, mana: 300, premium: true, needsWeapon: true, cooldownMs: 30000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { ska: 0.17, c: 13, lv: 0.2, x: 1.28 }, max: { ska: 0.2, c: 34, lv: 0.2, x: 1.28 }, basePower: 125, src: "attack/annihilation.lua" },
  lesser_ethereal_spear: { name: "Lesser Ethereal Spear", words: 'exori infir con', vocations: ['paladin'], group: 'attack', level: 1, mana: 6, premium: false, cooldownMs: 8000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { lv: 0.2, sk: 0.333333, c: 3 }, max: { lv: 0.2, sk: 1, c: 9 }, basePower: 9, src: "attack/lesser_ethereal_spear.lua" },
  ethereal_spear: { name: "Ethereal Spear", words: 'exori con', vocations: ['paladin'], group: 'attack', level: 23, mana: 25, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { lv: 0.2, sk: 0.333333, c: 8.333333 }, max: { lv: 0.2, sk: 1, c: 25 }, basePower: 25, src: "attack/ethereal_spear.lua" },
  divine_missile: { name: "Divine Missile", words: 'exori san', vocations: ['paladin'], group: 'attack', level: 40, mana: 20, premium: true, cooldownMs: 2000, groupMs: 2000, element: 'holy', target: 'target', min: { lv: 0.2, ml: 1.79, c: 11 }, max: { lv: 0.2, ml: 3, c: 18 }, basePower: 60, src: "attack/divine_missile.lua" },
  divine_caldera: { name: "Divine Caldera", words: 'exevo mas san', vocations: ['paladin'], group: 'attack', level: 50, mana: 160, premium: true, cooldownMs: 4000, groupMs: 2000, element: 'holy', target: 'self', area: 'CIRCLE3X3', min: { lv: 0.2, ml: 4 }, max: { lv: 0.2, ml: 6 }, basePower: 150, src: "attack/divine_caldera.lua" },
  ethereal_barrage: { name: "Ethereal Barrage", words: 'exori dir moe', vocations: ['paladin'], group: 'attack', level: 60, mana: 135, premium: true, needsWeapon: true, cooldownMs: 4000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'targetArea', area: 'DIAMOND5', min: { ska: 0.036, lv: 0.18 }, max: { ska: 0.044, lv: 0.22 }, basePower: null, src: "attack/ethereal_barrage.lua" },
  divine_barrage: { name: "Divine Barrage", words: 'exori dir san', vocations: ['paladin'], group: 'attack', level: 70, mana: 175, premium: true, cooldownMs: 4000, groupMs: 2000, element: 'holy', target: 'targetArea', area: 'DIAMOND5', min: { lv: 0.2, ml: 3.7, c: 0 }, max: { lv: 0.2, ml: 5.6, c: 0 }, basePower: 130, src: "attack/divine_barrage.lua" },
  strong_ethereal_spear: { name: "Strong Ethereal Spear", words: 'exori gran con', vocations: ['paladin'], group: 'attack', level: 90, mana: 55, premium: true, cooldownMs: 8000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { lv: 0.2, sk: 4.6, at: 0.00092, c: 7 }, max: { lv: 0.2, sk: 6.6, at: 0.00176, c: 13 }, basePower: 38, src: "attack/strong_ethereal_spear.lua" },
  buzz: { name: "Buzz", words: 'exori infir vis', vocations: ['sorcerer'], group: 'attack', level: 1, mana: 6, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'energy', target: 'target', min: { lv: 0.2, ml: 0.4, c: 3 }, max: { lv: 0.2, ml: 0.7, c: 5 }, basePower: 15, src: "attack/buzz.lua" },
  scorch: { name: "Scorch", words: 'exevo infir flam hur', vocations: ['sorcerer'], group: 'attack', level: 1, mana: 8, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'fire', target: 'direction', area: 'WAVE4', min: { lv: 0.2, ml: 0.3, c: 2 }, max: { lv: 0.2, ml: 0.6, c: 4 }, basePower: 10, src: "attack/scorch.lua" },
  chill_out: { name: "Chill Out", words: 'exevo infir frigo hur', vocations: ['druid'], group: 'attack', level: 1, mana: 8, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'ice', target: 'direction', area: 'WAVE4', min: { lv: 0.2, ml: 0.3, c: 2 }, max: { lv: 0.2, ml: 0.6, c: 4 }, basePower: 10, src: "attack/chill_out.lua" },
  mud_attack: { name: "Mud Attack", words: 'exori infir tera', vocations: ['druid'], group: 'attack', level: 1, mana: 6, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'earth', target: 'target', min: { lv: 0.2, ml: 0.4, c: 3 }, max: { lv: 0.2, ml: 0.7, c: 5 }, basePower: 15, src: "attack/mud_attack.lua" },
  apprentices_strike: { name: "Apprentice's Strike", words: 'exori min flam', vocations: ['sorcerer', 'druid'], group: 'attack', level: 6, mana: 6, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'fire', target: 'target', min: { lv: 0.2, ml: 0.4, c: 3 }, max: { lv: 0.2, ml: 0.7, c: 5 }, basePower: 15, src: "attack/apprentice's_strike.lua" },
  energy_strike: { name: "Energy Strike", words: 'exori vis', vocations: ['sorcerer', 'druid'], group: 'attack', level: 12, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'energy', target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 45, src: "attack/energy_strike.lua" },
  terra_strike: { name: "Terra Strike", words: 'exori tera', vocations: ['sorcerer', 'druid'], group: 'attack', level: 13, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'earth', target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 45, src: "attack/terra_strike.lua" },
  flame_strike: { name: "Flame Strike", words: 'exori flam', vocations: ['sorcerer', 'druid'], group: 'attack', level: 8, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'fire', target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 45, src: "attack/flame_strike.lua" },
  ice_strike: { name: "Ice Strike", words: 'exori frigo', vocations: ['sorcerer', 'druid'], group: 'attack', level: 8, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'ice', target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 45, src: "attack/ice_strike.lua" },
  death_strike: { name: "Death Strike", words: 'exori mort', vocations: ['sorcerer'], group: 'attack', level: 16, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'death', target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 45, src: "attack/death_strike.lua" },
  physical_strike: { name: "Physical Strike", words: 'exori moe ico', vocations: ['druid'], group: 'attack', level: 16, mana: 20, premium: false, cooldownMs: 2000, groupMs: 2000, element: 'physical', blockArmor: true, target: 'target', min: { lv: 0.2, ml: 1.403, c: 8 }, max: { lv: 0.2, ml: 2.203, c: 13 }, basePower: 50, src: "attack/physical_strike.lua" },
  fire_wave: { name: "Fire Wave", words: 'exevo flam hur', vocations: ['sorcerer'], group: 'attack', level: 18, mana: 25, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'fire', target: 'direction', area: 'WAVE4', min: { lv: 0.2, ml: 1.25, c: 4 }, max: { lv: 0.2, ml: 2, c: 12 }, basePower: 40, src: "attack/fire_wave.lua" },
  ice_wave: { name: "Ice Wave", words: 'exevo frigo hur', vocations: ['druid'], group: 'attack', level: 18, mana: 25, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'ice', target: 'direction', area: 'WAVE4', min: { lv: 0.2, ml: 0.81, c: 4 }, max: { lv: 0.2, ml: 2, c: 12 }, basePower: 35, src: "attack/ice_wave.lua" },
  energy_beam: { name: "Energy Beam", words: 'exevo vis lux', vocations: ['sorcerer'], group: 'attack', level: 23, mana: 40, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'energy', target: 'direction', area: 'BEAM5', min: { lv: 0.2, ml: 1.8, c: 11 }, max: { lv: 0.2, ml: 3, c: 19 }, basePower: 60, src: "attack/energy_beam.lua" },
  great_energy_beam: { name: "Great Energy Beam", words: 'exevo gran vis lux', vocations: ['sorcerer'], group: 'attack', secondary: 'greatbeams', level: 29, mana: 110, premium: false, cooldownMs: 6000, groupMs: 2000, secondaryMs: 6000, element: 'energy', target: 'direction', area: 'BEAM8', min: { lv: 0.2, ml: 4 }, max: { lv: 0.2, ml: 7 }, basePower: 155, src: "attack/great_energy_beam.lua" },
  energy_wave: { name: "Energy Wave", words: 'exevo vis hur', vocations: ['sorcerer'], group: 'attack', level: 38, mana: 170, premium: false, cooldownMs: 8000, groupMs: 2000, element: 'energy', target: 'direction', area: 'SQUAREWAVE5', min: { lv: 0.2, ml: 4.5, c: 0 }, max: { lv: 0.2, ml: 9, c: 0 }, basePower: 150, src: "attack/energy_wave.lua" },
  great_fire_wave: { name: "Great Fire Wave", words: 'exevo gran flam hur', vocations: ['sorcerer'], group: 'attack', level: 38, mana: 120, premium: true, cooldownMs: 4000, groupMs: 2000, element: 'fire', target: 'direction', area: 'WAVE7', min: { lv: 0.2, ml: 2.8, c: 16 }, max: { lv: 0.2, ml: 4.4, c: 28 }, basePower: 100, src: "attack/great_fire_wave.lua" },
  terra_wave: { name: "Terra Wave", words: 'exevo tera hur', vocations: ['druid'], group: 'attack', level: 38, mana: 170, premium: false, cooldownMs: 4000, groupMs: 2000, element: 'earth', target: 'direction', area: 'SQUAREWAVE5', min: { lv: 0.2, ml: 3.5, c: 0 }, max: { lv: 0.2, ml: 7, c: 0 }, basePower: 120, src: "attack/terra_wave.lua" },
  strong_ice_wave: { name: "Strong Ice Wave", words: 'exevo gran frigo hur', vocations: ['druid'], group: 'attack', level: 40, mana: 170, premium: true, cooldownMs: 4000, groupMs: 2000, element: 'ice', target: 'direction', area: 'SHORTWAVE3', min: { lv: 0.2, ml: 4.5, c: 20 }, max: { lv: 0.2, ml: 7.6, c: 48 }, basePower: 150, src: "attack/strong_ice_wave.lua" },
  lightning: { name: "Lightning", words: 'exori amp vis', vocations: ['sorcerer'], group: 'attack', secondary: 'special', level: 55, mana: 60, premium: true, cooldownMs: 8000, groupMs: 2000, secondaryMs: 8000, element: 'energy', target: 'target', min: { lv: 0.2, ml: 2.2, c: 12 }, max: { lv: 0.2, ml: 3.4, c: 21 }, basePower: 110, src: "attack/lightning.lua" },
  rage_of_the_skies: { name: "Rage of the Skies", words: 'exevo gran mas vis', vocations: ['sorcerer'], group: 'attack', secondary: 'focus', level: 55, mana: 600, premium: true, cooldownMs: 40000, groupMs: 4000, secondaryMs: 40000, element: 'energy', target: 'self', area: 'CIRCLE6X6', min: { lv: 0.2, ml: 7, c: 0 }, max: { lv: 0.2, ml: 14, c: 0 }, basePower: 200, src: "attack/rage_of_the_skies.lua" },
  wrath_of_nature: { name: "Wrath of Nature", words: 'exevo gran mas tera', vocations: ['druid'], group: 'attack', secondary: 'focus', level: 55, mana: 700, premium: true, cooldownMs: 40000, groupMs: 4000, secondaryMs: 40000, element: 'earth', target: 'self', area: 'CIRCLE6X6', min: { lv: 0.2, ml: 5 }, max: { lv: 0.2, ml: 10 }, basePower: 175, src: "attack/wrath_of_nature.lua" },
  hells_core: { name: "Hell's Core", words: 'exevo gran mas flam', vocations: ['sorcerer'], group: 'attack', secondary: 'focus', level: 60, mana: 1100, premium: true, cooldownMs: 40000, groupMs: 4000, secondaryMs: 40000, element: 'fire', target: 'self', area: 'CIRCLE5X5', min: { lv: 0.2, ml: 10, c: 0 }, max: { lv: 0.2, ml: 14, c: 0 }, basePower: 250, src: "attack/hells_core.lua" },
  eternal_winter: { name: "Eternal Winter", words: 'exevo gran mas frigo', vocations: ['druid'], group: 'attack', secondary: 'focus', level: 60, mana: 1050, premium: true, cooldownMs: 40000, groupMs: 4000, secondaryMs: 40000, element: 'ice', target: 'self', area: 'CIRCLE5X5', min: { lv: 0.2, ml: 6, c: 0 }, max: { lv: 0.2, ml: 12, c: 0 }, basePower: 200, src: "attack/eternal_winter.lua" },
  great_death_beam: { name: "Great Death Beam", words: 'exevo max mort', vocations: ['sorcerer'], group: 'attack', secondary: 'greatbeams', level: 66, mana: 140, premium: true, cooldownMs: 6000, groupMs: 2000, secondaryMs: 6000, element: 'death', target: 'direction', area: 'BEAM6', min: { lv: 0.2, ml: 5.5 }, max: { lv: 0.2, ml: 9 }, basePower: 155, src: "attack/great_death_beam.lua" },
  strong_flame_strike: { name: "Strong Flame Strike", words: 'exori gran flam', vocations: ['sorcerer'], group: 'attack', secondary: 'special', level: 70, mana: 60, premium: true, cooldownMs: 8000, groupMs: 2000, secondaryMs: 8000, element: 'fire', target: 'target', min: { lv: 0.2, ml: 2.8, c: 16 }, max: { lv: 0.2, ml: 4.4, c: 28 }, basePower: 125, src: "attack/strong_flame_strike.lua" },
  strong_terra_strike: { name: "Strong Terra Strike", words: 'exori gran tera', vocations: ['druid'], group: 'attack', secondary: 'special', level: 70, mana: 60, premium: true, cooldownMs: 8000, groupMs: 2000, secondaryMs: 8000, element: 'earth', target: 'target', min: { lv: 0.2, ml: 2.8, c: 16 }, max: { lv: 0.2, ml: 4.4, c: 28 }, basePower: 115, src: "attack/strong_terra_strike.lua" },
  strong_energy_strike: { name: "Strong Energy Strike", words: 'exori gran vis', vocations: ['sorcerer'], group: 'attack', secondary: 'special', level: 80, mana: 60, premium: true, cooldownMs: 8000, groupMs: 2000, secondaryMs: 8000, element: 'energy', target: 'target', min: { lv: 0.2, ml: 2.8, c: 16 }, max: { lv: 0.2, ml: 4.4, c: 28 }, basePower: 125, src: "attack/strong_energy_strike.lua" },
  strong_ice_strike: { name: "Strong Ice Strike", words: 'exori gran frigo', vocations: ['druid'], group: 'attack', secondary: 'special', level: 80, mana: 60, premium: true, cooldownMs: 8000, groupMs: 2000, secondaryMs: 8000, element: 'ice', target: 'target', min: { lv: 0.2, ml: 2.8, c: 16 }, max: { lv: 0.2, ml: 4.4, c: 28 }, basePower: 115, src: "attack/strong_ice_strike.lua" },
  forked_thorns: { name: "Forked Thorns", words: 'exevo fur tera', vocations: ['druid'], group: 'attack', level: 80, mana: 180, premium: true, cooldownMs: 6000, groupMs: 2000, element: 'earth', target: 'chain', chainTargets: 6, chainSqm: 3, min: { lv: 0.2, ml: 3.9, c: 0 }, max: { lv: 0.2, ml: 6.4, c: 0 }, basePower: 97, src: "attack/forked_thorns.lua" },
  forked_glacier: { name: "Forked Glacier", words: 'exevo fur frigo', vocations: ['druid'], group: 'attack', level: 90, mana: 180, premium: true, cooldownMs: 6000, groupMs: 2000, element: 'ice', target: 'chain', chainTargets: 6, chainSqm: 3, min: { lv: 0.2, ml: 3.6, c: 0 }, max: { lv: 0.2, ml: 5.9, c: 0 }, basePower: 90, src: "attack/forked_glacier.lua" },
  ultimate_flame_strike: { name: "Ultimate Flame Strike", words: 'exori max flam', vocations: ['sorcerer'], group: 'attack', secondary: 'ultimatestrikes', level: 90, mana: 100, premium: true, cooldownMs: 30000, groupMs: 2000, secondaryMs: 30000, element: 'fire', target: 'target', min: { lv: 0.2, ml: 4.5, c: 35 }, max: { lv: 0.2, ml: 7.3, c: 55 }, basePower: 210, src: "attack/ultimate_flame_strike.lua" },
  ultimate_terra_strike: { name: "Ultimate Terra Strike", words: 'exori max tera', vocations: ['druid'], group: 'attack', secondary: 'ultimatestrikes', level: 90, mana: 100, premium: true, cooldownMs: 30000, groupMs: 2000, secondaryMs: 30000, element: 'earth', target: 'target', min: { lv: 0.2, ml: 4.5, c: 35 }, max: { lv: 0.2, ml: 7.3, c: 55 }, basePower: 195, src: "attack/ultimate_terra_strike.lua" },
  ultimate_energy_strike: { name: "Ultimate Energy Strike", words: 'exori max vis', vocations: ['sorcerer'], group: 'attack', secondary: 'ultimatestrikes', level: 100, mana: 100, premium: true, cooldownMs: 30000, groupMs: 2000, secondaryMs: 30000, element: 'energy', target: 'target', min: { lv: 0.2, ml: 4.5, c: 35 }, max: { lv: 0.2, ml: 7.3, c: 55 }, basePower: 210, src: "attack/ultimate_energy_strike.lua" },
  ultimate_ice_strike: { name: "Ultimate Ice Strike", words: 'exori max frigo', vocations: ['druid'], group: 'attack', secondary: 'ultimatestrikes', level: 100, mana: 100, premium: true, cooldownMs: 30000, groupMs: 2000, secondaryMs: 30000, element: 'ice', target: 'target', min: { lv: 0.2, ml: 4.5, c: 35 }, max: { lv: 0.2, ml: 7.3, c: 55 }, basePower: 195, src: "attack/ultimate_ice_strike.lua" },
  death_echo: { name: "Death Echo", words: 'exevo mort ora', vocations: ['sorcerer'], group: 'attack', level: 120, mana: 150, premium: true, cooldownMs: 6000, groupMs: 2000, element: 'death', target: 'self', area: 'CIRCLE2X2', echo: 0.5, min: { lv: 0.2, ml: 3, c: 0 }, max: { lv: 0.2, ml: 4.9, c: 0 }, basePower: 75, src: "attack/death_echo.lua" },
};
for (const [id, sp] of Object.entries(SPELLS)) sp.id = id;

// Spells a vocation has, by level.
export function spellsOf(vocation) {
  return Object.values(SPELLS).filter((sp) => sp.vocations.includes(vocation)).sort((a, b) => a.level - b.level);
}

// --- Automatic use (the game is idle: the character casts on its own) ---------
// Rule (proposed 2026-12-09, adjustable in Ajustes):
//  1. Healing: below SPELL_HEAL_BELOW of max HP, the healing spell that is ready
//     and heals the most on average. Potions keep their own setting.
//  2. Attack: whenever the attack group is free, the ready attack spell with the
//     most expected damage over every creature its area hits; cast only if the
//     mana left after it stays at or above SPELL_MANA_RESERVE of max mana.
// Spell "on" flags (SPELL_ON) let the player leave a spell out (1 = uses, 0 = never).
export let SPELLS_ACTIVE = 1;
export let SPELL_HEAL_BELOW = 0.7;
export let SPELL_MANA_RESERVE = 0.3;
// Multipliers over the Tibia formulas (1 = the formula as it is). The game's
// creatures have more HP than in Tibia and its magic level grows slower; this is
// where the damage scale is adjusted if the user decides so.
export let SPELL_DAMAGE_FACTOR = 1;
export let SPELL_HEAL_FACTOR = 1;
// Premium spells need a Premium account in Tibia. The game has no Premium yet:
// with 1, free accounts use them too (same idea as FREE_DUST_TEST in forge.js).
export let SPELL_PREMIUM_TEST = 1;
export const SPELL_ON = Object.fromEntries(Object.keys(SPELLS).map((id) => [id, 1]));

// --- Editable numbers (Ajustes) ----------------------------------------------
defineTuningLeaves({
  id: 'magias-uso',
  title: 'Magias: uso automático',
  items: [
    { key: 'SPELLS_ACTIVE', field: { label: 'Magias ligadas (1 = sim, 0 = não)', unit: '', min: 0, max: 1, step: 1 }, get: () => SPELLS_ACTIVE, set: (x) => { SPELLS_ACTIVE = x; } },
    { key: 'SPELL_HEAL_BELOW', field: { label: 'Cura com magia abaixo de (HP)', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => SPELL_HEAL_BELOW, set: (x) => { SPELL_HEAL_BELOW = x; } },
    { key: 'SPELL_MANA_RESERVE', field: { label: 'Mana guardada para cura (ataque só acima disso)', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => SPELL_MANA_RESERVE, set: (x) => { SPELL_MANA_RESERVE = x; } },
    { key: 'SPELL_DAMAGE_FACTOR', field: { label: 'Multiplicador do dano das magias', unit: '', min: 0, max: 100, step: 0.1 }, get: () => SPELL_DAMAGE_FACTOR, set: (x) => { SPELL_DAMAGE_FACTOR = x; } },
    { key: 'SPELL_HEAL_FACTOR', field: { label: 'Multiplicador da cura das magias', unit: '', min: 0, max: 100, step: 0.1 }, get: () => SPELL_HEAL_FACTOR, set: (x) => { SPELL_HEAL_FACTOR = x; } },
    { key: 'SPELL_PREMIUM_TEST', field: { label: 'Magias Premium liberadas sem Premium (1 = sim)', unit: '', min: 0, max: 1, step: 1 }, get: () => SPELL_PREMIUM_TEST, set: (x) => { SPELL_PREMIUM_TEST = x; } },
    ...leaves('SPELL_ON', SPELL_ON, ([id]) => ({ label: `${SPELLS[id].name}: usar (1 = sim, 0 = não)`, unit: '', min: 0, max: 1, step: 1 })),
  ],
});

const COEF = { lv: 'level', ml: 'magic level', sk: 'skill', at: 'ataque da arma', ska: 'skill × ataque', c: 'constante', x: 'multiplicador' };
const FIELD = {
  level: { label: 'level mínimo', unit: '', min: 1, max: 2000, step: 1 },
  mana: { label: 'mana', unit: '', min: 0, max: 100000, step: 1 },
  cooldownMs: { label: 'cooldown da magia (ms)', unit: '', min: 0, max: 3600000, step: 100 },
  groupMs: { label: 'cooldown do grupo (ms)', unit: '', min: 0, max: 600000, step: 100 },
  secondaryMs: { label: 'cooldown do grupo secundário (ms)', unit: '', min: 0, max: 600000, step: 100 },
  chainTargets: { label: 'alvos da corrente', unit: '', min: 1, max: 50, step: 1 },
  chainSqm: { label: 'distância da corrente (SQM)', unit: '', min: 1, max: 20, step: 1 },
  echo: { label: 'eco: fração do dano', unit: '%', min: 0, max: 10, step: 0.05 },
};
for (const voc of ['knight', 'paladin', 'sorcerer', 'druid']) {
  const own = Object.values(SPELLS).filter((sp) => sp.vocations[0] === voc); // shared spells listed once, under their first vocation
  defineTuningLeaves({
    id: `magias-${voc}`,
    title: `Magias: ${voc[0].toUpperCase()}${voc.slice(1)}`,
    items: own.flatMap((sp) => {
      const nums = Object.fromEntries(Object.keys(FIELD).filter((k) => typeof sp[k] === 'number').map((k) => [k, sp[k]]));
      return [
        ...leaves(sp.id, nums, ([k]) => ({ ...FIELD[k], label: `${sp.name}: ${FIELD[k].label}` })).map((l) => ({ ...l, set: (x) => { sp[l.key.split('.')[1]] = x; }, get: () => sp[l.key.split('.')[1]] })),
        ...leaves(`${sp.id}.min`, sp.min, ([k]) => ({ label: `${sp.name}: mínimo, ${COEF[k]}`, unit: '', min: -1e6, max: 1e6, step: 0.001 })),
        ...leaves(`${sp.id}.max`, sp.max, ([k]) => ({ label: `${sp.name}: máximo, ${COEF[k]}`, unit: '', min: -1e6, max: 1e6, step: 0.001 })),
      ];
    }),
  });
}
