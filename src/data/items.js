// Items: equipment, loot and coins. Each one points to the assetKey of its visual.
//
// Equipment (fixed stats, no randomness):
//   attack   weapon: % of extra damage on top of the vocation damage
//   armor    helmet, armor, legs, boots: each point takes 0.5% off monster damage (balance.js)
//   defense  shield: works like armor
//   bonus    { skill: +N to the vocation attack skill, hpPct: +N% max HP, manaPct: +N% max mana }
//   vocations  who can wear it (null = everyone)
//   level      minimum level (the level of the hunt that drops it)
//   twoHanded  blocks the shield
// value: gold price, kept for the M3 shop.
//   forgeClass  forge classification 1-4 (M10), from the item level tier (forge.js)

export const SLOTS = ['head', 'amulet', 'armor', 'weapon', 'shield', 'legs', 'boots', 'ring'];
export const SLOT_NAMES = { head: 'Capacete', amulet: 'Amuleto', armor: 'Armadura', weapon: 'Arma', shield: 'Escudo', legs: 'Calça', boots: 'Bota', ring: 'Anel' };

const TIER_LEVEL = [0, 15, 30, 60, 90, 130]; // tier 0 (leather, dagger, wooden shield...): no level, as in Tibia (M16)
const TIER_VALUE = [20, 80, 300, 1200, 4000, 12000];
import { CLASS_BY_ITEM_TIER, SLIVER_ID, CORE_ID, NAMES as FORGE_NAMES } from './forge.js';
const K = ['knight'], P = ['paladin'], S = ['sorcerer'], D = ['druid'];
const KP = ['knight', 'paladin'], MAGES = ['sorcerer', 'druid'];

function gear(id, name, slot, tier, stats, vocations = null) {
  return { id, name, assetKey: `item.${id}`, kind: 'equipment', slot, tier, level: TIER_LEVEL[tier], value: TIER_VALUE[tier], forgeClass: CLASS_BY_ITEM_TIER[tier], vocations, ...stats };
}
function potion(id, name, restores, healPct, level, vocations) {
  return { id, name, assetKey: `item.${id}`, kind: 'potion', restores, healPct, level, vocations, value: 0 };
}
function loot(id, name, value, extra = {}) {
  return { id, name, assetKey: `item.${id}`, kind: 'loot', value, ...extra };
}

const LIST = [
  // --- weapons: knight
  gear('dagger', 'Dagger', 'weapon', 0, { attack: 8 }, K),
  gear('short_sword', 'Short Sword', 'weapon', 0, { attack: 10 }, K),
  gear('sword', 'Sword', 'weapon', 1, { attack: 16 }, K),
  gear('axe', 'Axe', 'weapon', 1, { attack: 15 }, K),
  gear('mace', 'Mace', 'weapon', 1, { attack: 15 }, K),
  gear('longsword', 'Longsword', 'weapon', 2, { attack: 25 }, K),
  gear('battle_axe', 'Battle Axe', 'weapon', 2, { attack: 26, twoHanded: true }, K),
  gear('morning_star', 'Morning Star', 'weapon', 3, { attack: 38 }, K),
  gear('giant_sword', 'Giant Sword', 'weapon', 4, { attack: 68, twoHanded: true }, K),
  gear('dark_blade', 'Dark Blade', 'weapon', 5, { attack: 70 }, K),
  // --- weapons: paladin
  gear('spear', 'Spear', 'weapon', 0, { attack: 10 }, P),
  gear('bow', 'Bow', 'weapon', 1, { attack: 22, twoHanded: true }, P),
  gear('crossbow', 'Crossbow', 'weapon', 2, { attack: 34, twoHanded: true }, P),
  gear('elven_bow', 'Elven Bow', 'weapon', 3, { attack: 50, twoHanded: true }, P),
  gear('royal_trident', 'Royal Trident', 'weapon', 5, { attack: 72 }, P),
  // --- weapons: mages
  // Tibia starting wands (Canary send_first_items.lua), M13; they reuse the art of the tier 1 ones
  // Dawnport trial wands, level 1 [CANARY items.xml 21348 / 21350], M16; art of the tier 1 ones
  { ...gear('scorcher', 'The Scorcher', 'weapon', 0, { attack: 6 }, S), assetKey: 'item.wand_spark' },
  { ...gear('chiller', 'The Chiller', 'weapon', 0, { attack: 6 }, D), assetKey: 'item.rod_moss' },
  { ...gear('wand_vortex', 'Wand of Vortex', 'weapon', 0, { attack: 8 }, S), assetKey: 'item.wand_spark' },
  { ...gear('snakebite_rod', 'Snakebite Rod', 'weapon', 0, { attack: 8 }, D), assetKey: 'item.rod_moss' },
  gear('wand_spark', 'Wand of Sparks', 'weapon', 1, { attack: 16 }, S),
  gear('wand_flame', 'Wand of Flames', 'weapon', 3, { attack: 38 }, S),
  gear('wand_inferno', 'Wand of Inferno', 'weapon', 5, { attack: 70 }, S),
  gear('rod_moss', 'Moss Rod', 'weapon', 1, { attack: 16 }, D),
  gear('rod_frost', 'Frost Rod', 'weapon', 3, { attack: 38 }, D),
  gear('rod_thorn', 'Thorn Rod', 'weapon', 5, { attack: 70 }, D),
  // --- shields. Armor and defense of the items that exist in Tibia: Canary items.xml (M14).
  gear('wooden_shield', 'Wooden Shield', 'shield', 0, { defense: 14 }),
  // Dawnport trial spellbook [CANARY items.xml 21400: defense 8], M16; art of the leaf shield
  { ...gear('spellbook_novice', 'Spellbook of the Novice', 'shield', 0, { defense: 8 }, MAGES), assetKey: 'item.leaf_shield' },
  gear('round_shield', 'Round Shield', 'shield', 1, { defense: 5 }),
  gear('brass_shield', 'Brass Shield', 'shield', 2, { defense: 16 }),
  gear('leaf_shield', 'Leaf Shield', 'shield', 3, { defense: 9, bonus: { manaPct: 10 } }, MAGES),
  gear('target_shield', 'Target Shield', 'shield', 3, { defense: 11 }, KP),
  gear('steel_shield', 'Steel Shield', 'shield', 4, { defense: 21 }, KP),
  gear('crystal_shield', 'Crystal Shield', 'shield', 5, { defense: 18 }),
  // --- helmets
  gear('leather_cap', 'Leather Helmet', 'head', 0, { armor: 1 }),
  gear('iron_helmet', 'Iron Helmet', 'head', 1, { armor: 5 }, KP),
  gear('steel_helmet', 'Steel Helmet', 'head', 2, { armor: 6 }, KP),
  gear('wizard_hat', 'Wizard Hat', 'head', 2, { armor: 3, bonus: { manaPct: 10 } }, MAGES),
  gear('crested_helmet', 'Crested Helmet', 'head', 3, { armor: 7 }, KP),
  gear('knight_helmet', 'Knight Helmet', 'head', 4, { armor: 9 }, K),
  // --- armors
  gear('leather_armor', 'Leather Armor', 'armor', 0, { armor: 4 }),
  gear('chain_armor', 'Chain Armor', 'armor', 1, { armor: 6 }, KP),
  gear('blue_robe', 'Blue Robe', 'armor', 2, { armor: 11, bonus: { manaPct: 10 } }, MAGES),
  gear('plate_armor', 'Plate Armor', 'armor', 2, { armor: 10 }, KP),
  gear('knight_armor', 'Knight Armor', 'armor', 3, { armor: 12 }, KP),
  gear('red_robe', 'Red Robe', 'armor', 4, { armor: 1, bonus: { manaPct: 20 } }, MAGES),
  gear('crystal_plate', 'Crystal Plate', 'armor', 5, { armor: 17 }, KP),
  // --- legs
  gear('leather_legs', 'Leather Legs', 'legs', 0, { armor: 1 }),
  gear('chain_legs', 'Chain Legs', 'legs', 1, { armor: 3 }, KP),
  gear('mage_legs', 'Mage Legs', 'legs', 3, { armor: 5, bonus: { manaPct: 10 } }, MAGES),
  gear('plate_legs', 'Plate Legs', 'legs', 3, { armor: 7 }, KP),
  // --- boots
  gear('leather_boots', 'Leather Boots', 'boots', 0, { armor: 1 }),
  gear('steel_boots', 'Steel Boots', 'boots', 3, { armor: 3 }, KP),
  gear('swift_boots', 'Swift Boots', 'boots', 4, { armor: 4, bonus: { hpPct: 5 } }),
  // --- rings and amulets
  gear('copper_ring', 'Copper Ring', 'ring', 1, { bonus: { skill: 2 } }),
  gear('emerald_ring', 'Emerald Ring', 'ring', 3, { bonus: { skill: 4 } }),
  gear('gem_ring', 'Gem Ring', 'ring', 4, { bonus: { skill: 6 } }),
  gear('moon_ring', 'Moon Ring', 'ring', 5, { bonus: { skill: 6, manaPct: 10 } }, MAGES),
  gear('bone_amulet', 'Bone Amulet', 'amulet', 1, { bonus: { hpPct: 5 } }),
  gear('flame_amulet', 'Flame Amulet', 'amulet', 3, { armor: 2, bonus: { hpPct: 8 } }),
  gear('sky_amulet', 'Sky Amulet', 'amulet', 5, { armor: 3, bonus: { hpPct: 12 } }),
  // --- potions: restore healPct of the maximum HP or mana (M3). The shop sells
  // them (shop.js) and does not buy them back (value 0).
  potion('health_potion', 'Health Potion', 'hp', 0.1, 8, null),
  potion('strong_health_potion', 'Strong Health Potion', 'hp', 0.14, 50, KP),
  potion('great_health_potion', 'Great Health Potion', 'hp', 0.18, 80, K),
  potion('mana_potion', 'Mana Potion', 'mana', 0.12, 8, null),
  potion('strong_mana_potion', 'Strong Mana Potion', 'mana', 0.16, 50, ['paladin', 'sorcerer', 'druid']),
  potion('great_mana_potion', 'Great Mana Potion', 'mana', 0.2, 80, MAGES),
  // --- food (M17): regeneration while fed (food.js). Not auto-sold.
  { id: 'cheese', name: 'Cheese', assetKey: 'item.cheese', kind: 'food', value: 2 },
  // --- coins (go straight into the gold count)
  loot('gold_coin', 'Gold Coin', 1, { kind: 'coin', coinValue: 1 }),
  loot('platinum_coin', 'Platinum Coin', 100, { kind: 'coin', coinValue: 100 }),
  // --- loot (sold in the M3 shop). Gems do not take bag space.
  loot('worm_bait', 'Worm Bait', 5),
  loot('meat', 'Meat', 8),
  loot('ham', 'Ham', 10),
  loot('dragon_scale', 'Dragon Scale', 120),
  loot('spider_silk', 'Spider Silk', 200),
  loot('demon_horn', 'Demon Horn', 800),
  loot('small_ruby', 'Small Ruby', 250, { free: true }),
  loot('small_emerald', 'Small Emerald', 250, { free: true }),
  loot('small_diamond', 'Small Diamond', 300, { free: true }),
  // --- forge resources (M10): no bag slot, not sold
  { id: SLIVER_ID, name: FORGE_NAMES.sliver, assetKey: 'item.small_diamond', kind: 'forge', value: 0, free: true },
  { id: CORE_ID, name: FORGE_NAMES.core, assetKey: 'item.small_ruby', kind: 'forge', value: 0, free: true },
];

export const ITEMS = Object.fromEntries(LIST.map((i) => [i.id, i]));

// Equipment that a hunt of this tier drops (used by monsters.js).
export function tierGear(tier) {
  return LIST.filter((i) => i.kind === 'equipment' && i.tier === tier).map((i) => i.id);
}
