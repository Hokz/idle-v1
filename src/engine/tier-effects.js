// Tier effects of equipped items (M10.4). No DOM and no clock. Only an item with
// tier > 0 rolls anything, so characters without tiered gear keep the same RNG
// sequence as before the forge.
import * as F from '../data/forge.js';
import { nextFloat } from './rng.js';

// Tier of what is worn on the slot of an effect (0 if nothing or no tier).
function wornTier(s, effect) {
  const slot = F.TIER_EFFECT_SLOT[effect];
  return s.equipment?.[slot] ? (s.equipmentTier?.[slot] ?? 0) : 0;
}

// Chance of an effect now, with Amplification from the boots.
export function effectChance(s, effect) {
  const t = wornTier(s, effect);
  if (!t) return 0;
  const amp = F.AMPLIFICATION[wornTier(s, 'amplification')] ?? 0;
  return F.TIER_EFFECT_CHANCE[effect][t] * (1 + amp);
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
    factor *= 1 + F.ONSLAUGHT_BONUS;
    fx.push('onslaught');
  }
  if (avatarOn(s)) factor *= 1 + F.TRANSCENDENCE_CRITICAL_BONUS;
  else if (rolls(s, 'transcendence')) {
    s.avatarUntil = s.timeMs + F.TRANSCENDENCE_MS;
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
  return { dodged: false, factor: avatarOn(s) ? 1 - F.TRANSCENDENCE_DAMAGE_REDUCTION : 1 };
}

// For the UI: chance of each effect with what is worn now.
export function tierEffectsView(s) {
  const out = {};
  for (const e of Object.keys(F.TIER_EFFECT_CHANCE)) out[e] = { tier: wornTier(s, e), chance: effectChance(s, e) };
  out.amplification = { tier: wornTier(s, 'amplification'), bonus: F.AMPLIFICATION[wornTier(s, 'amplification')] ?? 0 };
  out.avatar = avatarOn(s);
  return out;
}
