// G1: the conditions on the character, as icons under the HP bar (the client's
// status bar). The local pack's picture when it has one (ui.condition_<type>),
// else a square in the element's colour (grey for drunk, paralysed, rooted, feared).
// No animation.
import { el } from './dom.js';
import { resolve, imageUrl } from '../assets/catalog.mjs';
import { ELEMENT_COLORS } from './map-view.js';
import { CONDITION_FLAG_INDEX } from '../data/hud-skin.js';

export const CONDITION_ICON_PX = 14;
const NO_ELEMENT = '#9a9a9a';

// list: view().conditions = [{ type, element, name }]
export function conditionIcons(cat, list) {
  // H4: with the local skin, the client's own status flags (one sheet, hud.icon.condition)
  const flags = typeof document !== 'undefined' && document.documentElement.classList.contains('skin-local');
  return el('div', { class: 'conditions', name: 'conditions' }, ...list.map((c) => {
    if (flags && c.type in CONDITION_FLAG_INDEX) return el('span', { class: 'cond flag', title: c.name, 'data-type': c.type, style: `--cond-i:${CONDITION_FLAG_INDEX[c.type]}` });
    const r = cat ? resolve(cat, `ui.condition_${c.type}`) : { status: 'none' };
    if (r.status === 'ok') return el('img', { class: 'cond', src: imageUrl(cat, r).href, width: CONDITION_ICON_PX, height: CONDITION_ICON_PX, alt: c.name, title: c.name, 'data-type': c.type });
    const sq = el('span', { class: 'cond', title: c.name, 'data-type': c.type });
    sq.style.background = ELEMENT_COLORS[c.element] ?? NO_ELEMENT;
    return sq;
  }));
}
