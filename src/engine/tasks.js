// Task Board (C7) [WIKI Task_Board] [WIKI Bounty_Talisman]: Bounty Tasks (one at
// a time, bounty points and reroll tokens), Weekly Tasks (6 kill + 6 delivery,
// new every Monday at server save) and the Bounty Talisman's upgrades. Pure; the
// progress comes only from hunting.js onCreatureKilled; draws use seeds of the day.
//
//   s.tasks = { points, tokens, draws, bounty: null | { monsterId, difficulty, tier, need, killed },
//               talisman: { damage, leech, loot, bestiary } (steps), weekly: { week, kill: [], delivery: [] } }
import { MONSTERS } from '../data/monsters.js';
import { BESTIARY } from '../data/bestiary.js';
import { ITEMS } from '../data/items.js';
import * as B from '../data/balance.js';
import { eligible } from './boosted.js';
import { seedToRng, nextFloat } from './rng.js';
import * as Combat from './combat.js';
import * as Items from './items.js';

// [WIKI Task_Board] kills, bounty points and reroll tokens per difficulty
export const DIFFICULTIES = {
  beginner: { name: 'Beginner', kills: [50, 100], points: 3, tokens: 1, xpCap: 200000 },
  adept: { name: 'Adept', kills: [100, 200], points: 7, tokens: 1, xpCap: 800000 },
  expert: { name: 'Expert', kills: [200, 400], points: 16, tokens: 1, xpCap: 3000000 },
  master: { name: 'Master', kills: [300, 600], points: 27, tokens: 1, xpCap: Infinity },
};
// [WIKI Task_Board] which Bestiary difficulties each task takes (Harmless and
// Trivial with the Easy ones [INFERIDO: the wiki lists "Bestiary Easy Creatures"])
export const TASK_CREATURES = {
  beginner: ['Harmless', 'Trivial', 'Easy'], adept: ['Easy', 'Medium'], expert: ['Medium', 'Hard'], master: ['Hard', 'Challenging'],
};
export const TIERS = { normal: 1, silver: 2, gold: 4 }; // [WIKI Task_Board] silver 2x, gold 4x XP and points
export const WEEKLY_KILL = 6; // [WIKI Task_Board] 6 of each type per week (9 with the Store expansion)
export const WEEKLY_DELIVERY = 6;
// [WIKI Bounty_Talisman] [WIKI Task_Board] the most each upgrade gives, in %
export const TALISMAN_MAX = { damage: 50, leech: 50, loot: 50, bestiary: 100 };
export const TALISMAN_NAMES = { damage: 'Dano contra a criatura', leech: 'Life leech', loot: 'Mais loot', bestiary: 'Progresso dobrado no Bestiary' };
export const TALISMAN_ID = 'bounty_talisman';

const fail = (msg) => { throw new Error(msg); };
const pick = (r, n) => Math.floor(nextFloat(r) * n);
const between = (r, [a, b]) => a + pick(r, b - a + 1);
const today = (s) => s.world?.day ?? 0;
// day 4 (1970-01-05) was a Monday; worldDay counts server saves (10:00 Berlin)
export const weekOf = (day) => Math.floor((day - 4) / 7);

// [WIKI Task_Board] XP of a delivery task (and of a kill task, capped by its difficulty):
// L <= 82: 25L² - 75L + 100 (half a level); 82 < L < 1000: round(1994.008 L); L >= 1000: 4% of a level
export function taskXp(level, difficulty = 'master') {
  const xp = level <= 82 ? 25 * level * level - 75 * level + 100
    : level < 1000 ? Math.round(1994.008 * level) : Math.round(0.04 * (50 * level * level - 150 * level + 200));
  return Math.min(xp, DIFFICULTIES[difficulty].xpCap);
}

const creaturesFor = (difficulty) => eligible().filter((id) => TASK_CREATURES[difficulty].includes(BESTIARY[id]?.difficulty));
// a creature's own task difficulty (weekly kill tasks) [INFERIDO]: the lowest that takes it
const difficultyOf = (id) => Object.keys(TASK_CREATURES).find((d) => TASK_CREATURES[d].includes(BESTIARY[id]?.difficulty)) ?? 'beginner';

function weeklyFor(week) {
  const r = { rng: seedToRng(`weekly:${week}`) };
  const pool = eligible();
  const kill = [];
  for (let i = 0; i < WEEKLY_KILL && pool.length; i++) {
    const id = pool.splice(pick(r, pool.length), 1)[0];
    const difficulty = difficultyOf(id);
    kill.push({ monsterId: id, difficulty, need: between(r, DIFFICULTIES[difficulty].kills), killed: 0, done: false }); // [DESCONHECIDO] kills: the bounty range
  }
  // [PROPOSTA] items the game's creatures drop, delivered in the lobby (no NPCs)
  const items = [...new Set(eligible().flatMap((id) => (MONSTERS[id].loot ?? []).flatMap((l) => l.oneOf ?? [l.id])))].filter((id) => ITEMS[id]?.kind === 'loot').sort();
  const delivery = [];
  for (let i = 0; i < WEEKLY_DELIVERY && items.length; i++) {
    delivery.push({ itemId: items.splice(pick(r, items.length), 1)[0], need: between(r, B.DELIVERY_COUNT), done: false });
  }
  return { week, kill, delivery };
}

export function newTasks(s) {
  return { points: 0, tokens: 0, draws: 0, bounty: null, talisman: { damage: 0, leech: 0, loot: 0, bestiary: 0 }, weekly: weeklyFor(weekOf(today(s))) };
}

// Server save (world.js): a new set of weekly tasks when the week turned.
export function onServerSave(s, day) {
  if (!s.tasks) return;
  if (s.tasks.weekly.week !== weekOf(day)) s.tasks.weekly = weeklyFor(weekOf(day));
}

// --- Bounty Tasks ---

function drawBounty(s, difficulty) {
  const t = s.tasks;
  const list = creaturesFor(difficulty);
  if (!list.length) fail(`Nenhuma criatura do jogo serve para uma task ${DIFFICULTIES[difficulty].name}.`);
  const r = { rng: seedToRng(`bounty:${today(s)}:${t.draws++}`) };
  const roll = nextFloat(r);
  // [DESCONHECIDO] the wiki does not publish the tier chances (BOUNTY_GOLD_CHANCE, BOUNTY_SILVER_CHANCE)
  const tier = roll < B.BOUNTY_GOLD_CHANCE ? 'gold' : roll < B.BOUNTY_GOLD_CHANCE + B.BOUNTY_SILVER_CHANCE ? 'silver' : 'normal';
  t.bounty = { monsterId: list[pick(r, list.length)], difficulty, tier, need: between(r, DIFFICULTIES[difficulty].kills), killed: 0 };
}

export function takeBounty(s, difficulty) {
  if (!DIFFICULTIES[difficulty]) fail('dificuldade desconhecida');
  if (s.tasks.bounty) fail('Termine ou troque a task atual antes.');
  drawBounty(s, difficulty);
}

// A reroll token if there is one, else bounty points [WIKI Task_Board: points reroll tasks].
export function rerollBounty(s) {
  const t = s.tasks;
  if (!t.bounty) fail('Nenhuma task para trocar.');
  if (t.tokens > 0) t.tokens--;
  else if (t.points >= B.BOUNTY_REROLL_POINTS) t.points -= B.BOUNTY_REROLL_POINTS;
  else fail(`Trocar custa 1 reroll token ou ${B.BOUNTY_REROLL_POINTS} bounty points.`);
  drawBounty(s, t.bounty.difficulty);
}

export const bountyPoints = (b) => DIFFICULTIES[b.difficulty].points * TIERS[b.tier];

// The bounty creature, the weekly kill tasks. Pushes events; XP goes to the engine.
export function onKill(s, monsterId, events) {
  const t = s.tasks;
  if (!t) return;
  const b = t.bounty;
  if (b?.monsterId === monsterId) {
    b.killed++;
    if (b.killed >= b.need) {
      const points = bountyPoints(b);
      t.points += points;
      t.tokens += DIFFICULTIES[b.difficulty].tokens;
      const xp = taskXp(s.player.level, b.difficulty) * TIERS[b.tier]; // [INFERIDO] the weekly kill formula; silver x2, gold x4
      events.push({ kind: 'bountyDone', monsterId, points, tier: b.tier, xp });
      t.bounty = null;
    }
  }
  for (const k of t.weekly.kill) {
    if (k.done || k.monsterId !== monsterId) continue;
    k.killed++;
    if (k.killed < k.need) continue;
    k.done = true;
    events.push({ kind: 'weeklyKillDone', monsterId, xp: taskXp(s.player.level, k.difficulty) });
  }
}

// [PROPOSTA] Delivery Task: hand the items over in the lobby; the XP comes at once [WIKI Task_Board].
export function deliver(s, i) {
  const d = s.tasks.weekly.delivery[i];
  if (!d) fail('task de entrega desconhecida');
  if (d.done) fail('Essa entrega já foi feita.');
  if (s.huntId) fail('Entregue no lobby.');
  const have = Items.countOf(s, d.itemId);
  if (have < d.need) fail(`Faltam ${d.need - have} ${ITEMS[d.itemId].name}.`);
  Items.removeItem(s, d.itemId, d.need);
  d.done = true;
  return taskXp(s.player.level);
}

// --- Bounty Talisman ---

const talismanOn = (s) => s.equipment?.extra === TALISMAN_ID;
export const talismanPercent = (s, kind) => (TALISMAN_MAX[kind] * (s.tasks?.talisman?.[kind] ?? 0)) / B.TALISMAN_STEPS;
// [DESCONHECIDO] the wiki does not publish the costs: step n costs TALISMAN_STEP_COST x n
export const talismanCost = (s, kind) => B.TALISMAN_STEP_COST * ((s.tasks.talisman[kind] ?? 0) + 1);
export function upgradeTalisman(s, kind) {
  if (!(kind in TALISMAN_MAX)) fail('melhoria desconhecida');
  const t = s.tasks;
  if (t.talisman[kind] >= B.TALISMAN_STEPS) fail(`${TALISMAN_NAMES[kind]} já está no máximo.`);
  const cost = talismanCost(s, kind);
  if (t.points < cost) fail(`Faltam bounty points: custa ${cost} e você tem ${t.points}.`);
  t.points -= cost;
  t.talisman[kind]++;
}

// Only with the talisman worn and against the bounty creature [WIKI Bounty_Talisman].
const against = (s, id, kind) => (talismanOn(s) && s.tasks?.bounty?.monsterId === id ? talismanPercent(s, kind) : 0);
export const damageUp = (s, id, dmg) => dmg + Math.ceil((dmg * against(s, id, 'damage')) / 100);
export const extraLootRolls = (s, id) => { const p = against(s, id, 'loot'); return p && Combat.uniform(s, 1, 100) <= p ? 1 : 0; };
// [WIKI Task_Board] "Chance for Double Bestiary progress": 2 kills instead of 1
export const bestiaryKills = (s, id) => { const p = against(s, id, 'bestiary'); return p && Combat.uniform(s, 1, 100) <= p ? 2 : 1; };

export function tasksView(s) {
  const t = s.tasks;
  return {
    points: t.points, tokens: t.tokens, rerollPoints: B.BOUNTY_REROLL_POINTS,
    bounty: t.bounty && { ...t.bounty, points: bountyPoints(t.bounty), name: MONSTERS[t.bounty.monsterId].name },
    difficulties: Object.entries(DIFFICULTIES).map(([id, d]) => ({ id, name: d.name, kills: d.kills, points: d.points, creatures: creaturesFor(id).length })),
    weekly: {
      kill: t.weekly.kill.map((k) => ({ ...k, name: MONSTERS[k.monsterId].name, xp: taskXp(s.player.level, k.difficulty) })),
      delivery: t.weekly.delivery.map((d, i) => ({ ...d, i, name: ITEMS[d.itemId].name, have: Items.countOf(s, d.itemId), xp: taskXp(s.player.level) })),
    },
    talisman: {
      worn: talismanOn(s),
      upgrades: Object.keys(TALISMAN_MAX).map((kind) => ({ kind, name: TALISMAN_NAMES[kind], step: t.talisman[kind], steps: B.TALISMAN_STEPS,
        percent: talismanPercent(s, kind), max: TALISMAN_MAX[kind], cost: t.talisman[kind] < B.TALISMAN_STEPS ? talismanCost(s, kind) : null })),
    },
  };
}
