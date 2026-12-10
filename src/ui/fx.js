// What the map shows for a combat effect (M22.2, M24.2), kept apart from game.js
// so the rules can be tested in Node.
import { DAMAGE_COLORS, physicalColor } from '../data/colors.js';

// A hit with no damage is never drawn as "0": armor = yellow spark, everything
// else (miss, defense, mitigation, immunity) = grey puff, as in Tibia.
// null = not a zero-damage hit.
export function zeroHitEffect(f) {
  if (f.amount || !['monster', 'spellhit', 'player'].includes(f.on)) return null;
  return f.block === 'armor' ? 'armor' : 'puff';
}

// The floating number of an effect (M24.2): no "+" or "-", never "0"; the
// colour the Canary server sends (src/data/colors.js): physical by the target's
// blood, the rest by element; heal, mana, XP, loot gold. A critical hit keeps
// colour and size (the client does not enlarge it); `crit` marks an effect.
// null = nothing to float.
export function floatFor(f) {
  if (!f.amount) return null; // never a "0" (M22.2)
  const n = (color, kind = 'num') => ({ amount: f.amount, kind, color, crit: Boolean(f.crit), text: floatText(kind, f.amount) });
  if (f.on === 'loot') return n(DAMAGE_COLORS.gold, 'gold');
  if (f.on === 'xp') return n(DAMAGE_COLORS.xp);
  if (f.on === 'heal' || f.on === 'mana') return n(DAMAGE_COLORS[f.on]);
  if (!['monster', 'spellhit', 'player'].includes(f.on)) return null;
  const race = f.on === 'player' ? 'blood' : f.race;
  const el = f.element ?? 'physical';
  return n(el === 'physical' ? physicalColor(race) : DAMAGE_COLORS[el] ?? physicalColor(race));
}
export const floatText = (kind, amount) => (kind === 'gold' ? `${Math.round(amount)} gold` : String(Math.round(amount))); // never "300.9999…" on screen

// Animation [OTCLIENT src/client/animatedtext.cpp]: 1000 ms; from the top of
// the SQM + 8 px it rises 48 px in a straight line; full alpha until 1000/1.2 ms,
// then linear down to 0 at 1000 ms. x centres the text on the SQM.
export const FLOAT_MS = 1000; // ANIMATED_TEXT_DURATION
export const FLOAT_RISE = 48; // px in FLOAT_MS
export const FLOAT_START = 8; // px below the top of the SQM
export const FLOAT_FADE_AT = FLOAT_MS / 1.2; // ≈833 ms
export const MERGE_MS = FLOAT_MS / 2.5; // 400 ms: a new number of the same colour on the same SQM joins it
export function floatPos(t, sqmX, sqmY, sqmPx, textW) {
  const k = Math.min(1, Math.max(0, t / FLOAT_MS));
  const alpha = t <= FLOAT_FADE_AT ? 1 : Math.max(0, 1 - (t - FLOAT_FADE_AT) / (FLOAT_MS - FLOAT_FADE_AT));
  return { x: Math.round(sqmX + sqmPx / 2 - textW / 2), y: Math.round(sqmY + FLOAT_START - FLOAT_RISE * k), alpha };
}

// Adds a number to the list, or joins it to one of the same colour on the same
// SQM younger than MERGE_MS [OTCLIENT AnimatedText::merge]. Different colours
// never join (physical + elemental of one weapon = two numbers). Returns the float.
export function addFloat(list, fl, at, now) {
  const same = list.find((f) => f.x === at.x && f.y === at.y && f.color === fl.color && f.kind === fl.kind && now - f.t0 < MERGE_MS);
  if (same) {
    same.amount += fl.amount;
    same.text = floatText(same.kind, same.amount);
    same.crit ||= fl.crit;
    return same;
  }
  const f = { ...fl, x: at.x, y: at.y, t0: now };
  list.push(f);
  return f;
}
