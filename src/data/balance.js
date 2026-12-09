import { defineTuning } from './tuning.js';

// Every formula and constant of the game. The engine reads only from here and
// from the other data files, so balancing never touches src/engine/.

export const TICK_MS = 100;
export let XP_RATE = 34;

// Combat cadence
export let ATTACK_INTERVAL_MS = 2000; // player and monster
export let MONSTER_FIRST_ATTACK_MS = 1000; // after the monster appears

// Map (M8): a grid of SQM like Tibia. Everyone moves one SQM per step and
// attacks from any of the 8 SQM around the target. Creatures appear on the
// room when the character enters it (below), wander on their own and come for
// the character within AGGRO_SQM (a room's creatures come all at once, below).
export let PLAYER_STEP_MS = 250; // per SQM (diagonal steps take DIAGONAL_FACTOR times longer)
export let CREATURE_STEP_MS = 550;
export let DIAGONAL_FACTOR = 1.5;
export let AGGRO_SQM = 4;
export let WANDER_MIN_MS = 700; // pause between wandering steps
export let WANDER_MAX_MS = 2200;
export let JOIN_FIRST_ATTACK_MS = 2000; // a creature that joins a fight already going on
// Rooms (M9): each room has more creatures, already standing in it when the
// character comes in, and stronger ones; the next room opens only when every creature of this one is dead, and
// the boss of the hunt appears after the last room. Later rooms also make the
// creatures tougher (roomHp, which also raises their XP) and hit harder (roomHit).
export let ROOM_CREATURES_BASE = 1;
export let ROOM_CREATURES_STEP = 2;
export const roomCreatures = (n) => ROOM_CREATURES_BASE + ROOM_CREATURES_STEP * n; // all in the room when the character comes in: 3, 5, 7 ... 21
// Mini boss (M9.4): random event when a room fills up. One of its creatures
// gets MINIBOSS_FACTOR times the HP, hit, armor and XP, and rolls its loot
// MINIBOSS_LOOT_ROLLS times. The chance per room is a player setting (0-100%).
export let MINIBOSS_FACTOR = 10;
export let MINIBOSS_LOOT_ROLLS = 2;
export let ROOM_SAFE_SQM = 5; // no creature this close to the room's entrance when it fills up
export let ROOM_HP_STEP = 0.06;
export const roomHp = (n) => 1 + ROOM_HP_STEP * (n - 1); // HP and XP: +6% per room (x1.54 in room 10)
export let ROOM_HIT_STEP = 0.03;
export const roomHit = (n) => 1 + ROOM_HIT_STEP * (n - 1); // max hit: +3% per room (x1.27 in room 10); the creatures' real hit, no softening
export const ROOM_WAIT_SQM = 6; // where the character waits for the room's creatures (from its left wall)
export let HUNT_RESTART_MS = 3000; // after the boss dies, back to room 1
export const BANNER_MS = 3500; // big message on the map
export let DEATH_RETURN_MS = 10000; // back to the same hunt after dying
export let DEATH_XP_LOSS = 0.05; // of the XP span of the current level

// Auto-rest between monsters (no potions in M1)
export let REST_BELOW = 0.7; // start resting below 70% HP (or mana, for mana users)
export let REST_UNTIL = 0.9; // resume at 90%

// Character
export const START_LEVEL = 8;
export const START_HP = 185;
export const START_MANA = 90;
export const START_SKILL = { melee: 10, distance: 10, shielding: 10, magic: 0 };

// Log and effects kept in the state
export const LOG_LINES = 50;
export const FX_KEPT = 20;

// The UI simulates at most this much per frame (tab in background). Offline is M4.
export const MAX_FRAME_MS = 10000;

// --- Experience -------------------------------------------------------------
// Total XP to reach level L: (50/3) * (L^3 - 6L^2 + 17L - 12)
export function xpForLevel(L) {
  return Math.round((50 / 3) * (L ** 3 - 6 * L ** 2 + 17 * L - 12));
}

export function levelForXp(xp) {
  let L = 1;
  while (xpForLevel(L + 1) <= xp) L++;
  return L;
}

export function maxHp(voc, level) {
  return START_HP + (level - START_LEVEL) * voc.hpPerLevel;
}

export function maxMana(voc, level) {
  return START_MANA + (level - START_LEVEL) * voc.manaPerLevel;
}

// XP lost on death: 5% of what the current level needs, never below the level start.
export function deathXpLoss(level, xp) {
  const span = xpForLevel(level + 1) - xpForLevel(level);
  const loss = Math.floor(span * DEATH_XP_LOSS);
  return Math.min(loss, xp - xpForLevel(level));
}

// --- Skills -----------------------------------------------------------------
// Tries needed to go from `value` to `value + 1`. Weapon skills and shielding
// count attacks; magic level counts mana spent.
export let SKILL_RATE = 3;
export const SKILL_BASE = { melee: 50, distance: 30, shielding: 100, magic: 1600 };
export const SKILL_OFFSET = { melee: 10, distance: 10, shielding: 10, magic: 0 };

export function skillTriesFor(voc, skill, value) {
  const mult = voc.skillMultiplier[skill];
  return Math.ceil((SKILL_BASE[skill] * mult ** (value - SKILL_OFFSET[skill])) / SKILL_RATE);
}

// Skill a character created directly at `level` starts with (used to test and
// simulate higher hunts; a new player always starts at level 8).
export function typicalSkill(voc, skill, level) {
  const gain = voc.typicalSkillPerLevel[skill] ?? 0;
  return Math.round(START_SKILL[skill] + (level - START_LEVEL) * gain);
}

// --- Damage -----------------------------------------------------------------
// Player hit: attack of the vocation, grows with level^LEVEL_EXP and with the
// vocation skill. Rolled between MIN_ROLL*max and max, then the target's armor
// takes off a random amount between armor/2 and armor.
export let LEVEL_EXP = 2;
export let SKILL_DAMAGE = 0.02; // +2% per skill point above the start value
export let MIN_ROLL = 0.5;
export let NO_MANA_FACTOR = 0.3; // mana users with no mana: weak hit, no magic training

export function playerMaxHit(voc, level, skillValue) {
  const lv = (level / START_LEVEL) ** LEVEL_EXP;
  const sk = 1 + SKILL_DAMAGE * (skillValue - START_SKILL[voc.skill]);
  return voc.attack * lv * sk;
}

// Mana spent per attack by mana users: a fraction of the maximum mana.
export function manaCost(voc, level) {
  return voc.usesMana ? Math.max(1, Math.round(voc.manaCost * maxMana(voc, level))) : 0;
}

// Monster hit: rolled between 0 and maxHit, minus shielding (a percentage).
export let SHIELD_PER_POINT = 0.004; // 0.4% less damage per shielding point
export let SHIELD_CAP = 0.5;

export function shieldReduction(shielding) {
  return Math.min(SHIELD_CAP, shielding * SHIELD_PER_POINT);
}

// --- Regeneration (out of combat), fraction of the maximum per second --------
export function regenPerSecond(voc, maxHpValue, maxManaValue) {
  return { hp: voc.regen.hp * maxHpValue, mana: voc.regen.mana * maxManaValue };
}

// --- Equipment and loot (M2) -----------------------------------------------
export let BAG_SLOTS = 40; // stacks of the same item take one slot; coins and gems take none
export let ARMOR_PER_POINT = 0.005; // armor and shield defense: 0.5% less damage per point
export let REDUCTION_CAP = 0.6; // shielding + armor together

// Damage taken is reduced by shielding and by worn armor.
export function damageReduction(shielding, armor) {
  return Math.min(REDUCTION_CAP, shielding * SHIELD_PER_POINT + armor * ARMOR_PER_POINT);
}

// Weapon attack is a % on top of the vocation damage.
export function weaponFactor(attack) {
  return 1 + attack / 100;
}

export function maxHpWithGear(voc, level, hpPct) {
  return Math.round(maxHp(voc, level) * (1 + hpPct / 100));
}

export function maxManaWithGear(voc, level, manaPct) {
  return Math.round(maxMana(voc, level) * (1 + manaPct / 100));
}

// How good an item is for a vocation; auto-equip keeps the highest score.
export function itemScore(item, voc) {
  if (!item) return 0;
  const b = item.bonus ?? {};
  return (item.attack ?? 0) + 2 * ((item.armor ?? 0) + (item.defense ?? 0)) + 3 * (b.skill ?? 0) +
    (b.hpPct ?? 0) + (voc.usesMana ? (b.manaPct ?? 0) : 0);
}

// --- Shop, potions and death (M3) ------------------------------------------
export let POTION_COOLDOWN_MS = 2000;
export let DEATH_GOLD_LOSS = 0.1; // of the gold carried
// Default player settings (adjustable on screen)
export const DEFAULT_SETTINGS = { autoEquip: true, autoSell: true, potionHp: 0.5, potionMana: 0.4, refill: 20, minibossChance: 0.2 };
export const SETTING_LIMITS = { potionHp: [0, 0.95], potionMana: [0, 0.95], refill: [0, 200], minibossChance: [0, 1] };

// --- Offline (M4) -------------------------------------------------------------
// Time away is simulated with the same rules, up to this much.
export let OFFLINE_MAX_MS = 12 * 3600 * 1000;
// Below this, coming back just continues (no summary).
export const OFFLINE_SUMMARY_MS = 60 * 1000;

// --- Editable numbers (M11) -------------------------------------------------
// Shown on the "Ajustes" screen; see src/data/tuning.js. The values above are
// the defaults.
defineTuning({
  id: 'combate',
  title: "Combate",
  fields: {
    XP_RATE: { label: "Multiplicador de experiência", unit: 'x', min: 1, max: 1000, step: 1 },
    ATTACK_INTERVAL_MS: { label: "Intervalo entre ataques", unit: 'ms', min: 100, max: 10000, step: 100 },
    MONSTER_FIRST_ATTACK_MS: { label: "Primeiro ataque da criatura", unit: 'ms', min: 0, max: 10000, step: 100 },
    JOIN_FIRST_ATTACK_MS: { label: "Primeiro ataque de quem entra numa luta", unit: 'ms', min: 0, max: 10000, step: 100 },
    LEVEL_EXP: { label: "Expoente do level no dano", unit: '', min: 0, max: 5, step: 0.1 },
    SKILL_DAMAGE: { label: "Dano a mais por ponto de skill", unit: '%', min: 0, max: 1, step: 0.005 },
    MIN_ROLL: { label: "Dano mínimo, do máximo", unit: '%', min: 0, max: 1, step: 0.05 },
    NO_MANA_FACTOR: { label: "Dano de mago sem mana", unit: '%', min: 0, max: 1, step: 0.05 },
    SKILL_RATE: { label: "Velocidade de treino de skill", unit: 'x', min: 0.1, max: 100, step: 0.5 },
  },
  get: () => ({ XP_RATE, ATTACK_INTERVAL_MS, MONSTER_FIRST_ATTACK_MS, JOIN_FIRST_ATTACK_MS, LEVEL_EXP, SKILL_DAMAGE, MIN_ROLL, NO_MANA_FACTOR, SKILL_RATE }),
  set: (v) => { ({ XP_RATE, ATTACK_INTERVAL_MS, MONSTER_FIRST_ATTACK_MS, JOIN_FIRST_ATTACK_MS, LEVEL_EXP, SKILL_DAMAGE, MIN_ROLL, NO_MANA_FACTOR, SKILL_RATE } = v); },
});
defineTuning({
  id: 'defesa',
  title: "Defesa",
  fields: {
    SHIELD_PER_POINT: { label: "Redução por ponto de shielding", unit: '%', min: 0, max: 0.1, step: 0.001 },
    SHIELD_CAP: { label: "Redução máxima do shielding", unit: '%', min: 0, max: 1, step: 0.05 },
    ARMOR_PER_POINT: { label: "Redução por ponto de armadura", unit: '%', min: 0, max: 0.1, step: 0.001 },
    REDUCTION_CAP: { label: "Redução máxima total", unit: '%', min: 0, max: 1, step: 0.05 },
  },
  get: () => ({ SHIELD_PER_POINT, SHIELD_CAP, ARMOR_PER_POINT, REDUCTION_CAP }),
  set: (v) => { ({ SHIELD_PER_POINT, SHIELD_CAP, ARMOR_PER_POINT, REDUCTION_CAP } = v); },
});
defineTuning({
  id: 'mapa',
  title: "Mapa e movimento",
  fields: {
    PLAYER_STEP_MS: { label: "Passo do personagem (por SQM)", unit: 'ms', min: 50, max: 5000, step: 50 },
    CREATURE_STEP_MS: { label: "Passo das criaturas (por SQM)", unit: 'ms', min: 50, max: 5000, step: 50 },
    DIAGONAL_FACTOR: { label: "Custo do passo diagonal", unit: 'x', min: 1, max: 5, step: 0.1 },
    AGGRO_SQM: { label: "Distância de agro", unit: 'SQM', min: 0, max: 20, step: 1 },
    WANDER_MIN_MS: { label: "Pausa mínima ao vagar", unit: 'ms', min: 0, max: 20000, step: 100 },
    WANDER_MAX_MS: { label: "Pausa máxima ao vagar", unit: 'ms', min: 0, max: 20000, step: 100 },
  },
  get: () => ({ PLAYER_STEP_MS, CREATURE_STEP_MS, DIAGONAL_FACTOR, AGGRO_SQM, WANDER_MIN_MS, WANDER_MAX_MS }),
  set: (v) => { ({ PLAYER_STEP_MS, CREATURE_STEP_MS, DIAGONAL_FACTOR, AGGRO_SQM, WANDER_MIN_MS, WANDER_MAX_MS } = v); },
});
defineTuning({
  id: 'salas',
  title: "Salas",
  fields: {
    ROOM_CREATURES_BASE: { label: "Criaturas por sala: base", unit: '', min: 0, max: 100, step: 1 },
    ROOM_CREATURES_STEP: { label: "Criaturas a mais por sala", unit: '', min: 0, max: 20, step: 1 },
    ROOM_HP_STEP: { label: "Vida e XP a mais por sala", unit: '%', min: 0, max: 2, step: 0.01 },
    ROOM_HIT_STEP: { label: "Dano a mais por sala", unit: '%', min: 0, max: 2, step: 0.01 },
    ROOM_SAFE_SQM: { label: "Distância da entrada sem criaturas", unit: 'SQM', min: 0, max: 14, step: 1 },
    HUNT_RESTART_MS: { label: "Espera para a nova rodada", unit: 'ms', min: 0, max: 60000, step: 500 },
  },
  get: () => ({ ROOM_CREATURES_BASE, ROOM_CREATURES_STEP, ROOM_HP_STEP, ROOM_HIT_STEP, ROOM_SAFE_SQM, HUNT_RESTART_MS }),
  set: (v) => { ({ ROOM_CREATURES_BASE, ROOM_CREATURES_STEP, ROOM_HP_STEP, ROOM_HIT_STEP, ROOM_SAFE_SQM, HUNT_RESTART_MS } = v); },
});
defineTuning({
  id: 'miniboss',
  title: "Mini boss",
  fields: {
    MINIBOSS_FACTOR: { label: "Vida, dano, armadura e XP", unit: 'x', min: 1, max: 100, step: 1 },
    MINIBOSS_LOOT_ROLLS: { label: "Sorteios de loot", unit: 'x', min: 1, max: 20, step: 1 },
  },
  get: () => ({ MINIBOSS_FACTOR, MINIBOSS_LOOT_ROLLS }),
  set: (v) => { ({ MINIBOSS_FACTOR, MINIBOSS_LOOT_ROLLS } = v); },
});
defineTuning({
  id: 'personagem',
  title: "Descanso, morte e mochila",
  fields: {
    REST_BELOW: { label: "Descansa abaixo de", unit: '%', min: 0, max: 1, step: 0.05 },
    REST_UNTIL: { label: "Volta a caçar com", unit: '%', min: 0, max: 1, step: 0.05 },
    POTION_COOLDOWN_MS: { label: "Espera entre poções", unit: 'ms', min: 0, max: 10000, step: 100 },
    DEATH_RETURN_MS: { label: "Volta à hunt depois de morrer", unit: 'ms', min: 0, max: 600000, step: 1000 },
    DEATH_XP_LOSS: { label: "XP perdida na morte (do level)", unit: '%', min: 0, max: 1, step: 0.01 },
    DEATH_GOLD_LOSS: { label: "Gold perdido na morte", unit: '%', min: 0, max: 1, step: 0.01 },
    BAG_SLOTS: { label: "Espaços na mochila", unit: '', min: 1, max: 500, step: 1 },
    OFFLINE_MAX_MS: { label: "Tempo offline máximo", unit: 'ms', min: 0, max: 604800000, step: 3600000 },
  },
  get: () => ({ REST_BELOW, REST_UNTIL, POTION_COOLDOWN_MS, DEATH_RETURN_MS, DEATH_XP_LOSS, DEATH_GOLD_LOSS, BAG_SLOTS, OFFLINE_MAX_MS }),
  set: (v) => { ({ REST_BELOW, REST_UNTIL, POTION_COOLDOWN_MS, DEATH_RETURN_MS, DEATH_XP_LOSS, DEATH_GOLD_LOSS, BAG_SLOTS, OFFLINE_MAX_MS } = v); },
});
