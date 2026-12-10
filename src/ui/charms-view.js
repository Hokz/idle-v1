// Charms tab of the Cyclopedia (C4/C5), like the client's: both balances on top,
// the major and minor charms on the left, the chosen one on the right with its creature.
//
//   charmsTabView(ctx) -> nodes
//   ctx: { data: snap.charms, names: { [monsterId]: name }, act(type, args), view, redraw() }
//   view: kept by the caller between draws: { id } (the chosen charm)
import { el, fmt } from './dom.js';
import { ELEMENT_NAMES } from '../data/spells.js';

const KIND_NAMES = { offensive: 'Ofensivo', defensive: 'Defensivo', passive: 'Passivo' };
const elName = (e) => (e === 'neutral' ? 'neutro' : ELEMENT_NAMES[e] ?? e);

function stageMarks(stage) {
  return el('span', { class: 'bst-stages', title: `estágio ${stage}/3` }, [1, 2, 3].map((n) => el('i', { class: stage >= n ? 'on' : '' })));
}

const COIN = { major: 'charm points', minor: 'echoes' };
function buyButton(c, data, act) {
  if (c.next === null) return el('small', {}, 'estágio máximo');
  const have = c.tier === 'minor' ? data.echoes : data.charmPoints;
  return el('button', { type: 'button', class: 'charm-buy', disabled: have < c.next ? '' : null, 'data-charm': c.id,
    onclick: () => act('charmUpgrade', { id: c.id }) }, `${c.stage ? 'Evoluir' : 'Desbloquear'} · ${fmt(c.next)}`);
}

function detail(c, { data, names, act, view, redraw }) {
  const rows = [
    el('div', { class: 'bst-head' }, el('div', {}, el('b', {}, c.name), el('small', {}, `${KIND_NAMES[c.kind]}${c.element ? ` · ${elName(c.element)}` : ''}`), stageMarks(c.stage))),
    el('p', {}, c.description),
    el('small', {}, `Valor por estágio: ${c.chance.map((x) => `${x}%`).join(' / ')} · custo ${c.cost.map(fmt).join(' / ')} ${COIN[c.tier]}`),
    buyButton(c, data, act),
  ];
  if (!c.stage) return el('div', { class: 'bst-detail' }, ...rows);
  rows.push(el('h4', {}, 'Criatura'));
  if (c.monsterId) {
    rows.push(el('p', {}, `Em ${names[c.monsterId] ?? c.monsterId}.`),
      el('button', { type: 'button', class: 'charm-remove', onclick: () => act('charmRemove', { monsterId: c.monsterId, tier: c.tier }) }, `Remover · ${fmt(data.removeFee)} gold`));
    return el('div', { class: 'bst-detail' }, ...rows);
  }
  const minor = c.tier === 'minor';
  const pool = minor ? data.stage2 : data.completed;
  const free = pool.filter((m) => !(minor ? data.minor : data.assigned)[m]);
  if (!free.length) {
    rows.push(el('p', { class: 'note' }, pool.length ? `Todas as criaturas que aceitam já têm um ${minor ? 'minor ' : ''}charm.`
      : minor ? 'Chegue ao estágio 2 do Bestiary de uma criatura para atribuir um minor charm.' : 'Complete o Bestiary de uma criatura para atribuir um charm.'));
    return el('div', { class: 'bst-detail' }, ...rows);
  }
  if (!free.includes(view.monsterId)) view.monsterId = free[0];
  rows.push(el('select', { class: 'charm-creature', onchange: (e) => { view.monsterId = e.target.value; redraw(); } },
    free.map((m) => el('option', { value: m, selected: m === view.monsterId ? '' : null }, names[m] ?? m))),
  el('button', { type: 'button', class: 'charm-assign', onclick: () => act('charmAssign', { monsterId: view.monsterId, id: c.id }) }, 'Atribuir'));
  return el('div', { class: 'bst-detail' }, ...rows);
}

export function charmsTabView(ctx) {
  const { data, view, redraw, names } = ctx;
  const all = [...data.majors, ...data.minors];
  if (!all.some((c) => c.id === view.id)) view.id = all[0]?.id;
  const top = el('div', { class: 'bst-top' }, el('b', {}, `Charm points: ${fmt(data.charmPoints)}`), el('b', {}, `Minor Charm Echoes: ${fmt(data.echoes)}`),
    el('small', {}, 'Charm points: ao completar o Bestiary de uma criatura. Echoes: ao comprar estágios de major charms. Cada criatura leva um major (Bestiary completo) e um minor (estágio 2).'));
  const row = (c) => el('button', {
    type: 'button', class: `bst-row charm-row${c.id === view.id ? ' on' : ''}${c.stage ? '' : ' locked'}`, 'data-charm': c.id,
    onclick: () => { view.id = c.id; redraw(); },
  }, el('b', {}, c.name), stageMarks(c.stage),
  el('small', {}, c.stage ? `${c.chance[c.stage - 1]}%${c.monsterId ? ` · ${names[c.monsterId] ?? c.monsterId}` : ''}` : `${fmt(c.cost[0])} ${COIN[c.tier]}`));
  const list = el('div', { class: 'bst-list' }, el('h4', {}, 'Major charms'), data.majors.map(row), el('h4', {}, 'Minor charms'), data.minors.map(row));
  const chosen = all.find((c) => c.id === view.id);
  return [top, el('div', { class: 'bst-body' }, list, chosen ? detail(chosen, ctx) : el('div'))];
}
