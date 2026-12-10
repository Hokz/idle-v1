// Prey (C6) [WIKI Prey_System] [CANARY src/io/ioprey.cpp]: three slots, each
// with a list of 9 creatures; the one chosen gets a bonus for 2 hours of hunting
// (any creature). Pure; draws use the state's day and seed path like boosted.js.
//
//   s.prey = { slots: [{ list: [ids], monsterId, bonus, value, msLeft, freeRerollDay, rerolls }] }
//   bonus: 'damage' | 'defense' | 'xp' | 'loot'; value: 1..10 (stars)
import { MONSTERS } from '../data/monsters.js';
import * as B from '../data/balance.js';
import { eligible } from './boosted.js';
import { seedToRng, nextFloat } from './rng.js';
import * as Combat from './combat.js';

export const SLOTS = 3; // [WIKI Prey_System] free 1, premium 2, the 3rd from the Store
export const LIST_SIZE = 9; // [WIKI Prey_System]
export const BONUS_MS = 2 * 60 * 60 * 1000; // [CANARY config.lua.dist preyBonusTime = 2 * 60 * 60] [WIKI: 2 hours]
export const BONUSES = ['damage', 'defense', 'xp', 'loot']; // [CANARY PreyBonus_First..Last]
export const BONUS_NAMES = { damage: 'Dano', defense: 'Redução de dano', xp: 'Experiência', loot: 'Loot melhorado' };

// [WIKI Prey_System] [WIKI Formulae#Prey] [CANARY ioprey.cpp reloadBonusValue]
export function bonusPercent(bonus, value) {
  if (bonus === 'damage') return 5 + 2 * value; // 7% .. 25%
  if (bonus === 'defense') return 10 + 2 * value; // 12% .. 30%
  return 10 + 3 * value; // xp, loot: 13% .. 40%
}

const fail = (msg) => { throw new Error(msg); };
const rng = (key) => ({ rng: seedToRng(key) });
// a slot's own seeded draw: the same day, slot and reroll number give the same result
const pick = (r, n) => Math.floor(nextFloat(r) * n);

// [CANARY ioprey.cpp PreySlot constructor: eraseBonus, reloadBonusValue, reloadBonusType]
// value = uniform(rarity 1 + 1, 10) = 2..10, the type any of the four
function rollBonus(slot, key) {
  const r = rng(`prey-bonus:${key}`);
  slot.value = 2 + pick(r, 9);
  slot.bonus = BONUSES[pick(r, BONUSES.length)];
}

// [INFERIDO a wiki diz só "sempre há criaturas de level baixo, médio e alto"]:
// the eligible creatures (as boosted.js) sorted by XP in 3 bands by quantile, 3 from each.
export function bands() {
  const ids = eligible().sort((a, b) => MONSTERS[a].xp - MONSTERS[b].xp || a.localeCompare(b));
  const n = ids.length;
  return [ids.slice(0, Math.round(n / 3)), ids.slice(Math.round(n / 3), Math.round((2 * n) / 3)), ids.slice(Math.round((2 * n) / 3))];
}

// A new list for slot i: never a creature on another slot (list or chosen) [WIKI Prey_System].
function drawList(s, i, day) {
  const slot = s.prey.slots[i];
  const taken = new Set(s.prey.slots.flatMap((x, j) => (j === i ? [] : [...x.list, x.monsterId].filter(Boolean))));
  if (slot.monsterId) taken.add(slot.monsterId);
  const r = rng(`prey:${day}:${i}:${slot.rerolls}`);
  const list = [];
  for (const band of bands()) {
    const free = band.filter((id) => !taken.has(id));
    for (let k = 0; k < LIST_SIZE / 3 && free.length; k++) list.push(free.splice(pick(r, free.length), 1)[0]);
  }
  slot.list = list;
}

const today = (s) => s.world?.day ?? 0;

export function newPrey(s) {
  const prey = { slots: Array.from({ length: SLOTS }, () => ({ list: [], monsterId: null, bonus: null, value: 0, msLeft: 0, freeRerollDay: today(s), rerolls: 0 })) };
  const t = { ...s, prey };
  prey.slots.forEach((slot, i) => { rollBonus(slot, `${today(s)}:${i}:0`); drawList(t, i, today(s)); });
  return prey;
}

// Slots open: the game has no Premium nor Store; PREY_SLOTS_TEST opens all three (BACKLOG).
export const openSlots = () => (B.PREY_SLOTS_TEST ? SLOTS : 1);
function slotAt(s, i) {
  if (!Number.isInteger(i) || i < 0 || i >= SLOTS) fail('slot de prey inválido');
  if (i >= openSlots()) fail('Esse slot de prey precisa de Premium ou da Store.');
  return s.prey.slots[i];
}

// Choose creature n of the slot's list: the bonus starts now, for 2 hours.
export function select(s, i, monsterId) {
  const slot = slotAt(s, i);
  if (slot.monsterId) fail(`O slot já caça ${MONSTERS[slot.monsterId].name}.`);
  if (!slot.list.includes(monsterId)) fail('Essa criatura não está na lista do slot.');
  if (s.prey.slots.some((x) => x.monsterId === monsterId)) fail('Essa criatura já está em outro slot.');
  slot.monsterId = monsterId;
  slot.list = slot.list.filter((id) => id !== monsterId); // [CANARY ioprey.cpp removeMonsterType]
  slot.msLeft = BONUS_MS;
}

// [WIKI Prey_System] free every 20 hours (per slot), else 150 gold per level.
// [INFERIDO] 20 h ~ one server save: free when a new day started since the last free one.
export const freeReroll = (s, i) => today(s) - s.prey.slots[i].freeRerollDay >= B.PREY_FREE_REROLL_DAYS;
export const rerollPrice = (s) => s.player.level * B.PREY_REROLL_GOLD_PER_LEVEL;
export function reroll(s, i) {
  const slot = slotAt(s, i);
  if (slot.monsterId) fail('O slot está com uma criatura ativa.');
  if (freeReroll(s, i)) slot.freeRerollDay = today(s);
  else {
    const price = rerollPrice(s);
    if (s.gold < price) fail(`A nova lista custa ${price} gold.`);
    s.gold -= price;
  }
  slot.rerolls++;
  drawList(s, i, today(s));
}

// The tick in a hunt: the 2 hours run hunting any creature [WIKI Prey_System];
// at the end the creature leaves the slot and a new bonus is rolled.
export function tick(s, ms) {
  for (const [i, slot] of (s.prey?.slots ?? []).entries()) {
    if (!slot.monsterId) continue;
    slot.msLeft -= ms;
    if (slot.msLeft > 0) continue;
    slot.monsterId = null;
    slot.msLeft = 0;
    rollBonus(slot, `${today(s)}:${i}:${slot.rerolls}:${s.timeMs}`);
  }
}

// The active prey on a creature: { bonus, value, percent } or null.
export function on(s, monsterId) {
  const slot = s.prey?.slots?.find((x, i) => i < openSlots() && x.monsterId === monsterId && x.msLeft > 0);
  return slot ? { bonus: slot.bonus, value: slot.value, percent: bonusPercent(slot.bonus, slot.value) } : null;
}
const percentOf = (s, id, bonus) => { const p = on(s, id); return p?.bonus === bonus ? p.percent : 0; };

// [CANARY combat.cpp doCombatHealth] before the hit meets defense: dmg + ceil(dmg x %)
export const damageUp = (s, id, dmg) => dmg + Math.ceil((dmg * percentOf(s, id, 'damage')) / 100);
// [CANARY combat.cpp doCombatHealth] the creature's hit: dmg - ceil(dmg x %)
export const damageDown = (s, id, dmg) => dmg - Math.ceil((dmg * percentOf(s, id, 'defense')) / 100);
export const xpPart = (s, id) => percentOf(s, id, 'xp') / 100;
// [WIKI Prey_System] improved loot: that % chance of a whole second loot table
export const extraLootRolls = (s, id) => { const p = percentOf(s, id, 'loot'); return p && Combat.uniform(s, 1, 100) <= p ? 1 : 0; };

export function preyView(s) {
  return {
    openSlots: openSlots(),
    rerollPrice: rerollPrice(s),
    slots: (s.prey?.slots ?? []).map((x, i) => ({
      i, list: x.list, monsterId: x.monsterId, bonus: x.bonus, bonusName: BONUS_NAMES[x.bonus] ?? '', value: x.value, percent: x.bonus ? bonusPercent(x.bonus, x.value) : 0,
      msLeft: x.msLeft, freeReroll: freeReroll(s, i), locked: i >= openSlots(),
    })),
  };
}
