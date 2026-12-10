import { defineTuning, defineTuningLeaves, leaves } from './tuning.js';

// Every formula and constant of the game. The engine reads only from here and
// from the other data files, so balancing never touches src/engine/.

export const TICK_MS = 100;
export let XP_RATE = 1; // Tibia global has no rate (user chose 1x, 2026-12-09)
export let LOOT_RATE = 1; // multiplies every drop chance (capped at 100%); 1 = global (M20.2, world rate of a CM)

// Combat cadence
export let ATTACK_INTERVAL_MS = 2000; // the player's attack speed
// Creatures think every second and check each attack of their script against its
// own interval [CANARY monster.cpp onThink, EVENT_CREATURE_THINK_INTERVAL 1000].
export let CREATURE_THINK_MS = 1000;
export let MELEE_MIN_GAP_MS = 1500; // [CANARY monster.cpp canUseSpell] melee at most once per 1.5 s

// Map (M8): a grid of SQM like Tibia. Everyone moves one SQM per step and
// attacks from any of the 8 SQM around the target. Creatures appear on the
// room when the character enters it (below), wander on their own and come for
// the character within AGGRO_SQM (a room's creatures come all at once, below).
export let PLAYER_STEP_MS = 250; // per SQM (diagonal steps take DIAGONAL_FACTOR times longer)
// A creature's step comes from its speed [CANARY creature.cpp getStepDuration]
// (src/engine/combat.js stepDuration): ground speed 150 (grass), server beat 50 ms.
export let GROUND_SPEED = 150; // [CANARY items.xml: speed of grass/most hunting grounds]
export const SPEED_A = 857.36, SPEED_B = 261.29, SPEED_C = -4795.01; // [CANARY creature.hpp]
export const SERVER_BEAT = 50; // [CANARY game.hpp SERVER_BEAT 0x32]
export let DEFAULT_CREATURE_SPEED = 110; // [CANARY monsters.hpp baseSpeed 110] creatures without a speed (bosses)
export let TARGET_NEARBY_STEP_COST = 2; // [CANARY creature.hpp WALK_TARGET_NEARBY_EXTRA_COST] a dance step next to the target
export let DIAGONAL_FACTOR = 1.5;
export let AGGRO_SQM = 4;
export let WANDER_MIN_MS = 700; // pause between wandering steps
export let WANDER_MAX_MS = 2200;
// Rooms (M9): each room has more creatures, already standing in it when the
// character comes in; the next room opens only when every creature of this one
// is dead, and the boss of the hunt appears after the last room. Since M24.1 a
// room changes only how many creatures there are: HP, hit and XP are the same
// in every room (the per-room +6% HP/XP and +3% hit are gone, not in Tibia).
export let ROOM_CREATURES_BASE = 1;
export let ROOM_CREATURES_STEP = 2;
// all in the room when the character comes in: 3, 5, 7 ... 21; a hunt with
// maxPerRoom (> 0) never puts more than that in a room (M16.3)
export const roomCreatures = (n, hunt = null) => {
  const all = ROOM_CREATURES_BASE + ROOM_CREATURES_STEP * n;
  return hunt?.maxPerRoom > 0 ? Math.min(all, hunt.maxPerRoom) : all;
};
// Mini boss (M9.4): random event when a room fills up. One of its creatures
// gets MINIBOSS_FACTOR times the HP, hit and XP [REGRA DO JOGO] (not the armor, M23.1), and rolls its loot
// MINIBOSS_LOOT_ROLLS times. The chance per room is a player setting (0-100%).
export let MINIBOSS_FACTOR = 10;
export let MINIBOSS_LOOT_ROLLS = 2;
export let ROOM_SAFE_SQM = 5; // no creature this close to the room's entrance when it fills up
export const ROOM_WAIT_SQM = 6; // where the character waits for the room's creatures (from its left wall)
export let HUNT_RESTART_MS = 3000; // time to choose (restart or lobby) after the boss dies
export const BANNER_MS = 3500; // big message on the map
export let DEATH_RETURN_MS = 10000; // time to choose (restart or lobby) after dying
export let DEATH_XP_LOSS = 0.05; // of the XP span of the current level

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
// Tries per basic attack: a hit that does damage 2, a miss or a hit the armor
// or defense took 1 [CANARY weapons.cpp WeaponDistance::getSkillType, distance
// only; user 2026-12-10: melee too, and a block counts as a miss]
export const SKILL_TRIES_HIT = 2, SKILL_TRIES_MISS = 1;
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

// --- Attack (M23.1): Canary main 666a60f6 (Hokz/canary). Formulas in
// src/engine/combat.js; each constant names its source.
export let MELEE_FACTOR = 0.085; // [CANARY weapons.cpp Weapons::getMaxWeaponDamage] melee
export let DISTANCE_FACTOR = 0.09; // [CANARY weapons.cpp Weapons::getMaxWeaponDamage / WeaponDistance] distance
export let MELEE_DAMAGE_MULTIPLIER = 1; // [CANARY vocations.xml meleeDamageMultiplier] 1.0 for every vocation
export let DIST_DAMAGE_MULTIPLIER = 1; // [CANARY vocations.xml distDamageMultiplier] 1.0
export let FIST_ATTACK = 7; // [CANARY weapons.cpp Weapon::useFist]
export let MELEE_RANGE = 1;
export let WAND_MANA_GENERATION = 1; // [CANARY config.lua wandManaGenerationPercent 100] a shot gives back the item's mana (user, 2026-12-09)
export let MONSTER_MELEE_SKILL_FACTOR = 0.05; // [CANARY weapons.cpp Weapons::getMaxMeleeDamage]
export let MONSTER_MELEE_ATTACK_FACTOR = 0.5; // [CANARY weapons.cpp Weapons::getMaxMeleeDamage]
// Fight modes [CANARY player.cpp getAttackFactor / getDefenseFactor / getCombatTacticsMitigation]
export const FIGHT_ATTACK_FACTOR = { offensive: 1, balanced: 0.75, defensive: 0.5 };
export const FIGHT_DEFENSE_FACTOR = { offensive: 0.5, balanced: 0.75, defensive: 1 }; // while it attacked within its attack speed
export const FIGHT_MITIGATION_FACTOR = { offensive: 0.8, balanced: 1, defensive: 1.2 };
export const DEFAULT_FIGHT_MODE = 'balanced';

// --- Defense (M23.1) ------------------------------------------------------------
// Player [CANARY player.cpp Player::getDefense]: (skill/4 + 2.23) * value * defense
// factor * scale * defenseMultiplier; scale 0.16 with a shield, 0.146 with a weapon
// that has defense, else 0.15.
export let DEFENSE_SCALE_SHIELD = 0.16;
export let DEFENSE_SCALE_WEAPON = 0.146;
export let DEFENSE_SCALE_NONE = 0.15;
export let DEFENSE_MULTIPLIER = 1; // [CANARY vocations.xml defenseMultiplier] 1.0
export let ARMOR_MULTIPLIER = 1; // [CANARY vocations.xml armorMultiplier] 1.0 (Player::getArmor)
// Block charges [CANARY creature.cpp onThink blockTicks / blockHit blockCount]: up to
// 2, +1 per second; a hit that checks defense or armor takes one; the defense
// needs it. Start full (spec; Canary starts at 0).
export let BLOCK_MAX = 2;
export let BLOCK_RECHARGE_MS = 1000;
// Creatures [CANARY monster.cpp getDefense/getArmor/getMitigation, getDefenseMultiplier]:
// x (1 + 0.1 * forge stacks), mitigation up to 30%.
export let MONSTER_MITIGATION_MAX = 30; // [CANARY monster.cpp getMitigation std::min(30.f)]
export let FORGE_STACK_DEFENSE = 0.1; // [CANARY monster.cpp getDefenseMultiplier] +10% per forge stack
// attack x (1.35 + (stacks - 1) * 0.1) [CANARY monster.cpp getAttackMultiplier]; in the
// game the forge table src/data/forge.js STACKS (dmg) gives the same numbers.
export let FORGE_ATTACK_BASE = 1.35;
export let FORGE_ATTACK_PER_STACK = 0.1;
// Player mitigation [CANARY player_wheel.cpp calculateMitigation], the vocation
// factors in src/data/vocations.js:
//   mit% = ceil((shielding * skillFactor + shieldFactor * defense) / 100 * fight factor * distanceFactor * 100) / 100
// Not mitigated [CANARY creature.cpp mitigateDamage]: life drain, mana drain, agony.
export const NOT_MITIGABLE = ['lifedrain', 'manadrain', 'agony'];
export const MITIGABLE = ['physical', 'earth', 'ice', 'fire', 'energy', 'holy', 'death', 'drown'];

// --- Critical hit (M14.3) ------------------------------------------------------
export let CRIT_CHANCE = 500; // [WIKI] every character: 5% (units of 1/10000)
export let CRIT_BONUS = 1000; // [WIKI] +10% damage (units of 1/10000)
export let CRIT_ROLL = 10000; // [CANARY combat.cpp] critical if uniform_random(1, 10000) <= chance;
// multiplier 1 + bonus/10000; Onslaught (fatal, +60%) comes after and can join it.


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
export const DEFAULT_SETTINGS = { autoEquip: true, autoSell: true, potionHp: 0.5, potionMana: 0.4, minibossChance: 0.2, deathToLobby: false, bossToLobby: false };
// settings.neverSell = [ids] (M23.2): kept apart, set with the setNeverSell command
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
    ATTACK_INTERVAL_MS: { label: "Intervalo entre ataques do personagem", unit: 'ms', min: 100, max: 10000, step: 100 },
    CREATURE_THINK_MS: { label: "Criaturas: intervalo de decisão (Canary: 1000)", unit: 'ms', min: 100, max: 10000, step: 100 },
    MELEE_MIN_GAP_MS: { label: "Criaturas: tempo mínimo entre dois melees (Canary: 1500)", unit: 'ms', min: 0, max: 10000, step: 100 },
    SKILL_RATE: { label: "Velocidade de treino de skill", unit: 'x', min: 0.1, max: 100, step: 0.5 },
    LOOT_RATE: { label: "Multiplicador de loot (chance de cada drop)", unit: 'x', min: 0.1, max: 100, step: 0.5 },
  },
  get: () => ({ XP_RATE, ATTACK_INTERVAL_MS, CREATURE_THINK_MS, MELEE_MIN_GAP_MS, SKILL_RATE, LOOT_RATE }),
  set: (v) => { ({ XP_RATE, ATTACK_INTERVAL_MS, CREATURE_THINK_MS, MELEE_MIN_GAP_MS, SKILL_RATE, LOOT_RATE } = v); },
});
defineTuning({
  id: 'ataque',
  title: "Ataque (fórmulas do Canary)",
  fields: {
    MELEE_FACTOR: { label: "Melee: fator (Canary: 0,085)", unit: '', min: 0, max: 1, step: 0.001 },
    DISTANCE_FACTOR: { label: "Distância: fator (Canary: 0,09)", unit: '', min: 0, max: 1, step: 0.001 },
    MELEE_DAMAGE_MULTIPLIER: { label: "Multiplicador de dano melee (vocations.xml: 1)", unit: 'x', min: 0, max: 10, step: 0.05 },
    DIST_DAMAGE_MULTIPLIER: { label: "Multiplicador de dano de distância (vocations.xml: 1)", unit: 'x', min: 0, max: 10, step: 0.05 },
    FIST_ATTACK: { label: "Soco: ataque", unit: '', min: 0, max: 1000, step: 1 },
    WAND_MANA_GENERATION: { label: "Wand: mana devolvida por tiro (parte da mana do item)", unit: '%', min: 0, max: 10, step: 0.05 },
    MONSTER_MELEE_SKILL_FACTOR: { label: "Melee de criatura (skill e attack): fator do skill", unit: '', min: 0, max: 10, step: 0.01 },
    MONSTER_MELEE_ATTACK_FACTOR: { label: "Melee de criatura (skill e attack): fator do attack", unit: '', min: 0, max: 10, step: 0.01 },
  },
  get: () => ({ MELEE_FACTOR, DISTANCE_FACTOR, MELEE_DAMAGE_MULTIPLIER, DIST_DAMAGE_MULTIPLIER, FIST_ATTACK, WAND_MANA_GENERATION, MONSTER_MELEE_SKILL_FACTOR, MONSTER_MELEE_ATTACK_FACTOR }),
  set: (v) => { ({ MELEE_FACTOR, DISTANCE_FACTOR, MELEE_DAMAGE_MULTIPLIER, DIST_DAMAGE_MULTIPLIER, FIST_ATTACK, WAND_MANA_GENERATION, MONSTER_MELEE_SKILL_FACTOR, MONSTER_MELEE_ATTACK_FACTOR } = v); },
});
defineTuning({
  id: 'defesa',
  title: "Defesa, armadura e mitigação (fórmulas do Canary)",
  fields: {
    DEFENSE_SCALE_SHIELD: { label: "Defesa: escala com escudo (Canary: 0,16)", unit: '', min: 0, max: 2, step: 0.001 },
    DEFENSE_SCALE_WEAPON: { label: "Defesa: escala com arma (Canary: 0,146)", unit: '', min: 0, max: 2, step: 0.001 },
    DEFENSE_SCALE_NONE: { label: "Defesa: escala sem escudo nem defesa (Canary: 0,15)", unit: '', min: 0, max: 2, step: 0.001 },
    DEFENSE_MULTIPLIER: { label: "Multiplicador de defesa (vocations.xml: 1)", unit: 'x', min: 0, max: 10, step: 0.05 },
    BLOCK_MAX: { label: "Bloqueios guardados (Canary: 2)", unit: '', min: 0, max: 20, step: 1 },
    BLOCK_RECHARGE_MS: { label: "Tempo para recarregar 1 bloqueio (Canary: 1000)", unit: 'ms', min: 100, max: 10000, step: 100 },
    MONSTER_MITIGATION_MAX: { label: "Mitigação das criaturas: máximo (Canary: 30%)", unit: '', min: 0, max: 100, step: 1 },
    FORGE_STACK_DEFENSE: { label: "Forge: defesa, armor e mitigação a mais por stack", unit: '%', min: 0, max: 2, step: 0.01 },
  },
  get: () => ({ DEFENSE_SCALE_SHIELD, DEFENSE_SCALE_WEAPON, DEFENSE_SCALE_NONE, DEFENSE_MULTIPLIER, BLOCK_MAX, BLOCK_RECHARGE_MS, MONSTER_MITIGATION_MAX, FORGE_STACK_DEFENSE }),
  set: (v) => { ({ DEFENSE_SCALE_SHIELD, DEFENSE_SCALE_WEAPON, DEFENSE_SCALE_NONE, DEFENSE_MULTIPLIER, BLOCK_MAX, BLOCK_RECHARGE_MS, MONSTER_MITIGATION_MAX, FORGE_STACK_DEFENSE } = v); },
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
    GROUND_SPEED: { label: "Velocidade do chão (passo das criaturas; grama: 150)", unit: '', min: 10, max: 1000, step: 10 },
    DIAGONAL_FACTOR: { label: "Custo do passo diagonal", unit: 'x', min: 1, max: 5, step: 0.1 },
    AGGRO_SQM: { label: "Distância de agro", unit: 'SQM', min: 0, max: 20, step: 1 },
    WANDER_MIN_MS: { label: "Pausa mínima ao vagar", unit: 'ms', min: 0, max: 20000, step: 100 },
    WANDER_MAX_MS: { label: "Pausa máxima ao vagar", unit: 'ms', min: 0, max: 20000, step: 100 },
  },
  get: () => ({ PLAYER_STEP_MS, GROUND_SPEED, DIAGONAL_FACTOR, AGGRO_SQM, WANDER_MIN_MS, WANDER_MAX_MS }),
  set: (v) => { ({ PLAYER_STEP_MS, GROUND_SPEED, DIAGONAL_FACTOR, AGGRO_SQM, WANDER_MIN_MS, WANDER_MAX_MS } = v); },
});
defineTuning({
  id: 'salas',
  title: "Salas",
  fields: {
    ROOM_CREATURES_BASE: { label: "Criaturas por sala: base", unit: '', min: 0, max: 100, step: 1 },
    ROOM_CREATURES_STEP: { label: "Criaturas a mais por sala", unit: '', min: 0, max: 20, step: 1 },
    ROOM_SAFE_SQM: { label: "Distância da entrada sem criaturas", unit: 'SQM', min: 0, max: 14, step: 1 },
    HUNT_RESTART_MS: { label: "Tempo para escolher (nova rodada ou lobby) depois do boss", unit: 'ms', min: 0, max: 60000, step: 500 },
  },
  get: () => ({ ROOM_CREATURES_BASE, ROOM_CREATURES_STEP, ROOM_SAFE_SQM, HUNT_RESTART_MS }),
  set: (v) => { ({ ROOM_CREATURES_BASE, ROOM_CREATURES_STEP, ROOM_SAFE_SQM, HUNT_RESTART_MS } = v); },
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
  title: "Morte e mochila",
  fields: {
    POTION_COOLDOWN_MS: { label: "Espera entre poções", unit: 'ms', min: 0, max: 10000, step: 100 },
    DEATH_RETURN_MS: { label: "Tempo para escolher (nova rodada ou lobby) depois de morrer", unit: 'ms', min: 0, max: 600000, step: 1000 },
    DEATH_XP_LOSS: { label: "XP perdida na morte (do level)", unit: '%', min: 0, max: 1, step: 0.01 },
    DEATH_GOLD_LOSS: { label: "Gold perdido na morte", unit: '%', min: 0, max: 1, step: 0.01 },
    BAG_SLOTS: { label: "Espaços na mochila", unit: '', min: 1, max: 500, step: 1 },
    OFFLINE_MAX_MS: { label: "Tempo offline máximo", unit: 'ms', min: 0, max: 604800000, step: 3600000 },
  },
  get: () => ({ POTION_COOLDOWN_MS, DEATH_RETURN_MS, DEATH_XP_LOSS, DEATH_GOLD_LOSS, BAG_SLOTS, OFFLINE_MAX_MS }),
  set: (v) => { ({ POTION_COOLDOWN_MS, DEATH_RETURN_MS, DEATH_XP_LOSS, DEATH_GOLD_LOSS, BAG_SLOTS, OFFLINE_MAX_MS } = v); },
});

// --- Light (E3) [OTCLIENT src/client/lightview.cpp] -------------------------
// The scene is drawn, then a light map multiplies it: the ambient light fills
// it, every light source adds a round glow. 255 = full day (the scene exactly
// as without light). Later the day/night cycle (SYS-08.07) moves AMBIENT_LIGHT.
export let AMBIENT_LIGHT = 140; // 0 (black) .. 255 (day); a hunt is a dim cave
export const AMBIENT_LIGHT_COLOR = 215; // 8-bit colour of the ambient light, white [OTCLIENT Color::from8bit]
export let LIGHT_SCALE = 1; // radius of a source = brightness x SQM x this
export let LIGHT_ON = 1; // 0 = no light map (speed, accessibility)
export const PLAYER_LIGHT = { brightness: 2, color: 215 }; // the character always sees around itself
defineTuning({
  id: 'luz',
  title: 'Luz (E3)',
  fields: {
    LIGHT_ON: { label: 'Luz ligada (1) ou desligada (0)', unit: '', min: 0, max: 1, step: 1 },
    AMBIENT_LIGHT: { label: 'Luz do ambiente (0 escuro, 255 dia claro)', unit: '', min: 0, max: 255, step: 5 },
    LIGHT_SCALE: { label: 'Alcance das fontes de luz', unit: 'x', min: 0.25, max: 4, step: 0.25 },
  },
  get: () => ({ LIGHT_ON, AMBIENT_LIGHT, LIGHT_SCALE }),
  set: (v) => { ({ LIGHT_ON, AMBIENT_LIGHT, LIGHT_SCALE } = v); },
});

// --- Charms (C4) -------------------------------------------------------------
// Slots for charms [CANARY iobestiary.cpp sendBuyCharmRune]: free 2, premium 6,
// Charm Expansion (Store) all. The game has no Premium nor Store: CHARM_EXPANSION_TEST
// = 1 gives the Charm Expansion (all slots, 25% off the removal fee) (BACKLOG).
export let CHARM_EXPANSION_TEST = 1; // [INFERIDO sem Store no jogo] 1 = Charm Expansion liberada
export let CHARM_SLOTS_FREE = 2; // [CANARY iobestiary.cpp limitRunes = 2] without Premium nor Charm Expansion
export let CHARM_REMOVE_FEE_PER_LEVEL = 100; // [CANARY iobestiary.cpp action 2: fee = level * 100]
defineTuning({
  id: 'charms',
  title: 'Charms (C4)',
  fields: {
    CHARM_EXPANSION_TEST: { label: 'Charm Expansion liberada sem Store (1 = sim)', unit: '', min: 0, max: 1, step: 1 },
    CHARM_SLOTS_FREE: { label: 'Charms ativos sem Charm Expansion', unit: '', min: 0, max: 25, step: 1 },
    CHARM_REMOVE_FEE_PER_LEVEL: { label: 'Gold por level para remover um charm', unit: 'gp', min: 0, max: 10000, step: 10 },
  },
  get: () => ({ CHARM_EXPANSION_TEST, CHARM_SLOTS_FREE, CHARM_REMOVE_FEE_PER_LEVEL }),
  set: (v) => { ({ CHARM_EXPANSION_TEST, CHARM_SLOTS_FREE, CHARM_REMOVE_FEE_PER_LEVEL } = v); },
});

// --- Prey (C6) [WIKI Prey_System] ---------------------------------------------
export let PREY_SLOTS_TEST = 1; // [INFERIDO sem Premium nem Store no jogo] 1 = os 3 slots abertos; 0 = só o slot free
export let PREY_REROLL_GOLD_PER_LEVEL = 150; // [WIKI Prey_System] 150 gold por level desde 17/12/2019 (o Canary usa 200)
export let PREY_FREE_REROLL_DAYS = 1; // [INFERIDO 20 h ~ 1 server save] dias entre listas grátis de um slot
defineTuning({
  id: 'prey',
  title: 'Prey (C6)',
  fields: {
    PREY_SLOTS_TEST: { label: 'Os 3 slots de prey sem Premium/Store (1 = sim)', unit: '', min: 0, max: 1, step: 1 },
    PREY_REROLL_GOLD_PER_LEVEL: { label: 'Gold por level para uma lista nova', unit: 'gp', min: 0, max: 10000, step: 10 },
    PREY_FREE_REROLL_DAYS: { label: 'Dias (server saves) entre listas grátis', unit: '', min: 0, max: 30, step: 1 },
  },
  get: () => ({ PREY_SLOTS_TEST, PREY_REROLL_GOLD_PER_LEVEL, PREY_FREE_REROLL_DAYS }),
  set: (v) => { ({ PREY_SLOTS_TEST, PREY_REROLL_GOLD_PER_LEVEL, PREY_FREE_REROLL_DAYS } = v); },
});

// --- Task Board e Bounty Talisman (C7) [WIKI Task_Board] [WIKI Bounty_Talisman] ---
export let BOUNTY_SILVER_CHANCE = 0.10; // [DESCONHECIDO a wiki não publica] chance de task silver (2x)
export let BOUNTY_GOLD_CHANCE = 0.03; // [DESCONHECIDO a wiki não publica] chance de task gold (4x)
export let BOUNTY_REROLL_POINTS = 5; // [DESCONHECIDO] bounty points para trocar a task sem reroll token
export let TALISMAN_STEPS = 10; // [DESCONHECIDO] degraus de cada melhoria do talismã até o teto da wiki
export let TALISMAN_STEP_COST = 10; // [DESCONHECIDO] o degrau n custa n x isto em bounty points (escala linear)
export const DELIVERY_COUNT = [10, 20]; // [INFERIDO a menor faixa da wiki Delivery_Task: 10-20] itens por entrega
defineTuning({
  id: 'taskboard',
  title: 'Task Board (C7)',
  fields: {
    BOUNTY_SILVER_CHANCE: { label: 'Chance de task silver (2x)', unit: '%', min: 0, max: 1, step: 0.01 },
    BOUNTY_GOLD_CHANCE: { label: 'Chance de task gold (4x)', unit: '%', min: 0, max: 1, step: 0.01 },
    BOUNTY_REROLL_POINTS: { label: 'Bounty points para trocar a task sem token', unit: '', min: 0, max: 1000, step: 1 },
    TALISMAN_STEPS: { label: 'Degraus de cada melhoria do talismã', unit: '', min: 1, max: 100, step: 1 },
    TALISMAN_STEP_COST: { label: 'Custo do degrau n do talismã (n x isto)', unit: '', min: 0, max: 1000, step: 1 },
  },
  get: () => ({ BOUNTY_SILVER_CHANCE, BOUNTY_GOLD_CHANCE, BOUNTY_REROLL_POINTS, TALISMAN_STEPS, TALISMAN_STEP_COST }),
  set: (v) => { ({ BOUNTY_SILVER_CHANCE, BOUNTY_GOLD_CHANCE, BOUNTY_REROLL_POINTS, TALISMAN_STEPS, TALISMAN_STEP_COST } = v); },
});

// --- Echo Raids (F1) [WIKI Echo_Raid, Echo_Warden] ---------------------------------
// [DESCONHECIDO] values are not published: each one has a BACKLOG.md line.
export let ECHO_TRIGGER_CHANCE = 0.005; // [INFERIDO] the wiki says "small chance" per creature death
export let ECHO_AREA_COOLDOWN_MIN_MS = 20 * 60000; // [WIKI Echo_Raid] "around 20-30 minutes" before the area can have another
export let ECHO_AREA_COOLDOWN_MAX_MS = 30 * 60000; // [WIKI Echo_Raid]
export let ECHO_LIFETIME_MS = 10 * 60000; // [WIKI Echo_Raid, Echo_Warden] the creatures stay 10 minutes, then disappear
export let ECHO_NORMAL_SHARE = 0.5; // [INFERIDO] normal pack vs influenced pack, split not published
export let ECHO_WARDEN_CHANCE = 0.10; // [WIKI Echo_Raid]
export let ECHO_WARDEN_CHANCE_BESTIARY = 0.20; // [WIKI Echo_Raid] "doubled" with the bestiary (complete entry: [INFERIDO])
export let ECHO_PACK_NORMAL = 8; // [WIKI Echo_Raid] 8 regular creatures
export let ECHO_PACK_INFLUENCED = 4; // [WIKI Echo_Raid] 4 influenced creatures
export let ECHO_WARDEN_HP_FACTOR = 3; // [INFERIDO] "stronger version", factor not published
export let ECHO_WARDEN_DMG_FACTOR = 1.5; // [INFERIDO]
export let ECHO_EMPOWER_RADIUS = 5; // [INFERIDO] SQM around the Warden, "nearby" not published
export let ECHO_EMPOWER_FACTOR = 0.25; // [INFERIDO] +25% HP and damage on empowered creatures
export const ECHO_CATALYST_WEIGHTS = { lesser: 70, normal: 25, greater: 5 }; // [INFERIDO] "one random catalyst", split not published
const echoLeaf = (key, label, unit, min, max, step, get, set) => ({ key, field: { label, unit, min, max, step }, get, set });
defineTuningLeaves({
  id: 'echo',
  title: 'Echo Raids',
  items: [
    echoLeaf('ECHO_TRIGGER_CHANCE', 'Chance de uma morte disparar uma raid', '%', 0, 1, 0.001, () => ECHO_TRIGGER_CHANCE, (x) => { ECHO_TRIGGER_CHANCE = x; }),
    echoLeaf('ECHO_AREA_COOLDOWN_MIN_MS', 'Espera mínima da área entre raids', 'ms', 0, 7200000, 60000, () => ECHO_AREA_COOLDOWN_MIN_MS, (x) => { ECHO_AREA_COOLDOWN_MIN_MS = x; }),
    echoLeaf('ECHO_AREA_COOLDOWN_MAX_MS', 'Espera máxima da área entre raids', 'ms', 0, 7200000, 60000, () => ECHO_AREA_COOLDOWN_MAX_MS, (x) => { ECHO_AREA_COOLDOWN_MAX_MS = x; }),
    echoLeaf('ECHO_LIFETIME_MS', 'Tempo de vida das criaturas da raid', 'ms', 0, 3600000, 60000, () => ECHO_LIFETIME_MS, (x) => { ECHO_LIFETIME_MS = x; }),
    echoLeaf('ECHO_NORMAL_SHARE', 'Parte das raids com criaturas normais (resto: influenced)', '%', 0, 1, 0.01, () => ECHO_NORMAL_SHARE, (x) => { ECHO_NORMAL_SHARE = x; }),
    echoLeaf('ECHO_WARDEN_CHANCE', 'Chance de Echo Warden', '%', 0, 1, 0.01, () => ECHO_WARDEN_CHANCE, (x) => { ECHO_WARDEN_CHANCE = x; }),
    echoLeaf('ECHO_WARDEN_CHANCE_BESTIARY', 'Chance de Echo Warden com o bestiary completo', '%', 0, 1, 0.01, () => ECHO_WARDEN_CHANCE_BESTIARY, (x) => { ECHO_WARDEN_CHANCE_BESTIARY = x; }),
    echoLeaf('ECHO_PACK_NORMAL', 'Criaturas normais por raid', '', 0, 50, 1, () => ECHO_PACK_NORMAL, (x) => { ECHO_PACK_NORMAL = x; }),
    echoLeaf('ECHO_PACK_INFLUENCED', 'Criaturas influenced por raid', '', 0, 50, 1, () => ECHO_PACK_INFLUENCED, (x) => { ECHO_PACK_INFLUENCED = x; }),
    echoLeaf('ECHO_WARDEN_HP_FACTOR', 'Vida do Echo Warden', 'x', 1, 50, 0.1, () => ECHO_WARDEN_HP_FACTOR, (x) => { ECHO_WARDEN_HP_FACTOR = x; }),
    echoLeaf('ECHO_WARDEN_DMG_FACTOR', 'Dano do Echo Warden', 'x', 1, 20, 0.1, () => ECHO_WARDEN_DMG_FACTOR, (x) => { ECHO_WARDEN_DMG_FACTOR = x; }),
    echoLeaf('ECHO_EMPOWER_RADIUS', 'Raio do fortalecimento do Warden', 'SQM', 0, 20, 1, () => ECHO_EMPOWER_RADIUS, (x) => { ECHO_EMPOWER_RADIUS = x; }),
    echoLeaf('ECHO_EMPOWER_FACTOR', 'Vida e dano a mais das criaturas fortalecidas', '%', 0, 5, 0.05, () => ECHO_EMPOWER_FACTOR, (x) => { ECHO_EMPOWER_FACTOR = x; }),
    ...leaves('ECHO_CATALYST_WEIGHTS', ECHO_CATALYST_WEIGHTS, ([k]) => ({ label: `Peso do catalyst ${{ lesser: 'Lesser', normal: 'comum', greater: 'Greater' }[k]}`, unit: '', min: 0, max: 1000, step: 1 })),
  ],
});

// --- Bosstiary (C8) --------------------------------------------------------------
// The global sets the category by the boss cooldown [WIKI Bosstiary_Categories]; the
// game has one cooldown for all (20 min), so the hunt tier decides it [PROPOSTA]:
// tier < ARCHFOE Bane, tier < NEMESIS Archfoe, else Nemesis.
export let BOSSTIARY_ARCHFOE_TIER = 2; // [PROPOSTA] tiers 0-1 Bane
export let BOSSTIARY_NEMESIS_TIER = 4; // [PROPOSTA] tiers 2-3 Archfoe, 4-5 Nemesis
export let BOOSTED_BOSS_COOLDOWN_DAYS = 0; // [INFERIDO] the wiki has no cooldown for the boosted boss (the creature has 30 days)
defineTuning({
  id: 'bosstiary',
  title: 'Bosstiary (C8)',
  fields: {
    BOSSTIARY_ARCHFOE_TIER: { label: 'Tier da hunt a partir do qual o boss é Archfoe', unit: '', min: 0, max: 10, step: 1 },
    BOSSTIARY_NEMESIS_TIER: { label: 'Tier da hunt a partir do qual o boss é Nemesis', unit: '', min: 0, max: 10, step: 1 },
    BOOSTED_BOSS_COOLDOWN_DAYS: { label: 'Dias até o boss do dia poder repetir (0 = sem espera)', unit: 'dias', min: 0, max: 13, step: 1 },
  },
  get: () => ({ BOSSTIARY_ARCHFOE_TIER, BOSSTIARY_NEMESIS_TIER, BOOSTED_BOSS_COOLDOWN_DAYS }),
  set: (v) => { ({ BOSSTIARY_ARCHFOE_TIER, BOSSTIARY_NEMESIS_TIER, BOOSTED_BOSS_COOLDOWN_DAYS } = v); },
});

// --- Soulpit (C9) ------------------------------------------------------------------
// Numbers the wiki does not publish (BACKLOG.md); the published ones are in src/data/soulpit.js.
export let SOUL_CORE_CHANCE = 0.005; // [DESCONHECIDO] chance of a core per kill of a bestiary creature
export let SOUL_CORE_FIENDISH_CHANCE = 0.15; // [WIKI Soul_Core] "approximately 15% to 20%" per fiendish kill
export let SOULPIT_RESILIENCE_START = 3; // [DESCONHECIDO] damage taken divided by this when the creature appears...
export let SOULPIT_RESILIENCE_MS = 30000; // [DESCONHECIDO] ...falling linearly to normal in this time
export let SOULPIT_ENRAGE_DAMAGE = 0.5; // [DESCONHECIDO] Enrage: damage up to +50% as HP falls to 0 (Canary has only the resilience)
export let SOULPIT_OVERPOWER_CRIT_CHANCE = 0.5; // [CANARY soulpit.lua overpowerSoulPit.criticalChance 50]
export let SOULPIT_OVERPOWER_CRIT_DAMAGE = 0.25; // [CANARY soulpit.lua overpowerSoulPit.criticalDamage 25]
export let SOULPIT_LARGE_OBELISK_RUNS = 758; // [WIKI Soulpit] wins for the Large Obelisk; the prize itself is BACKLOG
defineTuning({
  id: 'soulpit',
  title: 'Soulpit (C9)',
  fields: {
    SOUL_CORE_CHANCE: { label: 'Chance de Soul Core por kill (criatura comum)', unit: '%', min: 0, max: 1, step: 0.001 },
    SOUL_CORE_FIENDISH_CHANCE: { label: 'Chance de Soul Core por kill de fiendish', unit: '%', min: 0, max: 1, step: 0.01 },
    SOULPIT_RESILIENCE_START: { label: 'Resiliência inicial (dano recebido dividido por)', unit: 'x', min: 1, max: 20, step: 0.5 },
    SOULPIT_RESILIENCE_MS: { label: 'Tempo até a resiliência voltar ao normal', unit: 'ms', min: 0, max: 600000, step: 1000 },
    SOULPIT_ENRAGE_DAMAGE: { label: 'Enrage: dano a mais com a vida em 0', unit: '%', min: 0, max: 5, step: 0.05 },
    SOULPIT_OVERPOWER_CRIT_CHANCE: { label: 'Overpower: chance de crítico', unit: '%', min: 0, max: 1, step: 0.05 },
    SOULPIT_OVERPOWER_CRIT_DAMAGE: { label: 'Overpower: dano a mais do crítico', unit: '%', min: 0, max: 5, step: 0.05 },
    SOULPIT_LARGE_OBELISK_RUNS: { label: 'Vitórias para o Large Obelisk (prêmio ainda no BACKLOG)', unit: '', min: 1, max: 10000, step: 1 },
  },
  get: () => ({ SOUL_CORE_CHANCE, SOUL_CORE_FIENDISH_CHANCE, SOULPIT_RESILIENCE_START, SOULPIT_RESILIENCE_MS, SOULPIT_ENRAGE_DAMAGE, SOULPIT_OVERPOWER_CRIT_CHANCE, SOULPIT_OVERPOWER_CRIT_DAMAGE, SOULPIT_LARGE_OBELISK_RUNS }),
  set: (v) => { ({ SOUL_CORE_CHANCE, SOUL_CORE_FIENDISH_CHANCE, SOULPIT_RESILIENCE_START, SOULPIT_RESILIENCE_MS, SOULPIT_ENRAGE_DAMAGE, SOULPIT_OVERPOWER_CRIT_CHANCE, SOULPIT_OVERPOWER_CRIT_DAMAGE, SOULPIT_LARGE_OBELISK_RUNS } = v); },
});
