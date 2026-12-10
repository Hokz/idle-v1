// Combat formulas of the Tibia global (M14): TibiaWiki Formulae [WIKI] first,
// Canary (Hokz/canary f6b81a8) where the wiki has none [CANARY], [ESTIMADO] where
// the global publishes nothing. Pure: numbers in, numbers out; rolls use the state's
// seeded RNG. Constants in src/data/balance.js.
import * as B_ from '../data/balance.js';
const B_eff = (raw) => B_.effectiveAttack(raw);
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

// --- Base damage by level [WIKI Formulae] ---------------------------------------
// S = floor((sqrt(2L + 2025) + 5) / 10); B = floor((L + 1000) / S) + 50S - 450.
// +1 every 5 levels up to 500, every 6 up to 1100, every 7 up to 1800...
export function baseDamage(level) {
  const S = Math.floor((Math.sqrt(2 * level + 2025) + 5) / 10);
  return Math.floor((level + 1000) / S) + 50 * S - 450;
}

// [ESTIMADO] damage range around the published average: B .. 2*avg - B, rolled
// with normal_random (concentrated in the middle).
const spread = (B, avg) => ({ min: B, max: Math.max(B, 2 * avg - B) });

// --- Player attack [WIKI Formulae] -----------------------------------------------

// Melee: avg = B + floor(floor(1.2 * W) * (skill + 4) / 28). W = physical +
// elemental attack of the weapon [CANARY]; the roll is split by the raw values.
export function meleeRange(level, skill, raw) {
  const phys = Math.max(0, raw.attack ?? 0), elem = raw.elementAttack ?? 0;
  const total = phys + elem;
  const B = baseDamage(level);
  const avg = B + Math.floor(Math.floor(B_eff(total)) * (skill + B_.SKILL_ADD) / B_.SKILL_DIV);
  return { ...spread(B, avg), avg, physicalShare: total > 0 ? phys / total : 1 };
}

// Fist [CANARY Weapon::useFist]: W = 7 without the 1.2 compensation.
export function fistRange(level, fistSkill) {
  const B = baseDamage(level);
  const avg = B + Math.floor(B_.FIST_ATTACK * (fistSkill + B_.SKILL_ADD) / B_.SKILL_DIV);
  return { ...spread(B, avg), avg, physicalShare: 1 };
}

// Distance: avg = floor(1.2 * atk * (skill + 4) / 28) + B + extra; atk =
// ammunition + bow modifier (throwing weapons: their own attack), extra = 0
// (no proficiency in the game). Element split as in melee.
export function distanceRange(level, skill, raw) {
  const phys = Math.max(0, raw.attack ?? 0), elem = raw.elementAttack ?? 0;
  const total = phys + elem;
  const B = baseDamage(level);
  const avg = Math.floor(B_eff(total) * (skill + B_.SKILL_ADD) / B_.SKILL_DIV) + B;
  return { ...spread(B, avg), avg, physicalShare: total > 0 ? phys / total : 1 };
}

// Hit chance (%) by distance and distance skill [WIKI Formulae]; 7 SQM [CANARY
// WeaponDistance::useWeapon]. kind: 'throw' (one-handed, cap 75) or 'bow' (cap 90).
// The bow's hit modifier is added on top.
const HIT = {
  throw: [null, (s) => s + 1, (s) => 2.4 * s + 8, (s) => 1.55 * s + 6, (s) => 1.25 * s + 3, (s) => s + 1, (s) => 0.8 * s + 3, (s) => Math.floor(Math.min(s, 104) * 0.7) + 2],
  bow: [null, (s) => 1.2 * s + 1, (s) => 3.2 * s, (s) => 2 * s, (s) => 1.55 * s, (s) => 1.2 * s + 1, (s) => s, (s) => Math.min(s, 90)],
};
export function hitChance(kind, distance, skill, modifier = 0) {
  const cap = kind === 'bow' ? B_.HIT_CAP_BOW : B_.HIT_CAP_THROW;
  const f = HIT[kind][Math.max(1, Math.min(7, distance))];
  return Math.min(cap, Math.floor(f(skill))) + modifier;
}

// Wands and rods: the item's own range [CANARY WeaponWand].
export function wandRange(w) {
  return { min: w.min, max: w.max, avg: (w.min + w.max) / 2, physicalShare: 0 };
}

// --- Monster attack -----------------------------------------------------------

// Weapons::getMaxMeleeDamage: a melee given by skill and attack (rounded up).
export function monsterMeleeMax(skill, attack) {
  return Math.ceil(skill * attack * B_.MONSTER_MELEE_SKILL_FACTOR + attack * B_.MONSTER_MELEE_ATTACK_FACTOR);
}

// [min, max] of a creature's melee: explicit min/max, else skill and attack.
export function monsterMeleeRange(m) {
  const k = m.dmgFactor ?? 1; // balance factor (M16)
  if (m.meleeSkill && m.meleeAttack) return [0, Math.round(monsterMeleeMax(m.meleeSkill, m.meleeAttack) * k)];
  return [Math.round((m.minHit ?? 0) * k), Math.round((m.maxHit ?? 0) * k)];
}

// --- Defense (M14.2) ----------------------------------------------------------
// Order of a hit: (a) item protections, (b) defense, (c) armor, (d) mitigation,
// then (creatures) the element resistance [CANARY Monster::blockHit]. Never negative.

// (a) [WIKI] each item with p% protection, in sequence: d = floor((100 - p)/100 * d).
export function applyProtections(d, percents) {
  for (const p of percents) d = Math.floor(((100 - p) / 100) * d);
  return d;
}

// (c) [WIKI] armor t: takes floor(t/2) .. floor(t/2)*2 - 1.
export function armorRange(t) {
  const lo = Math.floor(t / 2);
  return [lo, Math.max(lo, lo * 2 - 1)];
}

// [WIKI] defense value: floor(D * (skill + 10) / 40).
export function defenseValue(D, skill) {
  return Math.floor(D * (skill + B_.DEFENSE_SKILL_ADD) / B_.DEFENSE_SKILL_DIV);
}

// [WIKI] the defense works against BLOCKED_ATTACKERS creatures per round.
// who.blocks = { round, uids }. Returns true if attacker `uid` is blocked this round.
export function canBlock(s, who, uid) {
  const round = Math.floor(s.timeMs / B_.BLOCK_ROUND_MS);
  if (!who.blocks || who.blocks.round !== round) who.blocks = { round, uids: [] };
  if (who.blocks.uids.includes(uid)) return true;
  if (who.blocks.uids.length >= B_.BLOCKED_ATTACKERS) return false;
  who.blocks.uids.push(uid);
  return true;
}

/**
 * One hit. stats: { defense, armor, mitigation (%), protections: { type: [p...] },
 * elements: { type: % } }. opts: { defense: bool, armor: bool, element, blocks: bool }.
 * Returns { dmg, block }: block is 'none' when dmg > 0, else why nothing got
 * through (M22.2, Tibia's effects): 'miss' (rolled 0), 'defense' (shield or
 * weapon defense, or mitigation), 'armor' (armor: yellow spark), 'immune'
 * (protection or element resistance took it all). Never dmg 0 with 'none'.
 */
export function blockHit(s, d, stats, opts) {
  const type = opts.element ?? 'physical';
  // the order and the dice stay as before (determinism); only the reason changes
  const rolled0 = d <= 0;
  d = applyProtections(d, stats.protections?.[type] ?? []);
  const protected0 = d <= 0;
  const why = (stage) => (rolled0 ? 'miss' : protected0 ? 'immune' : stage);
  if (opts.defense && opts.blocks && stats.defense > 0) {
    const def = Math.floor(stats.defense);
    d -= uniform(s, Math.floor(def / 2), def); // [ESTIMADO, CANARY]
    if (d <= 0) return { dmg: 0, block: why('defense') };
  }
  if (opts.armor && stats.armor > 0) {
    const [lo, hi] = armorRange(Math.floor(stats.armor));
    d -= uniform(s, lo, hi);
    if (d <= 0) return { dmg: 0, block: why('armor') };
  }
  if (d <= 0) return { dmg: 0, block: why('miss') };
  if (stats.mitigation && B_.MITIGABLE.includes(type)) d = Math.floor(d - (d * stats.mitigation) / 100);
  if (d <= 0) return { dmg: 0, block: 'defense' };
  const mod = stats.elements?.[type] ?? 0;
  if (mod) d = Math.round(d * ((100 - mod) / 100));
  if (d <= 0) return { dmg: 0, block: 'immune' };
  return { dmg: d, block: 'none' };
}

// A creature's numbers: mini boss factor and forge stacks [CANARY getDefenseMultiplier].
export function creatureDefense(m, c, elite = 1, fiendishStacks = 15) {
  const stacks = c?.fiendish ? fiendishStacks : c?.stacks ?? 0;
  const k = 1 + B_.FORGE_STACK_DEFENSE * stacks;
  return {
    defense: (m.defense ?? 0) * k * (m.defFactor ?? 1), // the mini boss factor is for HP, damage and armor (user's rule)
    armor: (m.armor ?? 0) * k * elite * (m.defFactor ?? 1), // defFactor: balance (M16)
    mitigation: Math.min(B_.MONSTER_MITIGATION_CAP, (m.mitigation ?? 0) * k * B_.MONSTER_MITIGATION_MULTIPLIER),
    elements: m.elements ?? {},
  };
}

/**
 * The player's defense value [WIKI]. weapon: weaponOf(); shield: item or null;
 * skillOf(name) -> skill. With a shield: D = shield + weapon modifier, skill
 * shielding. Without: D = weapon defense (no modifier), weapon skill; fists: 7.
 */
export function playerDefense(skillOf, weapon, shield) {
  if (shield) return defenseValue((shield.defense ?? 0) + (weapon.extraDefense ?? 0), skillOf('shielding'));
  if (weapon.fist) return defenseValue(B_.FIST_ATTACK, skillOf('fist'));
  return defenseValue(weapon.defense ?? 0, skillOf(weapon.type === 'distance' ? 'distance' : weapon.skill ?? 'sword'));
}

/**
 * The player's mitigation in % [CANARY calculateMitigation]. prof: the vocation's
 * { skillFactor, primaryShield, secondaryShield }.
 */
export function playerMitigation(shielding, prof, weapon, twoHanded, shield) {
  let def = 0, equip = 1;
  if (shield) def += B_.effectiveOffhandDefense(shield.defense ?? 0) * prof.primaryShield;
  if (!weapon.fist) {
    const wd = (weapon.defense ?? 0) + (weapon.extraDefense ?? 0);
    if (weapon.type === 'distance' && weapon.ammo) equip = prof.secondaryShield; // bow / crossbow
    else if (twoHanded) def = wd * prof.secondaryShield;
    else def += wd * prof.primaryShield;
  }
  return Math.ceil(((shielding * prof.skillFactor + def) / 100) * equip * 100) / 100;
}

// --- Critical hit (M14.3) -------------------------------------------------------
// [WIKI] 5% chance, +10% damage for everyone; [CANARY combat.cpp] roll
// uniform_random(1, 10000) <= chance, multiplier 1 + bonus / 10000.
export function critical(s, chance = B_.CRIT_CHANCE, bonus = B_.CRIT_BONUS) {
  const crit = chance > 0 && uniform(s, 1, B_.CRIT_ROLL) <= chance;
  return { crit, mult: crit ? 1 + bonus / 10000 : 1 };
}
