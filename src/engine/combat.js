// Blocking a hit (M14): defense, armor, mitigation and elements, as Canary's
// Creature::blockHit. Numbers in src/data/combat.js. Deterministic: rolls use the
// state's RNG.
import * as C from '../data/combat.js';
import { nextFloat } from './rng.js';
import { FIENDISH_STACKS } from '../data/forge.js';

// Canary uniform_random(a, b): an integer between a and b, both included.
export function uniform(s, a, b) {
  const lo = Math.ceil(Math.min(a, b)), hi = Math.floor(Math.max(a, b));
  if (hi <= lo) return lo;
  return lo + Math.min(hi - lo, Math.floor(nextFloat(s) * (hi - lo + 1)));
}

// Canary normal_random(a, b): bell curve (mean 0.5, sd 0.25, cut to 0..1).
export function normal(s, a, b) {
  let v;
  do {
    const u1 = Math.max(nextFloat(s), 1e-12), u2 = nextFloat(s);
    v = 0.5 + 0.25 * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  } while (v < 0 || v > 1);
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return lo + Math.round(v * (hi - lo));
}

// Defense blocks in stock: one more every BLOCK_EVERY_MS, up to BLOCK_MAX.
function takeBlock(s, who) {
  const b = who.block ?? { n: C.BLOCK_MAX, t: s.timeMs };
  const gained = Math.floor((s.timeMs - b.t) / C.BLOCK_EVERY_MS);
  if (gained > 0) { b.n = Math.min(C.BLOCK_MAX, b.n + gained); b.t += gained * C.BLOCK_EVERY_MS; }
  if (b.n >= C.BLOCK_MAX) b.t = s.timeMs;
  const has = b.n > 0;
  if (has) b.n--;
  who.block = b;
  return has;
}

// Forge stacks raise a creature's defense, armor and mitigation (Canary
// Monster::getDefenseMultiplier); a fiendish counts as FIENDISH_STACKS.
export function stackFactor(c) {
  const stacks = c?.fiendish ? FIENDISH_STACKS : c?.stacks ?? 0;
  return 1 + C.FORGE_STACK_DEFENSE * stacks;
}

/**
 * One hit on `who` (a creature in the state, or the player). `stats`:
 * { defense, armor, mitigation (%), elements ({ fire: 20 } = 20% resistance) }.
 * opts: { defense: bool, armor: bool, element }.
 * Returns { dmg, block: 'none' | 'defense' | 'armor' }.
 */
export function blockHit(s, who, dmg, stats, opts) {
  let block = 'none';
  let armorCheck = Boolean(opts.armor);
  if (opts.defense || opts.armor) {
    const has = takeBlock(s, who);
    if (opts.defense && has) {
      const def = Math.floor(stats.defense ?? 0);
      dmg -= uniform(s, Math.floor(def / 2), def);
      if (dmg <= 0) { dmg = 0; block = 'defense'; armorCheck = false; }
    }
    if (armorCheck) {
      const ar = Math.floor(stats.armor ?? 0);
      if (ar > 3) dmg -= uniform(s, Math.floor(ar / 2), ar - ((ar % 2) + 1));
      else if (ar > 0) dmg -= 1;
      if (dmg <= 0) { dmg = 0; block = 'armor'; }
    }
  }
  if (dmg > 0 && stats.mitigation) {
    dmg -= (dmg * stats.mitigation) / 100;
    if (dmg <= 0) { dmg = 0; block = 'armor'; }
  }
  const mod = stats.elements?.[opts.element ?? 'physical'] ?? 0;
  if (dmg > 0 && mod) {
    dmg = Math.round(dmg * ((100 - mod) / 100));
    if (dmg <= 0) { dmg = 0; block = 'armor'; }
  }
  return { dmg: Math.max(0, Math.floor(dmg)), block };
}

// A creature's blocking numbers (mini boss multiplier and forge stacks included).
export function creatureStats(m, c, elite = 1) {
  const k = stackFactor(c) * elite;
  return {
    defense: (m.defense ?? 0) * k,
    armor: (m.armor ?? 0) * k,
    mitigation: Math.min(C.MONSTER_MITIGATION_CAP, (m.mitigation ?? 0) * stackFactor(c) * C.MONSTER_MITIGATION_MULTIPLIER),
    elements: m.elements ?? {},
  };
}

// The player's defense (Canary Player::getDefense, modern combat model).
// skillOf(name) -> skill value; weapon: weaponOf() result; shield: item or null.
export function playerDefense(skillOf, weapon, weaponDefense, shield) {
  let value = C.FIST_DEFENSE, skill = skillOf('melee'), scale = C.DEFENSE_SCALE_NONE;
  if (!weapon.fist) {
    value = weaponDefense;
    skill = skillOf(weapon.type === 'distance' ? 'distance' : weapon.type === 'wand' ? 'magic' : 'melee');
    if (weaponDefense > 0) scale = C.DEFENSE_SCALE_WEAPON;
  }
  if (shield) {
    value = (shield.defense ?? 0) * C.SHIELD_DEFENSE_PERCENT + (weapon.extraDefense ?? 0);
    skill = skillOf('shielding');
    scale = C.DEFENSE_SCALE_SHIELD;
  }
  if (!skill) return 1;
  return (skill / C.DEFENSE_SKILL_DIV + C.DEFENSE_SKILL_ADD) * value * scale;
}
