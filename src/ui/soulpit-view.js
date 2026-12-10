// Soulpit window (C9), lobby and hunt: the Soul Cores in the bag and what each one
// opens, the start button (lobby only), the Exalted Core, and during the challenge
// the wave, the time left and the creatures left. Also the Cyclopedia tab.
//
//   soulpitView(ctx) -> nodes
//   ctx: { data: snap.soulpit, sprite(key, scale), act(type, args) }
import { el, fmt } from './dom.js';

const pct = (x) => `${Math.round(x * 1000) / 10}%`;
const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

function running(r) {
  return el('div', { class: 'task-card soulpit-run', name: 'soulpit-run' },
    el('b', {}, `Soulpit de ${r.speciesName}: onda ${r.wave || 1} de ${r.waves}`),
    el('small', {}, `Tempo restante ${clock(r.timeLeftMs)} · ${r.left ? `${r.left} criatura(s) na onda` : r.nextInMs != null ? 'a próxima onda vem aí' : ''}${r.ability ? ` · final com ${r.ability}` : ''}`));
}

export function soulpitView({ data, sprite, act }) {
  const top = el('div', { class: 'bst-top' },
    el('b', { name: 'soulpit-masteries' }, `Animus Mastery: ${data.masteries} de ${data.totalSpecies} · +${pct(data.animus)} de XP contra cada uma`),
    el('b', { name: 'soulpit-runs' }, `Desafios vencidos: ${fmt(data.runs)} (Large Obelisk aos ${fmt(data.largeObeliskRuns)})`),
    el('small', {}, 'Um Soul Core abre 4 ondas da sua criatura em 10 minutos. Quem vence ganha a Animus Mastery dela. Perder (tempo ou morte) também consome o core.'));
  const rows = [top];
  if (data.run) rows.push(running(data.run));
  if (data.last && !data.run) rows.push(el('small', { class: 'note' }, data.last.won ? 'Último desafio: vencido.' : `Último desafio: perdido (${{ death: 'morte', time: 'tempo', left: 'saiu' }[data.last.why] ?? data.last.why}).`));
  if (!data.cores.length) rows.push(el('p', { class: 'note' }, 'Nenhum Soul Core na mochila. Eles caem das criaturas do Bestiary, mais vezes das fiendish.'));
  rows.push(el('div', { class: 'soulpit-cores' }, data.cores.map((c) => el('div', { class: 'task-card soulpit-core', 'data-core': c.id },
    sprite('item.soul_core', 2),
    el('div', {}, el('b', {}, `${c.name}${c.count > 1 ? ` x${c.count}` : ''}`), el('small', {}, `Abre ${c.speciesName} · ${c.difficulty}${c.mastered ? ' · já dominada' : ''}`)),
    el('button', { type: 'button', class: 'soulpit-start', disabled: data.inLobby && !data.run ? null : '', title: data.inLobby ? '' : 'Só no lobby',
      onclick: () => act('soulpitStart', { coreId: c.id }) }, 'Começar'),
    el('button', { type: 'button', class: 'soulpit-exalt', disabled: data.exaltedCores ? null : '', title: `Exalted Cores: ${data.exaltedCores}`,
      onclick: () => act('soulCoreExalt', { coreId: c.id }) }, 'Exalted Core')))));
  return rows;
}
