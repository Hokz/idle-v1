// What the map shows for a combat effect (M22.2, M22.5), kept apart from game.js
// so the rules can be tested in Node.
import { DAMAGE_COLORS } from '../data/colors.js';

// A hit with no damage is never drawn as "0": armor = yellow spark, everything
// else (miss, defense, mitigation, immunity) = grey puff, as in Tibia.
// null = not a zero-damage hit.
export function zeroHitEffect(f) {
  if (f.amount || !['monster', 'spellhit', 'player'].includes(f.on)) return null;
  return f.block === 'armor' ? 'armor' : 'puff';
}

// Several kills in one tick: one XP number each, side by side (logical px).
export function xpSpread(f, all) {
  const same = all.filter((x) => x.on === 'xp' && x.t === f.t);
  const i = same.findIndex((x) => x.id === f.id);
  return Math.round((i - (same.length - 1) / 2) * 14);
}

// The floating number of an effect (M22.5): no "+" or "-" and no "!", only the
// number, coloured by the type of the value (src/data/colors.js); a critical hit
// is bigger and stays a little longer. null = nothing to float.
export const FLOAT_MS = 1000, CRIT_MS = 1300;
export function floatFor(f) {
  if (!f.amount) return null; // never a "0" (M22.2)
  if (f.on === 'loot') return { text: `${f.amount} gold`, color: DAMAGE_COLORS.gold, ms: 1600, big: false };
  if (f.on === 'xp') return { text: String(f.amount), color: DAMAGE_COLORS.xp, ms: FLOAT_MS, big: false };
  if (f.on === 'heal' || f.on === 'mana') return { text: String(f.amount), color: DAMAGE_COLORS[f.on], ms: FLOAT_MS, big: false };
  if (!['monster', 'spellhit', 'player'].includes(f.on)) return null;
  return { text: String(f.amount), color: DAMAGE_COLORS[f.element] ?? DAMAGE_COLORS.physical, ms: f.crit ? CRIT_MS : FLOAT_MS, big: Boolean(f.crit) };
}
