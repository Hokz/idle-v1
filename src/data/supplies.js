// Supplies the character refills by itself (M21.2): which kinds of item, how
// many at most, and which items of the shop can go on the refill list.
//
// state.settings.refillList = [{ id, qty }]: order = priority when the gold
// does not pay for everything. The engine (refill in engine.js) tops each item
// up to qty. Ammunition (Q1) goes into the quiver worn, up to its room. Runes
// (G2) are bought like potions, counted in runes (each with its charges).
import { SHOP_SELLS } from './shop.js';
import { ITEMS } from './items.js';
import { WEAPONS } from './weapons.js';

export const REFILL_KINDS = ['potion', 'rune', 'ammo'];
export const REFILL_KIND_NAMES = { potion: 'Poções', rune: 'Runas', ammo: 'Munição' };
export const REFILL_MAX = 1200; // most of one item the list can ask for (the biggest quiver holds 1200, Q1)
export const REFILL_ADD_QTY = 50; // quantity of an item added from the list of options (UI)
export const DEFAULT_REFILL_QTY = 20; // the old 'refill' default
// A new character: the first potions of the shop up to 20 (no level needed
// since C3.1, as in Tibia global).
// Spare spears a new paladin starts with in the bag and keeps on the refill list
// (Q2) [INFERIDO: the spear breaks 3% of the throws, ~1 every 33; Canary gives
// one spear, but a level 1 character has no gold to replace it].
export const SPARE_SPEARS = 10;
export const defaultRefillList = () => [{ id: 'health_potion', qty: DEFAULT_REFILL_QTY }, { id: 'mana_potion', qty: DEFAULT_REFILL_QTY }];

// May this vocation use the item at all? (Items.potionProblem without the level.)
export const vocationUses = (vocation, id) => !ITEMS[id]?.vocations || ITEMS[id].vocations.includes(vocation);

// Items of the shop that can go on the refill list of this character, by kind:
// { potion: [{ id, price }], rune: [], ammo: [] }. Items above the level of the
// character are listed (the engine buys them once the level is reached).
export function refillOptions(state) {
  const out = Object.fromEntries(REFILL_KINDS.map((k) => [k, []]));
  for (const { id, price } of SHOP_SELLS) {
    const it = ITEMS[id];
    const kind = WEAPONS[id]?.breakChance ? 'ammo' : it?.kind; // spears and stars break: spares are supplies (Q2)
    if (!it || !REFILL_KINDS.includes(kind) || !vocationUses(state.player.vocation, id)) continue;
    out[kind].push({ id, price });
  }
  return out;
}

export const canRefill = (state, id) => Object.values(refillOptions(state)).some((l) => l.some((x) => x.id === id));

// The refill list of an older save (settings.refill = n) or of a new character:
// each potion on the hotkey bar that the vocation uses, in the order of the
// slots, with `qty`. qty 0: empty list.
export function listFromHotbar(state, qty) {
  if (!(qty > 0)) return [];
  const ids = [];
  for (const e of state.hotbar?.slots ?? []) {
    if (!e || (e.kind !== 'item' && e.kind !== 'potion') || ITEMS[e.id]?.kind !== 'potion') continue;
    if (!vocationUses(state.player.vocation, e.id) || ids.includes(e.id)) continue;
    ids.push(e.id);
  }
  return ids.map((id) => ({ id, qty: Math.min(REFILL_MAX, Math.round(qty)) }));
}
