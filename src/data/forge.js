// Forge (M10): every number of the forge lives here; src/engine/forge.js only
// reads it. A value that is still PENDENTE is `null`: the rule that needs it
// stays off until the number is filled in (tests/forge.test.mjs lists them).
//
// Screen names: the spec's original names (user, 2026-12-09).

export const NAMES = {
  forge: 'Exaltation Forge',
  dust: 'Dust',
  sliver: 'Sliver',
  core: 'Exalted Core',
  influenced: 'Influenced',
  fiendish: 'Fiendish',
};

// --- Items ---------------------------------------------------------------------
// Each equipment has a class (1 to 4, in items.js) and a tier per instance,
// starting at 0. Highest tier by class:
export const MAX_TIER = { 1: 1, 2: 2, 3: 3, 4: 10 };
// Class of an item by its level tier in items.js (level 8, 15, 30, 60, 90, 130).
export const CLASS_BY_ITEM_TIER = [1, 1, 2, 3, 4, 4];

// --- Resources -----------------------------------------------------------------
// Dust is bound to the character. The limit starts at DUST_LIMIT_START and can
// be raised one by one up to DUST_LIMIT_MAX; each +1 costs (current limit - 75) dust.
export const DUST_LIMIT_START = 100;
export const DUST_LIMIT_MAX = 325;
export const DUST_LIMIT_COST_OFFSET = 75;
export const dustLimitRaiseCost = (limit) => limit - DUST_LIMIT_COST_OFFSET;

// Conversions at the forge
export const DUST_TO_SLIVERS = { dust: 60, slivers: 3 };
export const SLIVERS_TO_CORE = { slivers: 50, cores: 1 };

// Sliver and core are items (items.js). The spec makes them tradable between
// players; the game has no market, so they are plain bag items for now
// (dependency blocked, see BACKLOG.md). They take no bag slot and the shop
// does not buy them (value 0).
export const SLIVER_ID = 'forge_sliver';
export const CORE_ID = 'exalted_core';

// --- Creatures (M10.2) ---------------------------------------------------------
// Influenced: rolled when a creature is born (a room fills up), 1 to 5 stacks,
// until it dies. Fiendish: an existing normal creature turns fiendish; at most
// FIENDISH_MAX alive in the world. The world is every hunt (decided 2026-12-09):
// the engine keeps "virtual" fiendish marks on a hunt and room; when the
// character is in that room, one of its normal creatures is the fiendish.

// Chance of a creature being born influenced (user, 2026-12-09).
export const INFLUENCED_CHANCE = 0.15;
// PENDENTE: weights of 1, 2, 3, 4 and 5 stacks, e.g. [w1, w2, w3, w4, w5].
export const INFLUENCED_STACK_WEIGHTS = null;

export const FIENDISH_MAX = 4;
export const FIENDISH_LIFETIME_MS = 60 * 60 * 1000; // not killed in 1 h: back to normal, another one elsewhere
export const FIENDISH_RESPAWN_MAX_MS = 4.5 * 60 * 1000; // after a kill, another one within 4 min 30 s
// PENDENTE: how the wait inside 0..FIENDISH_RESPAWN_MAX_MS is drawn. A function
// (rand01) -> ms, e.g. uniform or always the maximum. While null, no fiendish appears.
export const FIENDISH_RESPAWN = null;
export const FIENDISH_STACKS = 15; // a fiendish counts as 15 stacks

// Strength and reward by stacks (spec table). hp/dmg/xp are bonuses on top of
// the creature's values (+50% = 0.5).
export const STACKS = {
  1: { hp: 0.5, dmg: 0.35, xp: 0.1 },
  2: { hp: 0.65, dmg: 0.45, xp: 0.2 },
  3: { hp: 0.8, dmg: 0.55, xp: 0.3 },
  4: { hp: 0.95, dmg: 0.65, xp: 0.4 },
  5: { hp: 1.1, dmg: 0.75, xp: 0.5 },
  fiendish: { hp: 2.6, dmg: 1.75, xp: 1.5 },
};
// Dust per kill (user, 2026-12-09, replaces the spec's 1-3 ... 15-45): 3 to 20;
// a lower level (fewer stacks) drops less and less often, a higher one more and
// more often. chance = chance of dropping any dust; then an amount in [min, max],
// every value equally likely (proposed to the user, adjustable here).
export const DUST_DROP = {
  1: { chance: 0.4, min: 3, max: 5 },
  2: { chance: 0.5, min: 3, max: 8 },
  3: { chance: 0.6, min: 4, max: 11 },
  4: { chance: 0.7, min: 5, max: 14 },
  5: { chance: 0.8, min: 6, max: 17 },
  fiendish: { chance: 1, min: 10, max: 20 },
};
export const DUST_ROLL = (rand01, min, max) => min + Math.floor(rand01 * (max - min + 1));

// Only fiendish drop slivers: 3 to 7 with no bonus, by the creature's difficulty.
export const SLIVER_MIN = 3;
export const SLIVER_MAX = 7;
// PENDENTE: formula. A function (monster, rand01) -> int in [SLIVER_MIN, SLIVER_MAX].
// While null, no slivers drop.
export const SLIVER_DROP = null;
// PENDENTE: how a loot bonus raises slivers. A function (slivers, bonus) -> int.
// Loot bonuses never touch dust. The game has no loot bonus yet.
export const SLIVER_LOOT_BONUS = null;

// Dust needs an active Premium. The game has no Premium yet (dependency blocked):
// characters are free. FREE_DUST_TEST lets free characters get dust so the forge
// can be tested (user, 2026-12-09); turn it off when Premium exists.
export const DUST_NEEDS_PREMIUM = true;
export const FREE_DUST_TEST = true;

// Eligibility: only common creatures with loot. Never raid, boss room, arena or
// the starting area. Bosses and mini bosses are never eligible; these hunts are
// the starting area (decided 2026-12-09).
export const STARTING_AREA_HUNTS = ['rats'];
