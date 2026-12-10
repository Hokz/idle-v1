// Creatures with the values of Tibia global (M22.4): hp, xp (exp), armor,
// mitigation, speed, elements, melee, abilities and loot come from the TibiaWiki
// (docs/ref/tibia_creatures.json) through tools/build-creatures.mjs, which writes
// src/data/creatures-tibia.js. Only these stay here, by hand:
//   id, name, assetKey   the game's
//   defense              the wiki does not publish it: Canary data-otservbr-global/monster/<src>
//                        (Hokz/canary f6b81a8) [CANARY]; takes defense/2 .. defense off melee hits [ESTIMADO, CANARY]
// What the fields mean in the game:
//   hp, xp            health and experience (the player gets xp * XP_RATE, 1 = global)
//   minHit, maxHit    its melee, from "Melee (a-b)" of the wiki; no melee = 0 (its spells: BACKLOG)
//   armor             armor [WIKI]: takes floor(t/2) .. floor(t/2)*2-1 off melee and distance hits
//   mitigation        % off what is left [WIKI], x MONSTER_MITIGATION_MULTIPLIER up to the cap [ESTIMADO]
//   elements          % resistance = 100 - the wiki's damage modifier (fire 0% taken -> fire: 100,
//                     ice 112% taken -> ice: -12), applied last (Monster::blockHit)
//   abilities         the wiki's list (melee, spells, healing...); the engine uses only the melee yet
//   maxDamage         the wiki's maximum damage per turn (shown and for balancing)
//   loot              { id, chance (0-1), min, max }: the wiki's loot statistics (chance_pct / 100);
//                     without statistics the rarity of the loot table, marked estimated [ESTIMADO]
// Fire Imp has no Tibia counterpart: it is the Diabolic Imp since M22.4 (was fire_imp).
import { defineTuningLeaves, leaves } from './tuning.js';
import { TIBIA_CREATURES } from './creatures-tibia.js';

// Name of the creature on the wiki when it differs from the game's (none now).
export const WIKI_NAME = {};

const HAND = {
  rat: { id: 'rat', name: 'Rat', assetKey: 'creature.rat', defense: 5, src: 'mammals/rat.lua' },
  cave_rat: { id: 'cave_rat', name: 'Cave Rat', assetKey: 'creature.cave_rat', defense: 5, src: 'mammals/cave_rat.lua' },
  snake: { id: 'snake', name: 'Snake', assetKey: 'creature.snake', defense: 5, src: 'reptiles/snake.lua' },
  wolf: { id: 'wolf', name: 'Wolf', assetKey: 'creature.wolf', defense: 5, src: 'mammals/wolf.lua' },
  winter_wolf: { id: 'winter_wolf', name: 'Winter Wolf', assetKey: 'creature.winter_wolf', defense: 5, src: 'mammals/winter_wolf.lua' },
  wasp: { id: 'wasp', name: 'Wasp', assetKey: 'creature.wasp', defense: 10, src: 'vermins/wasp.lua' },
  bug: { id: 'bug', name: 'Bug', assetKey: 'creature.bug', defense: 5, src: 'vermins/bug.lua' },
  troll: { id: 'troll', name: 'Troll', assetKey: 'creature.troll', defense: 10, src: 'humanoids/troll.lua' },
  swamp_troll: { id: 'swamp_troll', name: 'Swamp Troll', assetKey: 'creature.swamp_troll', defense: 15, src: 'humanoids/swamp_troll.lua' },
  spider: { id: 'spider', name: 'Spider', assetKey: 'creature.spider', defense: 2, src: 'vermins/spider.lua' },
  tarantula: { id: 'tarantula', name: 'Tarantula', assetKey: 'creature.tarantula', defense: 10, src: 'vermins/tarantula.lua' },
  skeleton: { id: 'skeleton', name: 'Skeleton', assetKey: 'creature.skeleton', defense: 10, src: 'undeads/skeleton.lua' },
  ghoul: { id: 'ghoul', name: 'Ghoul', assetKey: 'creature.ghoul', defense: 15, src: 'undeads/ghoul.lua' },
  orc: { id: 'orc', name: 'Orc', assetKey: 'creature.orc', defense: 10, src: 'humanoids/orc.lua' },
  orc_spearman: { id: 'orc_spearman', name: 'Orc Spearman', assetKey: 'creature.orc_spearman', defense: 10, src: 'humanoids/orc_spearman.lua' },
  orc_warrior: { id: 'orc_warrior', name: 'Orc Warrior', assetKey: 'creature.orc_warrior', defense: 15, src: 'humanoids/orc_warrior.lua' },
  minotaur: { id: 'minotaur', name: 'Minotaur', assetKey: 'creature.minotaur', defense: 15, src: 'humanoids/minotaur.lua' },
  minotaur_archer: { id: 'minotaur_archer', name: 'Minotaur Archer', assetKey: 'creature.minotaur_archer', defense: 10, src: 'humanoids/minotaur_archer.lua' },
  minotaur_guard: { id: 'minotaur_guard', name: 'Minotaur Guard', assetKey: 'creature.minotaur_guard', defense: 20, src: 'humanoids/minotaur_guard.lua' },
  rotworm: { id: 'rotworm', name: 'Rotworm', assetKey: 'creature.rotworm', defense: 10, src: 'vermins/rotworm.lua' },
  carrion_worm: { id: 'carrion_worm', name: 'Carrion Worm', assetKey: 'creature.carrion_worm', defense: 15, src: 'vermins/carrion_worm.lua' },
  cyclops: { id: 'cyclops', name: 'Cyclops', assetKey: 'creature.cyclops', defense: 20, src: 'giants/cyclops.lua' },
  cyclops_drone: { id: 'cyclops_drone', name: 'Cyclops Drone', assetKey: 'creature.cyclops_drone', defense: 20, src: 'giants/cyclops_drone.lua' },
  dragon_hatchling: { id: 'dragon_hatchling', name: 'Dragon Hatchling', assetKey: 'creature.dragon_hatchling', defense: 10, src: 'dragons/dragon_hatchling.lua' },
  dragon: { id: 'dragon', name: 'Dragon', assetKey: 'creature.dragon', defense: 30, src: 'dragons/dragon.lua' },
  dragon_lord: { id: 'dragon_lord', name: 'Dragon Lord', assetKey: 'creature.dragon_lord', defense: 34, src: 'dragons/dragon_lord.lua' },
  poison_spider: { id: 'poison_spider', name: 'Poison Spider', assetKey: 'creature.poison_spider', defense: 5, src: 'vermins/poison_spider.lua' },
  giant_spider: { id: 'giant_spider', name: 'Giant Spider', assetKey: 'creature.giant_spider', defense: 0, src: 'vermins/giant_spider.lua' },
  diabolic_imp: { id: 'diabolic_imp', name: 'Diabolic Imp', assetKey: 'creature.fire_imp', defense: 25, src: 'demons/diabolic_imp.lua' },
  demon: { id: 'demon', name: 'Demon', assetKey: 'creature.demon', defense: 55, src: 'demons/demon.lua' },
};

export const MONSTERS = Object.fromEntries(Object.entries(HAND).map(([id, m]) => [id, { elements: {}, loot: [], ...m, ...(TIBIA_CREATURES[id] ?? {}) }]));

// Balance factors (M16, asked by the user): the Tibia values above stay as they
// are; these multiply them in the game so the hunts fit this idle (rooms full of
// creatures, all attacking). 1 = global. hpFactor: health (not XP);
// dmgFactor: melee damage; defFactor: armor and defense.
export const BALANCE = { // [hpFactor, dmgFactor, defFactor], tuned with tools/progress-report.mjs (M16.2)
  rat: [0.5, 0.25, 0.3], cave_rat: [0.5, 0.25, 0.3],
  // M19 low level hunts (levels 1 to 15), tuned with tools/hunt-report.mjs: little armor so
  // knights hurt the mini boss, low damage so the mini boss (10x) does not kill at the
  // hunt's level; the strongest creature of a hunt hits softer and has less HP.
  snake: [0.5, 0.05, 0.05], wolf: [0.5, 0.05, 0.05], winter_wolf: [0.5, 0.05, 0.05], wasp: [0.5, 0.05, 0.05], bug: [0.5, 0.05, 0.05],
  troll: [0.4, 0.05, 0.05], swamp_troll: [0.4, 0.05, 0.05], spider: [0.5, 0.05, 0.05], tarantula: [0.25, 0.015, 0.05],
  skeleton: [0.5, 0.04, 0.05], ghoul: [0.5, 0.02, 0.05], orc: [0.5, 0.03, 0.05], orc_spearman: [0.5, 0.03, 0.05], orc_warrior: [0.5, 0.02, 0.05],
  minotaur: [0.5, 0.03, 0.05], minotaur_archer: [0.5, 0.03, 0.05], minotaur_guard: [0.35, 0.015, 0.05],
  rotworm: [0.7, 0.1, 0.2], carrion_worm: [0.6, 0.1, 0.2], // 4 per room (M16.3): less armor so knights still hurt the mini boss
  cyclops: [0.7, 0.1, 0.4], cyclops_drone: [0.6, 0.1, 0.4],
  dragon_hatchling: [0.7, 0.1, 0.3], dragon: [0.7, 0.1, 0.3], dragon_lord: [0.6, 0.1, 0.3],
  poison_spider: [0.7, 0.1, 0.25], giant_spider: [0.6, 0.1, 0.25],
  diabolic_imp: [0.5, 0.1, 0.2], demon: [0.4, 0.1, 0.2],
};
for (const [id, [hp, dmg, def]] of Object.entries(BALANCE)) Object.assign(MONSTERS[id], { hpFactor: hp, dmgFactor: dmg, defFactor: def });

// Editable on the "Ajustes" screen: every number of every creature.
const STAT = { hpFactor: ['fator de vida (balanceamento, 1 = global)', 0.01, 100, 0.01], dmgFactor: ['fator de dano (balanceamento, 1 = global)', 0.01, 100, 0.01], defFactor: ['fator de armor e defesa (balanceamento, 1 = global)', 0, 100, 0.01], hp: ['vida', 1, 1000000, 1], xp: ['experiência', 0, 1000000, 1], minHit: ['dano mínimo do melee', 0, 100000, 1], maxHit: ['dano máximo do melee', 0, 100000, 1], armor: ['armor', 0, 1000, 1], defense: ['defesa', 0, 1000, 1], mitigation: ['mitigação (%)', 0, 100, 0.01] };
const ELEMENT_LABEL = { physical: 'físico', fire: 'fogo', energy: 'energia', earth: 'terra', ice: 'gelo', holy: 'sagrado', death: 'morte', lifedrain: 'roubo de vida', drown: 'afogamento' };
defineTuningLeaves({
  id: 'criaturas',
  title: 'Criaturas (valores do Tibia global)',
  items: Object.values(MONSTERS).flatMap((m) => [
    ...Object.entries(STAT).filter(([k]) => typeof m[k] === 'number').map(([k, [label, min, max, step]]) => ({
      key: `${m.id}.${k}`, field: { label: `${m.name}: ${label}`, unit: '', min, max, step }, get: () => m[k], set: (x) => { m[k] = x; },
    })),
    ...leaves(`${m.id}.elements`, m.elements, ([el]) => ({ label: `${m.name}: resistência a ${ELEMENT_LABEL[el] ?? el} (%, negativo = fraqueza)`, unit: '', min: -100, max: 100, step: 1 })),
  ]),
});
