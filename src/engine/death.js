// G3: stamina (SYS-01.07), blessings (SYS-01.11) and the death penalty
// (SYS-01.10). Pure: the numbers come from src/data/death.js, time from the
// state's clock (s.timeMs), chance from the seeded rng (s.rng).
import { STAMINA, BLESSINGS, BLESSING_PRICE, DEATH } from '../data/death.js';
import { nextFloat } from './rng.js';

// --- Stamina -------------------------------------------------------------------

// XP factor by the minutes of stamina [CANARY Player.getFinalBonusStamina; OR-049..053]
export function staminaMult(min, premium) {
  if (min <= 0) return STAMINA.mult.zero;
  if (min <= STAMINA.lowAtOrBelowMin) return STAMINA.mult.low;
  if (min > STAMINA.happyAboveMin && premium) return STAMINA.mult.happyPremium;
  return STAMINA.mult.normal;
}

export const staminaLoots = (min) => min > STAMINA.noLootAtOrBelowMin;

// One kill that gives XP spends stamina [CANARY player.lua useStamina]: inside the
// minute already paid nothing; right after it 1 min (next minute paid); after more
// than a minute without XP (a new fight) 2 min and two minutes paid.
export function useStamina(s) {
  const p = s.player;
  if (!(p.staminaMin > 0)) return;
  const next = p.staminaNextMs;
  if (next != null && s.timeMs <= next) return;
  const fresh = next == null || s.timeMs - next > STAMINA.useWindowMs;
  p.staminaMin = Math.max(0, p.staminaMin - (fresh ? STAMINA.startCombatMin : STAMINA.useMin));
  p.staminaNextMs = s.timeMs + (fresh ? STAMINA.startCombatWindowMs : STAMINA.useWindowMs);
}

// Stamina after `offlineMin` minutes away [CANARY regenerate_stamina.lua; OR-054, OR-055]:
// nothing for the first 10 min, then +1 every 3 min up to 39 h, +1 every 6 min above.
export function staminaRegen(min, offlineMin) {
  const t = offlineMin - STAMINA.offlineDelayMin;
  if (t < STAMINA.regenEveryMin) return min;
  const normalRoom = STAMINA.happyAboveMin - Math.min(STAMINA.happyAboveMin, min);
  const normal = t / STAMINA.regenEveryMin;
  if (normal <= normalRoom) return Math.floor(min + normal);
  const happy = (t - normalRoom * STAMINA.regenEveryMin) / STAMINA.regenHappyEveryMin;
  return Math.floor(Math.min(STAMINA.maxMin, Math.max(STAMINA.happyAboveMin, min) + happy));
}

// "41:30" (hours:minutes), as the client shows it
export const staminaText = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;

// --- Blessings ------------------------------------------------------------------

export const blessing = (id) => BLESSINGS.find((b) => b.id === id);

// Gold of one blessing at `level` [WIKI Blessings, Price]
export function blessingPrice(id, level) {
  const rule = BLESSING_PRICE[blessing(id).kind];
  const seg = rule.segments.find((g) => g.maxLevel == null || level <= g.maxLevel);
  const v = seg.base + seg.perLevel * (level - seg.offset);
  return rule.cap != null ? Math.min(rule.cap, v) : v;
}

// Blessings that reduce the loss (Twist of Fate only protects in PvP, which the game lacks)
export const countingBlessings = (list = []) => list.filter((id) => blessing(id)?.countsForLoss).length;

// --- Death penalty ----------------------------------------------------------------

// MeL = ((L+50)/100) x 50 x (L^2 - 5L + 8) [WIKI Death] [CANARY Player::getLostPercent]
export const maxExpLoss = (L) => ((L + 50) / 100) * 50 * (L * L - 5 * L + 8);

// Fraction of the base loss that goes away: 8% per blessing, 30% promoted; below
// level 24 a reduction of 40% or more becomes 50% [CANARY getLostPercent].
function reduction(level, blessings, promoted) {
  let r = blessings * DEATH.perBlessing;
  if (level <= DEATH.lowLevelMax && r >= DEATH.lowLevelReductionCap.atOrAbove) r = DEATH.lowLevelReductionCap.becomes;
  return r + (promoted ? DEATH.promotion : 0);
}

// XP lost [OR-031..033]. Level 1-23: 10% of the XP; from 24: MeL; both reduced.
// `charm`: the Bless charm of the killer (fraction, C5) [CANARY Player::death].
export function deathLoss({ level, xp = Infinity, blessings = 0, promoted = false, charm = 0 }) {
  const k = (1 - reduction(level, blessings, promoted)) * (1 - charm);
  const base = level <= DEATH.lowLevelMax ? xp * DEATH.lowLevelLoss : maxExpLoss(level);
  return Math.max(0, Math.min(xp, Math.round(base * k)));
}

// Skills and magic level lose the same share of their total points as the XP
// [CANARY Player::death: sumMana x deathLossPercent, the level going down while
// the loss is bigger than the progress]. need(v) = points from v to v+1.
export function loseSkill(sk, share, need, min) {
  let total = sk.tries;
  for (let v = min; v < sk.value; v++) total += need(v);
  let lost = Math.floor(total * share);
  while (lost > sk.tries && sk.value > min) {
    lost -= sk.tries;
    sk.value--;
    sk.tries = need(sk.value);
  }
  sk.tries = Math.max(0, sk.tries - lost);
}

// Chances of item loss by blessings (5 or more: none) [WIKI Blessings]
export function itemLossChances(blessings) {
  const rows = DEATH.itemLoss;
  return rows.find((r) => r.blessings === Math.min(blessings, rows.at(-1).blessings)) ?? rows.at(-1);
}

// Rolls what is lost: the bag (one roll, everything in it) and each piece worn.
// Returns { bag, slots: [slot...] }. `slots`: the slots that hold something.
export function rollItemLoss(s, blessings, slots) {
  const ch = itemLossChances(blessings);
  const bag = ch.container > 0 && nextFloat(s) < ch.container;
  const lost = slots.filter(() => ch.equipment > 0 && nextFloat(s) < ch.equipment);
  return { bag, slots: lost };
}
