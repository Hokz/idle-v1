// Prey window (C6), like the client's: three slots side by side. A slot without
// a creature shows its bonus and the list of 9 to choose from, with the new list
// button; an active slot shows the creature, the bonus and the time left.
//
//   preyWindowView(ctx) -> nodes
//   ctx: { data: snap.prey, sprite(key, scale), act(type, args), gold }
import { el, fmt } from './dom.js';
import { MONSTERS } from '../data/monsters.js';

export const clockHM = (ms) => { const m = Math.ceil(ms / 60000); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };
const stars = (v) => el('span', { class: 'prey-stars', title: `${v}/10` }, '★'.repeat(v) + '☆'.repeat(10 - v));
const bonusLine = (x) => el('div', { class: 'prey-bonus' }, el('b', {}, `${x.bonusName} +${x.percent}%`), stars(x.value));

function slotView(x, { data, sprite, act, gold }) {
  const head = el('h4', {}, `Slot ${x.i + 1}`);
  if (x.locked) return el('div', { class: 'prey-slot locked' }, head, el('p', { class: 'note' }, 'Precisa de Premium ou da Store.'));
  if (x.monsterId) {
    const m = MONSTERS[x.monsterId];
    return el('div', { class: 'prey-slot active', 'data-slot': x.i }, head, sprite(m.assetKey, 3), el('b', {}, m.name), bonusLine(x),
      el('small', {}, `Tempo: ${clockHM(x.msLeft)} (corre caçando qualquer criatura)`));
  }
  const price = data.rerollPrice;
  return el('div', { class: 'prey-slot', 'data-slot': x.i }, head, bonusLine(x),
    el('div', { class: 'prey-list' }, x.list.map((id) => el('button', { type: 'button', class: 'prey-pick', 'data-id': id, title: MONSTERS[id].name,
      onclick: () => act('preySelect', { slot: x.i, monsterId: id }) }, sprite(MONSTERS[id].assetKey, 1.5), el('small', {}, MONSTERS[id].name)))),
    el('button', { type: 'button', class: 'prey-reroll', disabled: !x.freeReroll && gold < price ? '' : null, onclick: () => act('preyReroll', { slot: x.i }) },
      x.freeReroll ? 'Nova lista (grátis)' : `Nova lista · ${fmt(price)} gold`));
}

export function preyWindowView(ctx) {
  return [el('p', { class: 'note' }, 'Escolha uma criatura: o bônus vale por 2 horas de caça. Lista nova grátis uma vez por dia em cada slot.'),
    el('div', { class: 'prey-slots' }, ctx.data.slots.map((x) => slotView(x, ctx)))];
}
