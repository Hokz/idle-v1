// Bestiary window (C2), read only: classes -> creatures -> details, like the
// Cyclopedia of the client. Shows only what the snapshot brings (the engine's
// bestiaryView already hides what the stage has not unlocked).
//
//   bestiaryWindowView(ctx) -> nodes
//   ctx: { data: snap.bestiary { overview, entries }, sprite(key, scale), itemName(id), view, redraw() }
//   view: kept by the caller between draws: { cls, id }
import { el, fmt } from './dom.js';
import { MONSTERS } from '../data/monsters.js';
import { ITEMS } from '../data/items.js';
import { ELEMENT_NAMES } from '../data/spells.js';

const RARITY_NAMES = { always: 'sempre', common: 'comum', uncommon: 'incomum', 'semi-rare': 'semi-raro', rare: 'raro', 'very rare': 'muito raro' };
const EL_NAMES = { ...ELEMENT_NAMES, lifedrain: 'dreno de vida', drown: 'afogamento' };
const DIFF_NAMES = { Harmless: 'Inofensiva', Trivial: 'Trivial', Easy: 'Fácil', Medium: 'Média', Hard: 'Difícil', Challenging: 'Desafiadora' };

function creatureIcon(sprite, v, scale) {
  const c = sprite(MONSTERS[v.id].assetKey, scale);
  if (!v.known) c.classList?.add('silhouette'); // never killed: a shadow, as in the client
  return c;
}

function stageMarks(v) {
  return el('span', { class: 'bst-stages', title: `estágio ${v.stage}/3` }, [1, 2, 3].map((n) => el('i', { class: v.stage >= n ? 'on' : '' })));
}

function progress(v) {
  if (!v.known) return el('small', {}, '');
  const goal = v.next ?? v.stages[2];
  const pct = Math.min(100, (v.kills / goal) * 100);
  return el('div', { class: 'bst-progress' }, el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct}%` })),
    el('small', {}, v.next ? `${fmt(v.kills)} / ${fmt(v.next)}` : `${fmt(v.kills)} · completa`));
}

function details(v, { sprite, itemName }) {
  if (!v.known) return el('div', { class: 'bst-detail' }, el('p', { class: 'note' }, 'Criatura desconhecida. Mate uma para abrir esta página.'),
    v.animus ? el('small', { class: 'bst-animus on', name: 'bestiary-animus' }, 'Animus Mastery: dominada') : null);
  const rows = [
    el('div', { class: 'bst-head' }, creatureIcon(sprite, v, 3), el('div', {}, el('b', {}, v.name),
      el('small', {}, `${v.cls} · ${DIFF_NAMES[v.difficulty] ?? v.difficulty} · ${v.occurrence}`), stageMarks(v))),
    progress(v),
    el('small', {}, `Ao completar: ${v.charmPoints} charm points${v.completed ? ' (recebidos)' : ''}`),
    // F1: one line per creature, like Animus Mastery
    el('small', { class: `bst-warden${v.warden?.defeated ? ' on' : ''}`, name: 'bestiary-warden' }, v.warden?.defeated
      ? `Echo Warden derrotado: ${v.warden.charmPoints} charm points recebidos`
      : `Echo Warden ainda não derrotado (vale ${v.warden?.charmPoints ?? 0} charm points na primeira vez)`),
    // C9: Animus Mastery, beside the Warden line [WIKI Animus_Mastery#Display]
    el('small', { class: `bst-animus${v.animus ? ' on' : ''}`, name: 'bestiary-animus' }, v.animus ? 'Animus Mastery: dominada (+XP contra ela)' : 'Animus Mastery: ainda não (vença o Soulpit desta criatura)'),
  ];
  if (v.stats) {
    rows.push(el('h4', {}, 'Características'), el('div', { class: 'bst-stats' },
      el('span', {}, `Vida ${fmt(v.stats.hp)}`), el('span', {}, `Experiência ${fmt(v.stats.xp)}`),
      el('span', {}, `Velocidade ${v.stats.speed}`), el('span', {}, `Armadura ${v.stats.armor}`),
      v.stats.mitigation !== undefined ? el('span', {}, `Mitigação ${v.stats.mitigation}%`) : null));
  } else rows.push(el('p', { class: 'note' }, `Mate ${fmt(v.next)} para ver as características.`));
  if (v.elements) {
    rows.push(el('h4', {}, 'Dano recebido por elemento'), el('div', { class: 'bst-stats' }, Object.entries(v.elements)
      .map(([k, r]) => el('span', { class: r > 0 ? 'res' : r < 0 ? 'weak' : '' }, `${EL_NAMES[k] ?? k} ${100 - r}%`))));
    rows.push(el('h4', {}, 'Onde aparece'), el('small', {}, v.locations.length ? v.locations.join(', ') : '—'));
  }
  if (v.loot) {
    rows.push(el('h4', {}, 'Loot'), el('div', { class: 'bst-loot' }, v.loot.map((l) => el('div', { class: `bst-item ${l.rarity.replace(' ', '-')}`, 'data-id': l.id, title: `${itemName(l.id)} (${RARITY_NAMES[l.rarity]})` },
      sprite(ITEMS[l.id]?.assetKey, 1.5), el('small', {}, `${itemName(l.id)} · ${RARITY_NAMES[l.rarity]}`)))));
    if (v.stage < 3) rows.push(el('small', { class: 'note' }, 'Itens mais raros aparecem nos próximos estágios.'));
  }
  return el('div', { class: 'bst-detail' }, rows);
}

export function bestiaryWindowView({ data, sprite, itemName, view, redraw }) {
  const o = data.overview;
  const known = o.classes.reduce((a, c) => a + c.unlocked, 0);
  const head = el('div', { class: 'bst-top' }, el('b', {}, `Charm points: ${fmt(o.charmPoints)}`),
    el('small', {}, `${known} de ${o.totalNoJogo} criaturas do jogo conhecidas · ${o.totalGlobal} no Tibia global`));
  const cls = view.cls && o.classes.find((c) => c.cls === view.cls);
  if (!cls) {
    return [head, el('div', { class: 'bst-classes' }, o.classes.map((c) => el('button', { type: 'button', class: 'bst-class', onclick: () => { view.cls = c.cls; view.id = null; redraw(); } },
      el('b', {}, c.cls), el('small', {}, `${c.completed}/${c.unlocked} completas/conhecidas`), el('small', {}, `${c.totalNoJogo} no jogo de ${c.totalGlobal}`))))];
  }
  const list = cls.ids.map((id) => data.entries[id]);
  const sel = view.id && data.entries[view.id];
  return [head,
    el('div', { class: 'bst-nav' }, el('button', { type: 'button', class: 'mini', onclick: () => { view.cls = null; view.id = null; redraw(); } }, '◀ Classes'), el('b', {}, cls.cls)),
    el('div', { class: 'bst-body' },
      el('div', { class: 'bst-list' }, list.map((v) => el('button', { type: 'button', class: `bst-row${view.id === v.id ? ' sel' : ''}`, onclick: () => { view.id = v.id; redraw(); } },
        creatureIcon(sprite, v, 1.5), el('span', {}, v.known ? v.name : '?'), stageMarks(v), progress(v)))),
      sel ? details(sel, { sprite, itemName }) : el('p', { class: 'note' }, 'Escolha uma criatura.'))];
}
