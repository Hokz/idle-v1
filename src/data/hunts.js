// Hunts: minimum level and the spawn weight of each monster.
export const HUNTS = [
  { id: 'rats', name: 'Rats', minLevel: 1, monsters: [{ id: 'rat', weight: 60 }, { id: 'cave_rat', weight: 40 }] },
  { id: 'rotworms', name: 'Rotworms', minLevel: 15, monsters: [{ id: 'rotworm', weight: 65 }, { id: 'carrion_worm', weight: 35 }] },
  { id: 'cyclops', name: 'Cyclops', minLevel: 30, monsters: [{ id: 'cyclops', weight: 60 }, { id: 'cyclops_drone', weight: 40 }] },
  { id: 'dragons', name: 'Dragons', minLevel: 60, monsters: [{ id: 'dragon_hatchling', weight: 40 }, { id: 'dragon', weight: 45 }, { id: 'dragon_lord', weight: 15 }] },
  { id: 'spiders', name: 'Spiders', minLevel: 90, monsters: [{ id: 'poison_spider', weight: 50 }, { id: 'giant_spider', weight: 50 }] },
  { id: 'demons', name: 'Demons', minLevel: 130, monsters: [{ id: 'fire_imp', weight: 60 }, { id: 'demon', weight: 40 }] },
];

export function huntById(id) {
  return HUNTS.find((h) => h.id === id) ?? null;
}
