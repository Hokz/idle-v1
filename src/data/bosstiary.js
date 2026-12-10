// Bosstiary (C8) [WIKI Bosstiary_Categories]: kills to open each of the three
// stages and the boss points each stage gives, by category.
export const BOSSTIARY_CATEGORIES = {
  bane: { stages: [25, 100, 300], points: [5, 15, 30] }, // 50 in total
  archfoe: { stages: [5, 20, 60], points: [10, 30, 60] }, // 100 in total
  nemesis: { stages: [1, 3, 5], points: [10, 30, 60] }, // 100 in total
};
export const CATEGORY_NAMES = { bane: 'Bane', archfoe: 'Archfoe', nemesis: 'Nemesis' };

export const BOOSTED_BOSS_LOOT_BONUS = 250; // [CANARY config.lua.dist boostedBossLootBonus] +250% loot
export const BOOSTED_BOSS_KILL_BONUS = 3; // [CANARY config.lua.dist boostedBossKillBonus] the kill counts 3 times
export const COMPLETE_BOSS_BONUS = 25; // [CANARY player_functions.cpp getBossBonus: +25 when the boss is at stage 3]
