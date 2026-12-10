// The "Ajustes" window (M21.1): how the character plays by itself. Healing
// potions, the refill list (M21.2) and automation, moved out of the Loja. Every
// change is a command checked by the game ('play.automation').
//
//   settingsView(ctx) -> nodes
//   ctx: { state, act(type, args), sprite(key, scale), view }
//   view: an object kept by the caller between draws ({ addKind } = open tab of "Adicionar")
import { el, numberInput, fmt } from './dom.js';
import { ITEMS } from '../data/items.js';
import { REFILL_KINDS, REFILL_KIND_NAMES, REFILL_MAX, REFILL_ADD_QTY, refillOptions } from '../data/supplies.js';
import { shopPrice } from '../data/shop.js';
import { canBlacklist } from '../data/loot-list.js';

const countOf = (state, id) => state.inventory.filter((e) => e.id === id).reduce((n, e) => n + e.count, 0);

// What it costs now to bring every item of the list up to its quantity.
export function refillCost(state) {
  return (state.settings.refillList ?? []).reduce((sum, { id, qty }) => sum + Math.max(0, qty - countOf(state, id)) * (shopPrice(id) ?? 0), 0);
}

function refillSection({ state, act, sprite, view }) {
  const list = state.settings.refillList ?? [];
  const opts = refillOptions(state);
  const rows = list.map(({ id, qty }, i) => {
    const it = ITEMS[id];
    const setQty = (v) => act('refillSet', { id, qty: Math.max(0, Math.min(REFILL_MAX, Math.round(Number(v) || 0))) });
    const qtyBox = numberInput(qty, { name: `refill-${id}`, min: 0, max: REFILL_MAX, stepBy: 1, onchange: setQty });
    const lvl = it?.level && state.player.level < it.level ? el('small', { class: 'bad' }, ` level ${it.level}`) : null;
    return el('div', { class: 'refill-row', 'data-id': id },
      it ? sprite(it.assetKey, 2) : null,
      el('span', { class: 'name', title: `Tem ${countOf(state, id)} na mochila` }, it?.name ?? id, lvl),
      el('span', { class: 'ctrl' }, el('span', { class: 'stepper' },
        el('button', { type: 'button', class: 'mini', name: `refill-minus-${id}`, title: '-10', onclick: () => setQty(qty - 10) }, '−'),
        qtyBox,
        el('button', { type: 'button', class: 'mini', name: `refill-plus-${id}`, title: '+10', onclick: () => setQty(qty + 10) }, '+')),
      el('button', { type: 'button', class: 'mini', name: `refill-up-${id}`, title: 'Sobe a prioridade', disabled: i === 0, onclick: () => act('refillMove', { id, to: i - 1 }) }, '↑'),
      el('button', { type: 'button', class: 'mini', name: `refill-down-${id}`, title: 'Desce a prioridade', disabled: i === list.length - 1, onclick: () => act('refillMove', { id, to: i + 1 }) }, '↓'),
      el('button', { type: 'button', class: 'mini', name: `refill-remove-${id}`, title: 'Remover da lista', onclick: () => act('refillRemove', { id }) }, '×')));
  });
  const cost = refillCost(state);
  const kind = REFILL_KINDS.includes(view.addKind) ? view.addKind : 'potion';
  const tabs = el('div', { class: 'subtabs' }, REFILL_KINDS.map((k) =>
    el('button', { type: 'button', name: `refill-kind-${k}`, class: k === kind ? 'on' : '', onclick: () => { view.addKind = k; view.redraw?.(); } }, REFILL_KIND_NAMES[k])));
  const choices = opts[kind].filter((o) => !list.some((x) => x.id === o.id));
  const add = opts[kind].length
    ? (choices.length ? el('div', { class: 'refill-add' }, choices.map(({ id, price }) =>
      el('button', { type: 'button', class: 'refill-pick', name: `refill-add-${id}`, title: `Adicionar com ${REFILL_ADD_QTY}`, onclick: () => act('refillSet', { id, qty: REFILL_ADD_QTY }) },
        sprite(ITEMS[id].assetKey, 1.5), el('span', {}, ITEMS[id].name), el('small', { class: 'price' }, `${fmt(price)} gp`))))
      : el('p', { class: 'note' }, 'Todos os itens desta categoria já estão na lista.'))
    : el('p', { class: 'note' }, 'Nenhum item desta categoria à venda ainda.');
  return [
    list.length ? el('div', { class: 'refill-list' }, rows) : el('p', { class: 'note' }, 'Lista vazia: o personagem não compra nada sozinho.'),
    el('p', { class: `refill-cost${cost > state.gold ? ' bad' : ''}`, name: 'refill-cost' }, `Custo para completar agora: ${fmt(cost)} gold`),
    el('small', { class: 'note' }, 'Compra na ordem da lista até onde o gold der.'),
    el('h4', { class: 'sub' }, 'Adicionar'), tabs, add,
  ];
}

// Loot (M23.3): mode "Pegar tudo, menos a lista negra"; the list with sprites
// and a search by name to add. Typing only redraws the results (keeps focus).
export const LOOT_RESULTS_MAX = 12;
export function lootSearch(state, query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (q.length < 2) return [];
  const on = new Set(state.settings.lootBlacklist ?? []);
  return Object.values(ITEMS).filter((it) => canBlacklist(it.id) && !on.has(it.id) && it.name.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name)).slice(0, LOOT_RESULTS_MAX).map((it) => it.id);
}

function lootSection({ state, act, sprite, view }) {
  const list = state.settings.lootBlacklist ?? [];
  const results = el('div', { class: 'refill-add loot-results' });
  const fill = () => {
    const ids = lootSearch(state, view.lootQuery);
    results.replaceChildren(...(ids.length ? ids.map((id) =>
      el('button', { type: 'button', class: 'refill-pick', name: `loot-add-${id}`, title: 'Não pegar este item', onclick: () => { act('setLootBlacklist', { id, on: true }); } },
        sprite(ITEMS[id].assetKey, 1.5), el('span', {}, ITEMS[id].name), el('small', { class: 'price' }, ITEMS[id].value ? `${fmt(ITEMS[id].value)} gp` : '')))
      : [el('p', { class: 'note' }, (view.lootQuery ?? '').trim().length < 2 ? 'Digite parte do nome (2 letras ou mais).' : 'Nenhum item com esse nome.')]));
  };
  const search = el('input', { type: 'search', name: 'loot-search', placeholder: 'Buscar item pelo nome', oninput: (e) => { view.lootQuery = e.target.value; fill(); } });
  search.value = view.lootQuery ?? '';
  fill();
  const mode = el('select', { name: 'loot-mode', title: 'Outros modos chegam depois' }, el('option', { value: 'blacklist' }, 'Pegar tudo, menos a lista negra'));
  return [
    el('div', { class: 'settings' }, el('label', {}, 'Modo ', mode)),
    el('small', { class: 'note' }, 'Item da lista fica no corpo: não ocupa a mochila e não é vendido. Gold e platinum são sempre pegos.'),
    list.length ? el('div', { class: 'refill-list loot-list' }, list.map((id) => el('div', { class: 'refill-row', 'data-id': id },
      ITEMS[id] ? sprite(ITEMS[id].assetKey, 2) : null,
      el('span', { class: 'name' }, ITEMS[id]?.name ?? id),
      el('button', { type: 'button', class: 'mini', name: `loot-remove-${id}`, title: 'Voltar a pegar', onclick: () => act('setLootBlacklist', { id, on: false }) }, '×'))))
      : el('p', { class: 'note' }, 'Lista negra vazia: o personagem pega tudo.'),
    el('h4', { class: 'sub' }, 'Adicionar'), search, results,
  ];
}

export function settingsView({ state, act, sprite = () => null, view = {} }) {
  const st = state.settings;
  const set = (key, value) => act('setSetting', { key, value });
  const toggle = (key, text) => {
    const c = el('input', { type: 'checkbox', name: key, onchange: (e) => set(key, e.target.checked) });
    c.checked = Boolean(st[key]);
    return el('label', { class: 'auto' }, c, ` ${text}`);
  };
  return [
    el('h4', { class: 'sec' }, 'Cura'),
    el('div', { class: 'settings' },
      el('label', {}, 'Poção de vida abaixo de (% do HP) ', numberInput(Math.round(st.potionHp * 100), { name: 'potionHp', min: 0, max: 95, stepBy: 5, onchange: (v) => set('potionHp', v / 100) })),
      el('label', {}, 'Poção de mana abaixo de (% da mana) ', numberInput(Math.round(st.potionMana * 100), { name: 'potionMana', min: 0, max: 95, stepBy: 5, onchange: (v) => set('potionMana', v / 100) }))),
    el('h4', { class: 'sec' }, 'Reabastecer'),
    ...refillSection({ state, act, sprite, view }),
    el('h4', { class: 'sec' }, 'Loot'),
    ...lootSection({ state, act, sprite, view }),
    el('h4', { class: 'sec' }, 'Automação'),
    el('div', { class: 'settings' }, toggle('autoSell', 'Vender loot de criatura e gemas automaticamente'), toggle('autoEquip', 'Equipar automaticamente o que for melhor')),
    el('h4', { class: 'sec' }, 'Fim da hunt'),
    el('div', { class: 'settings' }, toggle('deathToLobby', 'Ao morrer, voltar ao lobby se eu não escolher (senão reinicia a hunt)'),
      toggle('bossToLobby', 'Depois do boss, voltar ao lobby se eu não escolher (senão reinicia as salas)')),
  ];
}
