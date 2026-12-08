// Monsters. `tibia` keeps the reference values the balance started from;
// hp / xp / maxHit / armor are the game values (tuned with tools/simulate.mjs).
// xp is the base value: the player gets xp * XP_RATE. Spiders get more XP than in
// Tibia so that each hunt gives more XP/h than the one below it.
import { tierGear } from './items.js';

// Loot entry: { id, chance (0-1), min, max }. gear(tier, total) spreads `total`
// chance over every equipment of that tier, so a new item joins the drops by
// existing in items.js with that tier.
const gold = (min, max) => ({ id: 'gold_coin', chance: 1, min, max });
const item = (id, chance, min = 1, max = 1) => ({ id, chance, min, max });
const gear = (tier, total) => tierGear(tier).map((id, _, all) => ({ id, chance: total / all.length, min: 1, max: 1 }));

export const MONSTERS = {
  rat: { id: 'rat', name: 'Rat', assetKey: 'creature.rat', hp: 20, xp: 5, maxHit: 12, armor: 1, tibia: { hp: 20, xp: 5 }, loot: [gold(0, 4), item('cheese', 0.3), ...gear(0, 0.04)] },
  cave_rat: { id: 'cave_rat', name: 'Cave Rat', assetKey: 'creature.cave_rat', hp: 24, xp: 10, maxHit: 14, armor: 1, tibia: { hp: 30, xp: 10 }, loot: [gold(0, 8), item('cheese', 0.4), ...gear(0, 0.05)] },
  rotworm: { id: 'rotworm', name: 'Rotworm', assetKey: 'creature.rotworm', hp: 75, xp: 40, maxHit: 15, armor: 3, tibia: { hp: 65, xp: 40 }, loot: [gold(0, 15), item('worm_bait', 0.3), item('meat', 0.1), ...gear(1, 0.04)] },
  carrion_worm: { id: 'carrion_worm', name: 'Carrion Worm', assetKey: 'creature.carrion_worm', hp: 112, xp: 70, maxHit: 16, armor: 3, tibia: { hp: 145, xp: 70 }, loot: [gold(0, 25), item('worm_bait', 0.4), item('ham', 0.1), ...gear(1, 0.05)] },
  cyclops: { id: 'cyclops', name: 'Cyclops', assetKey: 'creature.cyclops', hp: 441, xp: 150, maxHit: 20, armor: 14, tibia: { hp: 260, xp: 150 }, loot: [gold(0, 40), item('meat', 0.3), item('small_ruby', 0.01), ...gear(2, 0.04)] },
  cyclops_drone: { id: 'cyclops_drone', name: 'Cyclops Drone', assetKey: 'creature.cyclops_drone', hp: 493, xp: 200, maxHit: 21, armor: 15, tibia: { hp: 325, xp: 200 }, loot: [gold(0, 55), item('ham', 0.25), item('small_ruby', 0.015), ...gear(2, 0.05)] },
  dragon_hatchling: { id: 'dragon_hatchling', name: 'Dragon Hatchling', assetKey: 'creature.dragon_hatchling', hp: 1548, xp: 185, maxHit: 35, armor: 42, tibia: { hp: 380, xp: 185 }, loot: [gold(10, 60), item('dragon_scale', 0.08), item('ham', 0.2), ...gear(3, 0.03)] },
  dragon: { id: 'dragon', name: 'Dragon', assetKey: 'creature.dragon', hp: 2511, xp: 700, maxHit: 47, armor: 85, tibia: { hp: 1000, xp: 700 }, loot: [gold(20, 120), item('dragon_scale', 0.2), item('small_ruby', 0.03), ...gear(3, 0.05)] },
  dragon_lord: { id: 'dragon_lord', name: 'Dragon Lord', assetKey: 'creature.dragon_lord', hp: 3461, xp: 2100, maxHit: 59, armor: 127, tibia: { hp: 1900, xp: 2100 }, loot: [gold(50, 250), item('dragon_scale', 0.3), item('platinum_coin', 0.2, 1, 2), item('small_emerald', 0.05), ...gear(3, 0.08)] },
  poison_spider: { id: 'poison_spider', name: 'Poison Spider', assetKey: 'creature.poison_spider', hp: 5483, xp: 1200, maxHit: 78, armor: 152, tibia: { hp: 26, xp: 22 }, loot: [gold(30, 120), item('spider_silk', 0.15), ...gear(4, 0.04)] },
  giant_spider: { id: 'giant_spider', name: 'Giant Spider', assetKey: 'creature.giant_spider', hp: 8669, xp: 3000, maxHit: 103, armor: 304, tibia: { hp: 1300, xp: 900 }, loot: [gold(50, 200), item('spider_silk', 0.3), item('platinum_coin', 0.1, 1, 2), item('small_diamond', 0.02), ...gear(4, 0.06)] },
  // "Fire imp" has no Tibia counterpart: the reference is the Diabolic Imp.
  fire_imp: { id: 'fire_imp', name: 'Fire Imp', assetKey: 'creature.fire_imp', hp: 13066, xp: 2900, maxHit: 141, armor: 489, tibia: { hp: 1950, xp: 2900, ref: 'Diabolic Imp' }, loot: [gold(80, 200), item('platinum_coin', 0.3, 1, 2), item('demon_horn', 0.05), item('small_ruby', 0.04), ...gear(5, 0.04)] },
  demon: { id: 'demon', name: 'Demon', assetKey: 'creature.demon', hp: 26793, xp: 6000, maxHit: 158, armor: 815, tibia: { hp: 8200, xp: 6000 }, loot: [gold(100, 300), item('platinum_coin', 0.6, 1, 3), item('demon_horn', 0.2), item('small_diamond', 0.05), ...gear(5, 0.08)] },
};
