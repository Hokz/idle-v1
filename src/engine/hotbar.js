// Hotkey bar (M15): the slots and their order. No DOM, no clock. Using a slot
// (by the player or on its own in combat) is in engine.js, next to the rest of
// the combat. The rules are written in src/data/hotbar.js.
//
// state.hotbar = { custom, level, slots: [ null | { kind: 'spell' | 'potion', id, auto } ] }
//   custom  false: the game keeps the default bar up to date (new spells and
//           potions as the character levels); true: the player edited it.
//   level   level the default bar was built for.
import * as H from '../data/hotbar.js';
import { SPELLS, spellsOf } from '../data/spells.js';
import { ITEMS } from '../data/items.js';
import { SHOP_SELLS } from '../data/shop.js';
import * as Spells from './spells.js';
import * as Items from './items.js';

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

// The default bar: healing spells, potions, attack spells (src/data/hotbar.js).
export function defaultSlots(s, spendsMana = true) {
  const list = spellsOf(s.player.vocation).filter((sp) => known(s, sp));
  const heals = list.filter((sp) => sp.group === 'healing').sort((a, b) => avg(s, b) - avg(s, a) || a.mana - b.mana).slice(0, H.DEFAULT_HEALS);
  const attacks = list.filter((sp) => sp.group === 'attack').sort((a, b) => avg(s, b) - avg(s, a) || a.mana - b.mana);
  const shop = SHOP_SELLS.map((x) => x.id);
  const potions = (spendsMana ? ['hp', 'mana'] : ['hp']).map((k) => Items.bestPotion(s, k, shop)).filter(Boolean);
  const out = [
    ...heals.map((sp) => ({ kind: 'spell', id: sp.id, auto: true })),
    ...potions.map((id) => ({ kind: 'potion', id, auto: true })),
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

// What can go on a slot of this character: every spell of the vocation and
// every potion it can drink (also the ones above its level, like the client).
export function choices(s) {
  return {
    spells: spellsOf(s.player.vocation).map((sp) => sp.id),
    potions: Object.values(ITEMS).filter((it) => it.kind === 'potion' && (!it.vocations || it.vocations.includes(s.player.vocation))).map((it) => it.id),
  };
}

export function validEntry(s, e) {
  if (e === null) return true;
  if (!e || (e.kind !== 'spell' && e.kind !== 'potion')) return false;
  const c = choices(s);
  return e.kind === 'spell' ? c.spells.includes(e.id) : c.potions.includes(e.id);
}

// Editing: each one marks the bar as the player's own.
export function setSlot(s, i, entry) {
  if (i < 0 || i >= H.HOTBAR_SIZE) return 'slot inválido';
  if (!validEntry(s, entry)) return 'não pode ir na barra';
  s.hotbar.slots[i] = entry ? { kind: entry.kind, id: entry.id, auto: entry.auto ?? true } : null;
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
// groups; potions: the potion cooldown.
export function slotCooldown(s, e, potionCooldownMs) {
  if (!e) return { leftMs: 0, totalMs: 0 };
  if (e.kind === 'potion') return { leftMs: Math.max(0, s.potionMs ?? 0), totalMs: potionCooldownMs };
  const sp = SPELLS[e.id];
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
  if (e.kind === 'potion') {
    const p = Items.potionProblem(s, e.id);
    if (p) return p;
    return Items.countOf(s, e.id) < 1 ? 'acabou' : null;
  }
  if (!Spells.spellsOn()) return 'magias desligadas';
  return Spells.spellProblem(s, SPELLS[e.id]);
}
