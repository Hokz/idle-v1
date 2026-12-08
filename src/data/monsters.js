// Monsters. `tibia` keeps the reference values the balance started from;
// hp / xp / maxHit / armor are the game values (tuned with tools/simulate.mjs).
// xp is the base value: the player gets xp * XP_RATE. Spiders get more XP than in
// Tibia so that each hunt gives more XP/h than the one below it.
export const MONSTERS = {
  rat: { id: 'rat', name: 'Rat', assetKey: 'creature.rat', hp: 21, xp: 5, maxHit: 12, armor: 1, tibia: { hp: 20, xp: 5 } },
  cave_rat: { id: 'cave_rat', name: 'Cave Rat', assetKey: 'creature.cave_rat', hp: 26, xp: 10, maxHit: 14, armor: 1, tibia: { hp: 30, xp: 10 } },
  rotworm: { id: 'rotworm', name: 'Rotworm', assetKey: 'creature.rotworm', hp: 74, xp: 40, maxHit: 15, armor: 2, tibia: { hp: 65, xp: 40 } },
  carrion_worm: { id: 'carrion_worm', name: 'Carrion Worm', assetKey: 'creature.carrion_worm', hp: 110, xp: 70, maxHit: 16, armor: 3, tibia: { hp: 145, xp: 70 } },
  cyclops: { id: 'cyclops', name: 'Cyclops', assetKey: 'creature.cyclops', hp: 377, xp: 150, maxHit: 20, armor: 12, tibia: { hp: 260, xp: 150 } },
  cyclops_drone: { id: 'cyclops_drone', name: 'Cyclops Drone', assetKey: 'creature.cyclops_drone', hp: 421, xp: 200, maxHit: 21, armor: 13, tibia: { hp: 325, xp: 200 } },
  dragon_hatchling: { id: 'dragon_hatchling', name: 'Dragon Hatchling', assetKey: 'creature.dragon_hatchling', hp: 1265, xp: 185, maxHit: 34, armor: 34, tibia: { hp: 380, xp: 185 } },
  dragon: { id: 'dragon', name: 'Dragon', assetKey: 'creature.dragon', hp: 2053, xp: 700, maxHit: 45, armor: 68, tibia: { hp: 1000, xp: 700 } },
  dragon_lord: { id: 'dragon_lord', name: 'Dragon Lord', assetKey: 'creature.dragon_lord', hp: 2829, xp: 2100, maxHit: 56, armor: 102, tibia: { hp: 1900, xp: 2100 } },
  poison_spider: { id: 'poison_spider', name: 'Poison Spider', assetKey: 'creature.poison_spider', hp: 3886, xp: 1200, maxHit: 67, armor: 105, tibia: { hp: 26, xp: 22 } },
  giant_spider: { id: 'giant_spider', name: 'Giant Spider', assetKey: 'creature.giant_spider', hp: 6144, xp: 3000, maxHit: 89, armor: 210, tibia: { hp: 1300, xp: 900 } },
  // "Fire imp" has no Tibia counterpart: the reference is the Diabolic Imp.
  fire_imp: { id: 'fire_imp', name: 'Fire Imp', assetKey: 'creature.fire_imp', hp: 8557, xp: 2900, maxHit: 115, armor: 313, tibia: { hp: 1950, xp: 2900, ref: 'Diabolic Imp' } },
  demon: { id: 'demon', name: 'Demon', assetKey: 'creature.demon', hp: 17547, xp: 6000, maxHit: 128, armor: 522, tibia: { hp: 8200, xp: 6000 } },
};
