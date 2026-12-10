// Bosstiary tab of the Cyclopedia (C8), read only, like the client's: boss points
// and the equipment loot bonus on top, one row per boss with its category, kills,
// the bar to the next stage and the three stages with the points each one gives.
//
//   bosstiaryTabView(ctx) -> nodes
//   ctx: { data: snap.bosstiary, sprite(key, scale) }
import { el, fmt } from './dom.js';
import { CATEGORY_NAMES } from '../data/bosstiary.js';

function stages(b) {
  return el('span', { class: 'bss-stages' }, b.stages.map((k, i) => el('span', { class: `bss-stage${b.stage > i ? ' on' : ''}`, title: `${fmt(k)} kills` },
    el('i', {}), el('small', {}, `${b.stagePoints[i]} pts`))));
}

function progress(b) {
  const goal = b.next ?? b.stages[2];
  const pct = Math.min(100, (b.kills / goal) * 100);
  return el('div', { class: 'bst-progress' }, el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct}%` })),
    el('small', {}, b.next ? `${fmt(b.kills)} / ${fmt(b.next)}` : `${fmt(b.kills)} · completo`));
}

export function bosstiaryTabView({ data, sprite }) {
  const top = el('div', { class: 'bst-top' }, el('b', { name: 'boss-points' }, `Boss points: ${fmt(data.points)}`),
    el('b', { name: 'boss-loot-bonus' }, `Bônus de loot de equipamento: +${data.lootBonus}%`),
    el('small', {}, `Matar bosses abre 3 estágios por boss e dá boss points. O bônus vale para todos os chefes (+25% no boss com os 3 estágios). Boss do dia: kill conta ${data.boostedKillBonus}x e loot +${data.boostedLootBonus}%.`));
  const rows = data.bosses.map((b) => el('div', { class: `bss-row${b.boosted ? ' boosted' : ''}`, 'data-boss': b.id },
    sprite(b.assetKey, 1.5),
    el('div', { class: 'bss-name' }, el('b', {}, b.name),
      el('small', {}, el('span', { class: `bss-cat ${b.category}` }, CATEGORY_NAMES[b.category]), b.boosted ? el('span', { class: 'tag boosted' }, '★ boss do dia') : null)),
    progress(b), stages(b)));
  return [top, el('div', { class: 'bss-list' }, rows)];
}
