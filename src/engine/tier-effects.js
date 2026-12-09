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
// Onslaught (fatal hit +60%) is independent of any critical hit; the avatar's
// critical bonus multiplies on top. The attack is also noted for Transcendence.
export function onPlayerAttack(s) {
  let factor = 1;
  const fx = [];
  s.tierAttacked = true;
  if (rolls(s, 'onslaught')) {
    factor *= 1 + F.ONSLAUGHT_BONUS;
    fx.push('onslaught');
  }
  if (avatarOn(s)) factor *= 1 + F.TRANSCENDENCE_CRITICAL_BONUS;
  return { factor, fx };
}

// Called on every combat tick. Every TIER_CHECK_MS (2 s) Momentum is rolled, and
// Transcendence too if the character attacked in those 2 s. Momentum has no
// effect while the game has no spells; Transcendence turns the avatar on only
// with TRANSCENDENCE_EFFECT_ON (the game has no Avatar yet).
export function onCombatTick(s, tickMs) {
  s.tierCheckMs = (s.tierCheckMs ?? F.TIER_CHECK_MS) - tickMs;
  if (s.tierCheckMs > 0) return [];
  s.tierCheckMs += F.TIER_CHECK_MS;
  const fx = [];
  if (rolls(s, 'momentum')) fx.push('momentum'); // effect off: no spells (BACKLOG)
  if (s.tierAttacked && !avatarOn(s) && rolls(s, 'transcendence') && F.TRANSCENDENCE_EFFECT_ON) {
    s.avatarUntil = s.timeMs + F.TRANSCENDENCE_MS;
    fx.push('transcendence');
  }
  s.tierAttacked = false;
  return fx;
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
  out.transcendenceOn = Boolean(F.TRANSCENDENCE_EFFECT_ON);
  return out;
}
