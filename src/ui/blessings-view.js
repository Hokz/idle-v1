// Bênçãos window (H3), from OTClient modules/game_blessing (blessing.html +
// style.otui, MIT): the record of blessings (a card per blessing with its price
// at the current level), the effect on the next death, and a History view with
// the deaths. Only shows the numbers of G3 (src/engine/death.js via
// blessingsView); buying stays in the Loja. Left out of the client's window:
// the Promotion/Premium panel and the PvP line (the game has neither), and the
// blessing pictures (CipSoft art).
//
//   blessingsWindowView(ctx) -> nodes
//   ctx: { data: snap.blessings, deaths: state.deathLog, clock(ms), view: { history }, redraw() }
import { el, fmt } from './dom.js';

const pct = (x) => `${Math.round(x * 1000) / 10}%`;
const num = (text) => el('b', { class: 'bless-num' }, text);
const short = (name) => name.replace(/^The /, '');

function deathEvent(d) {
  const parts = [`Morto por ${d.by}${d.levelFrom ? ` no level ${d.levelFrom}` : ''}: perdeu ${fmt(d.xpLost)} XP`];
  if (d.levelTo != null && d.levelTo < d.levelFrom) parts.push(`caiu para o level ${d.levelTo}`);
  const items = (d.itemsLost ?? []).reduce((n, e) => n + e.count, 0);
  parts.push(items ? `${items} ${items === 1 ? 'item perdido' : 'itens perdidos'}` : 'nenhum item perdido');
  parts.push(d.blessingsLost ? `${d.blessingsLost} ${d.blessingsLost === 1 ? 'bênção acabou' : 'bênçãos acabaram'}` : 'sem bênçãos');
  return `${parts.join(', ')}.`;
}

const panel = (cls, title, ...kids) => el('div', { class: `otc-panel ${cls}` }, el('h4', { class: 'otc-panel-title' }, title), ...kids);

export function blessingsWindowView({ data, deaths = [], clock, view = {}, redraw }) {
  const { now, none, all } = data.death;
  const less = none.xp > 0 ? 1 - now.xp / none.xp : 0;
  const twist = data.list.find((b) => b.kind === 'twist');
  const toggle = el('button', { type: 'button', name: 'bless-history', onclick: () => { view.history = !view.history; redraw(); } }, view.history ? 'Voltar' : 'Histórico');

  const body = view.history
    ? [panel('bless-history', 'Histórico', el('div', { class: 'bless-history-scroll' },
      el('table', { class: 'otc-table' },
        el('thead', {}, el('tr', {}, el('th', { class: 'bless-rank' }, 'Tempo de jogo'), el('th', { class: 'bless-name' }, 'Evento'))),
        el('tbody', {}, deaths.length
          ? [...deaths].reverse().map((d) => el('tr', {}, el('td', { class: 'bless-rank' }, clock(d.t)), el('td', { class: 'bless-name' }, deathEvent(d))))
          : el('tr', {}, el('td', { class: 'bless-rank' }, '-'), el('td', { class: 'bless-name' }, 'Nenhuma morte registrada.'))))))]
    : [
      panel('bless-record', `Registro de bênçãos (${data.counting} de ${all.blessings})`, el('div', { class: 'bless-cards' }, data.list.map((b) =>
        el('div', { class: `bless-card${b.has ? ' on' : ''}`, 'data-id': b.id, title: `${b.name}${b.kind === 'twist' ? ' (só protege em morte PvP: sem efeito aqui)' : ''}` },
          el('span', { class: 'bless-card-name' }, short(b.name)),
          el('span', { class: 'bless-card-text' }, b.has ? 'ativa' : `${fmt(b.price)} gp`))))),
      panel('bless-death', 'Efeito na penalidade de morte',
        el('p', { class: 'bless-line', name: 'bless-xp' }, '- Na próxima morte você perde ', num(`${fmt(now.xp)} XP`), ' e a mesma parte das skills',
          ...(now.blessings ? [', ', num(pct(less)), ' a menos que sem bênçãos'] : []), ` (sem bênçãos: ${fmt(none.xp)} XP; com as ${all.blessings}: ${fmt(all.xp)} XP).`),
        el('p', { class: 'bless-line', name: 'bless-bag' }, '- Há ', num(pct(now.items.container)), ' de chance de perder a mochila na próxima morte (sem bênçãos: ', `${pct(none.items.container)}).`),
        el('p', { class: 'bless-line', name: 'bless-equip' }, '- Há ', num(pct(now.items.equipment)), ' de chance de perder cada item equipado (sem bênçãos: ', `${pct(none.items.equipment)}).`),
        el('p', { class: 'bless-line note' }, `- Todas as bênçãos acabam na morte. Compre na Loja do lobby.${twist?.has ? ` ${twist.name} só protege em morte PvP: sem efeito aqui.` : ''}`)),
    ];
  return [el('div', { class: 'bless-window' }, ...body, el('hr', { class: 'bless-sep' }), el('div', { class: 'bless-buttons' }, toggle))];
}
