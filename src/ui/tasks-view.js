// Task Board window (C7): tabs Bounty, Semanais and Talismã.
//
//   taskBoardView(ctx) -> nodes
//   ctx: { data: snap.tasks, act(type, args), view: { tab }, redraw() }
import { el, fmt } from './dom.js';

const TABS = { bounty: 'Bounty', weekly: 'Semanais', talisman: 'Talismã' };
const TIER_NAMES = { normal: '', silver: ' · Silver (2x)', gold: ' · Gold (4x)' };
const bar = (n, total) => el('div', { class: 'bst-progress' }, el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${Math.min(100, (n / total) * 100)}%` })),
  el('small', {}, `${fmt(n)} / ${fmt(total)}`));

function bounty({ data, act }) {
  const b = data.bounty;
  if (!b) {
    return [el('p', { class: 'note' }, 'Escolha a dificuldade. A criatura, as kills e o tier (silver 2x, gold 4x) são sorteados.'),
      el('div', { class: 'task-diffs' }, data.difficulties.map((d) => el('button', { type: 'button', class: 'task-take', 'data-diff': d.id, disabled: d.creatures ? null : '',
        onclick: () => act('bountyTake', { difficulty: d.id }) }, el('b', {}, d.name), el('small', {}, `${d.kills[0]}-${d.kills[1]} kills · ${d.points} pontos${d.creatures ? '' : ' · sem criatura'}`))))];
  }
  return [el('div', { class: 'task-card' }, el('b', {}, `${b.name}${TIER_NAMES[b.tier]}`), el('small', {}, `${b.difficulty} · recompensa ${b.points} bounty points e 1 reroll token`), bar(b.killed, b.need),
    el('button', { type: 'button', class: 'task-reroll', disabled: data.tokens || data.points >= data.rerollPoints ? null : '', onclick: () => act('bountyReroll') },
      data.tokens ? 'Trocar (1 reroll token)' : `Trocar (${data.rerollPoints} bounty points)`))];
}

function weekly({ data, act }) {
  const w = data.weekly;
  return [el('h4', {}, `Kill (${w.kill.filter((k) => k.done).length}/${w.kill.length})`),
    ...w.kill.map((k) => el('div', { class: `task-card${k.done ? ' done' : ''}` }, el('b', {}, k.name), el('small', {}, `${k.difficulty} · ${fmt(k.xp)} XP`), bar(k.killed, k.need))),
    el('h4', {}, `Entrega no lobby (${w.delivery.filter((d) => d.done).length}/${w.delivery.length})`),
    ...w.delivery.map((d) => el('div', { class: `task-card${d.done ? ' done' : ''}` }, el('b', {}, `${d.need}x ${d.name}`), el('small', {}, `${fmt(d.xp)} XP`),
      d.done ? el('small', {}, 'entregue') : el('button', { type: 'button', class: 'task-deliver', disabled: d.have >= d.need ? null : '', onclick: () => act('deliverTask', { i: d.i }) }, `Entregar (${d.have}/${d.need})`)))];
}

function talisman({ data, act }) {
  const t = data.talisman;
  return [el('p', { class: 'note' }, t.worn ? 'Bounty Talisman no slot extra: as melhorias valem contra a criatura da bounty task.' : 'Equipe o Bounty Talisman (Loja, 5.000 gold) no slot extra para as melhorias valerem.'),
    ...t.upgrades.map((u) => el('div', { class: 'task-card' }, el('b', {}, `${u.name}: ${u.percent}%`), el('small', {}, `máximo ${u.max}%`), bar(u.step, u.steps),
      u.cost === null ? el('small', {}, 'no máximo') : el('button', { type: 'button', class: 'talisman-up', 'data-kind': u.kind, disabled: data.points >= u.cost ? null : '',
        onclick: () => act('talismanUpgrade', { kind: u.kind }) }, `Melhorar · ${u.cost} pontos`)))];
}

export function taskBoardView(ctx) {
  const { data, view, redraw } = ctx;
  if (!TABS[view.tab]) view.tab = 'bounty';
  const tabs = el('nav', { class: 'task-tabs' }, Object.entries(TABS).map(([id, name]) => el('button', { type: 'button', class: id === view.tab ? 'on' : '', 'data-tab': id,
    onclick: () => { view.tab = id; redraw(); } }, name)));
  const top = el('div', { class: 'bst-top' }, el('b', {}, `Bounty points: ${fmt(data.points)}`), el('b', {}, `Reroll tokens: ${fmt(data.tokens)}`));
  const pane = view.tab === 'weekly' ? weekly(ctx) : view.tab === 'talisman' ? talisman(ctx) : bounty(ctx);
  return [top, tabs, el('div', { class: 'task-pane' }, ...pane)];
}
