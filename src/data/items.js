// Items: equipment, loot and coins. Each one points to the assetKey of its visual.
//
// Equipment = real Tibia items (M22.3): exact name and the attributes of Tibia
// global. Weapons and shields: TibiaWiki (docs/ref/tibiawiki_weapons_2026-12-09.json,
// post 15.25 values); the rest: Canary data/items/items.xml (Hokz/canary). The wiki
// wins when they disagree. Checked by tools/audit-items.mjs.
//   armor      head, armor, legs, boots, amulet, ring
//   defense    shield / spellbook
//   skills     { sword, axe, club, fist, distance, shielding, magic: +N } of the item
//   protection { physical, fire, earth, energy, ice, holy, death: % } (earth = Tibia's poison)
//   level      required level (0 = none); weapons keep it in weapons.js
//   vocations  who can wear it (null = everyone). Weapons follow the class rule
//              of the game (knights melee, paladins distance, sorcerers wands,
//              druids rods; user, 2026-12-09), not the item's own restriction.
//   twoHanded  blocks the shield
//   tibiaId    the item id in Tibia (local sprites, M22.3)
// Not modelled yet (BACKLOG): ring duration, amulet charges, speed.
// tier: hunt/boss tier that drops it (forge class, M10) and its shop value.
// value: gold price, kept for the M3 shop.
//   forgeClass  forge classification 1-4 (M10), from the item level tier (forge.js)

// 'ammo' = the quiver (Q1): the cell of the equipment panel where the arrow was.
// (In Tibia the quiver is worn in the shield hand or the extra slot [WIKI Ammunition];
// bows are two-handed, so it never competes with a shield here.)
export const SLOTS = ['head', 'amulet', 'armor', 'weapon', 'shield', 'legs', 'boots', 'ring', 'ammo', 'extra']; // 'extra': Bounty Talisman (C7)
export const SLOT_NAMES = { head: 'Capacete', amulet: 'Amuleto', armor: 'Armadura', weapon: 'Arma', shield: 'Escudo', legs: 'Calça', boots: 'Bota', ring: 'Anel', ammo: 'Quiver', extra: 'Slot extra' };

const TIER_VALUE = [20, 80, 300, 1200, 4000, 12000];
import { CLASS_BY_ITEM_TIER, SLIVER_ID, CORE_ID, NAMES as FORGE_NAMES } from './forge.js';
import { LOOT_ITEMS } from './loot-items.js';
import { FOODS } from './food.js';
import { SOUL_CORES } from './bestiary.js';
import { RUNES } from './runes.js';
const K = ['knight'], P = ['paladin'], S = ['sorcerer'], D = ['druid'];
const KP = ['knight', 'paladin'], MAGES = ['sorcerer', 'druid'];

// assetKey: the art the game already has for that slot (the real sprite comes
// from local-sprites by tibiaId); `art` overrides the key when it differs from the id.
function gear(id, name, slot, tier, tibiaId, stats = {}, vocations = null, art = id) {
  return { id, name, assetKey: `item.${art}`, kind: 'equipment', slot, tier, tibiaId, level: 0, value: TIER_VALUE[tier], forgeClass: CLASS_BY_ITEM_TIER[tier], vocations, ...stats };
}
function potion(id, name, restores, min, max, level, vocations) {
  return { id, name, assetKey: `item.${id}`, kind: 'potion', restores, min, max, level, vocations, value: 0 };
}
function loot(id, name, value, extra = {}) {
  return { id, name, assetKey: `item.${id}`, kind: 'loot', value, ...extra };
}

const LIST = [
  // --- weapons: knight (attack, defense, level: weapons.js)
  gear('dagger', 'Dagger', 'weapon', 0, 3267, {}, K),
  gear('short_sword', 'Short Sword', 'weapon', 0, 3294, {}, K),
  gear('sword', 'Sword', 'weapon', 1, 3264, {}, K),
  gear('axe', 'Axe', 'weapon', 1, 3274, {}, K),
  gear('mace', 'Mace', 'weapon', 1, 3286, {}, K),
  gear('longsword', 'Longsword', 'weapon', 2, 3285, {}, K),
  gear('battle_axe', 'Battle Axe', 'weapon', 2, 3266, { twoHanded: true }, K),
  gear('morning_star', 'Morning Star', 'weapon', 3, 3282, {}, K),
  gear('giant_sword', 'Giant Sword', 'weapon', 4, 3281, { twoHanded: true }, K),
  gear('umbral_blade', 'Umbral Blade', 'weapon', 5, 20065, {}, K, 'dark_blade'),
  // --- weapons: paladin
  gear('spear', 'Spear', 'weapon', 0, 3277, {}, P),
  gear('bow', 'Bow', 'weapon', 1, 3350, { twoHanded: true }, P),
  gear('crossbow', 'Crossbow', 'weapon', 2, 3349, { twoHanded: true }, P),
  gear('elvish_bow', 'Elvish Bow', 'weapon', 3, 7438, { twoHanded: true }, P, 'elven_bow'),
  gear('assassin_star', 'Assassin Star', 'weapon', 5, 7368, {}, P, 'royal_trident'),
  // --- weapons: wands (sorcerers) and rods (druids); Dawnport trial wands first (M16)
  gear('scorcher', 'The Scorcher', 'weapon', 0, 21348, {}, S, 'wand_spark'),
  gear('chiller', 'The Chiller', 'weapon', 0, 21350, {}, D, 'rod_moss'),
  gear('wand_vortex', 'Wand of Vortex', 'weapon', 0, 3074, {}, S, 'wand_spark'),
  gear('snakebite_rod', 'Snakebite Rod', 'weapon', 0, 3066, {}, D, 'rod_moss'),
  gear('wand_of_dragonbreath', 'Wand of Dragonbreath', 'weapon', 1, 3075, {}, S, 'wand_spark'),
  gear('wand_of_everblazing', 'Wand of Everblazing', 'weapon', 3, 16115, { skills: { magic: 1 } }, S, 'wand_flame'),
  gear('wand_inferno', 'Wand of Inferno', 'weapon', 5, 3071, {}, S),
  gear('moonlight_rod', 'Moonlight Rod', 'weapon', 1, 3070, {}, D, 'rod_moss'),
  gear('glacial_rod', 'Glacial Rod', 'weapon', 3, 16118, { skills: { magic: 1 } }, D, 'rod_frost'),
  gear('jungle_rod', 'Jungle Rod', 'weapon', 5, 35521, { skills: { magic: 1 }, protection: { earth: 3 } }, D, 'rod_thorn'),
  // --- shields and spellbooks: defense of the wiki (post 15.25)
  gear('wooden_shield', 'Wooden Shield', 'shield', 0, 3412, { defense: 19 }),
  // the paladin's first shield (Q1) [CANARY send_first_items.lua]; defense [WIKI Dwarven Shield]
  gear('dwarven_shield', 'Dwarven Shield', 'shield', 1, 3425, { defense: 34, noTier: true }, null, 'round_shield'),
  gear('spellbook_novice', 'Spellbook of the Novice', 'shield', 0, 21400, { defense: 13 }, MAGES, 'leaf_shield'),
  gear('studded_shield', 'Studded Shield', 'shield', 1, 3426, { defense: 20 }, null, 'round_shield'),
  gear('brass_shield', 'Brass Shield', 'shield', 2, 3411, { defense: 21 }),
  gear('spellbook_of_lost_souls', 'Spellbook of Lost Souls', 'shield', 3, 8075, { defense: 32, level: 60, skills: { magic: 2 } }, MAGES, 'leaf_shield'),
  gear('dragon_shield', 'Dragon Shield', 'shield', 3, 3416, { defense: 41 }, null, 'target_shield'),
  gear('steel_shield', 'Steel Shield', 'shield', 4, 3409, { defense: 28 }),
  gear('great_shield', 'Great Shield', 'shield', 5, 3422, { defense: 50 }, null, 'crystal_shield'),
  // --- helmets
  gear('leather_cap', 'Leather Helmet', 'head', 0, 3355, { armor: 1 }),
  gear('iron_helmet', 'Iron Helmet', 'head', 1, 3353, { armor: 5 }),
  gear('steel_helmet', 'Steel Helmet', 'head', 2, 3351, { armor: 6 }),
  gear('batwing_hat', 'Batwing Hat', 'head', 2, 9103, { armor: 3, level: 50, skills: { magic: 1 } }, MAGES, 'wizard_hat'),
  gear('crusader_helmet', 'Crusader Helmet', 'head', 3, 3391, { armor: 8 }, null, 'crested_helmet'),
  gear('royal_helmet', 'Royal Helmet', 'head', 4, 3392, { armor: 9 }, null, 'knight_helmet'),
  // --- armors
  gear('leather_armor', 'Leather Armor', 'armor', 0, 3361, { armor: 4 }),
  gear('chain_armor', 'Chain Armor', 'armor', 1, 3358, { armor: 6 }),
  gear('blue_robe', 'Blue Robe', 'armor', 2, 3567, { armor: 11 }),
  gear('plate_armor', 'Plate Armor', 'armor', 2, 3357, { armor: 10 }),
  gear('knight_armor', 'Knight Armor', 'armor', 3, 3370, { armor: 12 }, KP),
  gear('red_robe', 'Red Robe', 'armor', 4, 3566, { armor: 1 }),
  gear('magic_plate_armor', 'Magic Plate Armor', 'armor', 5, 3366, { armor: 17 }, KP, 'crystal_plate'),
  // --- legs
  gear('leather_legs', 'Leather Legs', 'legs', 0, 3559, { armor: 1 }),
  gear('chain_legs', 'Chain Legs', 'legs', 1, 3558, { armor: 3 }),
  gear('lightning_legs', 'Lightning Legs', 'legs', 3, 822, { armor: 8, level: 40, protection: { energy: 6, earth: -6 } }, MAGES, 'mage_legs'),
  gear('plate_legs', 'Plate Legs', 'legs', 3, 3557, { armor: 7 }),
  // --- boots
  gear('leather_boots', 'Leather Boots', 'boots', 0, 3552, { armor: 1 }),
  gear('steel_boots', 'Steel Boots', 'boots', 3, 3554, { armor: 3 }),
  gear('boots_of_haste', 'Boots of Haste', 'boots', 4, 3079, {}, null, 'swift_boots'), // speed +20: not modelled
  // --- rings (worn ring = the item's equipped form; duration not modelled) and amulets (charges not modelled)
  gear('sword_ring', 'Sword Ring', 'ring', 1, 3091, { skills: { sword: 4 } }, null, 'copper_ring'),
  gear('club_ring', 'Club Ring', 'ring', 3, 3093, { skills: { club: 4 } }, null, 'emerald_ring'),
  gear('axe_ring', 'Axe Ring', 'ring', 4, 3092, { skills: { axe: 4 } }, null, 'gem_ring'),
  gear('ring_of_healing', 'Ring of Healing', 'ring', 5, 3098, {}, null, 'moon_ring'), // regeneration: not modelled
  gear('protection_amulet', 'Protection Amulet', 'amulet', 1, 3084, { protection: { physical: 6 } }, null, 'bone_amulet'),
  gear('dragon_necklace', 'Dragon Necklace', 'amulet', 3, 3085, { protection: { fire: 8 } }, null, 'flame_amulet'),
  gear('platinum_amulet', 'Platinum Amulet', 'amulet', 5, 3055, { armor: 2 }, null, 'sky_amulet'),
  // --- potions: restore a random amount from min to max of HP or mana, as in
  // Tibia global (was a % of the maximum until C3.1). Amounts, levels and
  // vocations: [CANARY data/scripts/actions/items/potions.lua], same as
  // [WIKI Potions] (15.40). The shop sells them (shop.js) and does not buy them back.
  potion('health_potion', 'Health Potion', 'hp', 125, 175, 0, null),
  potion('strong_health_potion', 'Strong Health Potion', 'hp', 250, 350, 50, KP),
  potion('great_health_potion', 'Great Health Potion', 'hp', 425, 575, 80, K),
  potion('mana_potion', 'Mana Potion', 'mana', 75, 125, 0, null),
  potion('strong_mana_potion', 'Strong Mana Potion', 'mana', 115, 185, 50, null),
  potion('great_mana_potion', 'Great Mana Potion', 'mana', 150, 250, 80, ['paladin', 'sorcerer', 'druid']),
  // --- food (M17): regeneration while fed (food.js). Not auto-sold. Every id of
  // FOODS is a food, also the ones the creature loot brings (C3.1, below).
  { id: 'cheese', name: 'Cheese', assetKey: 'item.cheese', kind: 'food', value: 2 },
  // --- coins (go straight into the gold count)
  loot('gold_coin', 'Gold Coin', 1, { kind: 'coin', coinValue: 1 }),
  loot('platinum_coin', 'Platinum Coin', 100, { kind: 'coin', coinValue: 100 }),
  // --- loot (sold in the M3 shop). Gems do not take bag space.
  { ...loot('worm', 'Worm', 5), assetKey: 'item.worm_bait' }, // M22.3: the real name (was Worm Bait)
  { ...loot('meat', 'Meat', 8), kind: 'food' },
  { ...loot('ham', 'Ham', 10), kind: 'food' },
  { ...loot('green_dragon_scale', 'Green Dragon Scale', 120), assetKey: 'item.dragon_scale' }, // M22.3 (was Dragon Scale)
  loot('spider_silk', 'Spider Silk', 200),
  loot('demon_horn', 'Demon Horn', 800),
  loot('small_ruby', 'Small Ruby', 250, { free: true }),
  loot('small_emerald', 'Small Emerald', 250, { free: true }),
  loot('small_diamond', 'Small Diamond', 300, { free: true }),
  // --- forge resources (M10): no bag slot, not sold
  { id: SLIVER_ID, name: FORGE_NAMES.sliver, assetKey: 'item.small_diamond', kind: 'forge', value: 0, free: true },
  { id: CORE_ID, name: FORGE_NAMES.core, assetKey: 'item.small_ruby', kind: 'forge', value: 0, free: true },
  // --- Echo Warden rewards (F1) [WIKI Echo_Warden]: no bag slot, no use yet (imbuements
  // and weapon proficiency are not in the game). NPC price [DESCONHECIDO]: the wiki says
  // "Negotiable" (player market only), so value 0. Art: stand-in sprites until own art.
  { id: 'basic_imbuement_scroll', name: 'Basic Imbuement Scroll', assetKey: 'item.spider_silk', kind: 'echo', value: 0, free: true },
  { id: 'lesser_proficiency_catalyst', name: 'Lesser Proficiency Catalyst', assetKey: 'item.small_emerald', kind: 'echo', tibiaId: 54266, value: 0, free: true }, // [WIKI]
  { id: 'proficiency_catalyst', name: 'Proficiency Catalyst', assetKey: 'item.small_diamond', kind: 'echo', tibiaId: 51588, value: 0, free: true }, // [WIKI]
  { id: 'greater_proficiency_catalyst', name: 'Greater Proficiency Catalyst', assetKey: 'item.small_ruby', kind: 'echo', tibiaId: 51589, value: 0, free: true }, // [WIKI]
  // --- Soul Cores (C9) [WIKI Soul_Core]: one per species of the bestiary, generated by
  // tools/import-bestiary.mjs (SOUL_CORES). No bag slot, not sold (NPC price: none [WIKI]).
  ...Object.values(SOUL_CORES).map((c) => ({ id: c.id, name: c.name, assetKey: 'item.soul_core', kind: 'soulcore', species: c.species, tibiaId: c.tibiaId, value: 0, free: true })),
  // --- quivers (Q1): worn in the 'ammo' slot, hold the arrows and bolts.
  // quiverSlots = containersize [CANARY items.xml]; each slot holds a stack of
  // AMMO_STACK, so the plain quiver holds 600. Level and vocation [CANARY items.xml],
  // protections [CANARY items.xml absorbpercent*]. Perfect Shot is not modelled.
  // Not forgeable (forgeClass null). Only the plain quiver is sold [CANARY shops.lua];
  // the bigger ones have no source in the game yet.
  ...[
    ['quiver', 'Quiver', 35562, 6, 0, {}],
    ['jungle_quiver', 'Jungle Quiver', 35524, 8, 150, {}],
    ['candy_coated_quiver', 'Candy-Coated Quiver', 45644, 8, 200, { protection: { fire: 2 } }],
    ['naga_quiver', 'Naga Quiver', 39160, 8, 250, { protection: { ice: 2 } }],
    ['eldritch_quiver', 'Eldritch Quiver', 36666, 8, 250, {}],
    ['alicorn_quiver', 'Alicorn Quiver', 39150, 12, 400, { skills: { magic: 1 } }],
  ].map(([id, name, tibiaId, quiverSlots, level, stats]) => ({ ...gear(id, name, 'ammo', 0, tibiaId, { ...stats, level, quiverSlots, noTier: true }, P, 'arrow'), forgeClass: null })),
];

// Ammunition (Q1): lives in the quiver (s.quiver), never in the bag. ammoType =
// what weapon fires it [CANARY items.xml ammotype]; attack in weapons.js AMMO.
// Listed after the loot so the looted Bolt is this item too.
export const AMMO_STACK = 100; // one container slot holds 100 [WIKI Ammunition: stack]
// [WIKI Bounty_Talisman] primarytype "Extra Slot", itemid 51978, npcprice 5000 (C7).
// Provisional art: the bone amulet's.
const EXTRA_ITEMS = [
  { id: 'bounty_talisman', name: 'Bounty Talisman', assetKey: 'item.bone_amulet', kind: 'equipment', slot: 'extra', tier: null, tibiaId: 51978, level: 0, value: 0, forgeClass: null, vocations: null, noTier: true },
];
const AMMO_ITEMS = [
  { id: 'arrow', name: 'Arrow', assetKey: 'item.arrow', kind: 'ammo', ammoType: 'arrow', tibiaId: 3447, value: 0, vocations: P },
  { id: 'bolt', name: 'Bolt', assetKey: 'item.bolt', kind: 'ammo', ammoType: 'bolt', tibiaId: 3446, value: 0, vocations: P },
];

// Items the real loot of the creatures brings (M22.4), made by tools/build-creatures.mjs
// from the TibiaWiki (equipment with the same rules as above; prices: docs/ref/precos_loot.json).
for (const it of LOOT_ITEMS) if (!AMMO_ITEMS.some((a) => a.id === it.id)) LIST.push({ ...it, generated: true, ...(it.kind === 'equipment' ? { forgeClass: CLASS_BY_ITEM_TIER[it.tier] } : {}), ...(FOODS[it.id] ? { kind: 'food' } : {}) });

// Runes (G2): an item that carries a spell (src/data/runes.js, from Canary). `charges`
// uses per rune; the bag keeps { id, count: runes, charges: left on the one in use }.
// [REGRA DO MOTOR] runes stack in one bag slot, like potions (the 40-slot bag of M2).
const RUNE_ITEMS = Object.values(RUNES).map((r) => ({ id: r.id, name: r.name, assetKey: `item.${r.id}`, kind: 'rune', tibiaId: r.tibiaId, charges: r.charges, level: r.level, magicLevel: r.magicLevel, vocations: r.vocations, weight: r.weight, value: 0 }));

LIST.push(...AMMO_ITEMS, ...EXTRA_ITEMS, ...RUNE_ITEMS);

export const ITEMS = Object.fromEntries(LIST.map((i) => [i.id, i]));

// Equipment that a hunt of this tier drops (used by monsters.js).
// Only the items listed above (not the loot-only ones, nor the quivers and the
// paladin's first shield, Q1), so the shop and the bosses keep their lists (M22.4).
export function tierGear(tier) {
  return LIST.filter((i) => i.kind === 'equipment' && i.tier === tier && !i.generated && !i.noTier).map((i) => i.id);
}
