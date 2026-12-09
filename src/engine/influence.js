// Influenced and fiendish creatures (M10.2). No DOM and no clock: timers run on
// state.timeMs and every roll uses the state's seeded RNG. Numbers come from
// src/data/forge.js; a PENDENTE value (null) keeps its rule off.
//
// State (s.forge):
//   fiends   [{ huntId, room, since, uid }]  fiendish alive in the world (at most FIENDISH_MAX).
//            uid is the creature carrying it while the character is in that room.
//   respawns [atMs, ...]                     fiendish that will appear somewhere at that time
import * as F from '../data/forge.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNTS, huntById } from '../data/hunts.js';
import { ROOMS } from '../data/map.js';
import { ITEMS } from '../data/items.js';
import { nextFloat, pickWeighted } from './rng.js';
import * as Items from './items.js';
import { addDust } from './forge.js';

// The numbers in use. Tests swap PENDENTE values with configure(); the game never does.
let C = { ...F };
export function configure(overrides) {
  const before = C;
  C = { ...C, ...overrides };
  return () => { C = before; };
}

// --- Eligibility --------------------------------------------------------------

// A species is eligible in a hunt when it is a common creature of that hunt,
// has loot, is not a boss, and the hunt is not the starting area.
export function eligibleSpecies(monsterId, huntId) {
  const m = MONSTERS[monsterId];
  const h = huntById(huntId);
  if (!m || !h || m.boss || !(m.loot?.length)) return false;
  if (C.STARTING_AREA_HUNTS.includes(huntId)) return false;
  return h.monsters.some((x) => x.id === monsterId);
}

// A creature on the map: eligible species and not a mini boss.
export function eligibleCreature(c, huntId) {
  return Boolean(c) && !c.elite && eligibleSpecies(c.id, huntId);
}

const isNormal = (c) => !c.stacks && !c.fiendish;

// Every place a fiendish can stand: each room of each hunt with an eligible species.
export function worldPlaces() {
  const out = [];
  for (const h of HUNTS) {
    if (!h.monsters.some((x) => eligibleSpecies(x.id, h.id))) continue;
    for (let room = 1; room <= ROOMS; room++) out.push({ huntId: h.id, room });
  }
  return out;
}

// --- Strength -----------------------------------------------------------------

export function bonusOf(c) {
  if (!c) return null;
  if (c.fiendish) return C.STACKS.fiendish;
  return c.stacks ? C.STACKS[c.stacks] : null;
}

export const hpFactor = (c) => 1 + (bonusOf(c)?.hp ?? 0);
export const dmgFactor = (c) => 1 + (bonusOf(c)?.dmg ?? 0);
export const xpFactor = (c) => 1 + (bonusOf(c)?.xp ?? 0);

// Changes a creature's HP by `factor`, keeping the fraction of HP it has left.
function scaleHp(c, factor) {
  const frac = c.maxHp ? c.hp / c.maxHp : 1;
  c.maxHp = Math.round(c.maxHp * factor);
  c.hp = Math.max(1, Math.round(c.maxHp * frac));
}

function makeFiendish(c) {
  c.fiendish = true;
  scaleHp(c, hpFactor(c));
}

function makeNormal(c) {
  const f = hpFactor(c);
  delete c.fiendish;
  scaleHp(c, 1 / f);
}

// --- Birth: a room fills up -----------------------------------------------------

// Called by the engine after a room is populated (mini boss already chosen).
// Each eligible creature may be born influenced; then the fiendish marks of this
// room take a normal creature each.
export function onRoomPopulated(s) {
  if (C.INFLUENCED_CHANCE !== null && C.INFLUENCED_STACK_WEIGHTS !== null) {
    const weights = C.INFLUENCED_STACK_WEIGHTS.map((weight, i) => ({ stacks: i + 1, weight }));
    for (const c of s.creatures) {
      if (!eligibleCreature(c, s.huntId) || nextFloat(s) >= C.INFLUENCED_CHANCE) continue;
      c.stacks = pickWeighted(s, weights).stacks;
      scaleHp(c, hpFactor(c));
    }
  }
  for (const f of s.forge.fiends) if (f.huntId === s.huntId && f.room === s.room?.n) bind(s, f);
}

function onMap(s) {
  return [...s.creatures, ...(s.monster ? [s.monster] : [])];
}

function carrier(s, f) {
  if (f.huntId !== s.huntId || f.room !== s.room?.n || f.uid == null) return null;
  return onMap(s).find((c) => c.uid === f.uid && c.fiendish) ?? null;
}

// Puts a fiendish mark on a normal eligible creature of the current room.
function bind(s, f) {
  if (carrier(s, f)) return;
  const pool = onMap(s).filter((c) => eligibleCreature(c, s.huntId) && isNormal(c));
  f.uid = null;
  if (!pool.length) return;
  const c = pool[Math.floor(nextFloat(s) * pool.length)];
  makeFiendish(c);
  f.uid = c.uid;
}

// --- World timers ------------------------------------------------------------------

function limit() {
  return C.FIENDISH_MAX;
}

// A new fiendish somewhere else in the world (not where `from` was, not where another is).
function place(s, from = null) {
  const taken = new Set(s.forge.fiends.map((f) => `${f.huntId}|${f.room}`));
  if (from) taken.add(`${from.huntId}|${from.room}`);
  const places = worldPlaces().filter((p) => !taken.has(`${p.huntId}|${p.room}`));
  if (!places.length || s.forge.fiends.length >= limit()) return null;
  const p = places[Math.floor(nextFloat(s) * places.length)];
  const f = { huntId: p.huntId, room: p.room, since: s.timeMs, uid: null };
  s.forge.fiends.push(f);
  if (f.huntId === s.huntId && f.room === s.room?.n) bind(s, f);
  return f;
}

function scheduleRespawn(s) {
  if (C.FIENDISH_RESPAWN === null) return;
  const wait = Math.min(C.FIENDISH_RESPAWN_MAX_MS, Math.max(0, C.FIENDISH_RESPAWN(nextFloat(s))));
  s.forge.respawns.push(s.timeMs + Math.round(wait));
}

// Every tick: expire fiendish after 1 h, bring due ones in, and keep the world
// topped up to the limit (the first ones appear the same way after the start).
export function worldTick(s) {
  const fo = s.forge;
  for (const f of [...fo.fiends]) {
    if (s.timeMs - f.since < C.FIENDISH_LIFETIME_MS) continue;
    const c = carrier(s, f);
    if (c) makeNormal(c);
    fo.fiends.splice(fo.fiends.indexOf(f), 1);
    place(s, f);
  }
  fo.respawns.sort((a, b) => a - b);
  while (fo.respawns.length && fo.respawns[0] <= s.timeMs) {
    fo.respawns.shift();
    place(s);
  }
  while (fo.fiends.length + fo.respawns.length < limit() && C.FIENDISH_RESPAWN !== null) scheduleRespawn(s);
}

// --- Death -----------------------------------------------------------------------------

export function canGetDust(s) {
  return !C.DUST_NEEDS_PREMIUM || Boolean(s.premium) || C.FREE_DUST_TEST;
}

// Called by the engine when a creature dies (after XP). Drops dust and slivers
// and frees its fiendish mark. Returns what dropped: { dust, slivers }.
export function onKill(s, mon, m) {
  const b = bonusOf(mon);
  const got = { dust: 0, slivers: 0 };
  if (!b) return got;
  if (mon.fiendish) {
    const f = s.forge.fiends.find((x) => x.uid === mon.uid && x.huntId === s.huntId);
    if (f) {
      s.forge.fiends.splice(s.forge.fiends.indexOf(f), 1);
      scheduleRespawn(s); // another one, somewhere else, within 4:30 of this death
    }
  }
  const d = C.DUST_DROP[mon.fiendish ? 'fiendish' : mon.stacks];
  if (canGetDust(s) && C.DUST_ROLL !== null && nextFloat(s) < d.chance) {
    const n = Math.min(d.max, Math.max(d.min, Math.round(C.DUST_ROLL(nextFloat(s), d.min, d.max))));
    got.dust = addDust(s, n);
  }
  if (mon.fiendish && C.SLIVER_DROP !== null) {
    const n = Math.min(C.SLIVER_MAX, Math.max(C.SLIVER_MIN, Math.round(C.SLIVER_DROP(m, nextFloat(s)))));
    got.slivers = Items.addItem(s, F.SLIVER_ID, n);
  }
  return got;
}

// Read-only, for the UI: where the fiendish are and how long each one has left.
export function fiendsView(state) {
  return state.forge.fiends.map((f) => ({
    hunt: huntById(f.huntId)?.name ?? f.huntId, huntId: f.huntId, room: f.room,
    leftMs: Math.max(0, C.FIENDISH_LIFETIME_MS - (state.timeMs - f.since)),
  }));
}

export const SLIVER_NAME = ITEMS[F.SLIVER_ID].name;
