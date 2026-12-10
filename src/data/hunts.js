// Hunts: minimum level and the spawn weight of each monster. maxPerRoom: most
// creatures in one room (0 = the room's own count, 3 to 21); the first hunts are
// capped at 4 (user, 2026-12-10), the boss still comes after the last room.
import { defineTuningLeaves } from './tuning.js';
// tier: equipment tier its boss drops (items.js); the low level hunts of M19
// (levels 1 to 15, before Rotworms) drop tier 0 like Rats.
export const HUNTS = [
  { id: 'rats', name: 'Rats', minLevel: 1, tier: 0, maxPerRoom: 4, monsters: [{ id: 'rat', weight: 60 }, { id: 'cave_rat', weight: 40 }] },
  // M19 (user, 2026-12-10): low level hunts, Tibia global creatures, 4 per room like Rats
  { id: 'snakes', name: 'Snakes', minLevel: 2, tier: 0, maxPerRoom: 4, monsters: [{ id: 'snake', weight: 100 }] },
  { id: 'wolves', name: 'Wolves', minLevel: 3, tier: 0, maxPerRoom: 4, monsters: [{ id: 'wolf', weight: 70 }, { id: 'winter_wolf', weight: 30 }] },
  { id: 'wasps', name: 'Wasps', minLevel: 4, tier: 0, maxPerRoom: 4, monsters: [{ id: 'wasp', weight: 65 }, { id: 'bug', weight: 35 }] },
  { id: 'trolls', name: 'Trolls', minLevel: 5, tier: 0, maxPerRoom: 4, monsters: [{ id: 'troll', weight: 65 }, { id: 'swamp_troll', weight: 35 }] },
  { id: 'spider_cave', name: 'Spider Cave', minLevel: 7, tier: 0, maxPerRoom: 4, monsters: [{ id: 'spider', weight: 75 }, { id: 'tarantula', weight: 25 }] },
  { id: 'skeletons', name: 'Skeletons', minLevel: 8, tier: 0, maxPerRoom: 4, monsters: [{ id: 'skeleton', weight: 75 }, { id: 'ghoul', weight: 25 }] },
  { id: 'orcs', name: 'Orcs', minLevel: 10, tier: 0, maxPerRoom: 4, monsters: [{ id: 'orc', weight: 45 }, { id: 'orc_spearman', weight: 30 }, { id: 'orc_warrior', weight: 25 }] },
  { id: 'minotaurs', name: 'Minotaurs', minLevel: 12, tier: 0, maxPerRoom: 4, monsters: [{ id: 'minotaur', weight: 50 }, { id: 'minotaur_archer', weight: 30 }, { id: 'minotaur_guard', weight: 20 }] },
  { id: 'rotworms', name: 'Rotworms', minLevel: 15, tier: 1, maxPerRoom: 4, monsters: [{ id: 'rotworm', weight: 65 }, { id: 'carrion_worm', weight: 35 }] },
  { id: 'cyclops', name: 'Cyclops', minLevel: 30, tier: 2, monsters: [{ id: 'cyclops', weight: 60 }, { id: 'cyclops_drone', weight: 40 }] },
  { id: 'dragons', name: 'Dragons', minLevel: 60, tier: 3, monsters: [{ id: 'dragon_hatchling', weight: 40 }, { id: 'dragon', weight: 45 }, { id: 'dragon_lord', weight: 15 }] },
  // shown as "Giant Spiders" (user, 2026-12-10); the id stays 'spiders' so saves keep working
  { id: 'spiders', name: 'Giant Spiders', minLevel: 90, tier: 4, monsters: [{ id: 'poison_spider', weight: 50 }, { id: 'giant_spider', weight: 50 }] },
  { id: 'demons', name: 'Demons', minLevel: 130, tier: 5, monsters: [{ id: 'fire_imp', weight: 60 }, { id: 'demon', weight: 40 }] },
];

export function huntById(id) {
  return HUNTS.find((h) => h.id === id) ?? null;
}

defineTuningLeaves({
  id: 'hunts',
  title: 'Hunts: criaturas por sala',
  items: HUNTS.map((h) => ({
    key: `${h.id}.maxPerRoom`, field: { label: `${h.name}: máximo de criaturas por sala (0 = sem limite)`, unit: '', min: 0, max: 100, step: 1 },
    get: () => h.maxPerRoom ?? 0, set: (x) => { h.maxPerRoom = x; },
  })),
});
