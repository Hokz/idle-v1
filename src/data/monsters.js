// Monsters with the Tibia global values (M14), from Canary
// data-otservbr-global/monster/<src> (Hokz/canary f6b81a8):
//   hp, xp            health and experience (the player gets xp * XP_RATE, 1 = global)
//   minHit, maxHit    its melee: { name = "melee", minDamage, maxDamage }; a melee given
//                     as skill and attack instead goes in meleeSkill + meleeAttack
//   armor             armor [WIKI]: takes floor(t/2) .. floor(t/2)*2-1 off melee and distance hits
//   defense           defense: takes defense/2 .. defense off melee hits [ESTIMADO, CANARY]
//   mitigation        % off what is left [CANARY], x MONSTER_MITIGATION_MULTIPLIER up to the cap [ESTIMADO]
//   elements          % resistance (+) or weakness (-) by element, applied last (Monster::blockHit)
// Their spells (waves, beams, fields) and poison are not in the game yet (BACKLOG).
// Fire Imp has no Tibia counterpart: it uses the Diabolic Imp.
import { tierGear } from './items.js';
import { defineTuningLeaves, leaves } from './tuning.js';

// Loot entry: { id, chance (0-1), min, max }. gear(tier, total) spreads `total`
// chance over every equipment of that tier, so a new item joins the drops by
// existing in items.js with that tier.
const gold = (min, max) => ({ id: 'gold_coin', chance: 1, min, max });
const item = (id, chance, min = 1, max = 1) => ({ id, chance, min, max });
const gear = (tier, total) => tierGear(tier).map((id, _, all) => ({ id, chance: total / all.length, min: 1, max: 1 }));

export const MONSTERS = {
  rat: { id: 'rat', name: 'Rat', assetKey: 'creature.rat', hp: 20, xp: 5, minHit: 0, maxHit: 8, armor: 1, defense: 5, mitigation: 0.07, elements: { earth: 20, ice: -10, holy: 20, death: -10 }, src: 'mammals/rat.lua', loot: [gold(0, 4), item('cheese', 0.3), ...gear(0, 0.04)] },
  cave_rat: { id: 'cave_rat', name: 'Cave Rat', assetKey: 'creature.cave_rat', hp: 30, xp: 10, minHit: 0, maxHit: 10, armor: 1, defense: 5, mitigation: 0.1, elements: { fire: -10 }, src: 'mammals/cave_rat.lua', loot: [gold(0, 8), item('cheese', 0.4), ...gear(0, 0.05)] },
  rotworm: { id: 'rotworm', name: 'Rotworm', assetKey: 'creature.rotworm', hp: 65, xp: 40, minHit: 0, maxHit: 40, armor: 8, defense: 10, mitigation: 0.28, elements: {}, src: 'vermins/rotworm.lua', loot: [gold(0, 15), item('worm_bait', 0.3), item('meat', 0.1), ...gear(1, 0.04)] },
  carrion_worm: { id: 'carrion_worm', name: 'Carrion Worm', assetKey: 'creature.carrion_worm', hp: 145, xp: 70, minHit: 0, maxHit: 45, armor: 8, defense: 15, mitigation: 0.38, elements: { energy: 10, earth: 20, fire: -5, ice: -5 }, src: 'vermins/carrion_worm.lua', loot: [gold(0, 25), item('worm_bait', 0.4), item('ham', 0.1), ...gear(1, 0.05)] },
  cyclops: { id: 'cyclops', name: 'Cyclops', assetKey: 'creature.cyclops', hp: 260, xp: 150, minHit: 0, maxHit: 105, armor: 17, defense: 20, mitigation: 0.62, elements: { energy: 25, earth: -10, holy: 20, death: -10 }, src: 'giants/cyclops.lua', loot: [gold(0, 40), item('meat', 0.3), item('small_ruby', 0.01), ...gear(2, 0.04)] },
  cyclops_drone: { id: 'cyclops_drone', name: 'Cyclops Drone', assetKey: 'creature.cyclops_drone', hp: 325, xp: 200, minHit: 0, maxHit: 105, armor: 25, defense: 20, mitigation: 0.72, elements: { energy: 10, earth: -10, ice: 20, holy: 20, death: -5 }, src: 'giants/cyclops_drone.lua', loot: [gold(0, 55), item('ham', 0.25), item('small_ruby', 0.015), ...gear(2, 0.05)] },
  dragon_hatchling: { id: 'dragon_hatchling', name: 'Dragon Hatchling', assetKey: 'creature.dragon_hatchling', hp: 380, xp: 185, minHit: 0, maxHit: 55, armor: 15, defense: 10, mitigation: 0.78, elements: { energy: -5, earth: 75, fire: 100, ice: -10 }, src: 'dragons/dragon_hatchling.lua', loot: [gold(10, 60), item('dragon_scale', 0.08), item('ham', 0.2), ...gear(3, 0.03)] },
  dragon: { id: 'dragon', name: 'Dragon', assetKey: 'creature.dragon', hp: 1000, xp: 700, minHit: 0, maxHit: 120, armor: 25, defense: 30, mitigation: 0.99, elements: { energy: 20, earth: 80, fire: 100, ice: -10 }, src: 'dragons/dragon.lua', loot: [gold(20, 120), item('dragon_scale', 0.2), item('small_ruby', 0.03), ...gear(3, 0.05)] },
  dragon_lord: { id: 'dragon_lord', name: 'Dragon Lord', assetKey: 'creature.dragon_lord', hp: 1900, xp: 2100, minHit: 0, maxHit: 230, armor: 34, defense: 34, mitigation: 1.29, elements: { energy: 20, earth: 80, fire: 100, ice: -10 }, src: 'dragons/dragon_lord.lua', loot: [gold(50, 250), item('dragon_scale', 0.3), item('platinum_coin', 0.2, 1, 2), item('small_emerald', 0.05), ...gear(3, 0.08)] },
  poison_spider: { id: 'poison_spider', name: 'Poison Spider', assetKey: 'creature.poison_spider', hp: 26, xp: 22, minHit: 0, maxHit: 20, armor: 2, defense: 5, mitigation: 0.15, elements: { earth: 100, fire: -10 }, src: 'vermins/poison_spider.lua', loot: [gold(30, 120), item('spider_silk', 0.15), ...gear(4, 0.04)] },
  giant_spider: { id: 'giant_spider', name: 'Giant Spider', assetKey: 'creature.giant_spider', hp: 1300, xp: 900, minHit: 0, maxHit: 300, armor: 30, defense: 0, mitigation: 1.04, elements: { energy: 20, earth: 100, fire: -10, ice: 20 }, src: 'vermins/giant_spider.lua', loot: [gold(50, 200), item('spider_silk', 0.3), item('platinum_coin', 0.1, 1, 2), item('small_diamond', 0.02), ...gear(4, 0.06)] },
  fire_imp: { id: 'fire_imp', name: 'Fire Imp', assetKey: 'creature.fire_imp', hp: 1950, xp: 2900, minHit: 0, maxHit: 240, armor: 29, defense: 25, mitigation: 1.46, elements: { earth: 50, fire: 100, ice: -10, holy: -5, death: 10 }, src: 'demons/diabolic_imp.lua', loot: [gold(80, 200), item('platinum_coin', 0.3, 1, 2), item('demon_horn', 0.05), item('small_ruby', 0.04), ...gear(5, 0.04)] },
  demon: { id: 'demon', name: 'Demon', assetKey: 'creature.demon', hp: 8200, xp: 6000, minHit: 0, maxHit: 500, armor: 44, defense: 55, mitigation: 1.74, elements: { physical: 25, energy: 50, earth: 40, fire: 100, ice: -12, holy: -12, death: 20 }, src: 'demons/demon.lua', loot: [gold(100, 300), item('platinum_coin', 0.6, 1, 3), item('demon_horn', 0.2), item('small_diamond', 0.05), ...gear(5, 0.08)] },
};

// Balance factors (M16, asked by the user): the Tibia values above stay as they
// are; these multiply them in the game so the hunts fit this idle (rooms full of
// creatures, all attacking). 1 = global. hpFactor: health (not XP);
// dmgFactor: melee damage; defFactor: armor and defense.
export const BALANCE = { // [hpFactor, dmgFactor, defFactor], tuned with tools/progress-report.mjs (M16.2)
  rat: [0.5, 0.25, 0.3], cave_rat: [0.5, 0.25, 0.3],
  rotworm: [0.7, 0.1, 0.2], carrion_worm: [0.6, 0.1, 0.2], // 4 per room (M16.3): less armor so knights still hurt the mini boss
  cyclops: [0.7, 0.1, 0.4], cyclops_drone: [0.6, 0.1, 0.4],
  dragon_hatchling: [0.7, 0.1, 0.3], dragon: [0.7, 0.1, 0.3], dragon_lord: [0.6, 0.1, 0.3],
  poison_spider: [0.7, 0.1, 0.25], giant_spider: [0.6, 0.1, 0.25],
  fire_imp: [0.5, 0.1, 0.2], demon: [0.4, 0.1, 0.2],
};
for (const [id, [hp, dmg, def]] of Object.entries(BALANCE)) Object.assign(MONSTERS[id], { hpFactor: hp, dmgFactor: dmg, defFactor: def });

// Editable on the "Ajustes" screen: every number of every creature.
const STAT = { hpFactor: ['fator de vida (balanceamento, 1 = global)', 0.01, 100, 0.01], dmgFactor: ['fator de dano (balanceamento, 1 = global)', 0.01, 100, 0.01], defFactor: ['fator de armor e defesa (balanceamento, 1 = global)', 0, 100, 0.01], hp: ['vida', 1, 1000000, 1], xp: ['experiência', 0, 1000000, 1], minHit: ['dano mínimo do melee', 0, 100000, 1], maxHit: ['dano máximo do melee', 0, 100000, 1], armor: ['armor', 0, 1000, 1], defense: ['defesa', 0, 1000, 1], mitigation: ['mitigação (%)', 0, 100, 0.01] };
const ELEMENT_LABEL = { physical: 'físico', fire: 'fogo', energy: 'energia', earth: 'terra', ice: 'gelo', holy: 'sagrado', death: 'morte' };
defineTuningLeaves({
  id: 'criaturas',
  title: 'Criaturas (valores do Tibia global)',
  items: Object.values(MONSTERS).flatMap((m) => [
    ...Object.entries(STAT).map(([k, [label, min, max, step]]) => ({
      key: `${m.id}.${k}`, field: { label: `${m.name}: ${label}`, unit: '', min, max, step }, get: () => m[k], set: (x) => { m[k] = x; },
    })),
    ...leaves(`${m.id}.elements`, m.elements, ([el]) => ({ label: `${m.name}: resistência a ${ELEMENT_LABEL[el] ?? el} (%, negativo = fraqueza)`, unit: '', min: -100, max: 100, step: 1 })),
  ]),
});
