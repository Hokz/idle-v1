// "Vender tudo" (M23.2): a window in the middle of the screen with every item of
// the bag the NPC buys. Each row: sprite, name (+ tier), how many you have, how
// many to sell (0 .. all, default all), unit price, subtotal and a box to mark
// the whole item; "Marcar tudo" / "Desmarcar tudo"; the total follows live;
// Vender sends one sellBatch with what is marked, Cancelar closes.
// Protected, they start unmarked: equipped items, forge tier > 0 and the
// "Nunca vender" list (settings.neverSell, a box on each row).
//
//   sellRows(state) -> [{ id, tier, have, price, never, on }]   (pure, tested)
//   sellAllView(ctx) -> nodes
//   ctx: { state, act, sprite(key, scale), itemName(id, tier), view, redraw(), close() }
//   view: kept by the caller between draws: { picks: { 'id:tier': { on, n } } }
import { el, fmt } from './dom.js';
import { ITEMS } from '../data/items.js';

export function sellRows(state) {
  const worn = new Set(Object.values(state.equipment ?? {}).filter(Boolean));
  const never = new Set(state.settings?.neverSell ?? []);
  return state.inventory
    .filter((e) => ITEMS[e.id] && ITEMS[e.id].value > 0 && ITEMS[e.id].sellable !== false)
    .map((e) => {
      const tier = e.tier ?? 0;
      const isNever = never.has(e.id);
      return { id: e.id, tier, have: e.count, price: ITEMS[e.id].value, never: isNever, on: !isNever && tier === 0 && !worn.has(e.id) };
    });
}

const keyOf = (r) => `${r.id}:${r.tier}`;

// What the Vender button sends: the marked rows with a count above 0.
export function batchOf(rows, picks) {
  return rows.map((r) => ({ r, p: picks[keyOf(r)] })).filter(({ p }) => p?.on && p.n > 0).map(({ r, p }) => ({ id: r.id, tier: r.tier, count: Math.min(p.n, r.have) }));
}

export function sellAllView({ state, act, sprite, itemName, view, redraw, close }) {
  const rows = sellRows(state);
  view.picks ??= {};
  const picks = view.picks;
  for (const r of rows) {
    const p = picks[keyOf(r)];
    if (!p) picks[keyOf(r)] = { on: r.on, n: r.have };
    else { p.n = Math.min(p.n, r.have); if (r.never) p.on = false; }
  }
  const total = () => batchOf(rows, picks).reduce((a, b) => a + b.count * ITEMS[b.id].value, 0);
  const totalNode = el('b', { name: 'sell-total' }, `${fmt(total())} gold`);
  const sellBtn = el('button', { type: 'button', name: 'sell-confirm', class: 'primary' }, 'Vender');
  const refresh = () => {
    totalNode.textContent = `${fmt(total())} gold`;
    sellBtn.disabled = !batchOf(rows, picks).length;
  };
  sellBtn.addEventListener('click', async () => {
    const items = batchOf(rows, picks);
    if (!items.length) return;
    const r = await act('sellBatch', { items });
    if (r?.ok !== false) { view.picks = {}; close(); }
  });
  const markAll = (on) => { for (const r of rows) if (!r.never) picks[keyOf(r)].on = on; redraw(); };

  const line = (r) => {
    const p = picks[keyOf(r)];
    const sub = el('span', { class: 'sub', name: `sub-${keyOf(r)}` }, fmt(p.on ? p.n * r.price : 0));
    const setSub = () => { sub.textContent = fmt(p.on ? p.n * r.price : 0); refresh(); };
    const box = el('input', { type: 'checkbox', name: `pick-${keyOf(r)}`, title: r.never ? 'Na lista "Nunca vender"' : 'Vender este item', onchange: (e) => { p.on = Boolean(e.target.checked); setSub(); } });
    box.checked = p.on;
    box.disabled = r.never;
    const num = el('input', { type: 'number', class: 'num', min: 0, max: r.have, step: 1, name: `count-${keyOf(r)}`, oninput: (e) => {
      const v = Math.floor(Number(e.target.value));
      p.n = Math.max(0, Math.min(r.have, Number.isFinite(v) ? v : 0));
      setSub();
    } });
    num.value = String(p.n);
    const never = el('input', { type: 'checkbox', name: `never-${r.id}`, onchange: (e) => act('setNeverSell', { id: r.id, on: Boolean(e.target.checked) }) });
    never.checked = r.never;
    return el('tr', { class: `${p.on ? '' : 'off'}${r.never ? ' never' : ''}` },
      el('td', {}, box),
      el('td', { class: 'ico', 'data-id': r.id, 'data-tier': r.tier || null }, sprite(ITEMS[r.id].assetKey, 2)),
      el('td', { class: 'name' }, itemName(r.id, r.tier)),
      el('td', { class: 'n' }, fmt(r.have)),
      el('td', {}, num),
      el('td', { class: 'n' }, fmt(r.price)),
      el('td', { class: 'n' }, sub),
      el('td', {}, el('label', { class: 'never', title: 'Nunca entra marcado nem na venda automática' }, never, 'Nunca vender')));
  };

  refresh();
  if (!rows.length) return [el('p', { class: 'note' }, 'Nada na mochila que a loja compre.'), el('div', { class: 'row' }, el('button', { type: 'button', name: 'sell-cancel', onclick: close }, 'Fechar'))];
  return [
    el('div', { class: 'row sell-head' },
      el('button', { type: 'button', name: 'mark-all', onclick: () => markAll(true) }, 'Marcar tudo'),
      el('button', { type: 'button', name: 'unmark-all', onclick: () => markAll(false) }, 'Desmarcar tudo'),
      el('span', { class: 'note' }, 'Equipados, itens com tier e a lista "Nunca vender" começam desmarcados.')),
    el('table', { class: 'sell-all' },
      el('thead', {}, el('tr', {}, ['', '', 'Item', 'Tem', 'Vender', 'Preço', 'Subtotal', ''].map((h) => el('th', {}, h)))),
      el('tbody', {}, rows.map(line))),
    el('div', { class: 'row sell-foot' }, el('span', {}, 'Total: ', totalNode), sellBtn, el('button', { type: 'button', name: 'sell-cancel', onclick: () => { view.picks = {}; close(); } }, 'Cancelar')),
  ];
}
