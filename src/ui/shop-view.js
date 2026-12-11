// The Loja window: only Comprar and Vender (M21.1; the automation settings are
// in the Ajustes window). M21.3: both are container grids like the Tibia
// client; a click on a slot shows the action row under the grid (price,
// +1 / +10 / Tudo).
//
//   shopView(ctx) -> nodes
//   ctx: { state, act, cmd, sprite(key, scale), fact(id, tier), statText(item), itemName(id, tier), redraw(), cols, view }
//   view: kept by the caller between draws: { sel: { side: 'buy' | 'sell', id, tier } }
import { el, fmt } from './dom.js';
import { SHOP_SELLS } from '../data/shop.js';
import { ITEMS } from '../data/items.js';
import { containerGrid } from './container-view.js';

export function shopView({ state, act, cmd, sprite, fact, statText, itemName, redraw, cols = 4, view = {}, openSellAll, blessings = null }) {
  // items for other vocations are hidden
  const buyList = SHOP_SELLS.filter(({ id }) => !ITEMS[id].vocations || ITEMS[id].vocations.includes(state.player.vocation)).map(({ id, price }) => ({ id, count: 1, tier: 0, price }));
  const sellList = state.inventory.filter((e) => ITEMS[e.id].value > 0);
  const sel = view.sel;
  const pick = (side) => (e) => {
    const same = sel && sel.side === side && sel.id === e.id && sel.tier === (e.tier ?? 0);
    view.sel = same ? null : { side, id: e.id, tier: e.tier ?? 0 };
    redraw();
  };
  const isSel = (side) => (e) => Boolean(sel && sel.side === side && sel.id === e.id && sel.tier === (e.tier ?? 0));

  const problemOf = (id) => (ITEMS[id].kind === 'potion' ? fact(id).potionProblem : ITEMS[id].kind === 'rune' ? fact(id).runeProblem : fact(id).equipProblem);
  let action = null;
  const buying = sel?.side === 'buy' && buyList.find((x) => x.id === sel.id);
  const selling = sel?.side === 'sell' && sellList.find((e) => e.id === sel.id && (e.tier ?? 0) === sel.tier);
  if (buying) {
    const it = ITEMS[buying.id];
    const p = buying.price;
    const most = Math.floor(state.gold / p);
    const problem = problemOf(buying.id);
    action = el('div', { class: 'cactions', name: 'shop-action' },
      el('b', {}, it.name),
      el('small', {}, [it.kind === 'potion' ? `${it.restores === 'hp' ? 'vida' : 'mana'} +${it.min}-${it.max}` : statText(it), problem ? `(${problem})` : null].filter(Boolean).join(' ')),
      el('div', { class: 'row' }, el('span', { class: 'price' }, `${fmt(p)} gold`),
        el('button', { type: 'button', name: 'buy-1', disabled: most < 1, onclick: () => act('buy', { id: buying.id, count: 1 }) }, '+1'),
        el('button', { type: 'button', name: 'buy-10', disabled: most < 10, onclick: () => act('buy', { id: buying.id, count: 10 }) }, '+10'),
        el('button', { type: 'button', name: 'buy-all', title: 'Quanto o gold pagar', disabled: most < 1, onclick: () => act('buy', { id: buying.id, count: most }) }, 'Tudo')));
  } else if (selling) {
    const it = ITEMS[selling.id];
    action = el('div', { class: 'cactions', name: 'shop-action' },
      el('b', {}, `${selling.count}x ${itemName(selling.id, selling.tier ?? 0)}`),
      el('div', { class: 'row' }, el('span', { class: 'price' }, `${fmt(it.value)} gold cada`),
        el('button', { type: 'button', name: 'sell-1', onclick: () => act('sell', { id: selling.id, count: 1, tier: selling.tier ?? 0 }) }, '1'),
        el('button', { type: 'button', name: 'sell-10', disabled: selling.count < 10, onclick: () => act('sell', { id: selling.id, count: 10, tier: selling.tier ?? 0 }) }, '10'),
        el('button', { type: 'button', name: 'sell-all', onclick: () => act('sell', { id: selling.id, count: Infinity, tier: selling.tier ?? 0 }) }, `Tudo (${fmt(it.value * selling.count)})`)));
  }
  return [
    el('div', { class: 'container-head' }, el('b', {}, `${fmt(state.gold)} gold`)),
    // Comprar and Vender: one under the other in a bar, side by side in the big
    // panel in the middle (M22.6, CSS .shop-cols)
    el('div', { class: 'shop-cols' },
      el('div', {}, el('h3', {}, 'Comprar'),
        containerGrid(buyList, { cols, sprite, isSelected: isSel('buy'), onpick: pick('buy'), title: (e) => `${ITEMS[e.id].name} · ${fmt(e.price)} gold${problemOf(e.id) ? ` · ${problemOf(e.id)}` : ''}` }),
        buying ? action : null),
      el('div', {}, el('h3', {}, 'Vender'),
        sellList.length ? containerGrid(sellList, { cols, sprite, isSelected: isSel('sell'), onpick: pick('sell') }) : el('p', { class: 'note' }, 'Nada para vender. Poções e o que você está usando não entram aqui.'),
        selling ? action : null,
        sellList.length && openSellAll ? el('button', { type: 'button', name: 'open-sell-all', title: 'Escolher o que vender de uma vez', onclick: openSellAll }, 'Vender tudo') : null)),
    blessings ? blessingsSection(state, blessings, act) : null,
  ].filter(Boolean);
}

// G3: the blessings, priced by level (src/engine/death.js), lost on death.
// b = snapshot blessings: { list: [{ id, name, kind, price, has }], counting, itemLoss, allPrice }
function blessingsSection(state, b, act) {
  const pctText = (x) => `${Math.round(x * 1000) / 10}%`;
  return el('div', { class: 'blessings', name: 'blessings' },
    el('h3', {}, 'Bênçãos'),
    el('p', { class: 'note' }, `${b.counting} de 7 bênçãos: cada uma tira 8% da perda de experiência e skills. Perda de itens ao morrer: mochila ${pctText(b.itemLoss.container)}, cada equipamento ${pctText(b.itemLoss.equipment)}. Todas acabam na morte.`),
    el('ul', { class: 'blessing-list' }, b.list.map((x) => el('li', { class: x.has ? 'has' : '' },
      el('span', {}, x.name, x.kind === 'twist' ? el('small', {}, ' (só protege em morte PvP: sem efeito aqui)') : ''),
      x.has ? el('small', {}, 'ativa')
        : el('button', { type: 'button', name: `bless-${x.id}`, disabled: state.gold < x.price, onclick: () => act('buyBlessing', { id: x.id }) }, `${fmt(x.price)} gold`)))),
    b.allPrice > 0 ? el('button', { type: 'button', name: 'bless-all', disabled: state.gold < b.allPrice, onclick: () => act('buyBlessing', { id: 'all' }) }, `Todas as que faltam: ${fmt(b.allPrice)} gold`) : null);
}
