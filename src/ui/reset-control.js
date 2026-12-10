// ⟲ in the title of Hunt Analyser and Loot da sessão (M23.5), with a short
// inline confirmation ("Zerar contadores?" Sim / Não), no modal window.
//   resetControl({ scope, act }) -> node (keeps its own state)
import { el } from './dom.js';

export function resetControl({ scope, act }) {
  const box = el('span', { class: 'reset-ctl', name: `reset-${scope}` });
  const idle = () => { box.classList.remove('asking'); box.replaceChildren(el('button', { type: 'button', class: 'win-btn win-reset', name: 'reset-ask', title: 'Resetar (zera os contadores da sessão)', onclick: (e) => { e.stopPropagation(); ask(); } }, '⟲')); };
  const ask = () => { box.classList.add('asking'); box.replaceChildren(
    el('small', {}, 'Zerar contadores?'),
    el('button', { type: 'button', class: 'win-btn', name: 'reset-yes', onclick: (e) => { e.stopPropagation(); act('resetSession', { scope }); idle(); } }, 'Sim'),
    el('button', { type: 'button', class: 'win-btn', name: 'reset-no', onclick: (e) => { e.stopPropagation(); idle(); } }, 'Não')); };
  box.addEventListener('pointerdown', (e) => e.stopPropagation()); // not a window drag
  idle();
  return box;
}
