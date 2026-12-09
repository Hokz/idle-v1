// Monsters with the Tibia global values (M14), from Canary
// data-otservbr-global/monster/<src> (Hokz/canary f6b81a8):
//   hp, xp            health and experience (the player gets xp * XP_RATE, 1 = global)
//   minHit, maxHit    its melee: { name = "melee", minDamage, maxDamage }; a melee given
//                     as skill and attack instead goes in meleeSkill + meleeAttack
//   armor             armor (defense, mitigation and elements come with the defense block)
// Their spells (waves, beams, fields) and poison are not in the game yet (BACKLOG).
// Fire Imp has no Tibia counterpart: it uses the Diabolic Imp.
import { tierGear } from './items.js';
import { defineTuningLeaves } from './tuning.js';

// Loot entry: { id, chance (0-1), min, max }. gear(tier, total) spreads `total`
// chance over every equipment of that tier, so a new item joins the drops by
// existing in items.js with that tier.
const gold = (min, max) => ({ id: 'gold_coin', chance: 1, min, max });
const item = (id, chance, min = 1, max = 1) => ({ id, chance, min, max });
const gear = (tier, total) => tierGear(tier).map((id, _, all) => ({ id, chance: total / all.length, min: 1, max: 1 }));

export const MONSTERS = {
  rat: { id: 'rat', name: 'Rat', assetKey: 'creature.rat', hp: 20, xp: 5, minHit: 0, maxHit: 8, armor: 1, src: 'mammals/rat.lua', loot: [gold(0, 4), item('cheese', 0.3), ...gear(0, 0.04)] },
  cave_rat: { id: 'cave_rat', name: 'Cave Rat', assetKey: 'creature.cave_rat', hp: 30, xp: 10, minHit: 0, maxHit: 10, armor: 1, src: 'mammals/cave_rat.lua', loot: [gold(0, 8), item('cheese', 0.4), ...gear(0, 0.05)] },
  rotworm: { id: 'rotworm', name: 'Rotworm', assetKey: 'creature.rotworm', hp: 65, xp: 40, minHit: 0, maxHit: 40, armor: 8, src: 'vermins/rotworm.lua', loot: [gold(0, 15), item('worm_bait', 0.3), item('meat', 0.1), ...gear(1, 0.04)] },
  carrion_worm: { id: 'carrion_worm', name: 'Carrion Worm', assetKey: 'creature.carrion_worm', hp: 145, xp: 70, minHit: 0, maxHit: 45, armor: 8, src: 'vermins/carrion_worm.lua', loot: [gold(0, 25), item('worm_bait', 0.4), item('ham', 0.1), ...gear(1, 0.05)] },
  cyclops: { id: 'cyclops', name: 'Cyclops', assetKey: 'creature.cyclops', hp: 260, xp: 150, minHit: 0, maxHit: 105, armor: 17, src: 'giants/cyclops.lua', loot: [gold(0, 40), item('meat', 0.3), item('small_ruby', 0.01), ...gear(2, 0.04)] },
  cyclops_drone: { id: 'cyclops_drone', name: 'Cyclops Drone', assetKey: 'creature.cyclops_drone', hp: 325, xp: 200, minHit: 0, maxHit: 105, armor: 25, src: 'giants/cyclops_drone.lua', loot: [gold(0, 55), item('ham', 0.25), item('small_ruby', 0.015), ...gear(2, 0.05)] },
  dragon_hatchling: { id: 'dragon_hatchling', name: 'Dragon Hatchling', assetKey: 'creature.dragon_hatchling', hp: 380, xp: 185, minHit: 0, maxHit: 55, armor: 15, src: 'dragons/dragon_hatchling.lua', loot: [gold(10, 60), item('dragon_scale', 0.08), item('ham', 0.2), ...gear(3, 0.03)] },
  dragon: { id: 'dragon', name: 'Dragon', assetKey: 'creature.dragon', hp: 1000, xp: 700, minHit: 0, maxHit: 120, armor: 25, src: 'dragons/dragon.lua', loot: [gold(20, 120), item('dragon_scale', 0.2), item('small_ruby', 0.03), ...gear(3, 0.05)] },
  dragon_lord: { id: 'dragon_lord', name: 'Dragon Lord', assetKey: 'creature.dragon_lord', hp: 1900, xp: 2100, minHit: 0, maxHit: 230, armor: 34, src: 'dragons/dragon_lord.lua', loot: [gold(50, 250), item('dragon_scale', 0.3), item('platinum_coin', 0.2, 1, 2), item('small_emerald', 0.05), ...gear(3, 0.08)] },
  poison_spider: { id: 'poison_spider', name: 'Poison Spider', assetKey: 'creature.poison_spider', hp: 26, xp: 22, minHit: 0, maxHit: 20, armor: 2, src: 'vermins/poison_spider.lua', loot: [gold(30, 120), item('spider_silk', 0.15), ...gear(4, 0.04)] },
  giant_spider: { id: 'giant_spider', name: 'Giant Spider', assetKey: 'creature.giant_spider', hp: 1300, xp: 900, minHit: 0, maxHit: 300, armor: 30, src: 'vermins/giant_spider.lua', loot: [gold(50, 200), item('spider_silk', 0.3), item('platinum_coin', 0.1, 1, 2), item('small_diamond', 0.02), ...gear(4, 0.06)] },
  fire_imp: { id: 'fire_imp', name: 'Fire Imp', assetKey: 'creature.fire_imp', hp: 1950, xp: 2900, minHit: 0, maxHit: 240, armor: 29, src: 'demons/diabolic_imp.lua', loot: [gold(80, 200), item('platinum_coin', 0.3, 1, 2), item('demon_horn', 0.05), item('small_ruby', 0.04), ...gear(5, 0.04)] },
  demon: { id: 'demon', name: 'Demon', assetKey: 'creature.demon', hp: 8200, xp: 6000, minHit: 0, maxHit: 500, armor: 44, src: 'demons/demon.lua', loot: [gold(100, 300), item('platinum_coin', 0.6, 1, 3), item('demon_horn', 0.2), item('small_diamond', 0.05), ...gear(5, 0.08)] },
};

// Editable on the "Ajustes" screen: every number of every creature.
const STAT = { hp: ['vida', 1, 1000000, 1], xp: ['experiência', 0, 1000000, 1], minHit: ['dano mínimo do melee', 0, 100000, 1], maxHit: ['dano máximo do melee', 0, 100000, 1], armor: ['armor', 0, 1000, 1] };
defineTuningLeaves({
  id: 'criaturas',
  title: 'Criaturas (valores do Tibia global)',
  items: Object.values(MONSTERS).flatMap((m) => Object.entries(STAT).map(([k, [label, min, max, step]]) => ({
    key: `${m.id}.${k}`, field: { label: `${m.name}: ${label}`, unit: '', min, max, step }, get: () => m[k], set: (x) => { m[k] = x; },
  }))),
});
