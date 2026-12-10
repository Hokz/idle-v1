// Major Charms (C4) [WIKI Cyclopedia#Charms] [CANARY src/io/iobestiary.cpp]:
// bought with the Bestiary's charm points, three stages, one per creature whose
// Bestiary is complete. Pure: the engine calls the hooks below; every roll uses
// the state's seed (Combat.uniform), never a global random.
//
//   s.charms = { unlocked: { [charmId]: stage 1..3 }, assigned: { [monsterId]: charmId } }
//
// Numbers: src/data/charms.js (generated from the Canary by tools/import-charms.mjs).
import { CHARMS } from '../data/charms.js';
import { MONSTERS } from '../data/monsters.js';
import * as B from '../data/balance.js';
import * as Combat from './combat.js';

export const newCharms = () => ({ unlocked: {}, assigned: {} });

// Every major has its effect in the game (the minors come with C5).
export const MAJORS = Object.values(CHARMS).filter((c) => c.tier === 'major').map((c) => c.id);

const fail = (msg) => { throw new Error(msg); };
const st = (s) => (s.charms ??= newCharms());
export const stageOf = (s, id) => s.charms?.unlocked?.[id] ?? 0;
// chance in % of the stage the character has (0 when locked)
export const chanceOf = (s, id) => (stageOf(s, id) ? CHARMS[id].chance[stageOf(s, id) - 1] : 0);
export const nextCost = (s, id) => CHARMS[id]?.cost[stageOf(s, id)] ?? null;

// Unlocks stage 1, or the next stage, paying the charm points of that stage.
export function upgrade(s, id) {
  const c = CHARMS[id];
  if (!c || c.tier !== 'major') fail('charm desconhecido');
  const stage = stageOf(s, id);
  if (stage >= 3) fail(`${c.name} já está no estágio máximo.`);
  const cost = c.cost[stage];
  const b = s.bestiary;
  if ((b?.charmPoints ?? 0) < cost) fail(`Faltam charm points: ${c.name} custa ${cost} e você tem ${b?.charmPoints ?? 0}.`);
  b.charmPoints -= cost;
  st(s).unlocked[id] = stage + 1;
  return stage + 1;
}
export function unlock(s, id) {
  if (stageOf(s, id)) fail(`${CHARMS[id]?.name ?? 'Charm'} já está desbloqueado.`);
  return upgrade(s, id);
}

// One major charm per creature, only with its Bestiary complete [CANARY
// iobestiary.cpp sendBuyCharmRune: bestiaryToUnlock]; a charm sits on one
// creature at a time [WIKI Charm_Expansion]. Slots: Charm Expansion (CHARM_EXPANSION_TEST).
export function assign(s, monsterId, id) {
  const c = CHARMS[id];
  if (!c || c.tier !== 'major') fail('charm desconhecido');
  if (!MONSTERS[monsterId]) fail('criatura desconhecida');
  if (s.bestiary?.completed?.[monsterId] !== true) fail(`Complete o Bestiary de ${MONSTERS[monsterId].name} antes de atribuir um charm.`);
  if (!stageOf(s, id)) fail(`Desbloqueie ${c.name} antes.`);
  const a = st(s).assigned;
  if (a[monsterId]) fail(`${MONSTERS[monsterId].name} já tem o charm ${CHARMS[a[monsterId]].name}.`);
  const other = Object.keys(a).find((m) => a[m] === id);
  if (other) fail(`${c.name} já está em ${MONSTERS[other].name}. Remova antes.`);
  if (Object.keys(a).length >= (B.CHARM_EXPANSION_TEST ? Infinity : B.CHARM_SLOTS_FREE)) fail('Sem espaço para mais charms.');
  a[monsterId] = id;
}

// [CANARY iobestiary.cpp action 2] fee = level x 100 gold, x 0.75 with Charm Expansion
export const removeFee = (s) => Math.floor((s.player.level * B.CHARM_REMOVE_FEE_PER_LEVEL * (B.CHARM_EXPANSION_TEST ? 75 : 100)) / 100);
export function remove(s, monsterId) {
  const a = st(s).assigned;
  if (!a[monsterId]) fail('Essa criatura não tem charm.');
  const fee = removeFee(s);
  if (s.gold < fee) fail(`Remover custa ${fee} gold.`);
  s.gold -= fee;
  delete a[monsterId];
  return fee;
}

// The major charm on a creature with its stage, or null.
export function charmOn(s, monsterId) {
  const id = s.charms?.assigned?.[monsterId];
  const stage = id ? stageOf(s, id) : 0;
  return stage ? { ...CHARMS[id], stage, chanceNow: CHARMS[id].chance[stage - 1] } : null;
}
const onKind = (s, monsterId, id) => { const c = charmOn(s, monsterId); return c?.id === id ? c : null; };

// [CANARY game.cpp applyCharmRune] offensive: chance >= uniform_random(1, 100)
const rollPct = (s, chance) => chance >= Combat.uniform(s, 1, 100);

// Raw damage of an offensive charm that triggered [CANARY iobestiary.cpp parseOffensiveCharmCombat]:
//   elemental: min(ceil(level x 2), ceil(maxHp x 5%))
//   Overpower / Overflux: min(ceil(creature maxHp x 8%), ceil(the character's max HP / mana x %))
export const CHARM_LEVEL_LIMIT = 2; // [CANARY iobestiary.cpp maxLevelsLimit = 2]
export const CHARM_MAX_HEALTH_LIMIT = 0.08; // [CANARY iobestiary.cpp maxHealthLimit = 0.08]
export const CARNAGE_LEVEL_LIMIT = 6; // [CANARY iobestiary.cpp CHARM_CARNAGE maxLevelsLimit = 6]
export function offensiveRaw(c, level, maxHp, playerMax = {}) {
  if (c.id === 'overpower') return Math.min(Math.ceil(maxHp * CHARM_MAX_HEALTH_LIMIT), Math.ceil((playerMax.hp ?? 0) * (c.percent / 100)));
  if (c.id === 'overflux') return Math.min(Math.ceil(maxHp * CHARM_MAX_HEALTH_LIMIT), Math.ceil((playerMax.mana ?? 0) * (c.percent / 100)));
  return Math.min(Math.ceil(level * CHARM_LEVEL_LIMIT), Math.ceil(maxHp * (c.percent / 100)));
}

// The creature's element resistance [WIKI Wound: "applied on top of the creature's
// elemental resistances"]. Neutral (Overpower, Overflux, Carnage, Parry) ignores it.
export function resisted(dmg, element, elements = {}) {
  if (element === 'neutral') return dmg;
  const mod = elements[element] ?? 0;
  return mod >= 100 ? 0 : Math.round(dmg * ((100 - mod) / 100));
}

// The character hit creature `f` (the main target of the attack; the caller
// never calls it for side targets of an area [WIKI Updates/15.25.3a4a52]).
// Returns null or { charm, dmg, raw, element }. Carnage is not here (on kill).
export function onPlayerHit(s, f, playerMax) {
  const c = charmOn(s, f.id);
  if (!c || c.kind !== 'offensive' || c.id === 'carnage') return null;
  if (!rollPct(s, c.chanceNow)) return null;
  const m = MONSTERS[f.id];
  const raw = offensiveRaw(c, s.player.level, f.maxHp ?? m.hp, playerMax);
  return { charm: c, raw, dmg: resisted(raw, c.element, m.elements), element: c.element };
}

// Critical hit with Low Blow and Savage Blow [CANARY combat.cpp applyExtensions]:
// the normal roll first; if it fails and the creature has Low Blow, a second
// roll with the chance + Low Blow. Savage Blow adds to the extra damage. Both are
// in 1/10000 like Combat.critical. `first` = the attack's own roll (a spell rolls once).
export function critical(s, monsterId, first = Combat.critical(s)) {
  const savage = onKind(s, monsterId, 'savage_blow');
  const bonus = B.CRIT_BONUS + (savage ? savage.chanceNow * 100 : 0);
  let crit = first.crit;
  const low = onKind(s, monsterId, 'low_blow');
  if (!crit && low) crit = Combat.critical(s, B.CRIT_CHANCE + low.chanceNow * 100, bonus).crit;
  return { crit, mult: crit ? 1 + bonus / 10000 : 1, lowBlow: Boolean(low && crit && !first.crit) };
}

// A creature attacks the character: 'dodge', 'parry' or null. Chance by the
// wiki [WIKI Dodge, Parry: 5/10/11%] with a uniform roll (the Canary's
// normal_random(1, 10000) would make the chance much lower than the wiki's).
export function onCreatureAttack(s, monsterId) {
  const c = charmOn(s, monsterId);
  if (!c || c.kind !== 'defensive' || !['dodge', 'parry'].includes(c.id)) return null;
  return Combat.uniform(s, 1, 10000) <= c.chanceNow * 100 ? c.id : null;
}

// Carnage [WIKI Carnage] [CANARY iobestiary.cpp CHARM_CARNAGE]: the dead creature
// had it; returns the damage to each creature on the 4 squares next to it
// (no diagonals), or 0. Neutral, min(ceil(maxHp x 15%), level x 6).
export function onKill(s, dead) {
  const c = charmOn(s, dead.id);
  if (c?.id !== 'carnage' || Combat.uniform(s, 1, 10000) > c.chanceNow * 100) return 0;
  return Math.min(Math.ceil((dead.maxHp ?? MONSTERS[dead.id].hp) * (c.percent / 100)), s.player.level * CARNAGE_LEVEL_LIMIT);
}

// What the Charms tab shows.
export function charmsView(s) {
  const b = s.bestiary ?? {};
  const assigned = s.charms?.assigned ?? {};
  const on = Object.fromEntries(Object.entries(assigned).map(([m, c]) => [c, m]));
  return {
    charmPoints: b.charmPoints ?? 0,
    removeFee: removeFee(s),
    majors: MAJORS.map((id) => {
      const c = CHARMS[id], stage = stageOf(s, id);
      return { id, name: c.name, kind: c.kind, element: c.element, description: c.description, stage, chance: c.chance, cost: c.cost,
        next: stage < 3 ? c.cost[stage] : null, monsterId: on[id] ?? null };
    }),
    completed: Object.keys(b.completed ?? {}).filter((m) => b.completed[m]).sort(),
    assigned: { ...assigned },
  };
}
