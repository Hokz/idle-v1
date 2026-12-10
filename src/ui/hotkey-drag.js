// Drag and drop of hotkeys (M23.6), with pointer events (mouse and touch):
//   spell or item -> hotkey: assign (replaces what was there)
//   hotkey -> hotkey: swap the two
//   hotkey -> outside the bar and the editor: remove
//   "Nenhum" -> hotkey: remove
// Works in the editor window and straight on the game's hotkey bar: drag from
// the Magias window ([data-spell]) or the Mochila (usable item cells) to a slot.
//
//   dragPayload(node, isUsable)  -> payload | null       (pure, tested)
//   dropTarget(node)             -> { slot } | { zone } | null
//   dropAction(payload, target)  -> { type, args } | null  (pure, tested)
//   installHotkeyDrag(root, { act, isUsable, ghostOf(payload), onSlotClick? })

export const DRAG_START_PX = 6;

// payload: { from: 'slot', slot } | { from: 'source', ref: { kind, id } } | { from: 'none' }
export function dragPayload(node, isUsable) {
  const n = node?.closest ? node : null;
  if (!n) return null;
  const slot = n.closest('[data-hk-slot]');
  if (slot) return slot.dataset.hkEmpty === '1' ? null : { from: 'slot', slot: Number(slot.dataset.hkSlot) };
  if (n.closest('[data-hk-none]')) return { from: 'none' };
  const sp = n.closest('[data-spell]');
  if (sp) return { from: 'source', ref: { kind: 'spell', id: sp.dataset.spell } };
  const it = n.closest('[data-hk-item], .cslot[data-id]');
  const id = it?.dataset.hkItem ?? it?.dataset.id;
  if (id && isUsable(id)) return { from: 'source', ref: { kind: 'item', id } };
  return null;
}

export function dropTarget(node) {
  const n = node?.closest ? node : null;
  if (!n) return null;
  const slot = n.closest('[data-hk-slot]');
  if (slot) return { slot: Number(slot.dataset.hkSlot) };
  if (n.closest('[data-hk-zone]')) return { zone: n.closest('[data-hk-zone]').dataset.hkZone };
  return null;
}

export function dropAction(payload, target) {
  if (!payload) return null;
  if (target && Number.isInteger(target.slot)) {
    if (payload.from === 'slot') return payload.slot === target.slot ? null : { type: 'hotkeySwap', args: { a: payload.slot, b: target.slot } };
    if (payload.from === 'none') return { type: 'hotkeyClear', args: { slot: target.slot } };
    return { type: 'hotkeySet', args: { slot: target.slot, ref: payload.ref } };
  }
  // dropped outside the bar and the editor: a hotkey taken out is removed
  if (!target && payload.from === 'slot') return { type: 'hotkeyClear', args: { slot: payload.slot } };
  return null;
}

export function installHotkeyDrag(root, { act, isUsable, ghostOf }) {
  let press = null; // { payload, x, y, id, ghost, dragging }
  let swallowClick = false;
  const end = () => { press?.ghost?.remove(); press = null; document.documentElement.classList.remove('hk-dragging'); };
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.altKey) return;
    const payload = dragPayload(e.target, isUsable);
    if (!payload) return;
    press = { payload, x: e.clientX, y: e.clientY, id: e.pointerId, ghost: null, dragging: false };
  });
  root.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!press.dragging) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_START_PX) return;
      press.dragging = true;
      press.ghost = ghostOf(press.payload);
      if (press.ghost) { press.ghost.classList.add('hk-ghost'); document.body.append(press.ghost); }
      document.documentElement.classList.add('hk-dragging');
    }
    e.preventDefault();
    if (press.ghost) { press.ghost.style.left = `${e.clientX - 16}px`; press.ghost.style.top = `${e.clientY - 16}px`; }
  });
  root.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (press.dragging) {
      press.ghost?.remove();
      const target = dropTarget(document.elementFromPoint(e.clientX, e.clientY));
      const a = dropAction(press.payload, target);
      if (a) act(a.type, a.args);
      swallowClick = true; // the click that follows a drag is not a use/select
      setTimeout(() => { swallowClick = false; }, 0);
    }
    end();
  });
  root.addEventListener('pointercancel', end);
  root.addEventListener('click', (e) => { if (swallowClick) { swallowClick = false; e.preventDefault(); e.stopPropagation(); } }, true);
}
