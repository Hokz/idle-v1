// Boosted Creature (C3) [WIKI Boosted_Creature]: at every server save one creature
// gets, until the next save, XP x2, loot x2 and respawn x2; afterwards it cannot
// be boosted again for 30 days. Drawn from the prey list: bestiary creatures with
// XP and loot, never bosses.
// Deterministic: everyone sees the same creature on the same day. The history is
// computed from BOOST_EPOCH_DAY, not saved (memo in this module: same input, same output).
import { BESTIARY } from '../data/bestiary.js';
import { MONSTERS } from '../data/monsters.js';
import { seedToRng, nextFloat } from './rng.js';

export const BOOST_COOLDOWN_DAYS = 30; // [WIKI Boosted_Creature]
export const BOOST_EPOCH_DAY = 20797; // 2026-12-10, the first version with C3
export const BOOSTED_XP = 2; // [WIKI Boosted_Creature] [CANARY data/events/scripts/player.lua onGainExperience: exp * 2]
export const BOOSTED_LOOT_ROLLS = 1; // one more roll of the loot table [CANARY data/scripts/eventcallbacks/monster/ondroploot_boosted.lua]
export const BOOSTED_RESPAWN = 2; // [CANARY src/creatures/monsters/spawns/spawn_monster.cpp boostedrate = 2]

// [WIKI Boosted_Creature] prey list (the bestiary), XP > 0 and some loot; bosses are never in BESTIARY
export const eligible = () => Object.keys(BESTIARY).filter((id) => MONSTERS[id] && !MONSTERS[id].boss && MONSTERS[id].xp > 0 && (MONSTERS[id].loot ?? []).length > 0).sort();

let memo = null; // { start, ids: [], last: { id: day } }

function drawDay(day, list, last) {
  const free = list.filter((id) => !(day - (last[id] ?? -Infinity) <= BOOST_COOLDOWN_DAYS));
  if (!free.length) { // [INFERIDO] the global never runs out; here: the one boosted longest ago
    return [...list].sort((a, b) => (last[a] ?? -Infinity) - (last[b] ?? -Infinity) || a.localeCompare(b))[0];
  }
  const r = { rng: seedToRng(`boosted:${day}`) };
  return free[Math.floor(nextFloat(r) * free.length)];
}

export function boostedFor(day) {
  const start = Math.min(BOOST_EPOCH_DAY, day);
  if (!memo || memo.start !== start) memo = { start, ids: [], last: {} };
  const list = eligible();
  while (memo.start + memo.ids.length <= day) {
    const d = memo.start + memo.ids.length;
    const id = drawDay(d, list, memo.last);
    memo.ids.push(id);
    memo.last[id] = d;
  }
  return memo.ids[day - memo.start];
}

export const isBoosted = (s, id) => Boolean(id) && s.world?.boosted === id;
