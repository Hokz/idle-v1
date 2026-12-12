// G1: the conditions on the character, as icons under the HP bar (the client's
// status bar). The local pack's picture when it has one (ui.condition_<type>),
// else a square in the element's colour (grey for drunk, paralysed, rooted, feared).
// No animation.
// K1: the tooltip is the client's (src/data/condition-hud.js, in Portuguese from
// condition-texts.js) with the time left; the time is rewritten on the same nodes
// (conditionTimes), the icons are rebuilt only when the list of types changes.
import { el } from './dom.js';
import { resolve, imageUrl } from '../assets/catalog.mjs';
import { ELEMENT_COLORS } from './map-view.js';
import { CONDITION_FLAG_INDEX } from '../data/hud-skin.js';
import { CONDITION_HUD } from '../data/condition-hud.js';
import { CONDITION_TEXTS } from '../data/condition-texts.js';

export const CONDITION_ICON_PX = 14;
const NO_ELEMENT = '#9a9a9a';

// ms left of a condition as the engine keeps it (src/engine/conditions.js):
// damage { list, interval, left } -> the next turn, then one interval per turn after it;
// other { leftMs }.
export function remainingMs(c) {
  if (Array.isArray(c?.list)) return c.list.length ? Math.max(0, c.left) + (c.list.length - 1) * c.interval : 0;
  return Math.max(0, c?.leftMs ?? 0);
}

// The tooltip of a condition: short title, time left (whole seconds, rounded up), explanation.
export function conditionTitle(type, ms = null) {
  const t = CONDITION_TEXTS[type];
  const short = t?.short ?? type;
  const left = ms == null ? '' : ` (faltam ${Math.ceil(ms / 1000)} s)`;
  return t?.long ? `${short}${left}\n\n${t.long}` : `${short}${left}`;
}

// list: view().conditions = [{ type, element, name }]
export function conditionIcons(cat, list) {
  // H4: with the local skin, the client's own status flags (one sheet, hud.icon.condition)
  const flags = typeof document !== 'undefined' && document.documentElement.classList.contains('skin-local');
  return el('div', { class: 'conditions', name: 'conditions' }, ...list.map((c) => {
    const title = conditionTitle(c.type);
    if (flags && c.type in CONDITION_FLAG_INDEX) return el('span', { class: 'cond flag', title, 'data-type': c.type, style: `--cond-i:${CONDITION_FLAG_INDEX[c.type]}` });
    const r = cat ? resolve(cat, `ui.condition_${c.type}`) : { status: 'none' };
    if (r.status === 'ok') return el('img', { class: 'cond', src: imageUrl(cat, r).href, width: CONDITION_ICON_PX, height: CONDITION_ICON_PX, alt: c.name, title, 'data-type': c.type });
    const sq = el('span', { class: 'cond', title, 'data-type': c.type });
    sq.style.background = ELEMENT_COLORS[c.element] ?? NO_ELEMENT;
    return sq;
  }));
}

// Updates the time in the tooltips of a box made by conditionIcons, from the
// engine's conditions of the same target (state.player.conditions).
export function conditionTimes(box, conditions) {
  for (const node of box.children) {
    const c = conditions.find((x) => x.type === node.getAttribute('data-type'));
    if (!c) continue;
    const title = conditionTitle(c.type, remainingMs(c));
    if (node.getAttribute('title') !== title) node.setAttribute('title', title);
  }
}

// The game conditions that the client shows over a creature (visibleHud).
export const onCreature = (types) => types.filter((t) => CONDITION_HUD[t]?.visibleHud);
