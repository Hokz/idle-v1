// Forge (M10): every number of the forge lives here; src/engine/forge.js only
// reads it. A value that is still PENDENTE is `null`: the rule that needs it
// stays off until the number is filled in (tests/forge.test.mjs lists them).
//
// Screen names are the game's own (the ids in the code stay neutral).

export const NAMES = {
  forge: 'Forja Astral',
  dust: 'Pó de Forja',
  sliver: 'Lasca Rúnica',
  core: 'Núcleo Ardente',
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
