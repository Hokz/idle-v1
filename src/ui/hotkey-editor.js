// Editor of hotkeys in the big panel (M23.6). Left: the sources (tabs Magias of
// the vocation, learned ones with icon, name and level; Itens usable from the
// bag: potions and food; Nenhum). Right: the 12 hotkeys, big. Below: the
// strategy of the selected hotkey (M18). Drag a source to a hotkey (assign), a
// hotkey to another (swap), a hotkey out of the bar and the editor (remove);
// without dragging: pick a hotkey, then click a source.
//
//   hotkeyEditorView(ctx) -> nodes
//   ctx: { state, hv (snap.hotbar), act, sprite(key, scale), spellIcon(id),
//          strategy(slotView) -> node, view: { tab, sel }, redraw() }
import { el } from './dom.js';
import { SPELLS } from '../data/spells.js';
import { ITEMS } from '../data/items.js';
import { HOTBAR_KEYS } from '../data/hotbar.js';

export const EDITOR_TABS = { spells: 'Magias', items: 'Itens', none: 'Nenhum' };
const countOf = (state, id) => state.inventory.filter((e) => e.id === id).reduce((n, e) => n + e.count, 0);

// What the source tabs list (pure, tested).
export function editorSources(state, hv) {
  const lvl = state.player.level;
  return {
    spells: hv.choices.spells.filter((id) => SPELLS[id] && SPELLS[id].level <= lvl).sort((a, b) => SPELLS[a].level - SPELLS[b].level || SPELLS[a].name.localeCompare(SPELLS[b].name)),
    items: [...hv.choices.potions, ...hv.choices.foods, ...(hv.choices.runes ?? [])].filter((id) => countOf(state, id) > 0),
  };
}

export function hotkeyEditorView({ state, hv, act, sprite, spellIcon, strategy, view, redraw }) {
  view.tab = EDITOR_TABS[view.tab] ? view.tab : 'spells';
  const sel = Number.isInteger(view.sel) ? view.sel : null;
  const src = editorSources(state, hv);
  const place = (ref) => { if (sel !== null) act(ref ? 'hotkeySet' : 'hotkeyClear', ref ? { slot: sel, ref } : { slot: sel }); };
  const tabs = el('div', { class: 'subtabs' }, Object.entries(EDITOR_TABS).map(([k, n]) =>
    el('button', { type: 'button', name: `hk-tab-${k}`, class: k === view.tab ? 'on' : '', onclick: () => { view.tab = k; redraw(); } }, n)));
  let list;
  if (view.tab === 'spells') {
    list = src.spells.length ? src.spells.map((id) => {
      const sp = SPELLS[id];
      return el('button', { type: 'button', class: 'hk-src', 'data-spell': id, name: `hk-src-${id}`, title: `${sp.name} (${sp.words}) · ${sp.mana} mana`, onclick: () => place({ kind: 'spell', id }) },
        el('img', { src: spellIcon(id), alt: '', width: 32, height: 32, draggable: 'false' }), el('span', {}, sp.name), el('small', {}, `level ${sp.level}`));
    }) : [el('p', { class: 'note' }, 'Nenhuma magia aprendida ainda.')];
  } else if (view.tab === 'items') {
    list = src.items.length ? src.items.map((id) => el('button', { type: 'button', class: 'hk-src', 'data-hk-item': id, 'data-id': id, name: `hk-src-${id}`, onclick: () => place({ kind: 'item', id }) },
      sprite(ITEMS[id].assetKey, 2), el('span', {}, ITEMS[id].name), el('small', {}, `${countOf(state, id)} na mochila`)))
      : [el('p', { class: 'note' }, 'Nenhuma poção, comida ou runa na mochila.')];
  } else {
    list = [el('button', { type: 'button', class: 'hk-src', 'data-hk-none': '1', name: 'hk-src-none', onclick: () => place(null) }, el('span', { class: 'hk-none' }, '∅'), el('span', {}, 'Nenhum'), el('small', {}, 'arraste para limpar'))];
  }
  const slots = hv.slots.map((x) => {
    const b = el('button', { type: 'button', class: `hk big${x.empty ? ' empty' : ''}${x.auto ? ' auto' : ''}${sel === x.i ? ' sel' : ''}`, 'data-hk-slot': x.i, 'data-hk-empty': x.empty ? '1' : '0', name: `hk-slot-${x.i}`,
      title: x.empty ? `${x.key}: vazio` : `${x.key}: ${x.name}`, onclick: () => { view.sel = sel === x.i ? null : x.i; redraw(); },
      oncontextmenu: (e) => { e.preventDefault(); if (!x.empty) act('hotkeyClear', { slot: x.i }); } });
    if (!x.empty) b.append(x.kind === 'item' ? Object.assign(sprite(x.assetKey, 2), { className: 'sprite hk-icon' }) : el('img', { class: 'hk-icon', src: spellIcon(x.id), alt: '', draggable: 'false' }));
    if (x.kind === 'item') b.dataset.id = x.id;
    b.append(el('span', { class: 'key' }, HOTBAR_KEYS[x.i]));
    return b;
  });
  const x = sel !== null ? hv.slots[sel] : null;
  const detail = x ? el('div', { class: 'hk-detail' },
    el('div', { class: 'hk-edit-head' },
      el('b', {}, `${x.key}: ${x.empty ? 'vazio' : x.name}`),
      x.empty ? null : autoBox(x, act),
      x.empty ? null : el('button', { type: 'button', class: 'mini', name: 'hk-remove', onclick: () => act('hotkeyClear', { slot: x.i }) }, 'Remover')),
    x.kind === 'spell' ? strategy(x) : null)
    : el('p', { class: 'note' }, 'Escolha um atalho para ver a estratégia dele.');
  return [
    el('div', { class: 'hk-editor', 'data-hk-zone': 'editor' },
      el('div', { class: 'hk-sources' }, tabs, el('div', { class: 'hk-src-list' }, list)),
      el('div', { class: 'hk-right' },
        el('div', { class: 'hk-grid' }, slots),
        el('small', { class: 'note' }, sel !== null ? `Clique numa magia ou item para pôr no ${HOTBAR_KEYS[sel]}.` : 'Arraste uma magia ou item para um atalho; um atalho para outro troca os dois; para fora da barra remove. A ordem é a prioridade do uso automático.'),
        el('div', { class: 'hk-foot' },
          el('button', { type: 'button', class: 'mini', name: 'hk-default', title: 'Volta para a barra que o jogo monta sozinho', onclick: () => act('resetHotbar') }, 'Restaurar padrão'))),
      el('div', { class: 'hk-bottom' }, detail)),
  ];
}

function autoBox(x, act) {
  const c = el('input', { type: 'checkbox', name: 'hk-auto', onchange: (e) => act('setHotkeyAuto', { i: x.i, on: Boolean(e.target.checked) }) });
  c.checked = Boolean(x.auto);
  return el('label', { class: 'auto' }, c, ' automático');
}
