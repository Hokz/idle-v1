import { defineTuning } from './tuning.js';

// Every formula and constant of the game. The engine reads only from here and
// from the other data files, so balancing never touches src/engine/.

export const TICK_MS = 100;
export let XP_RATE = 1; // Tibia global has no rate (user chose 1x, 2026-12-09)
export let LOOT_RATE = 1; // multiplies every drop chance (capped at 100%); 1 = global (M20.2, world rate of a CM)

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
// all in the room when the character comes in: 3, 5, 7 ... 21; a hunt with
// maxPerRoom (> 0) never puts more than that in a room (M16.3)
export const roomCreatures = (n, hunt = null) => {
  const all = ROOM_CREATURES_BASE + ROOM_CREATURES_STEP * n;
  return hunt?.maxPerRoom > 0 ? Math.min(all, hunt.maxPerRoom) : all;
};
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
// Tibia global (M16): everyone starts at level 1 with 150 HP and 55 mana and,
// up to level 8, gains 5 HP and 5 mana per level as a character without a
// vocation [CANARY data/XML/vocations.xml id 0; lib/others/dawnport.lua
// Player.changeVocation: 150 / 55 + 7 levels of 5 / 5 + vocation gains after 8].
export let START_LEVEL = 1;
export let START_HP = 150;
export let START_MANA = 0; // the user's rule (2026-12-10): 0 at level 1, then the vocation's gain from level 2 (the global has 55 and +5 up to 8)
export let NO_VOCATION_HP = 5; // [CANARY vocations.xml id 0 gainhp]; not used since M16.5 (HP follows the vocation from level 2)
export let NO_VOCATION_MANA = 5; // [CANARY vocations.xml id 0 gainmana]; not used since M16.4 (mana follows the vocation from level 1)
export const VOCATION_LEVEL = 8; // vocation gains start here (Dawnport/Rookgaard)
export const SKILL_REF_LEVEL = 8; // typicalSkill counts from here (tests/tools only)
export const START_SKILL = { fist: 10, club: 10, sword: 10, axe: 10, distance: 10, shielding: 10, magic: 0 };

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
  return START_HP + (level - 1) * voc.hpPerLevel; // user's rule (2026-12-10): the vocation's gain from level 2 (knight 15, paladin 10, mages 5)
}

export function maxMana(voc, level) {
  return START_MANA + (level - 1) * voc.manaPerLevel; // knight 5, paladin 15, mages 30 per level
}

// XP lost on death: 5% of what the current level needs, never below the level start.
export function deathXpLoss(level, xp) {
  const span = xpForLevel(level + 1) - xpForLevel(level);
  const loss = Math.floor(span * DEATH_XP_LOSS);
  return Math.min(loss, xp - xpForLevel(level));
}

// --- Skills -----------------------------------------------------------------
// Tries needed to go from `value` to `value + 1` [WIKI Formulae, Skills]:
// skill N costs A * b^(N - 11), magic level N costs A * b^(N - 1); A below, b the
// vocation's multiplier. Weapon skills and shielding count attacks/blocks; magic
// level counts mana spent. SKILL_RATE 1 = global (M14.4).
export let SKILL_RATE = 1; // [WIKI] global servers train at 1x
export const SKILL_BASE = { magic: 1600, fist: 50, club: 50, sword: 50, axe: 50, distance: 25, shielding: 100 }; // [WIKI] constant A
export const SKILL_OFFSET = { magic: 0, fist: 10, club: 10, sword: 10, axe: 10, distance: 10, shielding: 10 }; // [WIKI]

export function skillTriesFor(voc, skill, value) {
  const mult = voc.skillMultiplier[skill];
  return Math.ceil((SKILL_BASE[skill] * mult ** (value - SKILL_OFFSET[skill])) / SKILL_RATE);
}

// Skill a character created directly at `level` starts with (used to test and
// simulate higher hunts; a new player always starts at level 8).
export function typicalSkill(voc, skill, level) {
  const gain = voc.typicalSkillPerLevel[skill] ?? 0;
  return Math.round(START_SKILL[skill] + Math.max(0, level - SKILL_REF_LEVEL) * gain);
}

// --- Attack (M14): Tibia global. Formulas in src/engine/combat.js. Each constant
// carries its source: [WIKI] TibiaWiki Formulae (Sep 2026), [CANARY] Hokz/canary
// f6b81a8 (file named), [ESTIMADO] not published by the global.
export let SKILL_ADD = 4; // [WIKI] melee/distance: (skill + 4) / 28
export let SKILL_DIV = 28; // [WIKI]
export let WEAPON_ATTACK_PERCENT = 1.2; // [WIKI + CANARY effective_combat_values.hpp WEAPON_ATTACK_PERCENT 120]
export let SHIELD_DEFENSE_PERCENT = 1.3; // [CANARY effective_combat_values.hpp SHIELD_DEFENSE_PERCENT 130]
export let SPELLBOOK_DEFENSE_PERCENT = 1.6; // [CANARY effective_combat_values.hpp SPELLBOOK_DEFENSE_PERCENT 160]
export let FIST_ATTACK = 7; // [CANARY weapons.cpp Weapon::useFist] no 1.2 compensation
export let MELEE_RANGE = 1;
export let HIT_CAP_THROW = 75; // [WIKI] one-handed throwing weapons
export let HIT_CAP_BOW = 90; // [WIKI] bows and crossbows
export let WAND_MANA_GENERATION = 1; // [CANARY config.lua wandManaGenerationPercent 100] a shot gives back the item's mana (user, 2026-12-09)
export let MONSTER_MELEE_SKILL_FACTOR = 0.05; // [CANARY weapons.cpp Weapons::getMaxMeleeDamage]
export let MONSTER_MELEE_ATTACK_FACTOR = 0.5; // [CANARY weapons.cpp Weapons::getMaxMeleeDamage]
// [ESTIMADO] damage range: B .. 2*average - B, rolled with Canary normal_random
// (src/utils/tools.cpp: mean 0.5, sd 0.25, cut to 0..1).

// --- Defense (M14.2) -----------------------------------------------------------
export let DEFENSE_SKILL_ADD = 10; // [WIKI] defense = floor(D * (skill + 10) / 40)
export let DEFENSE_SKILL_DIV = 40; // [WIKI]
export let BLOCKED_ATTACKERS = 2; // [WIKI] defense only works against 2 creatures per round
export let BLOCK_ROUND_MS = 2000; // [ESTIMADO] one round = one attack interval
export let MONSTER_MITIGATION_MULTIPLIER = 1.5; // [CANARY config.lua monsterMitigationMultiplier] [ESTIMADO]
export let MONSTER_MITIGATION_CAP = 45; // [CANARY config.lua monsterMitigationCap, %] [ESTIMADO]
export let FORGE_STACK_DEFENSE = 0.1; // [CANARY monster.cpp getDefenseMultiplier] +10% per forge stack
// The defense roll (defense/2 .. defense) is [ESTIMADO] (Canary's application).
// Player mitigation [CANARY player_wheel.cpp calculateMitigation], the vocation
// factors in src/data/vocations.js:
//   mit% = ceil((shielding * skillFactor + defense part) / 100 * equipment * 100) / 100
//   defense part: shield (effective, x1.3) * primaryShield + one-handed weapon
//   (defense + modifier) * primaryShield; a two-handed weapon alone: (defense +
//   modifier) * secondaryShield. equipment: secondaryShield with a bow/crossbow, else 1.
// Mitigable types [CANARY creature.cpp isMitigatableCombatType]:
export const MITIGABLE = ['physical', 'earth', 'ice', 'fire', 'energy', 'holy', 'death'];

// --- Critical hit (M14.3) ------------------------------------------------------
export let CRIT_CHANCE = 500; // [WIKI] every character: 5% (units of 1/10000)
export let CRIT_BONUS = 1000; // [WIKI] +10% damage (units of 1/10000)
export let CRIT_ROLL = 10000; // [CANARY combat.cpp] critical if uniform_random(1, 10000) <= chance;
// multiplier 1 + bonus/10000; Onslaught (fatal, +60%) comes after and can join it.

// 15.25 compensation, the only place it is applied (raw <= 0 is not scaled):
// effective_combat_values.hpp scaled().
export const effectiveAttack = (raw) => (raw > 0 ? raw * WEAPON_ATTACK_PERCENT : raw);
export const effectiveOffhandDefense = (raw, spellbook = false) => (raw > 0 ? raw * (spellbook ? SPELLBOOK_DEFENSE_PERCENT : SHIELD_DEFENSE_PERCENT) : raw);

// --- Damage -----------------------------------------------------------------
// The player's basic attack follows the Tibia formulas since M13: see
// src/data/weapons.js (melee, distance, wands) and src/data/spells.js.

// Hits taken and dealt go through defense, armor and mitigation since M14.2:
// src/engine/combat.js.

// --- Regeneration (out of combat), fraction of the maximum per second --------
export function regenPerSecond(voc, maxHpValue, maxManaValue) {
  return { hp: voc.regen.hp * maxHpValue, mana: voc.regen.mana * maxManaValue };
}

// --- Equipment and loot (M2) -----------------------------------------------
export let BAG_SLOTS = 40; // stacks of the same item take one slot; coins and gems take none


// How good an item is for a vocation; auto-equip keeps the highest score.
export function itemScore(item, voc) {
  if (!item) return 0;
  // skills of the item: the vocation's own skill counts (magic for mages), M22.3
  const sk = item.skills ?? {};
  const own = voc.skill === 'magic' ? (sk.magic ?? 0) : Object.entries(sk).filter(([k]) => k !== 'magic').reduce((a, [, n]) => a + n, 0);
  const prot = Object.values(item.protection ?? {}).reduce((a, n) => a + n, 0);
  return (item.attack ?? 0) + 2 * ((item.armor ?? 0) + (item.defense ?? 0)) + 3 * own + prot;
}

// --- Shop, potions and death (M3) ------------------------------------------
export let POTION_COOLDOWN_MS = 1000; // [WIKI] potions (and runes) share their own 1 s exhaust, which does not block instant spells (M21.5)
export let DEATH_GOLD_LOSS = 0.1; // of the gold carried
// Default player settings (adjustable on screen)
// (the refill list is settings.refillList, src/data/supplies.js; M21.2 removed the single number 'refill')
export const DEFAULT_SETTINGS = { autoEquip: true, autoSell: true, potionHp: 0.5, potionMana: 0.4, minibossChance: 0.2 };
export const SETTING_LIMITS = { potionHp: [0, 0.95], potionMana: [0, 0.95], minibossChance: [0, 1] };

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
    SKILL_RATE: { label: "Velocidade de treino de skill", unit: 'x', min: 0.1, max: 100, step: 0.5 },
    LOOT_RATE: { label: "Multiplicador de loot (chance de cada drop)", unit: 'x', min: 0.1, max: 100, step: 0.5 },
  },
  get: () => ({ XP_RATE, ATTACK_INTERVAL_MS, MONSTER_FIRST_ATTACK_MS, JOIN_FIRST_ATTACK_MS, SKILL_RATE, LOOT_RATE }),
  set: (v) => { ({ XP_RATE, ATTACK_INTERVAL_MS, MONSTER_FIRST_ATTACK_MS, JOIN_FIRST_ATTACK_MS, SKILL_RATE, LOOT_RATE } = v); },
});
defineTuning({
  id: 'ataque',
  title: "Ataque (fórmulas do Tibia global)",
  fields: {
    SKILL_ADD: { label: "Melee/distance: soma ao skill (wiki: 4)", unit: '', min: 0, max: 100, step: 1 },
    SKILL_DIV: { label: "Melee/distance: divisor (wiki: 28)", unit: '', min: 1, max: 1000, step: 1 },
    WEAPON_ATTACK_PERCENT: { label: "Ataque da arma conta (15.25: 1,2)", unit: 'x', min: 0, max: 10, step: 0.05 },
    SHIELD_DEFENSE_PERCENT: { label: "Defesa do escudo conta (15.25: 1,3)", unit: 'x', min: 0, max: 10, step: 0.05 },
    SPELLBOOK_DEFENSE_PERCENT: { label: "Defesa do spellbook conta (15.25: 1,6)", unit: 'x', min: 0, max: 10, step: 0.05 },
    FIST_ATTACK: { label: "Soco: ataque", unit: '', min: 0, max: 1000, step: 1 },
    HIT_CAP_THROW: { label: "Acerto máximo de arremesso (%)", unit: '', min: 0, max: 100, step: 1 },
    HIT_CAP_BOW: { label: "Acerto máximo de arco e besta (%)", unit: '', min: 0, max: 100, step: 1 },
    WAND_MANA_GENERATION: { label: "Wand: mana devolvida por tiro (parte da mana do item)", unit: '%', min: 0, max: 10, step: 0.05 },
    MONSTER_MELEE_SKILL_FACTOR: { label: "Melee de criatura (skill e attack): fator do skill", unit: '', min: 0, max: 10, step: 0.01 },
    MONSTER_MELEE_ATTACK_FACTOR: { label: "Melee de criatura (skill e attack): fator do attack", unit: '', min: 0, max: 10, step: 0.01 },
  },
  get: () => ({ SKILL_ADD, SKILL_DIV, WEAPON_ATTACK_PERCENT, SHIELD_DEFENSE_PERCENT, SPELLBOOK_DEFENSE_PERCENT, FIST_ATTACK, HIT_CAP_THROW, HIT_CAP_BOW, WAND_MANA_GENERATION, MONSTER_MELEE_SKILL_FACTOR, MONSTER_MELEE_ATTACK_FACTOR }),
  set: (v) => { ({ SKILL_ADD, SKILL_DIV, WEAPON_ATTACK_PERCENT, SHIELD_DEFENSE_PERCENT, SPELLBOOK_DEFENSE_PERCENT, FIST_ATTACK, HIT_CAP_THROW, HIT_CAP_BOW, WAND_MANA_GENERATION, MONSTER_MELEE_SKILL_FACTOR, MONSTER_MELEE_ATTACK_FACTOR } = v); },
});
defineTuning({
  id: 'defesa',
  title: "Defesa, armadura e mitigação (fórmulas do Tibia global)",
  fields: {
    DEFENSE_SKILL_ADD: { label: "Defesa: soma ao skill (wiki: 10)", unit: '', min: 0, max: 100, step: 1 },
    DEFENSE_SKILL_DIV: { label: "Defesa: divisor (wiki: 40)", unit: '', min: 1, max: 1000, step: 1 },
    BLOCKED_ATTACKERS: { label: "Criaturas bloqueadas pela defesa por rodada", unit: '', min: 0, max: 20, step: 1 },
    BLOCK_ROUND_MS: { label: "Duração da rodada", unit: 'ms', min: 100, max: 10000, step: 100 },
    MONSTER_MITIGATION_MULTIPLIER: { label: "Mitigação das criaturas: multiplicador", unit: 'x', min: 0, max: 10, step: 0.05 },
    MONSTER_MITIGATION_CAP: { label: "Mitigação das criaturas: máximo (%)", unit: '', min: 0, max: 100, step: 1 },
    FORGE_STACK_DEFENSE: { label: "Forge: defesa, armor e mitigação a mais por stack", unit: '%', min: 0, max: 2, step: 0.01 },
  },
  get: () => ({ DEFENSE_SKILL_ADD, DEFENSE_SKILL_DIV, BLOCKED_ATTACKERS, BLOCK_ROUND_MS, MONSTER_MITIGATION_MULTIPLIER, MONSTER_MITIGATION_CAP, FORGE_STACK_DEFENSE }),
  set: (v) => { ({ DEFENSE_SKILL_ADD, DEFENSE_SKILL_DIV, BLOCKED_ATTACKERS, BLOCK_ROUND_MS, MONSTER_MITIGATION_MULTIPLIER, MONSTER_MITIGATION_CAP, FORGE_STACK_DEFENSE } = v); },
});
defineTuning({
  id: 'critico',
  title: "Crítico (Tibia global)",
  fields: {
    CRIT_CHANCE: { label: "Chance de crítico (em 1/10000; wiki: 500 = 5%)", unit: '', min: 0, max: 10000, step: 10 },
    CRIT_BONUS: { label: "Dano extra do crítico (em 1/10000; wiki: 1000 = 10%)", unit: '', min: 0, max: 100000, step: 10 },
  },
  get: () => ({ CRIT_CHANCE, CRIT_BONUS }),
  set: (v) => { ({ CRIT_CHANCE, CRIT_BONUS } = v); },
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
