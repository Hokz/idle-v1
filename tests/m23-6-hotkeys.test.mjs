// M23.6: editor of hotkeys: commands hotkeySet / hotkeySwap / hotkeyClear,
// drag and drop rules, and the editor window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, hotbarView } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { addItem } from '../src/engine/items.js';
import { dropAction, dragPayload, dropTarget } from '../src/ui/hotkey-drag.js';
import { hotkeyEditorView, editorSources } from '../src/ui/hotkey-editor.js';
import { installFakeDom, findAll } from './fake-dom.mjs';

const sorc = () => createCharacter({ name: 'T', vocation: 'sorcerer', level: 30, seed: 2 });
const run = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });
const ids = (s) => s.hotbar.slots.map((e) => e?.id ?? null);

test('hotkeySet assigns (replacing), hotkeySwap swaps, hotkeyClear removes', () => {
  let s = sorc();
  const before = ids(s);
  let r = run(s, 'hotkeySet', { slot: 11, ref: { kind: 'spell', id: 'buzz' } });
  assert.equal(r.result.ok, true);
  s = r.state;
  assert.equal(s.hotbar.slots[11].id, 'buzz');
  assert.equal(s.hotbar.slots[11].auto, true);
  assert.equal(s.hotbar.custom, true);
  r = run(s, 'hotkeySet', { slot: 11, ref: { kind: 'item', id: 'mana_potion' } });
  assert.deepEqual([r.state.hotbar.slots[11].kind, r.state.hotbar.slots[11].id], ['item', 'mana_potion']);
  s = run(r.state, 'hotkeySwap', { a: 0, b: 11 }).state;
  assert.equal(s.hotbar.slots[0].id, 'mana_potion');
  assert.equal(s.hotbar.slots[11].id, before[0]);
  s = run(s, 'hotkeyClear', { slot: 0 }).state;
  assert.equal(s.hotbar.slots[0], null);
});

test('a spell of another vocation, an unknown item and a bad slot are refused', () => {
  const s = sorc();
  const r = run(s, 'hotkeySet', { slot: 0, ref: { kind: 'spell', id: 'brutal_strike' } });
  assert.equal(r.result.ok, false);
  assert.match(r.result.error, /não pode ir na barra/);
  assert.equal(run(s, 'hotkeySet', { slot: 0, ref: { kind: 'item', id: 'nope' } }).result.ok, false);
  assert.equal(run(s, 'hotkeySet', { slot: 0, ref: { kind: 'item', id: 'worm' } }).result.ok, false, 'not usable');
  assert.equal(run(s, 'hotkeySet', { slot: 12, ref: { kind: 'spell', id: 'buzz' } }).result.ok, false);
  assert.equal(run(s, 'hotkeySwap', { a: 0, b: 0 }).result.ok, false);
  assert.equal(run(s, 'hotkeyClear', { slot: 'x' }).result.ok, false);
});

test('drag and drop: source -> slot assigns, slot -> slot swaps, slot -> outside removes', () => {
  const spell = { from: 'source', ref: { kind: 'spell', id: 'buzz' } };
  assert.deepEqual(dropAction(spell, { slot: 3 }), { type: 'hotkeySet', args: { slot: 3, ref: { kind: 'spell', id: 'buzz' } } });
  assert.deepEqual(dropAction({ from: 'slot', slot: 1 }, { slot: 4 }), { type: 'hotkeySwap', args: { a: 1, b: 4 } });
  assert.equal(dropAction({ from: 'slot', slot: 1 }, { slot: 1 }), null);
  assert.deepEqual(dropAction({ from: 'slot', slot: 2 }, null), { type: 'hotkeyClear', args: { slot: 2 } }, 'dropped outside: removed');
  assert.equal(dropAction({ from: 'slot', slot: 2 }, { zone: 'editor' }), null, 'inside the editor: nothing');
  assert.equal(dropAction(spell, null), null);
  assert.deepEqual(dropAction({ from: 'none' }, { slot: 5 }), { type: 'hotkeyClear', args: { slot: 5 } });
});

test('what can be dragged: hotkeys, spells, usable items of the bag; not empty slots nor loot', () => {
  installFakeDom();
  const node = (attrs, cls = '') => ({ dataset: attrs, className: cls, closest(sel) {
    if (sel === '[data-hk-slot]') return 'hkSlot' in attrs ? this : null;
    if (sel === '[data-hk-none]') return 'hkNone' in attrs ? this : null;
    if (sel === '[data-spell]') return 'spell' in attrs ? this : null;
    if (sel === '[data-hk-item], .cslot[data-id]') return 'hkItem' in attrs || ('id' in attrs && cls === 'cslot') ? this : null;
    if (sel === '[data-hk-zone]') return 'hkZone' in attrs ? this : null;
    return null;
  } });
  const usable = (id) => id === 'mana_potion';
  assert.deepEqual(dragPayload(node({ hkSlot: '3', hkEmpty: '0' }), usable), { from: 'slot', slot: 3 });
  assert.equal(dragPayload(node({ hkSlot: '3', hkEmpty: '1' }), usable), null);
  assert.deepEqual(dragPayload(node({ spell: 'buzz' }), usable), { from: 'source', ref: { kind: 'spell', id: 'buzz' } });
  assert.deepEqual(dragPayload(node({ id: 'mana_potion' }, 'cslot'), usable), { from: 'source', ref: { kind: 'item', id: 'mana_potion' } });
  assert.equal(dragPayload(node({ id: 'worm' }, 'cslot'), usable), null);
  assert.deepEqual(dropTarget(node({ hkSlot: '7' })), { slot: 7 });
  assert.deepEqual(dropTarget(node({ hkZone: 'editor' })), { zone: 'editor' });
  assert.equal(dropTarget(node({})), null);
});

test('editor window: learned spells and bag items as sources; pick a hotkey then a source', () => {
  installFakeDom();
  let s = sorc();
  addItem(s, 'mana_potion', 7);
  const hv = hotbarView(s);
  const src = editorSources(s, hv);
  assert.ok(src.spells.includes('buzz'));
  assert.ok(src.spells.every((id) => id !== 'brutal_strike'));
  assert.deepEqual(src.items, ['mana_potion']);
  const calls = [];
  const view = {};
  let draws = 0;
  const draw = () => hotkeyEditorView({ state: s, hv, act: (t, a) => calls.push([t, a]), sprite: () => installFakeDom().createElement('canvas'), spellIcon: () => '', strategy: () => null, view, redraw: () => draws++ });
  let nodes = draw();
  assert.equal(findAll(nodes, (n) => n.attributes?.['data-hk-slot'] !== undefined).length, 12);
  findAll(nodes, (n) => n.name === 'hk-slot-4')[0].dispatch('click');
  assert.equal(view.sel, 4);
  nodes = draw();
  findAll(nodes, (n) => n.name === 'hk-src-buzz')[0].dispatch('click');
  view.tab = 'items';
  nodes = draw();
  findAll(nodes, (n) => n.name === 'hk-src-mana_potion')[0].dispatch('click');
  view.tab = 'none';
  nodes = draw();
  findAll(nodes, (n) => n.name === 'hk-src-none')[0].dispatch('click');
  assert.deepEqual(calls, [
    ['hotkeySet', { slot: 4, ref: { kind: 'spell', id: 'buzz' } }],
    ['hotkeySet', { slot: 4, ref: { kind: 'item', id: 'mana_potion' } }],
    ['hotkeyClear', { slot: 4 }],
  ]);
  findAll(nodes, (n) => n.name === 'hk-slot-0')[0].dispatch('contextmenu', { preventDefault() {} });
  assert.deepEqual(calls.at(-1), ['hotkeyClear', { slot: 0 }], 'right click: Remover');
});
