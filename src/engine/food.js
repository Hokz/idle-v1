// Food (M17): eating and the regeneration while fed. Rules and numbers are in
// src/data/food.js. Works on a state the caller already cloned; no clock.
//
// state.food = { line: [{ id, ms }], tickMs }
//   line    foods eaten, in order; the first one is the one regenerating now
//   tickMs  time since the last regeneration (one every FOOD_TICK_MS)
import * as F from '../data/food.js';
import { ITEMS } from '../data/items.js';
import { countOf, removeItem, maxHpOf, maxManaOf } from './items.js';

export function newFood() {
  return { line: [], tickMs: 0 };
}

// Time fed left, all foods in line together.
export function fedMs(s) {
  return (s.food?.line ?? []).reduce((t, x) => t + x.ms, 0);
}

// The food regenerating now (null when hungry).
export function currentFood(s) {
  const x = s.food?.line?.[0];
  return x ? { id: x.id, ms: x.ms, ...F.FOODS[x.id] } : null;
}

// Buffs of the food regenerating now (none yet; foods with buffs come later).
export function foodBuffs(s) {
  return currentFood(s)?.buffs ?? {};
}

// Why this food cannot be eaten now (null = it can). Global's message when full.
export function eatProblem(s, id) {
  const f = F.FOODS[id];
  if (!f || ITEMS[id]?.kind !== 'food') return 'não é comida';
  if (countOf(s, id) < 1) return 'não está na mochila';
  const fed = fedMs(s);
  if (fed > 0 && fed + f.durationMs >= F.FOOD_MAX_MS) return 'You are full.';
  return null;
}

// Eats one from the bag. Returns null, or the reason it was not eaten.
export function eat(s, id) {
  const problem = eatProblem(s, id);
  if (problem) return problem;
  removeItem(s, id);
  s.food ??= newFood();
  if (!s.food.line.length) s.food.tickMs = 0;
  s.food.line.push({ id, ms: F.FOODS[id].durationMs });
  return null;
}

// Time passes: every FOOD_TICK_MS while fed, the current food gives its HP and
// mana (up to the maximum); then its time runs down, and the next one starts.
// Returns what was regenerated ({ hp, mana }).
export function foodTick(s, dtMs) {
  const food = (s.food ??= newFood());
  const got = { hp: 0, mana: 0 };
  if (!food.line.length) {
    food.tickMs = 0;
    return got;
  }
  food.tickMs += dtMs;
  while (food.tickMs >= F.FOOD_TICK_MS && food.line.length) {
    food.tickMs -= F.FOOD_TICK_MS;
    const f = F.FOODS[food.line[0].id] ?? { hp: 0, mana: 0 };
    const p = s.player;
    const hp = Math.max(0, Math.min(f.hp, maxHpOf(s) - p.hp));
    const mana = Math.max(0, Math.min(f.mana, maxManaOf(s) - p.mana));
    p.hp += hp;
    p.mana += mana;
    got.hp += hp;
    got.mana += mana;
  }
  let left = dtMs;
  while (left > 0 && food.line.length) {
    const x = food.line[0];
    const used = Math.min(left, x.ms);
    x.ms -= used;
    left -= used;
    if (x.ms <= 0) food.line.shift();
  }
  if (!food.line.length) food.tickMs = 0;
  return got;
}
