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
