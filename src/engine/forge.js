// Forge rules (M10). No DOM and no clock: every action takes a state and
// returns a new one, like engine.js; numbers come from src/data/forge.js.
import * as F from '../data/forge.js';
import * as B from '../data/balance.js';
import { ITEMS } from '../data/items.js';
import * as Items from './items.js';
import { nextFloat } from './rng.js';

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

export function newForge() {
  return { dust: 0, dustLimit: F.DUST_LIMIT_START };
}

// Adds dust up to the limit; what passes the limit is lost. Returns how much was kept.
export function addDust(s, amount) {
  const f = s.forge;
  const kept = Math.max(0, Math.min(Math.floor(amount), f.dustLimit - f.dust));
  f.dust += kept;
  return kept;
}

// Dust needed to raise the limit one stage from `limit` (null at the maximum).
export function raiseCost(limit) {
  return limit >= F.DUST_LIMIT_MAX ? null : F.dustLimitRaiseCost(limit);
}

// Total dust to take the limit from `from` to `to`, one stage at a time.
export function raiseCostTotal(from, to) {
  let total = 0;
  for (let l = from; l < to; l += F.DUST_LIMIT_STEP) total += F.dustLimitRaiseCost(l);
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

// Dust limit + one stage (DUST_LIMIT_STEP), up to the maximum.
export function raiseDustLimit(state) {
  const s = structuredClone(state);
  const cost = raiseCost(s.forge.dustLimit);
  if (cost === null) return fail(s, `o limite de ${F.NAMES.dust} já está no máximo (${F.DUST_LIMIT_MAX})`);
  if (s.forge.dust < cost) return fail(s, `precisa de ${cost} ${F.NAMES.dust}`);
  s.forge.dust -= cost;
  s.forge.dustLimit = Math.min(F.DUST_LIMIT_MAX, s.forge.dustLimit + F.DUST_LIMIT_STEP);
  return ok(s, `Limite de ${F.NAMES.dust} ampliado para ${s.forge.dustLimit} (custou ${cost}).`);
}

// --- Fusion (M10.3) -----------------------------------------------------------------

const classOf = (id) => ITEMS[id]?.forgeClass;
const nameT = (id, tier) => (tier > 0 ? `${ITEMS[id].name} (tier ${tier})` : ITEMS[id].name);

// Gold of one fusion attempt of two items of `id` at `tier` (null if not possible).
export function fusionGold(id, tier) {
  return C.FUSION_GOLD[classOf(id)]?.[tier] ?? null;
}

// What a fusion would cost and its chances, or { problem } when it cannot be done.
// opts: { successCore, protectCore } (booleans, one core each).
export function fusionQuote(state, id, tier, opts = {}) {
  const it = ITEMS[id];
  const cores = (opts.successCore ? 1 : 0) + (opts.protectCore ? 1 : 0);
  const q = {
    id, tier, dust: C.FUSION_DUST, gold: fusionGold(id, tier), cores,
    success: opts.successCore ? C.FUSION_SUCCESS_WITH_CORE : C.FUSION_SUCCESS,
    protection: opts.protectCore ? C.FUSION_PROTECTION : 0,
  };
  if (!it || it.kind !== 'equipment') return { ...q, problem: 'só equipamento vai à forja' };
  if (!Number.isInteger(tier) || tier < 0) return { ...q, problem: 'tier inválido' };
  if (tier >= Items.maxTier(id)) return { ...q, problem: `tier máximo da classe ${it.forgeClass} é ${Items.maxTier(id)}` };
  if (Items.countOf(state, id, tier) < 2) return { ...q, problem: 'precisa de 2 itens iguais, do mesmo tier, na mochila' };
  if (state.forge.dust < q.dust) return { ...q, problem: `precisa de ${q.dust} ${F.NAMES.dust}` };
  if (state.gold < q.gold) return { ...q, problem: `precisa de ${q.gold} gold` };
  if (Items.countOf(state, F.CORE_ID) < cores) return { ...q, problem: `precisa de ${cores} ${F.NAMES.core}` };
  // the result (and a bonus item) may each need a new bag slot
  if (Items.bagUsed(state) > B.BAG_SLOTS - C.FUSION_FREE_SLOTS) return { ...q, problem: `precisa de ${C.FUSION_FREE_SLOTS} espaços livres na mochila` };
  return q;
}

// Fuses two identical items of `id` at `tier` (both from the bag).
// Success: one goes up a tier, the other is consumed (bonuses may change that).
// Failure: one loses a tier, or is destroyed at tier 0; a protection core saves
// it with FUSION_PROTECTION chance. The two cores are independent.
// The result is kept in state.forge.last for the screen.
export function fuse(state, id, tier, opts = {}) {
  const s = structuredClone(state);
  const q = fusionQuote(s, id, tier, opts);
  if (q.problem) return fail(s, q.problem);
  s.forge.dust -= q.dust;
  s.gold -= q.gold;
  if (q.cores) Items.removeItem(s, F.CORE_ID, q.cores);
  const r = { op: 'fusion', id, tier, success: nextFloat(s) < q.success, cost: { dust: q.dust, gold: q.gold, cores: q.cores } };
  if (r.success) {
    Items.removeItem(s, id, 2, tier);
    Items.addItem(s, id, 1, tier + 1);
    r.text = `Fusão com sucesso: ${nameT(id, tier + 1)}.`;
  } else {
    r.protected = q.protection > 0 && nextFloat(s) < q.protection;
    if (r.protected) r.text = `A fusão falhou, mas o ${F.NAMES.core} de proteção evitou a perda.`;
    else {
      Items.removeItem(s, id, 1, tier);
      if (tier > 0) {
        Items.addItem(s, id, 1, tier - 1);
        r.lost = 'tier';
        r.text = `A fusão falhou: um ${ITEMS[id].name} caiu para o tier ${tier - 1}.`;
      } else {
        r.lost = 'item';
        r.text = `A fusão falhou: um ${ITEMS[id].name} foi destruído.`;
      }
    }
  }
  r.bonus = fusionBonus(s, id, tier, q, r.success);
  if (r.bonus) r.text += ` Bônus: ${BONUS_TEXT[r.bonus]}.`;
  s.forge.last = r;
  return ok(s, r.text);
}

const BONUS_TEXT = {
  dustKept: `${F.NAMES.dust} não consumido`, coresKept: `${F.NAMES.core} não consumido`, goldKept: 'gold não consumido',
  dustFilled: `${F.NAMES.dust} enchido até o limite`, secondSame: 'o segundo item foi mantido',
  secondLower: 'o segundo item foi mantido com tier menor', secondHigher: 'o segundo item foi mantido com tier maior',
  twoTiers: 'subiu 2 tiers em vez de 1',
};
// Each bonus, its chance constant, in the order of the roll.
const BONUS_CHANCE = {
  dustKept: 'FUSION_BONUS_DUST_KEPT', coresKept: 'FUSION_BONUS_CORES_KEPT', goldKept: 'FUSION_BONUS_GOLD_KEPT',
  dustFilled: 'FUSION_BONUS_DUST_FILLED', secondSame: 'FUSION_BONUS_SECOND_SAME', secondLower: 'FUSION_BONUS_SECOND_LOWER',
  secondHigher: 'FUSION_BONUS_SECOND_HIGHER', twoTiers: 'FUSION_BONUS_TWO_TIERS',
};
const ITEM_BONUS = new Set(['secondSame', 'secondLower', 'secondHigher', 'twoTiers']);
export const FUSION_BONUSES = Object.keys(BONUS_CHANCE);

// Which bonus a roll picks: one draw over the sum of the chances, so at most one.
// With every chance at 0 (or null) nothing is drawn and the RNG is untouched.
function drawBonus(s) {
  const kinds = FUSION_BONUSES.map((k) => [k, Math.max(0, C[BONUS_CHANCE[k]] ?? 0)]);
  if (!kinds.some(([, ch]) => ch > 0)) return null;
  const r = nextFloat(s);
  let sum = 0;
  for (const [kind, ch] of kinds) {
    sum += ch;
    if (r < sum) return kind;
  }
  return null;
}

// Rolls the bonus of a fusion attempt and applies it. Returns its name or null.
// Item bonuses only on a success; cores kept only if a core was used; 2 tiers and
// the second item's other tier stay inside the class (the tier offsets are PENDENTE).
function fusionBonus(s, id, tier, q, success) {
  const kind = drawBonus(s);
  if (!kind) return null;
  const max = Items.maxTier(id);
  if (ITEM_BONUS.has(kind) && !success) return null;
  if (kind === 'coresKept' && !q.cores) return null;
  if (kind === 'secondLower' && (!(C.FUSION_SECOND_LOWER_BY > 0) || tier - C.FUSION_SECOND_LOWER_BY < 0)) return null;
  if (kind === 'secondHigher' && (!(C.FUSION_SECOND_HIGHER_BY > 0) || tier + C.FUSION_SECOND_HIGHER_BY > max)) return null;
  if (kind === 'twoTiers' && tier + 2 > max) return null;
  if (kind === 'dustFilled' && s.forge.dust >= s.forge.dustLimit) return null;
  if (kind === 'dustKept') s.forge.dust = Math.min(s.forge.dustLimit, s.forge.dust + q.dust);
  if (kind === 'coresKept') Items.addItem(s, F.CORE_ID, q.cores);
  if (kind === 'goldKept') s.gold += q.gold;
  if (kind === 'dustFilled') s.forge.dust = s.forge.dustLimit;
  if (kind === 'secondSame') Items.addItem(s, id, 1, tier);
  if (kind === 'secondLower') Items.addItem(s, id, 1, tier - C.FUSION_SECOND_LOWER_BY);
  if (kind === 'secondHigher') Items.addItem(s, id, 1, tier + C.FUSION_SECOND_HIGHER_BY);
  if (kind === 'twoTiers') { Items.removeItem(s, id, 1, tier + 1); Items.addItem(s, id, 1, tier + 2); }
  return kind;
}

// --- Transfer (M10.3) -------------------------------------------------------------

export function transferGold(id, fromTier) {
  return C.TRANSFER_GOLD[classOf(id)]?.[fromTier] ?? null;
}

// What a transfer would cost, or { problem }.
export function transferQuote(state, fromId, fromTier, toId) {
  const from = ITEMS[fromId], to = ITEMS[toId];
  const q = { fromId, fromTier, toId, toTier: fromTier - 1, dust: C.TRANSFER_DUST, cores: C.TRANSFER_CORES[fromTier - 1] ?? null, gold: transferGold(fromId, fromTier) };
  if (from?.kind !== 'equipment' || to?.kind !== 'equipment') return { ...q, problem: 'só equipamento vai à forja' };
  if (!(fromTier >= C.TRANSFER_MIN_TIER)) return { ...q, problem: `a origem precisa de tier ${C.TRANSFER_MIN_TIER} ou mais` };
  if (from.forgeClass !== to.forgeClass) return { ...q, problem: 'origem e destino precisam ser da mesma classe' };
  if (Items.countOf(state, fromId, fromTier) < 1) return { ...q, problem: 'a origem não está na mochila' };
  if (Items.countOf(state, toId, 0) < (fromId === toId && fromTier === 0 ? 2 : 1)) return { ...q, problem: 'o destino (tier 0) não está na mochila' };
  if (q.gold === null) return { ...q, problem: 'sem custo na tabela' };
  if (q.cores === null) return { ...q, problem: `custo em ${F.NAMES.core} pendente para tier ${fromTier} -> ${fromTier - 1}` };
  if (state.forge.dust < q.dust) return { ...q, problem: `precisa de ${q.dust} ${F.NAMES.dust}` };
  if (Items.countOf(state, F.CORE_ID) < q.cores) return { ...q, problem: `precisa de ${q.cores} ${F.NAMES.core}` };
  if (state.gold < q.gold) return { ...q, problem: `precisa de ${q.gold} gold` };
  if (Items.bagUsed(state) > B.BAG_SLOTS - C.TRANSFER_FREE_SLOTS) return { ...q, problem: `precisa de ${C.TRANSFER_FREE_SLOTS} espaço livre na mochila` };
  return q;
}

// Moves the tier of a source item (tier 2+) to a tier 0 item of the same class:
// the target gets (source tier - 1) and the source is destroyed. Never fails.
export function transfer(state, fromId, fromTier, toId) {
  const s = structuredClone(state);
  const q = transferQuote(s, fromId, fromTier, toId);
  if (q.problem) return fail(s, q.problem);
  s.forge.dust -= q.dust;
  s.gold -= q.gold;
  Items.removeItem(s, F.CORE_ID, q.cores);
  Items.removeItem(s, fromId, 1, fromTier);
  Items.removeItem(s, toId, 1, 0);
  Items.addItem(s, toId, 1, q.toTier);
  const text = `Transferência feita: ${nameT(toId, q.toTier)}; ${nameT(fromId, fromTier)} foi destruído.`;
  s.forge.last = { op: 'transfer', fromId, fromTier, toId, toTier: q.toTier, success: true, cost: { dust: q.dust, gold: q.gold, cores: q.cores }, text };
  return ok(s, text);
}

// --- Convergence (M10.5, class 4 only) -----------------------------------------------

// Convergence Fusion: `keepId` and `otherId` are DIFFERENT class 4 items of the
// same slot, both at `tier` in the bag. keepId goes up one tier and otherId is
// consumed. Never fails, no bonus. Cost: 130 dust + gold by the new tier.
export function convergenceFusionQuote(state, keepId, otherId, tier) {
  const a = ITEMS[keepId], b = ITEMS[otherId];
  const q = { keepId, otherId, tier, dust: C.CONVERGENCE_FUSION_DUST, gold: C.CONVERGENCE_FUSION_GOLD[tier + 1] ?? null, success: 1 };
  if (a?.kind !== 'equipment' || b?.kind !== 'equipment') return { ...q, problem: 'só equipamento vai à forja' };
  if (a.forgeClass !== C.CONVERGENCE_CLASS || b.forgeClass !== C.CONVERGENCE_CLASS) return { ...q, problem: `Convergence só para itens de classe ${C.CONVERGENCE_CLASS}` };
  if (keepId === otherId) return { ...q, problem: 'Convergence funde itens diferentes (para itens iguais, use a fusão normal)' };
  if (a.slot !== b.slot) return { ...q, problem: 'os dois itens precisam ser do mesmo slot' };
  if (tier >= Items.maxTier(keepId)) return { ...q, problem: `tier máximo é ${Items.maxTier(keepId)}` };
  if (Items.countOf(state, keepId, tier) < 1 || Items.countOf(state, otherId, tier) < 1) return { ...q, problem: `os dois itens precisam estar na mochila, no tier ${tier}` };
  if (state.forge.dust < q.dust) return { ...q, problem: `precisa de ${q.dust} ${F.NAMES.dust}` };
  if (state.gold < q.gold) return { ...q, problem: `precisa de ${q.gold} gold` };
  if (Items.bagUsed(state) > B.BAG_SLOTS - 1) return { ...q, problem: 'precisa de 1 espaço livre na mochila' };
  return q;
}

export function convergenceFuse(state, keepId, otherId, tier) {
  const s = structuredClone(state);
  const q = convergenceFusionQuote(s, keepId, otherId, tier);
  if (q.problem) return fail(s, q.problem);
  s.forge.dust -= q.dust;
  s.gold -= q.gold;
  Items.removeItem(s, keepId, 1, tier);
  Items.removeItem(s, otherId, 1, tier);
  Items.addItem(s, keepId, 1, tier + 1);
  const text = `Convergence Fusion: ${nameT(keepId, tier + 1)}; ${nameT(otherId, tier)} foi consumido.`;
  s.forge.last = { op: 'convergenceFusion', keepId, otherId, tier, success: true, cost: { dust: q.dust, gold: q.gold, cores: 0 }, text };
  return ok(s, text);
}

// Convergence Transfer: a class 4 source (tier 1+) gives its whole tier to a
// class 4 tier 0 target of any slot; the source is destroyed. Never fails.
// Cost: 160 dust + gold and cores by the tier the target gets.
export function convergenceTransferQuote(state, fromId, fromTier, toId) {
  const from = ITEMS[fromId], to = ITEMS[toId];
  const q = { fromId, fromTier, toId, toTier: fromTier, dust: C.CONVERGENCE_TRANSFER_DUST, gold: C.CONVERGENCE_TRANSFER_GOLD[fromTier] ?? null, cores: C.CONVERGENCE_TRANSFER_CORES[fromTier] ?? null };
  if (from?.kind !== 'equipment' || to?.kind !== 'equipment') return { ...q, problem: 'só equipamento vai à forja' };
  if (from.forgeClass !== C.CONVERGENCE_CLASS || to.forgeClass !== C.CONVERGENCE_CLASS) return { ...q, problem: `Convergence só para itens de classe ${C.CONVERGENCE_CLASS}` };
  if (!(fromTier >= 1) || q.gold === null) return { ...q, problem: 'a origem precisa ter tier' };
  if (Items.countOf(state, fromId, fromTier) < 1) return { ...q, problem: 'a origem não está na mochila' };
  if (Items.countOf(state, toId, 0) < 1) return { ...q, problem: 'o destino (tier 0) não está na mochila' };
  if (state.forge.dust < q.dust) return { ...q, problem: `precisa de ${q.dust} ${F.NAMES.dust}` };
  if (Items.countOf(state, F.CORE_ID) < q.cores) return { ...q, problem: `precisa de ${q.cores} ${F.NAMES.core}` };
  if (state.gold < q.gold) return { ...q, problem: `precisa de ${q.gold} gold` };
  if (Items.bagUsed(state) > B.BAG_SLOTS - C.TRANSFER_FREE_SLOTS) return { ...q, problem: `precisa de ${C.TRANSFER_FREE_SLOTS} espaço livre na mochila` };
  return q;
}

export function convergenceTransfer(state, fromId, fromTier, toId) {
  const s = structuredClone(state);
  const q = convergenceTransferQuote(s, fromId, fromTier, toId);
  if (q.problem) return fail(s, q.problem);
  s.forge.dust -= q.dust;
  s.gold -= q.gold;
  Items.removeItem(s, F.CORE_ID, q.cores);
  Items.removeItem(s, fromId, 1, fromTier);
  Items.removeItem(s, toId, 1, 0);
  Items.addItem(s, toId, 1, q.toTier);
  const text = `Convergence Transfer: ${nameT(toId, q.toTier)}; ${nameT(fromId, fromTier)} foi destruído.`;
  s.forge.last = { op: 'convergenceTransfer', fromId, fromTier, toId, toTier: q.toTier, success: true, cost: { dust: q.dust, gold: q.gold, cores: q.cores }, text };
  return ok(s, text);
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
