// Forge rules (M10). No DOM and no clock: every action takes a state and
// returns a new one, like engine.js; numbers come from src/data/forge.js.
import * as F from '../data/forge.js';
import * as B from '../data/balance.js';
import { ITEMS } from '../data/items.js';
import * as Items from './items.js';

export function newForge() {
  return { dust: 0, dustLimit: F.DUST_LIMIT_START, fiends: [], respawns: [] };
}

// Adds dust up to the limit; what passes the limit is lost. Returns how much was kept.
export function addDust(s, amount) {
  const f = s.forge;
  const kept = Math.max(0, Math.min(Math.floor(amount), f.dustLimit - f.dust));
  f.dust += kept;
  return kept;
}

// Dust needed to raise the limit by one from `limit` (null at the maximum).
export function raiseCost(limit) {
  return limit >= F.DUST_LIMIT_MAX ? null : F.dustLimitRaiseCost(limit);
}

// Total dust to take the limit from `from` to `to`, one step at a time.
export function raiseCostTotal(from, to) {
  let total = 0;
  for (let l = from; l < to; l++) total += F.dustLimitRaiseCost(l);
  return total;
}

// Read-only numbers for the UI.
export function forgeView(state) {
  const f = state.forge;
  return {
    dust: f.dust,
    dustLimit: f.dustLimit,
    dustFull: f.dust >= f.dustLimit,
    slivers: Items.countOf(state, F.SLIVER_ID),
    cores: Items.countOf(state, F.CORE_ID),
    raiseCost: raiseCost(f.dustLimit),
  };
}

// --- Conversions -----------------------------------------------------------------

// 60 dust -> 3 slivers
export function convertDustToSlivers(state) {
  const s = structuredClone(state);
  const { dust, slivers } = F.DUST_TO_SLIVERS;
  if (s.forge.dust < dust) return fail(s, `precisa de ${dust} ${F.NAMES.dust}`);
  s.forge.dust -= dust;
  Items.addItem(s, F.SLIVER_ID, slivers);
  return ok(s, `Você converteu ${dust} ${F.NAMES.dust} em ${slivers} ${ITEMS[F.SLIVER_ID].name}.`);
}

// 50 slivers -> 1 core
export function convertSliversToCore(state) {
  const s = structuredClone(state);
  const { slivers, cores } = F.SLIVERS_TO_CORE;
  if (Items.countOf(s, F.SLIVER_ID) < slivers) return fail(s, `precisa de ${slivers} ${ITEMS[F.SLIVER_ID].name}`);
  Items.removeItem(s, F.SLIVER_ID, slivers);
  Items.addItem(s, F.CORE_ID, cores);
  return ok(s, `Você converteu ${slivers} ${ITEMS[F.SLIVER_ID].name} em ${cores} ${ITEMS[F.CORE_ID].name}.`);
}

// Dust limit +1, for (limit - 75) dust, up to the maximum.
export function raiseDustLimit(state) {
  const s = structuredClone(state);
  const cost = raiseCost(s.forge.dustLimit);
  if (cost === null) return fail(s, `o limite de ${F.NAMES.dust} já está no máximo (${F.DUST_LIMIT_MAX})`);
  if (s.forge.dust < cost) return fail(s, `precisa de ${cost} ${F.NAMES.dust}`);
  s.forge.dust -= cost;
  s.forge.dustLimit++;
  return ok(s, `Limite de ${F.NAMES.dust} ampliado para ${s.forge.dustLimit} (custou ${cost}).`);
}

// --- Log (same shape as engine.js) ------------------------------------------------

function log(s, kind, text) {
  s.log.push({ t: s.timeMs, kind, text });
  if (s.log.length > B.LOG_LINES) s.log.splice(0, s.log.length - B.LOG_LINES);
}
function fail(s, why) {
  log(s, 'info', `Forja: ${why}.`);
  return s;
}
function ok(s, text) {
  log(s, 'forge', text);
  return s;
}
