// Hotkey bar (M15): the slots and their order. No DOM, no clock. Using a slot
// (by the player or on its own in combat) is in engine.js, next to the rest of
// the combat. The rules are written in src/data/hotbar.js.
//
// state.hotbar = { custom, level, slots: [ null | { kind: 'spell' | 'item', id, auto } ] }
//   item    any usable item: potions and food (M17; 'potion' before)
//   custom  false: the game keeps the default bar up to date (new spells and
//           potions as the character levels); true: the player edited it.
//   level   level the default bar was built for.
import * as H from '../data/hotbar.js';
import { SPELLS, spellsOf } from '../data/spells.js';
import { ITEMS } from '../data/items.js';
import { SHOP_SELLS } from '../data/shop.js';
import * as Spells from './spells.js';
import * as Items from './items.js';
import { FOODS } from '../data/food.js';
import { RUNES } from '../data/runes.js';
import { eatProblem } from './food.js';

// Items that can be used (from the bag or the bar): potions and food (M17), runes (G2).
export const isUsable = (id) => ['potion', 'food', 'rune'].includes(ITEMS[id]?.kind);
// The spell a slot casts: a spell, or the one a rune carries (G2); null for potions and food.
export const spellOf = (e) => (e?.kind === 'spell' ? SPELLS[e.id] : e?.kind === 'item' ? RUNES[e.id] ?? null : null);

export function newHotbar() {
  return { custom: false, level: 0, slots: Array(H.HOTBAR_SIZE).fill(null) };
}

const avg = (s, sp) => {
  const [a, b] = Spells.spellRange(s, sp);
  return (a + b) / 2;
};

// Spells the character knows now (vocation, level and Premium); mana and weapon
// are checked when casting.
function known(s, sp) {
  const p = Spells.spellProblem(s, sp);
  return !p || p === 'sem mana' || p === 'precisa de arma';
}

// The default bar: healing spells, potions, food, attack spells (src/data/hotbar.js).
export function defaultSlots(s, spendsMana = true) {
  const list = spellsOf(s.player.vocation).filter((sp) => known(s, sp));
  const heals = list.filter((sp) => sp.group === 'healing').sort((a, b) => avg(s, b) - avg(s, a) || a.mana - b.mana).slice(0, H.DEFAULT_HEALS);
  const attacks = list.filter((sp) => sp.group === 'attack').sort((a, b) => avg(s, b) - avg(s, a) || a.mana - b.mana);
  const shop = SHOP_SELLS.map((x) => x.id);
  const potions = (spendsMana ? ['hp', 'mana'] : ['hp']).map((k) => Items.bestPotion(s, k, shop)).filter(Boolean);
  const out = [
    ...heals.map((sp) => ({ kind: 'spell', id: sp.id, auto: true })),
    ...potions.map((id) => ({ kind: 'item', id, auto: true })),
    ...H.DEFAULT_FOODS.filter((id) => FOODS[id]).map((id) => ({ kind: 'item', id, auto: true })),
    ...attacks.map((sp) => ({ kind: 'spell', id: sp.id, auto: true })),
  ].slice(0, H.HOTBAR_SIZE);
  while (out.length < H.HOTBAR_SIZE) out.push(null);
  return out;
}

// Keeps the default bar up to date while the player has not edited it.
export function refreshDefault(s, spendsMana) {
  s.hotbar ??= newHotbar();
  if (s.hotbar.custom || s.hotbar.level === s.player.level) return false;
  s.hotbar.slots = defaultSlots(s, spendsMana);
  s.hotbar.level = s.player.level;
  return true;
}

export function resetDefault(s, spendsMana) {
  s.hotbar = newHotbar();
  refreshDefault(s, spendsMana);
}

// What can go on a slot of this character: every spell of the vocation, every
// potion it can drink (also the ones above its level, like the client) and
// every food.
export function choices(s) {
  return {
    spells: spellsOf(s.player.vocation).map((sp) => sp.id),
    potions: Object.values(ITEMS).filter((it) => it.kind === 'potion' && (!it.vocations || it.vocations.includes(s.player.vocation))).map((it) => it.id),
    foods: Object.values(ITEMS).filter((it) => it.kind === 'food').map((it) => it.id),
    runes: Object.values(ITEMS).filter((it) => it.kind === 'rune' && (!it.vocations || it.vocations.includes(s.player.vocation))).map((it) => it.id),
  };
}

// 'potion' is the M15 name of an item slot
const kindOf = (e) => (e.kind === 'potion' ? 'item' : e.kind);

export function validEntry(s, e) {
  if (e === null) return true;
  if (!e || (kindOf(e) !== 'spell' && kindOf(e) !== 'item')) return false;
  const c = choices(s);
  return kindOf(e) === 'spell' ? c.spells.includes(e.id) : [...c.potions, ...c.foods, ...c.runes].includes(e.id);
}

// Editing: each one marks the bar as the player's own.
export function setSlot(s, i, entry) {
  if (i < 0 || i >= H.HOTBAR_SIZE) return 'slot inválido';
  if (!validEntry(s, entry)) return 'não pode ir na barra';
  s.hotbar.slots[i] = entry ? { kind: kindOf(entry), id: entry.id, auto: entry.auto ?? true } : null;
  s.hotbar.custom = true;
  return null;
}

export function moveSlot(s, from, to) {
  if (from === to || from < 0 || to < 0 || from >= H.HOTBAR_SIZE || to >= H.HOTBAR_SIZE) return 'slot inválido';
  const sl = s.hotbar.slots;
  [sl[from], sl[to]] = [sl[to], sl[from]];
  s.hotbar.custom = true;
  return null;
}

export function setAuto(s, i, on) {
  const e = s.hotbar.slots[i];
  if (!e) return 'slot vazio';
  e.auto = Boolean(on);
  s.hotbar.custom = true;
  return null;
}

// Cooldown of a slot: ms left and the length of the cooldown that is running
// (for the sweep on the screen). Spells: the longest of the spell and its
// groups; potions: the potion cooldown; food: none.
export function slotCooldown(s, e, potionCooldownMs) {
  if (!e) return { leftMs: 0, totalMs: 0 };
  if (e.kind === 'item' && !RUNES[e.id]) {
    if (ITEMS[e.id]?.kind !== 'potion') return { leftMs: 0, totalMs: 0 };
    return { leftMs: Math.max(0, s.potionMs ?? 0), totalMs: potionCooldownMs };
  }
  const sp = spellOf(e);
  const st = s.spells ?? Spells.newSpellState();
  const parts = [[st.cd[sp.id] ?? 0, sp.cooldownMs], [st.groups[sp.group] ?? 0, sp.groupMs]];
  if (sp.secondary) parts.push([st.groups[sp.secondary] ?? 0, sp.secondaryMs]);
  const [at, total] = parts.reduce((m, x) => (x[0] > m[0] ? x : m));
  const leftMs = Math.max(0, at - s.timeMs);
  return { leftMs, totalMs: leftMs > 0 ? Math.max(total, leftMs) : 0 };
}

// Why a slot cannot be used now, cooldown apart (null = it can).
export function slotProblem(s, e) {
  if (!e) return 'vazio';
  if (e.kind === 'item') return itemProblem(s, e.id);
  if (!Spells.spellsOn()) return 'magias desligadas';
  return Spells.spellProblem(s, SPELLS[e.id]);
}

// Why a usable item cannot be used now (null = it can). Potion: vocation and
// level; food: "You are full." when the time would pass the ceiling.
export function itemProblem(s, id) {
  if (!isUsable(id)) return 'não dá para usar';
  if (Items.countOf(s, id) < 1) return 'acabou';
  if (ITEMS[id].kind === 'rune') return Items.runeProblem(s, id);
  return ITEMS[id].kind === 'potion' ? Items.potionProblem(s, id) : eatProblem(s, id);
}

// Puts an item on the first empty slot (from the bag). Returns an error text or null.
export function addToBar(s, id) {
  if (!validEntry(s, { kind: 'item', id })) return 'não pode ir na barra';
  if (s.hotbar.slots.some((e) => e?.kind === 'item' && e.id === id)) return 'já está na barra';
  const i = s.hotbar.slots.indexOf(null);
  if (i < 0) return 'barra cheia';
  return setSlot(s, i, { kind: 'item', id, auto: true });
}

// Takes every slot of this item off the bar.
export function removeFromBar(s, id) {
  const idx = s.hotbar.slots.map((e, i) => (e?.kind === 'item' && e.id === id ? i : -1)).filter((i) => i >= 0);
  if (!idx.length) return 'não está na barra';
  for (const i of idx) s.hotbar.slots[i] = null;
  s.hotbar.custom = true;
  return null;
}

// --- Strategy per slot (M18, src/data/hotbar.js) ------------------------------

// Spells aimed at a creature: the target choice applies to them.
export const aimed = (sp) => ['target', 'targetArea', 'chain'].includes(sp.target);

const frac = (x) => (x === null || x === undefined || x === '' ? null : Math.min(1, Math.max(0, Number(x))));

// Sets the conditions of a spell slot; keys left out keep their value, null
// clears one (back to the default).
export function setCond(s, i, cond) {
  const e = s.hotbar.slots[i];
  const sp = spellOf(e);
  if (!sp) return 'só magias e runas têm condições';
  const c = { ...(e.cond ?? {}) };
  if ('minCreatures' in cond) {
    if (sp.group !== 'attack') return 'só magias de ataque';
    const n = Math.round(Number(cond.minCreatures));
    c.minCreatures = Number.isFinite(n) ? Math.min(H.MIN_CREATURES_MAX, Math.max(1, n)) : 1;
  }
  if ('target' in cond) {
    if (!(cond.target in H.TARGETS)) return 'tipo de alvo inválido';
    c.target = cond.target;
  }
  if ('manaAbove' in cond) c.manaAbove = frac(cond.manaAbove);
  if ('hpBelow' in cond) {
    if (sp.group !== 'healing') return 'só magias de cura';
    c.hpBelow = frac(cond.hpBelow);
  }
  for (const k of Object.keys(c)) if (c[k] === null || (k === 'minCreatures' && c[k] === 1) || (k === 'target' && c[k] === 'current')) delete c[k];
  if (Object.keys(c).length) e.cond = c;
  else delete e.cond;
  s.hotbar.custom = true;
  return null;
}

// Foes in the order the slot aims at them (the first one is the target).
// `pos` is the character's SQM.
export function orderFoes(foes, target = 'current', pos = { x: 0, y: 0 }) {
  if (target === 'current' || foes.length < 2) return foes;
  const d = (f) => Math.max(Math.abs(f.x - pos.x), Math.abs(f.y - pos.y));
  const hp = (f) => f.hp / (f.maxHp || f.hp || 1);
  const by = { nearest: (a, b) => d(a) - d(b), lowestHp: (a, b) => hp(a) - hp(b) || d(a) - d(b), highestHp: (a, b) => hp(b) - hp(a) || d(a) - d(b) }[target];
  return by ? [...foes].sort(by) : foes;
}
