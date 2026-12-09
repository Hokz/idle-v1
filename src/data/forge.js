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
// Rolled when a room fills up (user, 2026-12-09, replaces the spec's world limit
// of 4 fiendish, the 1 h expiry and the 4:30 respawn): each eligible creature may
// be born influenced; then a normal creature of the room may turn fiendish.
// Both stay that way until they die.

// Chance of a creature being born influenced, and the chance of each level
// (1 to 5 stacks, 20% each).
export const INFLUENCED_CHANCE = 0.15;
export const INFLUENCED_STACK_WEIGHTS = [1, 1, 1, 1, 1];

// Chance per room of a normal creature turning fiendish, and at most one per room.
export const FIENDISH_ROOM_CHANCE = 0.05;
export const FIENDISH_PER_ROOM = 1;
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
// Dust per kill (user, 2026-12-09, replaces the spec's 1-3 ... 15-45): always
// DUST_MIN to DUST_MAX, like a normal drop. A higher level drops more often and
// makes high amounts likelier: amount = DUST_MIN + floor(span * r^skew), r random
// in [0, 1); a big skew keeps r^skew near 0, so level 1 almost never gets 20.
export const DUST_MIN = 3;
export const DUST_MAX = 20;
export const DUST_DROP = {
  1: { chance: 0.4, skew: 4 },
  2: { chance: 0.5, skew: 3 },
  3: { chance: 0.6, skew: 2 },
  4: { chance: 0.7, skew: 1.5 },
  5: { chance: 0.8, skew: 1 },
  fiendish: { chance: 1, skew: 0.5 },
};
export const DUST_ROLL = (rand01, skew) => Math.min(DUST_MAX, DUST_MIN + Math.floor((DUST_MAX - DUST_MIN + 1) * rand01 ** skew));

// Only fiendish drop slivers: 3 to 7 with no bonus, by the creature's difficulty.
export const SLIVER_MIN = 3;
export const SLIVER_MAX = 7;
// Slivers by the hunt of the fiendish (user, 2026-12-09), every value equally
// likely. Rats and Rotworms were not in the proposal: they get the lowest, 3.
// A hunt missing here (a new one) drops SLIVER_MIN.
export const SLIVERS_BY_HUNT = { rats: [3, 3], rotworms: [3, 3], cyclops: [3, 4], dragons: [3, 5], spiders: [4, 6], demons: [5, 7] };
export const SLIVER_DROP = (huntId, rand01) => {
  const [min, max] = SLIVERS_BY_HUNT[huntId] ?? [SLIVER_MIN, SLIVER_MIN];
  return min + Math.floor(rand01 * (max - min + 1));
};
// PENDENTE: how a loot bonus raises slivers. A function (slivers, bonus) -> int.
// Loot bonuses never touch dust. The game has no loot bonus yet.
export const SLIVER_LOOT_BONUS = null;

// Dust needs an active Premium. The game has no Premium yet (dependency blocked):
// characters are free. FREE_DUST_TEST lets free characters get dust so the forge
// can be tested (user, 2026-12-09); turn it off when Premium exists.
export const DUST_NEEDS_PREMIUM = true;
export const FREE_DUST_TEST = true;

// Eligibility (user, 2026-12-09, replaces the spec's list): every creature the
// game has or will have, in any hunt, with or without loot. Bosses and mini
// bosses stay out. No hunt is excluded as a starting area.
export const STARTING_AREA_HUNTS = [];
