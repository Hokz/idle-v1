// Containers in the style of the Tibia client (M21.3): Mochila, Loot da sessão
// and Loja draw their items in one grid of fixed columns. Each cell is 34x34
// (a 32x32 sprite, i.e. the 16x16 art at 2x, inside a 1 px sunken edge) with 3 px
// between cells; empty cells fill the capacity. The count sits in the bottom
// right corner (hidden when 1), the forge tier in the top left. No text under a
// slot: name, tier and value are in the tooltip. Colors: CSS variables of
// game.css (--slot-bg, --slot-edge-dark, --slot-edge-light). No client art.
import { el, fmt } from './dom.js';
import { ITEMS } from '../data/items.js';

export const CELL = 34;
export const GAP = 3;

// Columns that fit in `width` px of usable width (at least 1).
export const containerColumns = (width) => Math.max(1, Math.floor((Math.max(0, width) + GAP) / (CELL + GAP)));

// How many cells to draw: the capacity (Mochila), or the entries rounded up to
// a full last row (Loot), at least one row.
export function cellCount(entries, cols, { capacity = null, fillRow = false } = {}) {
  const n = entries;
  if (capacity !== null) return Math.max(capacity, n);
  if (fillRow) return Math.max(cols, Math.ceil(n / cols) * cols);
  return n;
}

// "Sword (tier 2) · vale 300 gold"
export function slotTooltip(id, { tier = 0, count = 1, value } = {}) {
  const it = ITEMS[id];
  if (!it) return '';
  const v = value ?? it.value;
  return [`${count > 1 ? `${count}x ` : ''}${it.name}${tier > 0 ? ` (tier ${tier})` : ''}`, v ? `vale ${fmt(v)} gold${count > 1 ? ' cada' : ''}` : null].filter(Boolean).join(' · ');
}

// One cell. entry: { id, count, tier, value? } or null (empty cell).
// oncontext(entry): right click on the item (M23.3: Loot da sessão -> loot list).
export function containerCell(entry, { sprite, selected = false, onclick = null, title = null, oncontext = null } = {}) {
  if (!entry) return el('div', { class: 'cslot empty' });
  const it = ITEMS[entry.id];
  const cell = el('button', { type: 'button', class: `cslot${selected ? ' on' : ''}`, title: title ?? slotTooltip(entry.id, entry), 'data-id': entry.id, 'data-tier': (entry.tier ?? 0) > 0 ? entry.tier : null, onclick, oncontextmenu: oncontext ? (ev) => { ev.preventDefault(); oncontext(entry); } : null });
  if (it) cell.append(Object.assign(sprite(it.assetKey, 2), { className: 'sprite item' }));
  if ((entry.tier ?? 0) > 0) cell.append(el('span', { class: 'ctier' }, `T${entry.tier}`));
  if ((entry.count ?? 1) > 1) cell.append(el('span', { class: 'cnt' }, entry.count >= 10000 ? `${Math.floor(entry.count / 1000)}k` : String(entry.count)));
  return cell;
}

// The grid. entries: [{ id, count, tier }]; isSelected(e), onpick(e), title(e) optional.
export function containerGrid(entries, { cols, sprite, capacity = null, fillRow = false, isSelected = () => false, onpick = null, title = null, oncontext = null }) {
  const total = cellCount(entries.length, cols, { capacity, fillRow });
  const cells = [];
  for (let i = 0; i < total; i++) {
    const e = entries[i] ?? null;
    cells.push(containerCell(e, { sprite, selected: Boolean(e && isSelected(e)), onclick: e && onpick ? () => onpick(e) : null, title: e && title ? title(e) : null, oncontext: e ? oncontext : null }));
  }
  const grid = el('div', { class: 'cgrid', 'data-cols': cols }, cells);
  grid.style.gridTemplateColumns = `repeat(${cols}, ${CELL}px)`;
  return grid;
}
