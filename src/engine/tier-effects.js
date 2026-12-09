// Tier effects of equipped items (M10.4). No DOM and no clock. Only an item with
// tier > 0 (or the Exaltation Overload bonus) rolls anything, so characters
// without tiered gear keep the same RNG sequence as before the forge.
import * as F from '../data/forge.js';
import { nextFloat } from './rng.js';

// The numbers in use: read live from src/data/forge.js. Tests lay values over
// them with configure(); the game never does.
let over = {};
const C = new Proxy({}, { get: (_, k) => (k in over ? over[k] : F[k]) });
export function configure(overrides) {
  const before = over;
  over = { ...over, ...overrides };
  return () => { over = before; };
}

// Tier of what is worn on the slot of an effect (0 if nothing or no tier).
function wornTier(s, effect) {
  const slot = C.TIER_EFFECT_SLOT[effect];
  return s.equipment?.[slot] ? (s.equipmentTier?.[slot] ?? 0) : 0;
}

// Chance of an effect now, with Amplification from the boots, plus the flat
// bonus everyone gets during Exaltation Overload (Onslaught, Transcendence).
export function effectChance(s, effect) {
  const t = wornTier(s, effect);
  const amp = C.AMPLIFICATION[wornTier(s, 'amplification')] ?? 0;
  const gear = t ? C.TIER_EFFECT_CHANCE[effect][t] * (1 + amp) : 0;
  return gear + (overloadOn() ? C.OVERLOAD[effect] ?? 0 : 0);
}

export function overloadOn() {
  return Boolean(C.EXALTATION_OVERLOAD_ACTIVE);
}

function rolls(s, effect) {
  const c = effectChance(s, effect);
  return c > 0 && nextFloat(s) < c;
}

// Player attack: returns the damage factor and what happened.
// Onslaught (fatal hit +60%) and the avatar's critical bonus multiply.
export function onPlayerAttack(s) {
  let factor = 1;
  const fx = [];
  if (rolls(s, 'onslaught')) {
    factor *= 1 + C.ONSLAUGHT_BONUS;
    fx.push('onslaught');
  }
  if (avatarOn(s)) factor *= 1 + C.TRANSCENDENCE_CRITICAL_BONUS;
  else if (rolls(s, 'transcendence')) {
    s.avatarUntil = s.timeMs + C.TRANSCENDENCE_MS;
    fx.push('transcendence');
  }
  return { factor, fx };
}

export function avatarOn(s) {
  return (s.avatarUntil ?? 0) > s.timeMs;
}

// Monster attack: { dodged } by Ruse, and the factor of the damage taken.
export function onMonsterAttack(s) {
  if (rolls(s, 'ruse')) return { dodged: true, factor: 0 };
  return { dodged: false, factor: avatarOn(s) ? 1 - C.TRANSCENDENCE_DAMAGE_REDUCTION : 1 };
}

// For the UI: chance of each effect with what is worn now.
export function tierEffectsView(s) {
  const out = {};
  for (const e of Object.keys(C.TIER_EFFECT_CHANCE)) out[e] = { tier: wornTier(s, e), chance: effectChance(s, e) };
  out.amplification = { tier: wornTier(s, 'amplification'), bonus: C.AMPLIFICATION[wornTier(s, 'amplification')] ?? 0 };
  out.avatar = avatarOn(s);
  return out;
}
