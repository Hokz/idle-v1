// The Loja window: only Comprar and Vender (M21.1; the automation settings are
// in the Ajustes window, src/ui/settings-view.js).
//
//   shopView(ctx) -> nodes
//   ctx: { state, act, cmd, sprite(key, scale), fact(id, tier), statText(item), itemName(id, tier), redraw() }
import { el, fmt } from './dom.js';
import { SHOP_SELLS } from '../data/shop.js';
import { ITEMS } from '../data/items.js';

export function shopView({ state, act, cmd, sprite, fact, statText, itemName, redraw }) {
  // items for other vocations are hidden
  const buyRows = SHOP_SELLS.filter(({ id }) => !ITEMS[id].vocations || ITEMS[id].vocations.includes(state.player.vocation)).map(({ id, price }) => {
    const it = ITEMS[id];
    const problem = it.kind === 'potion' ? fact(id).potionProblem : fact(id).equipProblem;
    return el('div', { class: 'shop-row' }, sprite(it.assetKey, 2),
      el('div', {}, el('b', {}, it.name), el('small', {}, [it.kind === 'potion' ? `${it.restores === 'hp' ? 'vida' : 'mana'} +${Math.round(it.healPct * 100)}%` : statText(it), problem ? `(${problem})` : null].filter(Boolean).join(' '))),
      el('span', { class: 'price' }, `${fmt(price)}`),
      el('button', { type: 'button', disabled: state.gold < price, onclick: () => act('buy', { id, count: 1 }) }, '+1'),
      el('button', { type: 'button', disabled: state.gold < price * 10, onclick: () => act('buy', { id, count: 10 }) }, '+10'));
  });
  const sellable = state.inventory.filter((e) => ITEMS[e.id].value > 0);
  const lootIds = sellable.filter((e) => ITEMS[e.id].kind === 'loot');
  const sellRows = sellable.map((e) => {
    const it = ITEMS[e.id];
    return el('div', { class: 'shop-row' }, sprite(it.assetKey, 2),
      el('div', {}, el('b', {}, `${e.count}x ${itemName(e.id, e.tier ?? 0)}`), el('small', {}, `${fmt(it.value)} gold cada`)),
      el('span', { class: 'price' }, fmt(it.value * e.count)),
      el('button', { type: 'button', onclick: () => act('sell', { id: e.id, count: 1, tier: e.tier ?? 0 }) }, '1'),
      el('button', { type: 'button', onclick: () => act('sell', { id: e.id, count: Infinity, tier: e.tier ?? 0 }) }, 'Tudo'));
  });
  return [
    el('div', { class: 'bag-head' }, sprite('item.gold_coin', 2), el('b', {}, `${fmt(state.gold)} gold`)),
    el('h3', {}, 'Comprar'), el('div', { class: 'shop' }, buyRows),
    el('h3', {}, 'Vender'),
    sellRows.length ? el('div', { class: 'shop' }, sellRows) : el('p', { class: 'note' }, 'Nada para vender. Poções e o que você está usando não entram aqui.'),
    lootIds.length > 1 ? el('button', { type: 'button', onclick: async () => { for (const e of lootIds) await cmd('sell', { id: e.id, count: Infinity, tier: e.tier ?? 0 }); redraw(); } }, 'Vender todo o loot de criatura') : null,
  ].filter(Boolean);
}
