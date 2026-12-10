// Bosstiary (C8): boss kills -> stages -> boss points -> more equipment in boss
// loot; and the boosted boss of the day. Pure: changes the state only in onKill
// (called by hunting.js) and extraEquipmentRolls (one rng draw).
//   stages and points by category [WIKI Bosstiary_Categories] (src/data/bosstiary.js)
//   loot bonus of the points      [WIKI Formulae#Bosstiary]
//   how the bonus is applied      [CANARY data/scripts/systems/reward_chest.lua]: rolls = 1 + bonus/100,
//                                 the fraction is a chance of one more roll, extra rolls are equipment only
//   boosted boss                  [CANARY config.lua.dist boostedBossLootBonus 250, boostedBossKillBonus 3]
import { BOSSTIARY_CATEGORIES, BOOSTED_BOSS_LOOT_BONUS, BOOSTED_BOSS_KILL_BONUS, COMPLETE_BOSS_BONUS } from '../data/bosstiary.js';
import { BOSSES, bossCategory } from '../data/bosses.js';
import * as B from '../data/balance.js';
import { seedToRng, nextFloat } from './rng.js';

export const newBosstiary = () => ({ points: 0, earned: 0, unlocked: {} });

// 0 = nothing unlocked yet, 3 = complete
export const stageOf = (category, kills) => BOSSTIARY_CATEGORIES[category].stages.filter((k) => kills >= k).length;

export const isBoostedBoss = (s, id) => Boolean(id) && s.world?.boostedBoss === id;

// A boss died (hunting.onCreatureKilled). Counts the kill in s.bossKills (3 for the
// boosted boss) and pays the points of every stage it opened, once per stage.
export function onKill(s, boss, events) {
  const n = isBoostedBoss(s, boss.id) ? BOOSTED_BOSS_KILL_BONUS : 1;
  s.bossKills[boss.id] = (s.bossKills[boss.id] ?? 0) + n;
  const t = (s.bosstiary ??= newBosstiary());
  const cat = bossCategory(boss.id);
  const had = t.unlocked[boss.id] ?? 0;
  const stage = stageOf(cat, s.bossKills[boss.id]);
  if (stage <= had) return;
  const points = BOSSTIARY_CATEGORIES[cat].points.slice(had, stage).reduce((a, p) => a + p, 0);
  t.unlocked[boss.id] = stage;
  t.points += points;
  t.earned += points;
  events.push({ kind: 'bosstiaryStage', id: boss.id, stage, points });
}

// [WIKI Formulae#Bosstiary] equipment loot bonus (%) of P boss points
export function lootBonus(P) {
  if (P < 250) return Math.floor(25 + P / 10);
  if (P < 1250) return Math.floor(37.5 + P / 20);
  return Math.floor(100 + (Math.sqrt((8 * (P - 1250)) / 5 + 81) - 9) / 2);
}

// The bonus of this boss for this character: the boosted boss has its own +250%,
// the others the bonus of the points (+25 at stage 3) [CANARY reward_chest.lua, getBossBonus].
// Every boss gets it: the game has no boss slots (the global needs the boss in a slot).
export function bonusFor(s, m) {
  if (!m?.boss) return 0;
  if (isBoostedBoss(s, m.id)) return BOOSTED_BOSS_LOOT_BONUS;
  return lootBonus(s.bosstiary?.points ?? 0) + ((s.bosstiary?.unlocked?.[m.id] ?? 0) >= 3 ? COMPLETE_BOSS_BONUS : 0);
}

// How many extra equipment-only rolls of the boss table this kill gets.
export function extraEquipmentRolls(s, m) {
  const bonus = bonusFor(s, m);
  if (!bonus) return 0;
  const whole = Math.floor(bonus / 100);
  const frac = bonus / 100 - whole;
  return whole + (frac > 0 && nextFloat(s) < frac ? 1 : 0);
}

// Boosted boss (C8): drawn at server save with seed `boostedboss:${day}`. With a
// cooldown (BOOSTED_BOSS_COOLDOWN_DAYS, 0 = none [INFERIDO]) the history is replayed
// from BOOST_BOSS_EPOCH_DAY, like the boosted creature (memo: same input, same output).
export const BOOST_BOSS_EPOCH_DAY = 20797; // 2026-12-10, like boosted.js
let memo = null;

function draw(day, ids, last, cooldown) {
  const free = ids.filter((id) => !(day - (last[id] ?? -Infinity) <= cooldown));
  const pool = free.length ? free : ids;
  return pool[Math.floor(nextFloat({ rng: seedToRng(`boostedboss:${day}`) }) * pool.length)];
}

export function boostedBossFor(day) {
  const ids = Object.keys(BOSSES).sort();
  const cd = B.BOOSTED_BOSS_COOLDOWN_DAYS;
  if (!cd) return draw(day, ids, {}, 0);
  const start = Math.min(BOOST_BOSS_EPOCH_DAY, day);
  if (!memo || memo.start !== start || memo.cd !== cd) memo = { start, cd, ids: [], last: {} };
  while (memo.start + memo.ids.length <= day) {
    const d = memo.start + memo.ids.length;
    const id = draw(d, ids, memo.last, cd);
    memo.ids.push(id);
    memo.last[id] = d;
  }
  return memo.ids[day - memo.start];
}

// What the Bosstiary tab shows: balance, bonus and every boss of the game.
export function bosstiaryView(s) {
  const t = s.bosstiary ?? newBosstiary();
  return {
    points: t.points, earned: t.earned, lootBonus: lootBonus(t.points),
    boostedBoss: s.world?.boostedBoss ?? null, boostedLootBonus: BOOSTED_BOSS_LOOT_BONUS, boostedKillBonus: BOOSTED_BOSS_KILL_BONUS,
    bosses: Object.values(BOSSES).map((b) => {
      const category = bossCategory(b.id);
      const { stages, points } = BOSSTIARY_CATEGORIES[category];
      const kills = s.bossKills?.[b.id] ?? 0;
      const stage = t.unlocked[b.id] ?? 0;
      return { id: b.id, name: b.name, assetKey: b.assetKey, hunt: b.hunt, category, kills, stage, stages, stagePoints: points,
        next: stages[stage] ?? null, boosted: isBoostedBoss(s, b.id) };
    }),
  };
}
