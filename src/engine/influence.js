// Influenced and fiendish creatures (M10.2). No DOM and no clock: every roll
// uses the state's seeded RNG. Numbers come from src/data/forge.js; a PENDENTE
// value (null) keeps its rule off. Both are rolled when a room fills up and
// last until the creature dies (user, 2026-12-09).
import * as F from '../data/forge.js';
import { MONSTERS } from '../data/monsters.js';
import { huntById } from '../data/hunts.js';
import { ITEMS } from '../data/items.js';
import { nextFloat, pickWeighted } from './rng.js';
import * as Items from './items.js';
import { addDust } from './forge.js';
import { SOULPIT_BOSS_XP, SOULPIT_WAVE_XP } from '../data/soulpit.js';

// The numbers in use: read live from src/data/forge.js on every access (so an
// edit of those values at run time is seen at once). Tests lay test values over
// them with configure(); the game never does.
let over = {};
const C = new Proxy({}, { get: (_, k) => (k in over ? over[k] : F[k]) });
export function configure(overrides) {
  const before = over;
  over = { ...over, ...overrides };
  return () => { over = before; };
}

// --- Eligibility --------------------------------------------------------------

// A species is eligible in a hunt when it is a creature of that hunt, not a
// boss, and the hunt is not in STARTING_AREA_HUNTS (empty: every hunt counts).
export function eligibleSpecies(monsterId, huntId) {
  const m = MONSTERS[monsterId];
  const h = huntById(huntId);
  if (!m || !h || m.boss) return false;
  if (C.STARTING_AREA_HUNTS.includes(huntId)) return false;
  return h.monsters.some((x) => x.id === monsterId);
}

// A creature on the map: eligible species and not a mini boss.
export function eligibleCreature(c, huntId) {
  return Boolean(c) && !c.elite && eligibleSpecies(c.id, huntId);
}

const isNormal = (c) => !c.stacks && !c.fiendish;

// --- Strength -----------------------------------------------------------------

export function bonusOf(c) {
  if (!c) return null;
  if (c.fiendish) return C.STACKS.fiendish;
  if (!c.stacks) return null;
  return C.STACKS[c.stacks] ?? stackFormula(c.stacks);
}
// Stacks beyond the table (Soulpit, C9: 15 and 40) [CANARY monster.cpp applyStacks hp +(15n+35)%,
// getAttackMultiplier 1.35 + 0.1(n-1), getLostExperience (n+10)/10]; it gives the table's 1-5 and 15 (fiendish) too.
const stackFormula = (n) => ({ hp: (15 * n + 35) / 100, dmg: 0.35 + 0.1 * (n - 1), xp: n / 10 });

export const hpFactor = (c) => 1 + (bonusOf(c)?.hp ?? 0);
export const dmgFactor = (c) => 1 + (bonusOf(c)?.dmg ?? 0);
// XP: the stack table; during Exaltation Overload, OVERLOAD.xpPerStack per stack
// (a fiendish counts as FIENDISH_STACKS).
export function xpFactor(c) {
  if (c?.soulpit) return c.soulpitBoss ? SOULPIT_BOSS_XP : SOULPIT_WAVE_XP; // C9 [WIKI Soulpit] [CANARY monster.cpp]
  if (!bonusOf(c)) return 1;
  if (!C.EXALTATION_OVERLOAD_ACTIVE) return 1 + bonusOf(c).xp;
  return 1 + C.OVERLOAD.xpPerStack * (c.fiendish ? C.FIENDISH_STACKS : c.stacks);
}

// Changes a creature's HP by `factor`, keeping the fraction of HP it has left.
export function scaleHp(c, factor) {
  const frac = c.maxHp ? c.hp / c.maxHp : 1;
  c.maxHp = Math.round(c.maxHp * factor);
  c.hp = Math.max(1, Math.round(c.maxHp * frac));
}

function makeFiendish(c) {
  c.fiendish = true;
  scaleHp(c, hpFactor(c));
}

function influencedChance() {
  return C.INFLUENCED_CHANCE * (C.EXALTATION_OVERLOAD_ACTIVE ? C.OVERLOAD.influencedChanceFactor : 1);
}

// Turns a creature influenced: stacks drawn by INFLUENCED_STACK_WEIGHTS (1 when
// that table is off), HP scaled as in a room. Echo Raids (F1) use it too.
export function makeInfluenced(s, c) {
  const weights = (C.INFLUENCED_STACK_WEIGHTS ?? [1]).map((weight, i) => ({ stacks: i + 1, weight }));
  c.stacks = pickWeighted(s, weights).stacks;
  scaleHp(c, hpFactor(c));
}

// --- Birth: a room fills up -----------------------------------------------------

// Called by the engine after a room is populated (mini boss already chosen).
// Each eligible creature may be born influenced; then up to FIENDISH_PER_ROOM
// normal creatures of the room may turn fiendish.
export function onRoomPopulated(s) {
  if (C.INFLUENCED_CHANCE !== null && C.INFLUENCED_STACK_WEIGHTS !== null) {
    for (const c of s.creatures) {
      if (!eligibleCreature(c, s.huntId) || nextFloat(s) >= influencedChance()) continue;
      makeInfluenced(s, c);
    }
  }
  if (C.FIENDISH_ROOM_CHANCE === null || C.FIENDISH_PER_ROOM === null) return;
  const most = C.FIENDISH_PER_ROOM * (C.EXALTATION_OVERLOAD_ACTIVE ? C.OVERLOAD.fiendishPerRoomFactor : 1);
  for (let i = 0; i < most; i++) {
    if (nextFloat(s) >= C.FIENDISH_ROOM_CHANCE) continue;
    const pool = s.creatures.filter((c) => eligibleCreature(c, s.huntId) && isNormal(c));
    if (!pool.length) return;
    makeFiendish(pool[Math.floor(nextFloat(s) * pool.length)]);
  }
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
  const d = C.DUST_DROP[mon.fiendish ? 'fiendish' : mon.stacks];
  if (canGetDust(s) && C.DUST_ROLL !== null && nextFloat(s) < d.chance) {
    const n = Math.min(C.DUST_MAX, Math.max(C.DUST_MIN, Math.round(C.DUST_ROLL(nextFloat(s), d.skew))));
    got.dust = addDust(s, n);
  }
  if (mon.fiendish && C.SLIVER_DROP !== null) {
    const n = Math.min(C.SLIVER_MAX, Math.max(C.SLIVER_MIN, Math.round(C.SLIVER_DROP(s.huntId, nextFloat(s)))));
    got.slivers = Items.addItem(s, F.SLIVER_ID, n);
  }
  return got;
}

export const SLIVER_NAME = ITEMS[F.SLIVER_ID].name;
