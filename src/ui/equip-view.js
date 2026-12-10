// The equipment panel in the classic Tibia arrangement (M21.4): a 3 x 4 grid of
// 34x34 cells (the cells of the containers, M21.3), Soul and Cap boxes under the
// first and third columns, the combat buttons to the right. Empty slots show a
// grey silhouette of their kind (src/ui/slot-silhouettes.js), never text.
//
//   equipView(ctx) -> nodes
//   ctx: { state, sprite(key, scale), selected (slot | null), onSlot(slot), onBackpack(), act, inHunt, below: nodes,
//          details(id, buttons, opts) -> node: the item box of the screen (with the 'Tirar' button) }
import { el } from './dom.js';
import { ITEMS, SLOT_NAMES } from '../data/items.js';
import { containerCell } from './container-view.js';
import { silhouetteUrl } from './slot-silhouettes.js';

// [column 1, column 2, column 3] per row; 'cap' is a box (C7: 'soul' gave its place to the extra slot).
export const EQUIP_GRID = [
  ['amulet', 'head', 'backpack'],
  ['weapon', 'armor', 'shield'],
  ['ring', 'legs', 'ammo'],
  ['extra', 'boots', 'cap'], // C7: the extra slot (Bounty Talisman) where the Soul box was; the game has no soul
];

const SOON = 'Em breve';

// What the quiver worn holds (Q1): its ammunition with the count, for the cell's badge.
export const quiverText = (state) => (state.quiver ?? []).map((e) => `${e.count} ${ITEMS[e.id].name}`).join(', ');

function emptyCell(slot, title) {
  const cell = el('div', { class: 'cslot eslot empty', title, 'data-slot': slot });
  cell.append(el('img', { class: 'silhouette', src: silhouetteUrl(slot), alt: '', width: 32, height: 32, draggable: 'false' }));
  return cell;
}

function slotNode(slot, { state, sprite, selected, onSlot, onBackpack }) {
  if (slot === 'cap') {
    return el('div', { class: 'ebox', title: 'Cap: o jogo ainda não tem esta mecânica', 'data-slot': slot },
      el('small', {}, 'Cap:'), el('b', {}, '—'));
  }
  if (slot === 'backpack') {
    const b = el('button', { type: 'button', class: 'cslot eslot', title: 'Mochila: abrir', 'data-slot': slot, onclick: onBackpack });
    b.append(el('img', { class: 'silhouette lit', src: silhouetteUrl('backpack'), alt: '', width: 32, height: 32, draggable: 'false' }));
    return b;
  }
  const id = state.equipment[slot];
  if (!id) return emptyCell(slot, SLOT_NAMES[slot]);
  const tier = state.equipmentTier?.[slot] ?? 0;
  // the quiver shows how much ammunition it holds (Q1)
  const ammo = slot === 'ammo' ? (state.quiver ?? []).reduce((a, e) => a + e.count, 0) : slot === 'weapon' ? state.weaponCount ?? 1 : 1; // spears stack in the hand (Q3)
  const c = containerCell({ id, count: ammo, tier }, { sprite, selected: selected === slot, onclick: () => onSlot(slot), title: `${SLOT_NAMES[slot]}: ${ITEMS[id].name}${tier ? ` (tier ${tier})` : ''}${slot === 'ammo' ? ` · ${quiverText(state) || 'vazio'} (cabe ${ITEMS[id].quiverSlots * 100})` : ''}` });
  c.className += ' eslot';
  c.setAttribute('data-slot', slot);
  return c;
}

export function equipView(ctx) {
  const { act, inHunt, below = [], state, selected, details = (id, buttons) => el('div', { class: 'details' }, el('b', {}, ITEMS[id].name), el('div', { class: 'row' }, buttons)) } = ctx;
  const id = selected && state.equipment[selected];
  const box = id ? details(id, [el('button', { type: 'button', name: 'unequip', onclick: () => { ctx.onSlot(null); act('unequip', { slot: selected }); } }, 'Tirar')], { compare: false, tier: state.equipmentTier?.[selected] ?? 0 }) : null;
  const grid = el('div', { class: 'egrid' }, EQUIP_GRID.flat().map((slot) => slotNode(slot, ctx)));
  const soon = (label, name) => el('button', { type: 'button', class: 'ebtn', name, disabled: true, title: SOON }, label);
  // fight mode (M23.1): the three stance buttons change it, the current one is lit
  const mode = state.player.fightMode ?? 'balanced';
  const stance = (label, name, value, title) => el('button', { type: 'button', class: `ebtn${mode === value ? ' on' : ''}`, name, title, 'aria-pressed': String(mode === value), onclick: () => act('setFightMode', { mode: value }) }, label);
  const buttons = el('div', { class: 'ebtns' },
    stance('⚔', 'stance-offense', 'offensive', 'Ofensivo: dano cheio, defesa menor enquanto ataca'),
    stance('⚖', 'stance-balanced', 'balanced', 'Balanceado: 75% do dano e da defesa enquanto ataca'),
    stance('🛡', 'stance-defense', 'defensive', 'Defensivo: metade do dano, defesa cheia e mais mitigação'),
    soon('➜', 'follow'), soon('PvP', 'pvp'),
    el('button', { type: 'button', class: 'ebtn stop', name: 'stop', disabled: !inHunt, title: inHunt ? 'Parar a hunt e voltar ao lobby' : 'Só durante a hunt', onclick: () => act('leaveHunt') }, 'Stop'));
  return [el('div', { class: 'epanel' }, grid, buttons), ...below.filter(Boolean), box].filter(Boolean);
}
