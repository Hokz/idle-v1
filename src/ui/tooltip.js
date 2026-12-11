// Item tooltip (M23.4): the information balloon of the Tibia client when the
// mouse rests on an item (bag, session loot, shop, Vender tudo, equipment,
// hotkeys, loot list...). One component for the whole game:
//
//   describeItem(id, tier, state?) -> { title, lines: [text], marks: [text] }   (pure, tested)
//   installTooltips(root, { stateOf })  one delegated listener on `root`: any
//       element with data-id = an item id (data-tier = forge tier) gets it.
//
// Mouse: shows after TIP_DELAY_MS still, follows the mouse, goes when it leaves;
// placed on the side with room, never over the item. Touch: long press
// (TIP_HOLD_MS) opens it with the buttons "Não pegar este item" and "Nunca
// vender"; a tap anywhere else closes it. Desktop: Alt+click on an item opens
// the same balloon with the buttons.
import { el, fmt } from './dom.js';
import { ITEMS, SLOT_NAMES } from '../data/items.js';
import { WEAPONS, AMMO, weaponOf } from '../data/weapons.js';
import { VOCATIONS } from '../data/vocations.js';
import { ELEMENT_NAMES } from '../data/spells.js';
import { FOODS } from '../data/food.js';
import { canBlacklist, isBlacklisted } from '../data/loot-list.js';

export const TIP_DELAY_MS = 300;
export const TIP_HOLD_MS = 500;
const GAP = 14; // px between the mouse and the box

const KIND_NAMES = { loot: 'Loot de criatura', potion: 'Poção', food: 'Comida', coin: 'Moeda', rune: 'Runa', ammo: 'Munição' };
const SKILL_NAMES = { sword: 'sword', axe: 'axe', club: 'club', fist: 'fist', distance: 'distance', shielding: 'shielding', magic: 'magic level' };
const signed = (n) => `${n > 0 ? '+' : ''}${n}`;
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function typeLine(it) {
  if (it.kind !== 'equipment') return KIND_NAMES[it.kind] ?? it.kind;
  const w = WEAPONS[it.id];
  const kind = it.slot === 'weapon' && w ? (w.type === 'wand' ? (it.vocations?.includes('druid') ? 'Rod' : 'Wand') : w.type === 'distance' ? 'Distância' : `Arma (${SKILL_NAMES[w.skill ?? 'sword']})`) : SLOT_NAMES[it.slot] ?? it.slot;
  return kind;
}

function combatLines(it) {
  const out = [];
  if (it.slot === 'weapon' && WEAPONS[it.id]) {
    const w = weaponOf(it.id);
    if (w.type === 'wand') out.push(`Dano ${w.min}–${w.max} (${ELEMENT_NAMES[w.element]}) · alcance ${w.range} · +${w.mana} mana por tiro`);
    else if (w.type === 'distance') {
      const raw = WEAPONS[it.id];
      out.push(`Atk ${w.attack}${raw.ammo ? ` (com ${raw.ammo === 'arrow' ? 'flecha' : 'bolt'})` : ''}${w.elementAttack ? ` + ${w.elementAttack} ${ELEMENT_NAMES[w.element]}` : ''} · alcance ${w.range}${w.hitBonus ? ` · acerto ${signed(w.hitBonus)}%` : ''}`);
    } else {
      const parts = [`Atk ${w.attack}${w.elementAttack ? ` + ${w.elementAttack} ${ELEMENT_NAMES[w.element]}` : ''}`];
      if (w.defense) parts.push(`Def ${w.defense}${w.extraDefense ? ` ${signed(w.extraDefense)}` : ''}`);
      out.push(parts.join(' · '));
    }
  } else {
    const parts = [];
    if (it.defense) parts.push(`Def ${it.defense}`);
    if (it.armor) parts.push(`Arm ${it.armor}`);
    if (it.quiverSlots) parts.push(`guarda ${it.quiverSlots * 100} flechas/bolts`); // Q1
    if (it.kind === 'ammo') parts.push(`Atk ${AMMO[it.id]?.attack ?? 0} · para ${it.ammoType === 'arrow' ? 'bow' : 'crossbow'} (fica no quiver)`); // Q1
    if (parts.length) out.push(parts.join(' · '));
  }
  if (it.skills) out.push(Object.entries(it.skills).map(([k, n]) => `${SKILL_NAMES[k] ?? k} ${signed(n)}`).join(', '));
  if (it.protection) out.push(`Proteção ${Object.entries(it.protection).map(([k, n]) => `${ELEMENT_NAMES[k] ?? k} ${signed(n)}%`).join(', ')}`);
  return out;
}

function needLines(it) {
  const parts = [];
  if (it.level) parts.push(`level ${it.level}`);
  if (it.vocations?.length) parts.push(it.vocations.map((v) => VOCATIONS[v]?.name ?? v).join(', '));
  if (it.twoHanded) parts.push('duas mãos');
  return parts.length ? [`Requer ${parts.join(' · ')}`] : [];
}

export function describeItem(id, tier = 0, state = null) {
  const it = ITEMS[id];
  if (!it) return null;
  const lines = [typeLine(it)];
  if (it.kind === 'equipment') lines.push(...combatLines(it), ...needLines(it));
  if (it.kind === 'potion') lines.push(`Recupera ${it.min} a ${it.max} de ${it.restores === 'hp' ? 'vida' : 'mana'}`, ...needLines(it));
  if (it.kind === 'rune') lines.push(`${it.charges} ${it.charges === 1 ? 'carga' : 'cargas'}`, ...needLines(it), ...(it.magicLevel ? [`Requer magic level ${it.magicLevel}`] : [])); // G2
  const f = FOODS[id];
  if (f) lines.push(`+${f.hp} vida, +${f.mana} mana a cada 2 s por ${mmss(f.durationMs)}`);
  if (it.kind === 'coin') lines.push(`Vale ${fmt(it.coinValue)} gold`);
  else lines.push(it.value > 0 && it.sellable !== false ? `Vende ao NPC por ${fmt(it.value)} gold` : 'Não vendável a NPC');
  if (it.weight) lines.push(`Peso ${it.weight.toFixed(2).replace('.', ',')} oz`);
  const marks = [];
  if (state?.settings?.neverSell?.includes(id)) marks.push('Nunca vender');
  if (state && isBlacklisted(state, id)) marks.push('Na lista negra');
  return { title: `${it.name}${tier > 0 ? ` (Tier ${tier})` : ''}`, lines, marks };
}

// Where the box goes: right/below the point, flipped to the side with room.
export function placeTip(x, y, w, h, vw, vh) {
  let left = x + GAP, top = y + GAP;
  if (left + w > vw) left = x - GAP - w;
  if (top + h > vh) top = y - GAP - h;
  return { left: Math.max(2, Math.round(left)), top: Math.max(2, Math.round(top)) };
}

// actions: [{ text, run }] — only on the opened (touch) balloon, which takes taps.
export function tipNode(info, actions = []) {
  return el('div', { class: `tip${actions.length ? ' pinned' : ''}`, role: 'tooltip' },
    el('b', {}, info.title),
    ...info.lines.map((t) => el('div', {}, t)),
    info.marks.length ? el('div', { class: 'tip-marks' }, info.marks.join(' · ')) : null,
    actions.length ? el('div', { class: 'tip-actions' }, actions.map((a) => el('button', { type: 'button', name: a.name, onclick: a.run }, a.text))) : null);
}

// "Não pegar este item" / "Nunca vender" from the balloon (M23.3 / M23.2).
export function tipActions(id, state, act, done) {
  if (!state || !act || !ITEMS[id]) return [];
  const out = [];
  if (canBlacklist(id)) {
    const on = isBlacklisted(state, id);
    out.push({ name: 'tip-loot', text: on ? 'Voltar a pegar' : 'Não pegar este item', run: () => { act('setLootBlacklist', { id, on: !on }); done(); } });
  }
  if (ITEMS[id].kind !== 'coin' && ITEMS[id].value > 0 && ITEMS[id].sellable !== false) {
    const on = (state.settings?.neverSell ?? []).includes(id);
    out.push({ name: 'tip-never', text: on ? 'Pode vender' : 'Nunca vender', run: () => { act('setNeverSell', { id, on: !on }); done(); } });
  }
  return out;
}

export function installTooltips(root, { stateOf, act = null }) {
  let box = null, timer = 0, target = null, pinned = false, altPin = false, lastXY = [0, 0];
  const itemEl = (n) => {
    const t = n?.closest?.('[data-id]');
    return t && ITEMS[t.dataset.id] ? t : null;
  };
  const hide = () => { clearTimeout(timer); box?.remove(); box = null; pinned = false; };
  const move = (x, y) => {
    lastXY = [x, y];
    if (!box) return;
    const r = box.getBoundingClientRect();
    const p = placeTip(x, y, r.width, r.height, innerWidth, innerHeight);
    box.style.left = `${p.left}px`;
    box.style.top = `${p.top}px`;
  };
  const show = (withActions = false) => {
    if (!target?.isConnected) return;
    const st = stateOf();
    const info = describeItem(target.dataset.id, Number(target.dataset.tier ?? 0), st);
    if (!info) return;
    box?.remove();
    box = tipNode(info, withActions ? tipActions(target.dataset.id, st, act, () => { hide(); target = null; }) : []);
    document.body.append(box);
    move(...lastXY);
  };
  root.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const t = itemEl(e.target);
    if (t === target && box) return;
    hide();
    target = t;
    if (!t) return;
    if (t.title) { t.dataset.title = t.title; t.removeAttribute('title'); } // the balloon replaces the browser's
    lastXY = [e.clientX, e.clientY];
    timer = setTimeout(show, TIP_DELAY_MS);
  });
  root.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && target && !pinned) move(e.clientX, e.clientY); });
  root.addEventListener('pointerout', (e) => {
    if (e.pointerType === 'touch' || pinned) return;
    if (target && !target.contains(e.relatedTarget)) { hide(); target = null; }
  });
  // touch: long press opens, the next tap anywhere closes
  root.addEventListener('pointerdown', (e) => {
    if (pinned && box?.contains(e.target)) return; // a button of the balloon
    if (pinned) { hide(); target = null; return; }
    if (e.pointerType !== 'touch') {
      const t = e.altKey ? itemEl(e.target) : null;
      hide();
      if (t) { target = t; lastXY = [e.clientX, e.clientY]; show(true); pinned = true; altPin = true; e.preventDefault(); }
      return;
    }
    const t = itemEl(e.target);
    if (!t) return;
    target = t;
    lastXY = [e.clientX, e.clientY];
    clearTimeout(timer);
    timer = setTimeout(() => { show(true); pinned = true; }, TIP_HOLD_MS);
  }, true);
  root.addEventListener('click', (e) => { if (altPin) { altPin = false; e.preventDefault(); e.stopPropagation(); } }, true); // Alt+click only opens the balloon
  root.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !pinned) clearTimeout(timer); });
  root.addEventListener('contextmenu', (e) => { if (pinned && itemEl(e.target)) e.preventDefault(); }); // long press: no menu
  return { hide };
}
