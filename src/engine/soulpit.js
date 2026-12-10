// Soulpit, Soul Cores and Animus Mastery (C9). Pure rules; the engine places the
// creatures on the map and runs the clock (engine.js soulpitTick). Draws of cores
// use their own seeded stream (s.soulpit.rng), so the hunts' sequences stay the same.
//   [WIKI Soulpit, Soul_Core, Animus_Mastery] [CANARY data-otservbr-global/lib/others/soulpit.lua]
import * as B from '../data/balance.js';
import { BESTIARY, SOUL_CORES } from '../data/bestiary.js';
import { ITEMS } from '../data/items.js';
import { CORE_ID } from '../data/forge.js';
import { SOULPIT_WAVES, SOULPIT_TIME_MS, ENRAGE_BANDS, ANIMUS_BASE, ANIMUS_STEP, ANIMUS_EVERY, ANIMUS_EXTRA_MAX, DIFFICULTY_ORDER, ABILITY_NAMES } from '../data/soulpit.js';
import { nextFloat, seedToRng } from './rng.js';
import * as Items from './items.js';

export const newSoulpit = () => ({ masteries: {}, runs: 0, run: null, last: null, rng: seedToRng('soulpit') });
const stream = (s) => (s.soulpit ??= newSoulpit());

// --- Animus Mastery ----------------------------------------------------------------

// [WIKI Animus_Mastery] 0.02 + min(0.02, 0.001 x floor(n/10)), n = masteries unlocked
export const animusBonus = (n) => (n > 0 ? ANIMUS_BASE + Math.min(ANIMUS_EXTRA_MAX, ANIMUS_STEP * Math.floor(n / ANIMUS_EVERY)) : 0);
export const masteryCount = (s) => Object.values(s.soulpit?.masteries ?? {}).filter(Boolean).length;
// The XP bonus against this species: only with its mastery
export const animusFor = (s, id) => (s.soulpit?.masteries?.[id] ? animusBonus(masteryCount(s)) : 0);

// --- Soul Cores --------------------------------------------------------------------

// A creature died: the id of the core it drops, or null. Fiendish: [WIKI Soul_Core]
// chance; any bestiary creature: SOUL_CORE_CHANCE [DESCONHECIDO]. Never from bosses
// nor from the pit's own creatures (they drop nothing [WIKI Soulpit]).
export function rollCore(s, monster, dead) {
  if (monster?.boss || dead?.soulpit || !SOUL_CORES[monster?.id]) return null;
  const chance = dead?.fiendish ? B.SOUL_CORE_FIENDISH_CHANCE : B.SOUL_CORE_CHANCE;
  const sp = stream(s);
  return nextFloat(sp) < chance ? SOUL_CORES[monster.id].id : null;
}

// Exalted Core + Soul Core: a core of a lower bestiary difficulty, any class and
// occurrence [WIKI Soulpit]; the Exalted Core is consumed. Throws a message for the player.
export function exalt(s, coreId) {
  const it = ITEMS[coreId];
  if (it?.kind !== 'soulcore' || Items.countOf(s, coreId) < 1) throw new Error('Esse Soul Core não está na mochila.');
  if (Items.countOf(s, CORE_ID) < 1) throw new Error('Precisa de um Exalted Core.');
  const rank = DIFFICULTY_ORDER.indexOf(BESTIARY[it.species].difficulty);
  const pool = Object.values(BESTIARY).filter((e) => DIFFICULTY_ORDER.indexOf(e.difficulty) < rank).map((e) => e.id).sort();
  if (!pool.length) throw new Error('Não há Soul Core de dificuldade menor que este.');
  const species = pool[Math.floor(nextFloat(stream(s)) * pool.length)];
  Items.removeItem(s, CORE_ID, 1);
  Items.removeItem(s, coreId, 1);
  Items.addItem(s, SOUL_CORES[species].id, 1);
  return SOUL_CORES[species].id;
}

// --- The challenge -----------------------------------------------------------------

// Stacks of each creature of wave i (0..3), the 1-stack ones first.
export const waveStacks = (i) => Object.entries(SOULPIT_WAVES[i]).flatMap(([stacks, n]) => Array(n).fill(Number(stacks)));

// Damage the creature takes x this factor: high resilience at birth, falling linearly
// to normal [WIKI Soulpit; curve DESCONHECIDO], times the Enrage band [CANARY soulpit.lua].
export function takenFactor(c, nowMs) {
  if (!c?.soulpit) return 1;
  const start = B.SOULPIT_RESILIENCE_START;
  const t = B.SOULPIT_RESILIENCE_MS > 0 ? Math.min(1, Math.max(0, (nowMs - (c.bornMs ?? 0)) / B.SOULPIT_RESILIENCE_MS)) : 1;
  let k = 1 / (start - (start - 1) * t);
  if (c.ability === 'enrage') {
    const hp = c.maxHp ? c.hp / c.maxHp : 1;
    k *= ENRAGE_BANDS.find((b) => hp > b.above && hp <= b.upTo)?.taken ?? 1;
  }
  return k;
}

// Enrage: more damage as HP falls [WIKI Soulpit; amount DESCONHECIDO]
export function damageFactor(c) {
  if (c?.ability !== 'enrage' || !c.maxHp) return 1;
  return 1 + B.SOULPIT_ENRAGE_DAMAGE * (1 - Math.max(0, c.hp) / c.maxHp);
}

// Overpower: a critical hit chance on every attack [CANARY soulpit.lua overpowerSoulPit]
export function critFactor(s, c) {
  if (c?.ability !== 'overpower') return 1;
  return nextFloat(s) < B.SOULPIT_OVERPOWER_CRIT_CHANCE ? 1 + B.SOULPIT_OVERPOWER_CRIT_DAMAGE : 1;
}

// What the Soulpit window shows.
export function soulpitView(s) {
  const sp = s.soulpit ?? newSoulpit();
  const cores = new Map();
  for (const e of s.inventory ?? []) {
    const it = ITEMS[e.id];
    if (it?.kind !== 'soulcore') continue;
    const c = cores.get(e.id) ?? { id: e.id, name: it.name, species: it.species, speciesName: BESTIARY[it.species]?.name ?? it.species,
      difficulty: BESTIARY[it.species]?.difficulty, mastered: Boolean(sp.masteries[it.species]), count: 0 };
    c.count += e.count ?? 1;
    cores.set(e.id, c);
  }
  const n = masteryCount(s);
  const r = sp.run;
  const left = r ? [s.monster, ...(s.creatures ?? [])].filter((c) => c?.soulpit).length : 0;
  return {
    cores: [...cores.values()].sort((a, b) => a.speciesName.localeCompare(b.speciesName)),
    exaltedCores: Items.countOf(s, CORE_ID),
    masteries: n, animus: animusBonus(n), totalSpecies: Object.keys(BESTIARY).length,
    runs: sp.runs, largeObeliskRuns: B.SOULPIT_LARGE_OBELISK_RUNS,
    inLobby: !s.huntId && s.phase === 'city',
    run: r && { species: r.species, speciesName: BESTIARY[r.species]?.name ?? r.species, wave: r.wave, waves: SOULPIT_WAVES.length,
      timeLeftMs: Math.max(0, r.endsAt - s.timeMs), left, nextInMs: r.spawnInMs, ability: r.ability && ABILITY_NAMES[r.ability] },
    last: sp.last,
  };
}
