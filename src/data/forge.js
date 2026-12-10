// Forge (M10): every number of the forge lives here; src/engine/forge.js only
// reads it. A value that is still PENDENTE is `null`: the rule that needs it
// stays off until the number is filled in (tests/forge.test.mjs lists them).
//
// Screen names: the spec's original names (user, 2026-12-09).

import { defineTuningLeaves, leaves } from './tuning.js';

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
export let DUST_LIMIT_START = 100;
export let DUST_LIMIT_MAX = 4600;
export let DUST_LIMIT_STEP = 20;
export let DUST_LIMIT_FIRST_COST = 25;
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
export let INFLUENCED_CHANCE = 0.15;
export const INFLUENCED_STACK_WEIGHTS = [1, 1, 1, 1, 1];

// Chance per room of a normal creature turning fiendish, and at most one per room.
export let FIENDISH_ROOM_CHANCE = 0.05;
export let FIENDISH_PER_ROOM = 1;
export let FIENDISH_STACKS = 15; // a fiendish counts as 15 stacks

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
export let DUST_MIN = 3;
export let DUST_MAX = 20;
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
export let SLIVER_MIN = 3;
export let SLIVER_MAX = 7;
// Slivers by the hunt of the fiendish (user, 2026-12-09), every value equally
// likely. Rats and Rotworms were not in the proposal: they get the lowest, 3.
// A hunt missing here (a new one) drops SLIVER_MIN.
export const SLIVERS_BY_HUNT = { rats: [3, 3], snakes: [3, 3], wolves: [3, 3], wasps: [3, 3], trolls: [3, 3], spider_cave: [3, 3], skeletons: [3, 3], orcs: [3, 3], minotaurs: [3, 3], rotworms: [3, 3], cyclops: [3, 4], dragons: [3, 5], spiders: [4, 6], demons: [5, 7] };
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
export let FUSION_DUST = 100;
export let FUSION_SUCCESS = 0.5;
export let FUSION_SUCCESS_WITH_CORE = 0.65; // 1 core in the success box
export let FUSION_PROTECTION = 0.5; // 1 core in the protection box: chance that a failure loses nothing
// Gold per attempt by class and by the tier the items have now (0 = 0 -> 1).
export const FUSION_GOLD = {
  1: [25 * k],
  2: [750 * k, 5 * kk],
  3: [4 * kk, 10 * kk, 20 * kk],
  4: [8 * kk, 20 * kk, 40 * kk, 65 * kk, 100 * kk, 250 * kk, 750 * kk, 2.5 * kkk, 8 * kkk, 15 * kkk],
};
// Fusion bonuses. Source: Canary (opentibiabr), src/utils/tools.cpp (user, 2026-12-09).
// One roll per attempt over the sum of the chances, in this order, so at most one
// bonus. Only a successful fusion gets a bonus; a failure gets none.
// Convergence Fusion never rolls.
export let FUSION_BONUS_DUST_KEPT = 0.16;      // the dust is not consumed
export let FUSION_BONUS_CORES_KEPT = 0.05;     // the cores are not consumed (only if a core was used)
export let FUSION_BONUS_SECOND_SAME = 0.04;    // the second item is kept, same tier
export let FUSION_BONUS_GOLD_KEPT = 0.0025;    // the gold is not consumed
export let FUSION_BONUS_SECOND_LOWER = 0.0025; // the second item is kept, one tier lower (tier 0 stays 0)
export let FUSION_BONUS_SECOND_HIGHER = 0.0025; // the second item is kept, one tier higher
export let FUSION_BONUS_TWO_TIERS = 0.0025;    // the item goes up 2 tiers instead of 1 (if over the class maximum: 1)
// Not in Canary: 0 until the user decides.
export let FUSION_BONUS_DUST_FILLED = 0;       // the dust is filled up to the limit
// Tiers the second item loses / gains in the "lower" / "higher" bonuses.
export let FUSION_SECOND_LOWER_BY = 1;
export let FUSION_SECOND_HIGHER_BY = 1;

// Transfer: source tier 2 or more, target tier 0, same class, any item type. Never fails: the
// target gets (source tier - 1) and the source is destroyed.
export let TRANSFER_MIN_TIER = 2;
export let TRANSFER_DUST = 100;
// Exalted Cores by the tier the target gets (user, confirmed 2026-12-09):
// 2->1: 1 | 3->2: 2 | 4->3: 5 | 5->4: 10 | 6->5: 15 | 7->6: 25 | 8->7: 35 | 9->8: 50 | 10->9: 60.
export const TRANSFER_CORES = { 1: 1, 2: 2, 3: 5, 4: 10, 5: 15, 6: 25, 7: 35, 8: 50, 9: 60 };
// Gold by class and by the source tier (2 = 2 -> 1).
export const TRANSFER_GOLD = {
  2: { 2: 5 * kk },
  3: { 2: 10 * kk, 3: 20 * kk },
  4: { 2: 20 * kk, 3: 40 * kk, 4: 65 * kk, 5: 100 * kk, 6: 250 * kk, 7: 750 * kk, 8: 2.5 * kkk, 9: 8 * kkk, 10: 15 * kkk },
};
// Free bag slots needed before forging, so the result never falls on the floor
// (fusion: the result and a bonus item; transfer: the target's new tier).
export let FUSION_FREE_SLOTS = 2;
export let TRANSFER_FREE_SLOTS = 1;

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
// Amplification (boots) never triggers on its own: it multiplies the four chances
// above, final chance = chance * (1 + this).
export const AMPLIFICATION = [0, 0.025, 0.054, 0.091, 0.136, 0.189, 0.25, 0.319, 0.396, 0.481, 0.574];
// Onslaught: a fatal hit with 60% extra damage, independent of a critical hit (the
// same hit can be both). Ruse: dodges the whole attack of any creature.
export let ONSLAUGHT_BONUS = 0.6;
// Momentum and Transcendence are checked every 2 s of combat.
export let TIER_CHECK_MS = 2000;
// Transcendence: checked only if the character attacked in those 2 s. It gives the
// Avatar stage 3 bonuses for 7 s: 15% less damage taken and every attack a critical
// hit with 15% extra damage; it cannot trigger while the avatar is on.
// On since M12 (spells): the avatar bonuses apply to attacks and spells
// (0 = off, 1 = on, editable in Ajustes).
export let TRANSCENDENCE_EFFECT_ON = 1;
export let TRANSCENDENCE_MS = 7000;
export let TRANSCENDENCE_DAMAGE_REDUCTION = 0.15;
export let TRANSCENDENCE_CRITICAL_BONUS = 0.15;
// Momentum (helmet): on a trigger, takes 2 s off the cooldown of every spell and of
// the secondary groups (not the primary groups attack and healing); M12, see
// src/engine/spells.js momentum(). Source: Canary Player::triggerMomentum.
export let MOMENTUM_COOLDOWN_MS = 2000;

// --- Convergence (M10.5) -----------------------------------------------------------
// Class 4 only (Tibia global, Update 13.30; source: tibia.gg Exaltation Forge guide).
// Convergence Fusion: two DIFFERENT items of the same slot and tier; the chosen
// item goes up one tier and the other is consumed. Never fails, no bonus.
// Convergence Transfer: a tier moves to a tier 0 item (any slot) without losing
// a tier; the source is destroyed. Gold and cores by the tier the item gets.
export let CONVERGENCE_CLASS = 4;
export let CONVERGENCE_FUSION_DUST = 130;
export let CONVERGENCE_TRANSFER_DUST = 160;
export const CONVERGENCE_FUSION_GOLD = { 1: 55 * kk, 2: 110 * kk, 3: 170 * kk, 4: 300 * kk, 5: 875 * kk, 6: 2.35 * kkk, 7: 6.95 * kkk, 8: 21.25 * kkk, 9: 50 * kkk, 10: 125 * kkk };
export const CONVERGENCE_TRANSFER_GOLD = { 1: 65 * kk, 2: 165 * kk, 3: 375 * kk, 4: 800 * kk, 5: 2 * kkk, 6: 5.25 * kkk, 7: 14.5 * kkk, 8: 42.5 * kkk, 9: 100 * kkk, 10: 300 * kkk };
export const CONVERGENCE_TRANSFER_CORES = { 1: 1, 2: 2, 3: 5, 4: 10, 5: 15, 6: 25, 7: 35, 8: 50, 9: 60, 10: 85 };

// --- Exaltation Overload event (M10.5) ------------------------------------------------
// Tibia global (source: Exaltation Overload news, March 2026): every player gets
// Onslaught +4% and Transcendence +1% on top of their gear; the peak number of
// fiendish is doubled (here: FIENDISH_PER_ROOM x2, since fiendish are rolled per
// room); influenced appear twice as often; XP per stack goes from 10% to 50%.
// In the global it runs on announced dates between server saves; the game has no
// event calendar yet, so it is a switch (0 = off, 1 = on, editable in Ajustes).
export let EXALTATION_OVERLOAD_ACTIVE = 0;
export const OVERLOAD = {
  onslaught: 0.04,
  transcendence: 0.01,
  fiendishPerRoomFactor: 2,
  influencedChanceFactor: 2,
  xpPerStack: 0.5, // normal: 0.1 per stack (the XP column of STACKS; a fiendish counts as 15)
};

// --- Editable numbers (M11) -------------------------------------------------
// Shown on the "Ajustes" screen (src/data/tuning.js); the values above are the
// defaults. Scalars are `let` so the screen can change them; tables are changed in place.
const GOLD = { unit: '', min: 0, max: 1e12, step: 1000 };
const STACK_NAME = (lv) => (lv === 'fiendish' ? 'Fiendish' : `${lv} stack(s)`);
defineTuningLeaves({
  id: 'forja-criaturas',
  title: 'Forja: Influenced e Fiendish',
  items: [
    { key: 'INFLUENCED_CHANCE', field: { label: 'Chance de nascer Influenced', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => INFLUENCED_CHANCE, set: (x) => { INFLUENCED_CHANCE = x; } },
    { key: 'FIENDISH_ROOM_CHANCE', field: { label: 'Chance de Fiendish por sala', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => FIENDISH_ROOM_CHANCE, set: (x) => { FIENDISH_ROOM_CHANCE = x; } },
    { key: 'FIENDISH_PER_ROOM', field: { label: 'Fiendish por sala, no máximo', unit: '', min: 0, max: 50, step: 1 }, get: () => FIENDISH_PER_ROOM, set: (x) => { FIENDISH_PER_ROOM = x; } },
    { key: 'FIENDISH_STACKS', field: { label: 'Stacks de um Fiendish', unit: '', min: 1, max: 50, step: 1 }, get: () => FIENDISH_STACKS, set: (x) => { FIENDISH_STACKS = x; } },
    { key: 'DUST_MIN', field: { label: 'Dust por kill: mínimo', unit: '', min: 0, max: 1000, step: 1 }, get: () => DUST_MIN, set: (x) => { DUST_MIN = x; } },
    { key: 'DUST_MAX', field: { label: 'Dust por kill: máximo', unit: '', min: 0, max: 1000, step: 1 }, get: () => DUST_MAX, set: (x) => { DUST_MAX = x; } },
    { key: 'SLIVER_MIN', field: { label: 'Slivers: mínimo', unit: '', min: 0, max: 1000, step: 1 }, get: () => SLIVER_MIN, set: (x) => { SLIVER_MIN = x; } },
    { key: 'SLIVER_MAX', field: { label: 'Slivers: máximo', unit: '', min: 0, max: 1000, step: 1 }, get: () => SLIVER_MAX, set: (x) => { SLIVER_MAX = x; } },
    ...leaves('STACKS', STACKS, ([lv, k]) => ({ label: `${STACK_NAME(lv)}: ${{ hp: 'vida', dmg: 'dano', xp: 'XP' }[k]} a mais`, unit: '%', min: 0, max: 20, step: 0.05 })),
    ...leaves('DUST_DROP', DUST_DROP, ([lv, k]) => (k === 'chance'
      ? { label: `${STACK_NAME(lv)}: chance de dust`, unit: '%', min: 0, max: 1, step: 0.05 }
      : { label: `${STACK_NAME(lv)}: viés da quantidade de dust`, unit: '', min: 0.01, max: 20, step: 0.1 })),
    ...leaves('SLIVERS_BY_HUNT', SLIVERS_BY_HUNT, ([hunt, i]) => ({ label: `Slivers em ${hunt}: ${i === '0' ? 'mínimo' : 'máximo'}`, unit: '', min: 0, max: 1000, step: 1 })),
  ],
});
defineTuningLeaves({
  id: 'forja-recursos',
  title: 'Forja: dust, slivers e cores',
  items: [
    { key: 'DUST_LIMIT_START', field: { label: 'Limite de dust inicial', unit: '', min: 0, max: 100000, step: 1 }, get: () => DUST_LIMIT_START, set: (x) => { DUST_LIMIT_START = x; } },
    { key: 'DUST_LIMIT_MAX', field: { label: 'Limite de dust máximo', unit: '', min: 0, max: 100000, step: 1 }, get: () => DUST_LIMIT_MAX, set: (x) => { DUST_LIMIT_MAX = x; } },
    { key: 'DUST_LIMIT_STEP', field: { label: 'Aumento do limite por compra', unit: '', min: 1, max: 10000, step: 1 }, get: () => DUST_LIMIT_STEP, set: (x) => { DUST_LIMIT_STEP = x; } },
    { key: 'DUST_LIMIT_FIRST_COST', field: { label: 'Custo do primeiro aumento', unit: '', min: 0, max: 100000, step: 1 }, get: () => DUST_LIMIT_FIRST_COST, set: (x) => { DUST_LIMIT_FIRST_COST = x; } },
    ...leaves('DUST_TO_SLIVERS', DUST_TO_SLIVERS, ([k]) => ({ label: k === 'dust' ? 'Dust para converter em slivers' : 'Slivers recebidos', unit: '', min: 1, max: 100000, step: 1 })),
    ...leaves('SLIVERS_TO_CORE', SLIVERS_TO_CORE, ([k]) => ({ label: k === 'slivers' ? 'Slivers para um core' : 'Cores recebidos', unit: '', min: 1, max: 100000, step: 1 })),
  ],
});
defineTuningLeaves({
  id: 'forja-fusao',
  title: 'Forja: fusão e transferência',
  items: [
    { key: 'FUSION_DUST', field: { label: 'Dust por fusão', unit: '', min: 0, max: 100000, step: 1 }, get: () => FUSION_DUST, set: (x) => { FUSION_DUST = x; } },
    { key: 'FUSION_SUCCESS', field: { label: 'Chance de sucesso', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => FUSION_SUCCESS, set: (x) => { FUSION_SUCCESS = x; } },
    { key: 'FUSION_SUCCESS_WITH_CORE', field: { label: 'Chance de sucesso com core', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => FUSION_SUCCESS_WITH_CORE, set: (x) => { FUSION_SUCCESS_WITH_CORE = x; } },
    { key: 'FUSION_PROTECTION', field: { label: 'Proteção do core na falha', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => FUSION_PROTECTION, set: (x) => { FUSION_PROTECTION = x; } },
    { key: 'TRANSFER_MIN_TIER', field: { label: 'Tier mínimo para transferir', unit: '', min: 0, max: 10, step: 1 }, get: () => TRANSFER_MIN_TIER, set: (x) => { TRANSFER_MIN_TIER = x; } },
    { key: 'TRANSFER_DUST', field: { label: 'Dust por transferência', unit: '', min: 0, max: 100000, step: 1 }, get: () => TRANSFER_DUST, set: (x) => { TRANSFER_DUST = x; } },
    { key: 'FUSION_FREE_SLOTS', field: { label: 'Espaços livres para fundir', unit: '', min: 0, max: 40, step: 1 }, get: () => FUSION_FREE_SLOTS, set: (x) => { FUSION_FREE_SLOTS = x; } },
    { key: 'TRANSFER_FREE_SLOTS', field: { label: 'Espaços livres para transferir', unit: '', min: 0, max: 40, step: 1 }, get: () => TRANSFER_FREE_SLOTS, set: (x) => { TRANSFER_FREE_SLOTS = x; } },
    ...[['FUSION_BONUS_DUST_KEPT', 'dust não consumido', () => FUSION_BONUS_DUST_KEPT, (x) => { FUSION_BONUS_DUST_KEPT = x; }],
      ['FUSION_BONUS_CORES_KEPT', 'cores não consumidos', () => FUSION_BONUS_CORES_KEPT, (x) => { FUSION_BONUS_CORES_KEPT = x; }],
      ['FUSION_BONUS_GOLD_KEPT', 'gold não consumido', () => FUSION_BONUS_GOLD_KEPT, (x) => { FUSION_BONUS_GOLD_KEPT = x; }],
      ['FUSION_BONUS_DUST_FILLED', 'dust enchido até o limite', () => FUSION_BONUS_DUST_FILLED, (x) => { FUSION_BONUS_DUST_FILLED = x; }],
      ['FUSION_BONUS_SECOND_SAME', 'segundo item mantido, mesmo tier', () => FUSION_BONUS_SECOND_SAME, (x) => { FUSION_BONUS_SECOND_SAME = x; }],
      ['FUSION_BONUS_SECOND_LOWER', 'segundo item mantido, tier menor', () => FUSION_BONUS_SECOND_LOWER, (x) => { FUSION_BONUS_SECOND_LOWER = x; }],
      ['FUSION_BONUS_SECOND_HIGHER', 'segundo item mantido, tier maior', () => FUSION_BONUS_SECOND_HIGHER, (x) => { FUSION_BONUS_SECOND_HIGHER = x; }],
      ['FUSION_BONUS_TWO_TIERS', '2 tiers em vez de 1', () => FUSION_BONUS_TWO_TIERS, (x) => { FUSION_BONUS_TWO_TIERS = x; }],
      ['FUSION_SECOND_LOWER_BY', 'tiers a menos no segundo item', () => FUSION_SECOND_LOWER_BY, (x) => { FUSION_SECOND_LOWER_BY = x; }, { unit: '', min: 0, max: 10, step: 1 }],
      ['FUSION_SECOND_HIGHER_BY', 'tiers a mais no segundo item', () => FUSION_SECOND_HIGHER_BY, (x) => { FUSION_SECOND_HIGHER_BY = x; }, { unit: '', min: 0, max: 10, step: 1 }],
    ].map(([key, name, get, set, f]) => ({ key, field: { label: `Bônus de fusão: ${name}`, unit: '%', min: 0, max: 1, step: 0.0001, ...f }, get, set })),
    ...leaves('FUSION_GOLD', FUSION_GOLD, ([cls, i]) => ({ ...GOLD, label: `Gold da fusão, classe ${cls}, tier ${i} para ${Number(i) + 1}` })),
    ...leaves('TRANSFER_CORES', TRANSFER_CORES, ([tier]) => ({ label: `Cores da transferência para tier ${tier}`, unit: '', min: 0, max: 10000, step: 1 })),
    ...leaves('TRANSFER_GOLD', TRANSFER_GOLD, ([cls, tier]) => ({ ...GOLD, label: `Gold da transferência, classe ${cls}, tier ${tier}` })),
  ],
});
defineTuningLeaves({
  id: 'forja-efeitos',
  title: 'Forja: efeitos de tier',
  items: [
    ...leaves('TIER_EFFECT_CHANCE', TIER_EFFECT_CHANCE, ([fx, t]) => ({ label: `${fx}: chance no tier ${t}`, unit: '%', min: 0, max: 1, step: 0.0001 })),
    ...leaves('AMPLIFICATION', AMPLIFICATION, ([t]) => ({ label: `Amplification no tier ${t}`, unit: '%', min: 0, max: 5, step: 0.001 })),
    { key: 'ONSLAUGHT_BONUS', field: { label: 'Onslaught: dano a mais', unit: '%', min: 0, max: 10, step: 0.01 }, get: () => ONSLAUGHT_BONUS, set: (x) => { ONSLAUGHT_BONUS = x; } },
    { key: 'TIER_CHECK_MS', field: { label: 'Momentum e Transcendence: checagem a cada (ms)', unit: '', min: 100, max: 60000, step: 100 }, get: () => TIER_CHECK_MS, set: (x) => { TIER_CHECK_MS = x; } },
    { key: 'TRANSCENDENCE_EFFECT_ON', field: { label: 'Transcendence ligado (1 = sim, 0 = não)', unit: '', min: 0, max: 1, step: 1 }, get: () => TRANSCENDENCE_EFFECT_ON, set: (x) => { TRANSCENDENCE_EFFECT_ON = x; } },
    { key: 'TRANSCENDENCE_MS', field: { label: 'Transcendence: duração do Avatar (ms)', unit: '', min: 0, max: 600000, step: 100 }, get: () => TRANSCENDENCE_MS, set: (x) => { TRANSCENDENCE_MS = x; } },
    { key: 'TRANSCENDENCE_DAMAGE_REDUCTION', field: { label: 'Avatar: dano recebido a menos', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => TRANSCENDENCE_DAMAGE_REDUCTION, set: (x) => { TRANSCENDENCE_DAMAGE_REDUCTION = x; } },
    { key: 'TRANSCENDENCE_CRITICAL_BONUS', field: { label: 'Avatar: dano a mais', unit: '%', min: 0, max: 10, step: 0.01 }, get: () => TRANSCENDENCE_CRITICAL_BONUS, set: (x) => { TRANSCENDENCE_CRITICAL_BONUS = x; } },
    { key: 'MOMENTUM_COOLDOWN_MS', field: { label: 'Momentum: cooldown a menos (ms)', unit: '', min: 0, max: 60000, step: 100 }, get: () => MOMENTUM_COOLDOWN_MS, set: (x) => { MOMENTUM_COOLDOWN_MS = x; } },
  ],
});
defineTuningLeaves({
  id: 'forja-convergencia',
  title: 'Forja: Convergence e Exaltation Overload',
  items: [
    { key: 'CONVERGENCE_CLASS', field: { label: 'Classe da Convergence', unit: '', min: 1, max: 4, step: 1 }, get: () => CONVERGENCE_CLASS, set: (x) => { CONVERGENCE_CLASS = x; } },
    { key: 'CONVERGENCE_FUSION_DUST', field: { label: 'Dust da Convergence Fusion', unit: '', min: 0, max: 100000, step: 1 }, get: () => CONVERGENCE_FUSION_DUST, set: (x) => { CONVERGENCE_FUSION_DUST = x; } },
    { key: 'CONVERGENCE_TRANSFER_DUST', field: { label: 'Dust da Convergence Transfer', unit: '', min: 0, max: 100000, step: 1 }, get: () => CONVERGENCE_TRANSFER_DUST, set: (x) => { CONVERGENCE_TRANSFER_DUST = x; } },
    ...leaves('CONVERGENCE_FUSION_GOLD', CONVERGENCE_FUSION_GOLD, ([t]) => ({ ...GOLD, label: `Gold da Convergence Fusion para tier ${t}` })),
    ...leaves('CONVERGENCE_TRANSFER_GOLD', CONVERGENCE_TRANSFER_GOLD, ([t]) => ({ ...GOLD, label: `Gold da Convergence Transfer para tier ${t}` })),
    ...leaves('CONVERGENCE_TRANSFER_CORES', CONVERGENCE_TRANSFER_CORES, ([t]) => ({ label: `Cores da Convergence Transfer para tier ${t}`, unit: '', min: 0, max: 10000, step: 1 })),
    { key: 'EXALTATION_OVERLOAD_ACTIVE', field: { label: 'Exaltation Overload ligado (1 = sim, 0 = não)', unit: '', min: 0, max: 1, step: 1 }, get: () => EXALTATION_OVERLOAD_ACTIVE, set: (x) => { EXALTATION_OVERLOAD_ACTIVE = x; } },
    { key: 'OVERLOAD.onslaught', field: { label: 'Overload: Onslaught a mais', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => OVERLOAD.onslaught, set: (x) => { OVERLOAD.onslaught = x; } },
    { key: 'OVERLOAD.transcendence', field: { label: 'Overload: Transcendence a mais', unit: '%', min: 0, max: 1, step: 0.01 }, get: () => OVERLOAD.transcendence, set: (x) => { OVERLOAD.transcendence = x; } },
    { key: 'OVERLOAD.fiendishPerRoomFactor', field: { label: 'Overload: Fiendish por sala, multiplicador', unit: '', min: 0, max: 50, step: 1 }, get: () => OVERLOAD.fiendishPerRoomFactor, set: (x) => { OVERLOAD.fiendishPerRoomFactor = x; } },
    { key: 'OVERLOAD.influencedChanceFactor', field: { label: 'Overload: chance de Influenced, multiplicador', unit: '', min: 0, max: 50, step: 0.1 }, get: () => OVERLOAD.influencedChanceFactor, set: (x) => { OVERLOAD.influencedChanceFactor = x; } },
    { key: 'OVERLOAD.xpPerStack', field: { label: 'Overload: XP a mais por stack', unit: '%', min: 0, max: 10, step: 0.05 }, get: () => OVERLOAD.xpPerStack, set: (x) => { OVERLOAD.xpPerStack = x; } },
  ],
});
