// Combat formulas of the Tibia global, ported from Canary main 666a60f6
// (Hokz/canary) in M23.1: each constant names its source [CANARY file:function].
// Hit chance and critical keep the TibiaWiki values [WIKI] the Canary also uses.
// Pure: numbers in, numbers out; rolls use the state's seeded RNG. Constants in
// src/data/balance.js.
import * as B_ from '../data/balance.js';
import { nextFloat } from './rng.js';

// --- Rolls (src/utils/tools.cpp) -----------------------------------------------

// uniform_random(a, b): an integer from a to b, both included.
export function uniform(s, a, b) {
  const lo = Math.ceil(Math.min(a, b)), hi = Math.floor(Math.max(a, b));
  if (hi <= lo) return lo;
  return lo + Math.min(hi - lo, Math.floor(nextFloat(s) * (hi - lo + 1)));
}

// normal_random(a, b) [CANARY tools.cpp normal_random]: v from a normal
// distribution (mean 0.5, sd 0.25), drawn again while outside 0..1; result
// min(a, b) + round(v * |b - a|). Box-Muller here.
export function normal(s, a, b) {
  let v;
  do {
    const u1 = Math.max(nextFloat(s), 1e-12), u2 = nextFloat(s);
    v = 0.5 + 0.25 * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  } while (v < 0 || v > 1);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return lo + Math.round(v * (hi - lo));
}
export const normalRandom = normal;
export const uniformRandom = uniform;

// --- Fight modes [CANARY player.cpp] ---------------------------------------------
export const FIGHT_MODES = ['offensive', 'balanced', 'defensive'];
// getAttackFactor: offensive 1, balanced 0.75, defensive 0.5
export const attackFactor = (mode) => B_.FIGHT_ATTACK_FACTOR[mode] ?? 1;
// getDefenseFactor: offensive 0.5 and balanced 0.75 while the player attacked
// within its attack interval, else 1; defensive 1
export const defenseFactor = (mode, attackedRecently) => (attackedRecently ? B_.FIGHT_DEFENSE_FACTOR[mode] ?? 1 : 1);
// getCombatTacticsMitigation: offensive 0.8, balanced 1, defensive 1.2
export const mitigationFactor = (mode) => B_.FIGHT_MITIGATION_FACTOR[mode] ?? 1;

// --- Player attack [CANARY weapons.cpp] -------------------------------------------

// Weapons::getMaxWeaponDamage: melee round(0.085 * factor * attack * skill + level/5),
// 0 without attack; distance 0.09. level / 5 is an integer division.
export function maxWeaponDamage(level, skill, attack, factor, melee) {
  const lv = Math.floor(level / 5);
  if (melee) return attack > 0 ? Math.round(B_.MELEE_FACTOR * factor * attack * skill + lv) : 0;
  return Math.round(B_.DISTANCE_FACTOR * factor * attack * skill + lv);
}

// WeaponMelee::getWeaponDamage: attack = physical + elemental of the weapon;
// max x meleeDamageMultiplier; min level/5 when the weapon has physical attack,
// else 0. The roll is split into physical and elemental parts by the attack values
// (Weapon::internalUseWeapon).
export function meleeRange(level, skill, raw, factor = 1, mult = B_.MELEE_DAMAGE_MULTIPLIER) {
  const phys = Math.max(0, raw.attack ?? 0), elem = raw.elementAttack ?? 0;
  const total = phys + elem;
  const max = Math.trunc(maxWeaponDamage(level, skill, total, factor, true) * mult);
  const min = phys > 0 ? Math.min(max, Math.floor(level / 5)) : 0;
  return { min, max, physicalShare: total > 0 ? phys / total : 1 };
}

// Weapon::useFist: attack 7, skill fist, normal_random(0, max).
export function fistRange(level, fistSkill, factor = 1) {
  return { min: 0, max: maxWeaponDamage(level, fistSkill, B_.FIST_ATTACK, factor, true), physicalShare: 1 };
}

// WeaponDistance::getWeaponDamage: attack = ammunition + bow (+ the element of the
// ammunition); min = level/5, max = round(0.09 * factor * skill * attack + min);
// with an element, against a creature, both halved; max x distDamageMultiplier.
export function distanceRange(level, skill, raw, factor = 1, mult = B_.DIST_DAMAGE_MULTIPLIER) {
  const phys = Math.max(0, raw.attack ?? 0), elem = raw.elementAttack ?? 0;
  const total = phys + elem;
  let min = Math.floor(level / 5);
  let max = Math.round(B_.DISTANCE_FACTOR * factor * skill * total + min);
  if (elem) { max = Math.trunc(max / 2); min = Math.trunc(min / 2); }
  max = Math.trunc(max * mult);
  return { min: Math.min(min, max), max, physicalShare: total > 0 ? phys / total : 1 };
}

// Hit chance (%) by distance and distance skill [CANARY weapons.cpp
// WeaponDistance::useWeapon], up to 7 SQM. kind: 'throw' (one-handed, max 75) or
// 'bow' (bows and crossbows, max 90). The bow's own hit chance is added on top.
const cap = (s, n) => Math.min(s, n);
const HIT = {
  throw: [null, (s) => cap(s, 74) + 1, (s) => Math.trunc(cap(s, 28) * 2.4) + 8, (s) => Math.trunc(cap(s, 45) * 1.55) + 6, (s) => Math.trunc(cap(s, 58) * 1.25) + 3, (s) => cap(s, 74) + 1, (s) => Math.trunc(cap(s, 90) * 0.8) + 3, (s) => Math.trunc(cap(s, 104) * 0.7) + 2],
  bow: [null, (s) => Math.trunc(cap(s, 74) * 1.2) + 1, (s) => Math.trunc(cap(s, 28) * 3.2), (s) => cap(s, 45) * 2, (s) => Math.trunc(cap(s, 58) * 1.55), (s) => Math.trunc(cap(s, 74) * 1.2) + 1, (s) => cap(s, 90), (s) => cap(s, 90)],
};
export function hitChance(kind, distance, skill, modifier = 0) {
  const f = HIT[kind][Math.max(1, Math.min(7, distance))];
  return f(skill) + modifier;
}

// Wands and rods: normal_random(minChange, maxChange) of the item [CANARY WeaponWand].
export function wandRange(w) {
  return { min: w.min, max: w.max, physicalShare: 0 };
}

// --- Monster attack -----------------------------------------------------------

// Weapons::getMaxMeleeDamage: a melee given by skill and attack (rounded up).
export function monsterMeleeMax(skill, attack) {
  return Math.ceil(skill * attack * B_.MONSTER_MELEE_SKILL_FACTOR + attack * B_.MONSTER_MELEE_ATTACK_FACTOR);
}

// Monster::getAttackMultiplier [CANARY monster.cpp]: x (1.35 + (stacks - 1) * 0.1)
// with forge stacks; 1 without.
export function forgeAttackMultiplier(stacks) {
  return stacks > 0 ? B_.FORGE_ATTACK_BASE + (stacks - 1) * B_.FORGE_ATTACK_PER_STACK : 1;
}

// Creature::getStepDuration [CANARY creature.cpp/.hpp]: step speed
// floor(857.36 * ln(speed + 261.29) - 4795.01 + 0.5), duration
// floor(1000 * groundSpeed / stepSpeed) rounded up to the server beat (50 ms).
export function stepDuration(speed, groundSpeed = B_.GROUND_SPEED) {
  let step = 1;
  if (speed > -B_.SPEED_B) step = Math.max(1, Math.floor(B_.SPEED_A * Math.log(speed + B_.SPEED_B) + B_.SPEED_C + 0.5));
  const d = Math.floor((1000 * groundSpeed) / step);
  return Math.ceil(d / B_.SERVER_BEAT) * B_.SERVER_BEAT;
}

// --- Defense [CANARY creature.cpp Creature::blockHit] -------------------------------
// Order of a hit: (1) absorption % of items, (2) immunity to the element, (3)
// defense (needs a block charge), (4) armor, (5) mitigation (not life/mana drain,
// agony), (6) creatures: the element modifier last. Never negative.

// (1) absorption [CANARY creature.cpp applyAbsorbDamageModifications]: the items'
// % for the type are added up (getAbsorbPercent) and d -= round(d * total / 100).
export function applyProtections(d, percents) {
  const total = percents.reduce((a, p) => a + p, 0);
  return total ? d - Math.round((d * total) / 100) : d;
}

// (4) armor > 3: uniform(armor/2, armor - (armor % 2 + 1)); 1 to 3: 1.
export function armorRange(t) {
  t = Math.floor(t);
  if (t > 3) return [Math.floor(t / 2), t - ((t % 2) + 1)];
  return t > 0 ? [1, 1] : [0, 0];
}

// Block counter [CANARY creature.cpp onAttacked/blockTicks]: every creature and
// the player have up to 2 charges, +1 per 1000 ms of game time; a hit that allows
// defense takes one, if any. Starts full (2; the spec's choice, Canary starts at 0).
// who.block = { n, at }. Returns true if a charge was used.
export function useBlock(s, who) {
  const b = (who.block ??= { n: B_.BLOCK_MAX, at: s.timeMs });
  const gained = Math.floor((s.timeMs - b.at) / B_.BLOCK_RECHARGE_MS);
  if (gained > 0) { b.n = Math.min(B_.BLOCK_MAX, b.n + gained); b.at += gained * B_.BLOCK_RECHARGE_MS; }
  if (b.n >= B_.BLOCK_MAX) b.at = s.timeMs;
  if (b.n <= 0) return false;
  b.n--;
  return true;
}

/**
 * One hit. stats: { defense, armor, mitigation (%), protections: { type: [p...] },
 * elements: { type: % } }. opts: { defense: bool, armor: bool, element, who }:
 * a hit that checks defense or armor takes a block charge of `who` (useBlock);
 * the defense needs one (tests may pass blocks: true/false instead of who).
 * Returns { dmg, block, charged }: block is 'none' when dmg > 0, else why nothing
 * got through (M22.2, Tibia's effects): 'miss' (rolled 0), 'defense' (shield or
 * weapon defense, or mitigation), 'armor' (armor: yellow spark), 'immune'
 * (protection or element resistance took it all). Never dmg 0 with 'none'.
 */
export function blockHit(s, d, stats, opts) {
  const type = opts.element ?? 'physical';
  if (d <= 0) return { dmg: 0, block: 'miss', charged: false };
  d = applyProtections(d, stats.protections?.[type] ?? []); // (1) absorption
  if (d <= 0) return { dmg: 0, block: 'immune', charged: false };
  const mod = stats.elements?.[type] ?? 0;
  if (mod >= 100) return { dmg: 0, block: 'immune', charged: false }; // (2) immune: puff
  let charged = false;
  if (opts.defense || opts.armor) charged = opts.who ? useBlock(s, opts.who) : opts.blocks ?? true;
  if (opts.defense && charged && stats.defense > 0) { // (3)
    const def = Math.floor(stats.defense);
    d -= uniform(s, Math.floor(def / 2), def);
    if (d <= 0) return { dmg: 0, block: 'defense', charged }; // skips the armor
  }
  if (opts.armor && stats.armor > 0) { // (4)
    const [lo, hi] = armorRange(stats.armor);
    d -= lo === hi ? lo : uniform(s, lo, hi);
    if (d <= 0) return { dmg: 0, block: 'armor', charged };
  }
  // (5) mitigation [CANARY creature.cpp mitigateDamage]: not life/mana drain, agony
  if (stats.mitigation && !B_.NOT_MITIGABLE.includes(type)) d = Math.trunc(d - (d * stats.mitigation) / 100);
  if (d <= 0) return { dmg: 0, block: 'armor', charged };
  if (mod) d = Math.round(d * ((100 - mod) / 100)); // (6) the creature's element modifier
  if (d <= 0) return { dmg: 0, block: 'immune', charged };
  return { dmg: d, block: 'none', charged };
}

// A creature's numbers [CANARY monster.cpp getDefense/getArmor/getMitigation]:
// defense, armor and mitigation x (1 + 0.1 * forge stacks), mitigation up to 30%.
// The mini boss is not here: it multiplies only HP, damage and XP.
// defFactor is the balance factor of the creature (M16, the user's).
export function creatureDefense(m, c, fiendishStacks = 15) {
  const stacks = c?.fiendish ? fiendishStacks : c?.stacks ?? 0;
  const k = 1 + B_.FORGE_STACK_DEFENSE * stacks;
  return {
    defense: (m.defense ?? 0) * k * (m.defFactor ?? 1),
    armor: (m.armor ?? 0) * k * (m.defFactor ?? 1),
    mitigation: Math.min(B_.MONSTER_MITIGATION_MAX, (m.mitigation ?? 0) * k),
    elements: m.elements ?? {},
  };
}

/**
 * The player's defense [CANARY player.cpp Player::getDefense]. weapon: weaponOf();
 * shield: item or null; skillOf(name) -> skill; factor: defenseFactor().
 *   shield: shield + weapon extra defense, skill shielding, scale 0.16
 *   weapon with defense: defense + extra, its skill, scale 0.146 (0.15 at 0 defense)
 *   no weapon: 7, skill fist, scale 0.15
 * def = trunc((skill / 4 + 2.23) * value * factor * scale * defenseMultiplier)
 */
export function playerDefense(skillOf, weapon, shield, factor = 1, mode = 'balanced') {
  let value = B_.FIST_ATTACK, skill = skillOf('fist'), scale = B_.DEFENSE_SCALE_NONE;
  if (!weapon.fist) {
    value = (weapon.defense ?? 0) + (weapon.extraDefense ?? 0);
    skill = weapon.type === 'wand' ? 0 : skillOf(weapon.type === 'distance' ? 'distance' : weapon.skill ?? 'sword'); // getWeaponSkill: wands 0
    if ((weapon.defense ?? 0) > 0) scale = B_.DEFENSE_SCALE_WEAPON;
  }
  if (shield) {
    value = (shield.defense ?? 0) + (weapon.fist ? 0 : weapon.extraDefense ?? 0);
    skill = skillOf('shielding');
    scale = B_.DEFENSE_SCALE_SHIELD;
  }
  if (skill === 0) return mode === 'defensive' ? 2 : 1;
  return Math.trunc((skill / 4 + 2.23) * value * factor * scale * B_.DEFENSE_MULTIPLIER);
}

/**
 * The player's mitigation in % [CANARY player_wheel.cpp calculateMitigation]. prof:
 * the vocation's { skillFactor, primaryShield, secondaryShield }; mode: fight mode.
 * Shield: its defense x primary (a spellbook: secondary as distance factor);
 * one-handed weapon: + extra defense, primary; two-handed: defense + extra,
 * secondary; bow/crossbow: secondary as distance factor.
 */
export function playerMitigation(shielding, prof, weapon, twoHanded, shield, mode = 'balanced') {
  let def = 0, shieldF = 1, distF = 1;
  if (shield) {
    if (shield.spellbook) distF = prof.secondaryShield;
    else shieldF = prof.primaryShield;
    def = shield.defense ?? 0;
  }
  if (!weapon.fist) {
    if (weapon.type === 'distance' && weapon.ammo) distF = prof.secondaryShield; // bow / crossbow
    else if (twoHanded) { def = (weapon.defense ?? 0) + (weapon.extraDefense ?? 0); shieldF = prof.secondaryShield; }
    else { def += weapon.extraDefense ?? 0; shieldF = prof.primaryShield; }
  }
  if (!shield) shielding = 0; // user 2026-12-10: shielding counts only with a shield (Canary counts it always)
  return Math.ceil(((shielding * prof.skillFactor + shieldF * def) / 100) * mitigationFactor(mode) * distF * 100) / 100;
}

// --- Critical hit (M14.3) -------------------------------------------------------
// [WIKI] 5% chance, +10% damage for everyone; [CANARY combat.cpp] roll
// uniform_random(1, 10000) <= chance, multiplier 1 + bonus / 10000.
export function critical(s, chance = B_.CRIT_CHANCE, bonus = B_.CRIT_BONUS) {
  const crit = chance > 0 && uniform(s, 1, B_.CRIT_ROLL) <= chance;
  return { crit, mult: crit ? 1 + bonus / 10000 : 1 };
}
