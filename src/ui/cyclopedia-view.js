// Cyclopedia (D3): one big window with tabs, organised like the client's
// [OTCLIENT modules/game_cyclopedia]. Only the organisation comes from the
// client; frame, buttons and backgrounds are the game's own CSS (game.css).
//
//   cyclopediaView({ view, tabs, pane, icon, redraw }) -> [tab bar, pane]
//   magicArchiveView(ctx) -> nodes (the Arquivo Mágico tab)
//   filterSpells(list, filters, me) -> spells shown, in order (pure)
import { el, fmt } from './dom.js';
import { SPELLS, GROUP_NAMES, ELEMENT_NAMES } from '../data/spells.js';
import { VOCATIONS } from '../data/vocations.js';

export const CYCLOPEDIA_W = 700; // [OTCLIENT modules/game_cyclopedia] MainWindow 700x560
export const CYCLOPEDIA_H = 560;
export const TABBAR_W = 668; // [OTCLIENT modules/game_cyclopedia] tab bar 668x36
export const TABBAR_H = 36;
export const TAB_ON = { w: 150, h: 34 }; // [OTCLIENT modules/game_cyclopedia] active tab: label visible
export const TAB_OFF = { w: 34, h: 34 }; // [OTCLIENT modules/game_cyclopedia] inactive tab: icon only
export const SPELL_LIST_W = 210; // [OTCLIENT modules/gamelib/spells.lua] SpelllistSettings, list width

// Tabs in the client's order [OTCLIENT modules/game_cyclopedia]: items,
// bestiary, charms, map, houses, character, bosstiary, boss_slots,
// magicalArchives. `backlog`: the system does not exist yet; its place is kept.
export const CYCLOPEDIA_TABS = [
  { id: 'items', name: 'Itens', backlog: true },
  { id: 'bestiary', name: 'Bestiary' },
  { id: 'charms', name: 'Charms' }, // C4
  { id: 'map', name: 'Mapa', backlog: true },
  { id: 'houses', name: 'Casas', backlog: true }, // out of scope
  { id: 'character', name: 'Personagem' },
  { id: 'bosstiary', name: 'Bosstiary' }, // C8
  { id: 'soulpit', name: 'Soulpit' }, // C9: next to the Bosstiary (the client has it apart; here with the hunting tabs)
  { id: 'magic', name: 'Arquivo Mágico' },
];
export const cyclopediaTabs = () => CYCLOPEDIA_TABS.filter((t) => !t.backlog);

// The tab bar and the open tab. view: { tab } kept by the caller.
// pane(id) -> nodes of that tab; icon(id) -> a small element for the button.
export function cyclopediaView({ view, pane, icon, redraw }) {
  const tabs = cyclopediaTabs();
  if (!tabs.some((t) => t.id === view.tab)) view.tab = tabs[0].id;
  const bar = el('nav', { class: 'cy-tabs', role: 'tablist', style: `width:${TABBAR_W}px;height:${TABBAR_H}px` }, tabs.map((t) => {
    const on = t.id === view.tab;
    const size = on ? TAB_ON : TAB_OFF;
    return el('button', { type: 'button', role: 'tab', 'aria-selected': String(on), class: `cy-tab${on ? ' on' : ''}`, 'data-cy': t.id, title: t.name,
      style: `width:${size.w}px;height:${size.h}px`, onclick: () => { view.tab = t.id; redraw(); } },
    icon(t.id), on ? el('span', {}, t.name) : null);
  }));
  return [bar, el('div', { class: 'cy-pane', 'data-cy': view.tab }, pane(view.tab))];
}

// --- Arquivo Mágico ---------------------------------------------------------

// Filters as in the client's Magical Archive: groups and vocations as radio
// buttons, three drop-downs under "Mais filtros", and the sort over the list.
export const DEFAULT_FILTERS = { text: '', group: 'all', vocation: 'mine', level: 'any', learnt: 'any', kind: 'both', sort: 'name' };
const SORTS = { name: 'Ordenar: Nome', level: 'Ordenar: Level', mana: 'Ordenar: Mana' };
const LEVELS = { any: 'Qualquer level', mine: 'Até o meu level' };
const LEARNT = { any: 'Aprendida ou não', learnt: 'Aprendidas', not: 'Não aprendidas' };
const KINDS = { both: 'Runas e instantâneas', instant: 'Instantâneas', rune: 'Runas' };
const FILTER_GROUPS = { all: 'Todos os grupos', attack: GROUP_NAMES.attack, healing: GROUP_NAMES.healing, support: GROUP_NAMES.support };
const TARGET_TEXT = {
  target: 'Atinge a criatura que está sendo atacada.',
  self: 'Área em volta do personagem.',
  direction: 'Onda ou raio na frente do personagem.',
  targetArea: 'Área em volta da criatura atacada.',
  chain: 'Salta da criatura atacada para outras perto dela.',
};
// every spell of the game is cast with words; runes are BACKLOG
const spellType = () => 'instant';

// me: { vocation, level }. A spell is "learned" when it is of the character's
// vocation and its level is reached (the game has no spell buying).
export function filterSpells(list, f, me) {
  const text = f.text.trim().toLowerCase();
  const voc = f.vocation === 'mine' ? me.vocation : f.vocation;
  const out = list.filter((sp) => {
    if (text && !sp.name.toLowerCase().includes(text) && !sp.words.toLowerCase().includes(text)) return false;
    if (f.group !== 'all' && sp.group !== f.group) return false;
    if (voc !== 'all' && !sp.vocations.includes(voc)) return false;
    if (f.level === 'mine' && sp.level > me.level) return false;
    const learnt = sp.vocations.includes(me.vocation) && sp.level <= me.level;
    if (f.learnt !== 'any' && learnt !== (f.learnt === 'learnt')) return false;
    return f.kind === 'both' || spellType(sp) === f.kind;
  });
  const by = { name: (a, b) => a.name.localeCompare(b.name), level: (a, b) => a.level - b.level || a.name.localeCompare(b.name), mana: (a, b) => a.mana - b.mana || a.name.localeCompare(b.name) }[f.sort] ?? ((a, b) => a.name.localeCompare(b.name));
  return out.sort(by);
}

// ctx: { view: { filters, sel }, me: { vocation, level }, mine: snap.spells,
//        slots: hotbar slots, keys: hotkey names, icon(id) -> url, act, openHotkeys(), close(), redraw() }
export function magicArchiveView({ view, me, mine, slots, keys, icon, act, openHotkeys, close, redraw }) {
  const f = (view.filters ??= { ...DEFAULT_FILTERS });
  const list = filterSpells(Object.entries(SPELLS).map(([id, sp]) => ({ id, ...sp })), f, me);
  if (!list.some((sp) => sp.id === view.sel)) view.sel = list[0]?.id ?? null;
  const set = (k, v) => { f[k] = v; redraw(); };
  const select = (k, opts) => el('select', { name: `ma-${k}`, onchange: (e) => set(k, e.target.value) },
    Object.entries(opts).map(([v, label]) => el('option', { value: v, selected: f[k] === v }, label)));
  const radios = (k, opts) => Object.entries(opts).map(([v, label]) => el('label', { class: 'ma-radio' },
    el('input', { type: 'radio', name: `ma-${k}`, value: v, checked: f[k] === v, onchange: () => set(k, v) }), ` ${label}`));
  const myVoc = VOCATIONS[me.vocation]?.name ?? me.vocation;
  const vocs = { mine: `Minha vocação (${myVoc})`, all: 'Todas as vocações', ...Object.fromEntries(Object.values(VOCATIONS).map((v) => [v.id, v.name])) };

  const search = el('input', { type: 'search', name: 'ma-text', placeholder: 'Digite para buscar', value: f.text });
  search.addEventListener('change', (e) => set('text', e.target.value));
  const filters = el('div', { class: 'ma-filters' },
    search,
    el('fieldset', {}, el('legend', {}, 'Grupos de magia'), radios('group', FILTER_GROUPS)),
    el('fieldset', {}, el('legend', {}, 'Vocações'), radios('vocation', vocs)),
    el('fieldset', {}, el('legend', {}, 'Mais filtros'), select('level', LEVELS), select('learnt', LEARNT), select('kind', KINDS)));

  const rows = el('ul', { class: 'ma-list' }, list.length ? list.map((sp) => el('li', { class: sp.id === view.sel ? 'on' : '', 'data-spell': sp.id, onclick: () => { view.sel = sp.id; redraw(); } },
    el('img', { src: icon(sp.id), alt: '', width: 32, height: 32 }),
    el('div', {}, el('b', {}, sp.name), el('small', {}, sp.words)))) : el('li', { class: 'note' }, 'Nenhuma magia com esses filtros.'));
  const middle = el('div', { class: 'ma-middle', style: `width:${SPELL_LIST_W}px` },
    el('div', { class: 'ma-count' }, el('span', {}, 'Todas as magias'), el('span', {}, String(list.length))), select('sort', SORTS), rows);

  return [el('div', { class: 'ma' }, filters, middle, detail(SPELLS[view.sel] && { id: view.sel, ...SPELLS[view.sel] }, { mine, slots, keys, icon, act, openHotkeys, close }))];
}

function detail(sp, { mine, slots, keys, icon, act, openHotkeys, close }) {
  if (!sp) return el('div', { class: 'ma-detail' });
  const own = mine.find((x) => x.id === sp.id); // numbers for this character, when it is of its vocation
  const groups = [GROUP_NAMES[sp.group], sp.secondary ? GROUP_NAMES[sp.secondary] : null].filter(Boolean).join(' + ');
  const stat = (k, v) => el('div', {}, el('small', {}, k), el('b', {}, v));
  const onBar = slots.findIndex((e) => e?.kind === 'spell' && e.id === sp.id);
  const free = slots.findIndex((e) => !e);
  const usable = Boolean(own) && !own.problem;
  const assign = onBar >= 0
    ? el('button', { type: 'button', name: 'ma-assign', class: 'on', onclick: () => act('hotkeyClear', { slot: onBar }) }, `Na barra (${keys[onBar]}) · tirar`)
    : el('button', { type: 'button', name: 'ma-assign', disabled: !usable || free < 0, title: !own ? 'Magia de outra vocação' : own.problem ?? (free < 0 ? 'A barra está cheia' : 'Pôr no primeiro atalho livre'), onclick: () => act('hotkeySet', { slot: free, ref: { kind: 'spell', id: sp.id } }) }, 'Atribuir magia à barra de ação');
  const text = [
    sp.group === 'healing' ? 'Cura o próprio personagem.' : TARGET_TEXT[sp.target] ?? '',
    own ? `${sp.group === 'healing' ? 'Cura' : 'Dano'} agora: ${fmt(own.min)}–${fmt(own.max)} (${ELEMENT_NAMES[sp.element]}).` : null,
    sp.needsWeapon ? 'Precisa de arma equipada.' : null,
    sp.premium ? 'Magia premium.' : null,
    own?.problem ? `Não pode usar: ${own.problem}.` : null,
  ].filter(Boolean);
  return el('div', { class: 'ma-detail' },
    el('header', {}, el('img', { src: icon(sp.id), alt: '', width: 32, height: 32 }), el('div', {}, el('b', {}, sp.name), el('small', { class: 'words' }, sp.words))),
    el('fieldset', { class: 'ma-stats' }, el('legend', {}, 'Combat Stats'), el('div', { class: 'ma-stats-grid' },
      stat('Level necessário', `Level ${sp.level}`),
      stat('Mana / Soul', `${sp.mana} / 0`),
      stat('Cooldown', `${sp.cooldownMs / 1000}s`),
      stat('Grupo', groups),
      stat('Tipo mágico', ELEMENT_NAMES[sp.element]),
      stat('Vocações', sp.vocations.map((v) => VOCATIONS[v]?.name ?? v).join(', ')))),
    el('fieldset', { class: 'ma-desc' }, el('legend', {}, 'Descrição'), el('div', { class: 'ma-desc-body' }, text.map((t) => el('p', {}, t)))),
    el('footer', {}, assign, el('button', { type: 'button', onclick: openHotkeys }, 'Editor de atalhos'), close ? el('button', { type: 'button', class: 'ma-close', onclick: close }, 'Fechar') : null));
}
