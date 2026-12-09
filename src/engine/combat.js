// Combat formulas of the Tibia global 15.25 model, reimplemented from Canary
// (Hokz/canary f6b81a8). Pure: numbers in, numbers out; rolls use the state's
// seeded RNG. Constants in src/data/balance.js.
import * as B from '../data/balance.js';
import { nextFloat } from './rng.js';

// --- Rolls (src/utils/tools.cpp) -----------------------------------------------

// uniform_random(a, b): an integer from a to b, both included.
export function uniform(s, a, b) {
  const lo = Math.ceil(Math.min(a, b)), hi = Math.floor(Math.max(a, b));
  if (hi <= lo) return lo;
  return lo + Math.min(hi - lo, Math.floor(nextFloat(s) * (hi - lo + 1)));
}

// normal_random(a, b): v from a normal distribution (mean 0.5, sd 0.25), drawn
// again while outside 0..1; result a + lround(v * (b - a)). Box-Muller here.
export function normal(s, a, b) {
  let v;
  do {
    const u1 = Math.max(nextFloat(s), 1e-12), u2 = nextFloat(s);
    v = 0.5 + 0.25 * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  } while (v < 0 || v > 1);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return lo + Math.round(v * (hi - lo));
}

// --- Player attack (src/items/weapons/weapons.cpp) ----------------------------
const lv5 = (level) => Math.floor(level / 5); // C++ integer division

// Weapons::getMaxWeaponDamage (melee): 0 without attack.
export function maxMelee(level, skill, attack) {
  return attack > 0 ? Math.round(B.MELEE_FACTOR * B.ATTACK_FACTOR * attack * skill + lv5(level)) : 0;
}

/**
 * Melee weapon (sword, axe, club). raw: { attack, elementAttack } raw item values.
 * Returns { min, max, physicalShare }: the rolled damage is split physical :
 * element by the raw values (WeaponMelee / Weapon::internalUseWeapon).
 */
export function meleeRange(level, skill, raw) {
  const phys = Math.max(0, raw.attack ?? 0), elem = raw.elementAttack ?? 0;
  const total = phys + elem;
  const max = Math.trunc(maxMelee(level, skill, B.effectiveAttack(total)) * B.MELEE_DAMAGE_MULTIPLIER);
  // getWeaponDamage: min 0 without physical attack; with an element the split path
  // (line ~214) always uses level/5. normal_random takes min > max as well.
  const min = phys > 0 || elem > 0 ? lv5(level) : 0;
  return { min, max, physicalShare: total > 0 ? phys / total : 1 };
}

// Weapon::useFist: attack 7 (no compensation), damage 0 .. max.
export function fistRange(level, fistSkill) {
  return { min: 0, max: maxMelee(level, fistSkill, B.FIST_ATTACK), physicalShare: 1 };
}

/**
 * Distance (bow/crossbow + ammunition, or a throwing weapon). raw: { attack,
 * elementAttack } (bow + ammunition). WeaponDistance::getWeaponDamage: against a
 * creature, elemental ammunition halves min and max.
 */
export function distanceRange(level, skill, raw) {
  const elem = raw.elementAttack ?? 0;
  const attack = B.effectiveAttack((raw.attack ?? 0) + elem);
  let min = lv5(level);
  let max = Math.round(B.DISTANCE_FACTOR * B.ATTACK_FACTOR * skill * attack + min);
  if (elem) { max = Math.trunc(max / 2); min = Math.trunc(min / 2); }
  const total = (raw.attack ?? 0) + elem;
  return { min, max: Math.trunc(max * B.DIST_DAMAGE_MULTIPLIER), physicalShare: total > 0 ? (raw.attack ?? 0) / total : 1 };
}

// Wands and rods: the item's own range (WeaponWand).
export function wandRange(w) {
  return { min: w.min, max: w.max, physicalShare: 0 };
}

// --- Monster attack -----------------------------------------------------------

// Weapons::getMaxMeleeDamage: a melee given by skill and attack (rounded up).
export function monsterMeleeMax(skill, attack) {
  return Math.ceil(skill * attack * B.MONSTER_MELEE_SKILL_FACTOR + attack * B.MONSTER_MELEE_ATTACK_FACTOR);
}

// [min, max] of a creature's melee: explicit min/max, else skill and attack.
export function monsterMeleeRange(m) {
  if (m.meleeSkill && m.meleeAttack) return [0, monsterMeleeMax(m.meleeSkill, m.meleeAttack)];
  return [m.minHit ?? 0, m.maxHit ?? 0];
}
