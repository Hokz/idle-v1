// Hotkey bar (M15). Twelve slots under the map, like an action bar of the Tibia
// client: each slot holds a spell or a potion. The player can press a slot (or
// its key) to use it, and the character also uses the slots on its own: in
// combat it goes through the bar from the first slot to the last and uses each
// one that is ready, so the order of the bar is the order of priority.
//
// Tibia global has action bars with spells and items on keys (F1..F12 were the
// classic hotkeys), each slot showing its cooldown. Tibia has no automatic use;
// the automatic use is the idle part of this game, with the limits below.
//
// When does the automatic use fire a slot (unchanged from M3/M12, in Ajustes):
//   healing spell  HP below SPELL_HEAL_BELOW (src/data/spells.js)
//   attack spell   a creature in its area, mana stays above SPELL_MANA_RESERVE
//   health potion  HP below the potion setting (Ajustes > potionHp)
//   mana potion    mana below the potion setting (Ajustes > potionMana)
// Healing spells, attack spells and potions have separate cooldowns, so one of
// each can go in the same moment; within each kind the first ready slot wins.

export const HOTBAR_SIZE = 12;
export const HOTBAR_KEYS = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12'];

// Bar the game fills on its own until the player edits it (and again on
// "restaurar padrão"): the healing spells (strongest first, at most this many),
// the best health and mana potions, then the attack spells (most damage first).
export const DEFAULT_HEALS = 3;
// Foods on the default bar (C3.1), eaten in this order when hungry: meat drops in
// most hunts, cheese in the first ones. The others go on the bar by hand.
export const DEFAULT_FOODS = ['meat', 'cheese'];

// --- Strategy per slot (M18) ---------------------------------------------------
// Each spell slot can carry its own conditions, edited on the bar:
//   minCreatures  attack spells: cast only if the area reaches at least this many
//                 creatures (1 = any creature)
//   target        attack spells aimed at a creature (strikes, areas on the
//                 target, chains): which creature to aim at. The choices are the
//                 sort orders of the Tibia battle list (distance, hit points
//                 lowest and highest), plus the creature being fought.
//   manaAbove     cast only with mana at or above this fraction of max mana
//                 (empty = the rule of Ajustes: after casting, mana stays above
//                 SPELL_MANA_RESERVE)
//   hpBelow       healing spells: heal below this fraction of max HP
//                 (empty = SPELL_HEAL_BELOW of Ajustes)
export const TARGETS = {
  current: 'alvo atual',
  nearest: 'mais próximo',
  lowestHp: 'menor vida (%)',
  highestHp: 'maior vida (%)',
};
export const MIN_CREATURES_MAX = 10;
