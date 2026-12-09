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
// Dust is bound to the character; what passes the limit is lost. Tibia global
// today (user chose "global atual em tudo", 2026-12-09; source: tibia.gg
// Exaltation Forge guide, Summer Update 2026): the limit starts at 100 and goes
// up in stages of +20 to 4.600; the first stage costs 25 dust and each next one
// 1 more (all 225 stages: 30.825 dust).
export const DUST_LIMIT_START = 100;
export const DUST_LIMIT_MAX = 4600;
export const DUST_LIMIT_STEP = 20;
export const DUST_LIMIT_FIRST_COST = 25;
export const dustLimitRaiseCost = (limit) => DUST_LIMIT_FIRST_COST + (limit - DUST_LIMIT_START) / DUST_LIMIT_STEP;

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

// --- Fusion and transfer (M10.3) -----------------------------------------------
const k = 1000, kk = 1000000, kkk = 1000000000;

// Fusion: two identical items of the same tier, below the class maximum.
export const FUSION_DUST = 100;
export const FUSION_SUCCESS = 0.5;
export const FUSION_SUCCESS_WITH_CORE = 0.65; // 1 core in the success box
export const FUSION_PROTECTION = 0.5; // 1 core in the protection box: chance that a failure loses nothing
// Gold per attempt by class and by the tier the items have now (0 = 0 -> 1).
export const FUSION_GOLD = {
  1: [25 * k],
  2: [750 * k, 5 * kk],
  3: [4 * kk, 10 * kk, 20 * kk],
  4: [8 * kk, 20 * kk, 40 * kk, 65 * kk, 100 * kk, 250 * kk, 750 * kk, 2.5 * kkk, 8 * kkk, 15 * kkk],
};
// PENDENTE: chance of each success bonus. While null, a success has no bonus.
// Keys: dustKept, coresKept, goldKept, secondKept, secondLower, secondHigher.
export const FUSION_BONUS_CHANCE = null;
// PENDENTE: how many tiers below / above the fused tier the second item is kept
// with in the secondLower / secondHigher bonuses.
export const FUSION_SECOND_LOWER_BY = null;
export const FUSION_SECOND_HIGHER_BY = null;

// Transfer: source tier 2 or more, target tier 0, same class, any item type. Never fails: the
// target gets (source tier - 1) and the source is destroyed.
export const TRANSFER_MIN_TIER = 2;
export const TRANSFER_DUST = 100;
// Exalted Cores by the tier the target gets (global; source: tibia.gg guide —
// 2->1 .. 6->5 are listed for the transfer, 7->6 .. 10->9 come from the same
// cores-by-target-tier column of the convergence transfer table).
export const TRANSFER_CORES = { 1: 1, 2: 2, 3: 5, 4: 10, 5: 15, 6: 25, 7: 35, 8: 50, 9: 60 };
// Gold by class and by the source tier (2 = 2 -> 1).
export const TRANSFER_GOLD = {
  2: { 2: 5 * kk },
  3: { 2: 10 * kk, 3: 20 * kk },
  4: { 2: 20 * kk, 3: 40 * kk, 4: 65 * kk, 5: 100 * kk, 6: 250 * kk, 7: 750 * kk, 8: 2.5 * kkk, 9: 8 * kkk, 10: 15 * kkk },
};
// Free bag slots needed before forging, so the result never falls on the floor
// (fusion: the result and a bonus item; transfer: the target's new tier).
export const FUSION_FREE_SLOTS = 2;
export const TRANSFER_FREE_SLOTS = 1;

// --- Tier effects (M10.4) ----------------------------------------------------------
// Only the equipped item counts; the chance comes from its tier (index 1-10 below,
// index 0 = no tier). Tibia global today (user chose "global atual em tudo",
// 2026-12-09; source: tibia.gg Exaltation Forge guide, checked against
// TibiaWiki Onslaught / Transcendence / Amplification pages).
export const TIER_EFFECT_SLOT = { onslaught: 'weapon', ruse: 'armor', momentum: 'head', transcendence: 'legs', amplification: 'boots' };
export const TIER_EFFECT_CHANCE = {
  //               T0  T1      T2      T3      T4      T5      T6      T7      T8      T9      T10
  onslaught:     [0, 0.0050, 0.0105, 0.0170, 0.0245, 0.0330, 0.0425, 0.0530, 0.0645, 0.0770, 0.0905],
  ruse:          [0, 0.0050, 0.0103, 0.0162, 0.0228, 0.0300, 0.0378, 0.0462, 0.0552, 0.0648, 0.0751],
  momentum:      [0, 0.0200, 0.0405, 0.0620, 0.0845, 0.1080, 0.1325, 0.1580, 0.1845, 0.2120, 0.2405],
  transcendence: [0, 0.0013, 0.0027, 0.0044, 0.0064, 0.0086, 0.0111, 0.0138, 0.0168, 0.0200, 0.0235],
};
// Amplification (boots) multiplies the four chances above by (1 + this).
export const AMPLIFICATION = [0, 0.025, 0.054, 0.091, 0.136, 0.189, 0.25, 0.319, 0.396, 0.481, 0.574];
// Onslaught: a fatal hit with 60% extra damage.
export const ONSLAUGHT_BONUS = 0.6;
// Transcendence: the vocation's Avatar (stage 3) for 7 s: 15% less damage taken
// and every attack a critical hit with 15% extra damage. Checked on each attack;
// it cannot trigger while the avatar is on.
export const TRANSCENDENCE_MS = 7000;
export const TRANSCENDENCE_DAMAGE_REDUCTION = 0.15;
export const TRANSCENDENCE_CRITICAL_BONUS = 0.15;
// Momentum (helmet) lowers spell cooldowns by 2 s. The game has no spells yet
// (dependency blocked): the table is here, the effect does nothing.
export const MOMENTUM_COOLDOWN_MS = 2000;

// --- Convergence (M10.5) -----------------------------------------------------------
// Class 4 only (Tibia global, Update 13.30; source: tibia.gg Exaltation Forge guide).
// Convergence Fusion: two DIFFERENT items of the same slot and tier; the chosen
// item goes up one tier and the other is consumed. Never fails, no bonus.
// Convergence Transfer: a tier moves to a tier 0 item (any slot) without losing
// a tier; the source is destroyed. Gold and cores by the tier the item gets.
export const CONVERGENCE_CLASS = 4;
export const CONVERGENCE_FUSION_DUST = 130;
export const CONVERGENCE_TRANSFER_DUST = 160;
export const CONVERGENCE_FUSION_GOLD = { 1: 55 * kk, 2: 110 * kk, 3: 170 * kk, 4: 300 * kk, 5: 875 * kk, 6: 2.35 * kkk, 7: 6.95 * kkk, 8: 21.25 * kkk, 9: 50 * kkk, 10: 125 * kkk };
export const CONVERGENCE_TRANSFER_GOLD = { 1: 65 * kk, 2: 165 * kk, 3: 375 * kk, 4: 800 * kk, 5: 2 * kkk, 6: 5.25 * kkk, 7: 14.5 * kkk, 8: 42.5 * kkk, 9: 100 * kkk, 10: 300 * kkk };
export const CONVERGENCE_TRANSFER_CORES = { 1: 1, 2: 2, 3: 5, 4: 10, 5: 15, 6: 25, 7: 35, 8: 50, 9: 60, 10: 85 };

// --- Exaltation Overload event (M10.5) ------------------------------------------------
// Tibia global (source: Exaltation Overload news, March 2026): every player gets
// Onslaught +4% and Transcendence +1% on top of their gear; the peak number of
// fiendish is doubled (here: FIENDISH_PER_ROOM x2, since fiendish are rolled per
// room); influenced appear twice as often; XP per stack goes from 10% to 50%.
// In the global it runs on announced dates between server saves; the game has no
// event calendar yet, so it is a switch (off).
export const EXALTATION_OVERLOAD_ACTIVE = false;
export const OVERLOAD = {
  onslaught: 0.04,
  transcendence: 0.01,
  fiendishPerRoomFactor: 2,
  influencedChanceFactor: 2,
  xpPerStack: 0.5, // normal: 0.1 per stack (the XP column of STACKS; a fiendish counts as 15)
};
