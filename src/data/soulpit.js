// Soulpit and Animus Mastery (C9): the published numbers.
//   waves, 10 minutes, final creature        [WIKI Soulpit]
//   wave pause, Enrage bands                 [CANARY data-otservbr-global/lib/others/soulpit.lua]
//   animus                                   [WIKI Animus_Mastery] [CANARY config.lua.dist animusMastery*]
// The unknown ones are in balance.js (Ajustes > Soulpit).

// Creatures per wave by stacks of Sinister Embrace [WIKI Soulpit]
export const SOULPIT_WAVES = [{ 1: 7 }, { 1: 4, 5: 3 }, { 1: 5, 15: 2 }, { 1: 3, 5: 3, 40: 1 }];
export const SOULPIT_BOSS_STACKS = 40; // [WIKI Soulpit] "40 stacks of health and damage"
export const SOULPIT_TIME_MS = 10 * 60 * 1000; // [WIKI Soulpit] 10 minutes for the whole challenge
export const SOULPIT_WAVE_DELAY_MS = 4000; // [CANARY soulpit.lua timeToSpawnMonsters] "brief countdown" [WIKI]
export const SOULPIT_BOSS_XP = 29; // [WIKI Soulpit] 2800% more XP than the creature (Canary uses 28x)
export const SOULPIT_WAVE_XP = 0; // [CANARY monster.cpp setSoulPitStack: skillLoss only on the 40-stack creature]
// One of three abilities [WIKI Soulpit]; Oppressor needs conditions the game lacks (BACKLOG):
// the boss draws among the two that work.
export const SOULPIT_ABILITIES = ['enrage', 'overpower'];
export const ABILITY_NAMES = { enrage: 'Enrage', overpower: 'Overpower', oppressor: 'Oppressor' };
// Enrage: damage taken by HP left [CANARY soulpit.lua enrageSoulPit.bounds]. Canary's last band
// (<= 20%) never matches (its test is reversed); here it applies as intended.
export const ENRAGE_BANDS = [{ above: 0.6, upTo: 0.8, taken: 0.9 }, { above: 0.4, upTo: 0.6, taken: 0.75 }, { above: 0.2, upTo: 0.4, taken: 0.6 }, { above: 0, upTo: 0.2, taken: 0.4 }];

// Animus Mastery [WIKI Animus_Mastery] [CANARY config.lua.dist]
export const ANIMUS_BASE = 0.02; // animusMasteryMonsterXpMultiplier 2.0 (%)
export const ANIMUS_STEP = 0.001; // animusMasteryMonstersXpMultiplier 0.1 (%)
export const ANIMUS_EVERY = 10; // animusMasteryMonstersToIncreaseXpMultiplier
export const ANIMUS_EXTRA_MAX = 0.02; // up to 4% in total (animusMasteryMaxMonsterXpMultiplier 4.0)

// Bestiary difficulty order for the Exalted Core [CANARY soulpit.lua monstersDifficulties]
export const DIFFICULTY_ORDER = ['Harmless', 'Trivial', 'Easy', 'Medium', 'Hard', 'Challenging'];
