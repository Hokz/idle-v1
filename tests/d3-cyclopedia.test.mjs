import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, findAll } from './fake-dom.mjs';
import { WINDOWS, isCenter } from '../src/data/layout.js';
import { SPELLS } from '../src/data/spells.js';

installFakeDom();
const { cyclopediaView, magicArchiveView, filterSpells, DEFAULT_FILTERS, TAB_ON, TAB_OFF } = await import('../src/ui/cyclopedia-view.js');

const tabsOf = (nodes) => findAll(nodes[0], (n) => n.tagName === 'BUTTON');

test('D3: the Cyclopedia is one big window; Bestiary and Magias leave the menu (their tabs now)', () => {
  assert.ok(isCenter('cyclopedia'));
  assert.equal(WINDOWS.spells.menu, false);
  assert.equal(WINDOWS.bestiary.menu, false);
  assert.notEqual(WINDOWS.forge.menu, false, 'the Forja stays its own window');
});

test('D3: opens with the existing tabs in the client order; switching resizes the buttons (150x34 on, 34x34 off)', () => {
  const view = { tab: 'bestiary' };
  let redraws = 0;
  const draw = () => cyclopediaView({ view, icon: () => null, redraw: () => redraws++, pane: (id) => [`pane ${id}`] });
  let nodes = draw();
  const tabs = tabsOf(nodes);
  assert.deepEqual(tabs.map((b) => b.dataset.cy ?? b.attributes['data-cy']), ['bestiary', 'charms', 'character', 'bosstiary', 'soulpit', 'magic']); // Charms: C4, Bosstiary: C8, Soulpit: C9
  const size = (b) => b.attributes.style;
  assert.equal(size(tabs[0]), `width:${TAB_ON.w}px;height:${TAB_ON.h}px`);
  assert.equal(size(tabs[5]), `width:${TAB_OFF.w}px;height:${TAB_OFF.h}px`);
  assert.equal(nodes[1].textContent, 'pane bestiary');
  tabs[5].listeners.click[0]();
  assert.equal(view.tab, 'magic');
  assert.equal(redraws, 1);
  nodes = draw();
  const t2 = tabsOf(nodes);
  assert.equal(size(t2[5]), 'width:150px;height:34px');
  assert.equal(size(t2[0]), 'width:34px;height:34px');
  assert.equal(nodes[1].textContent, 'pane magic');
  assert.equal(TAB_ON.w + 5 * (TAB_OFF.w + 2) <= 668, true, 'fits in the 668 px bar');
});

test('D3: Arquivo Mágico filters by group, vocation and text', () => {
  const all = Object.entries(SPELLS).map(([id, sp]) => ({ id, ...sp }));
  const me = { vocation: 'sorcerer', level: 300 };
  const f = (o) => filterSpells(all, { ...DEFAULT_FILTERS, ...o }, me);
  assert.ok(f({}).every((sp) => sp.vocations.includes('sorcerer')), 'default: my vocation');
  assert.ok(f({ vocation: 'all' }).length === all.length);
  assert.ok(f({ vocation: 'all', group: 'healing' }).every((sp) => sp.group === 'healing'));
  assert.equal(f({ vocation: 'all', group: 'support' }).length, 0);
  assert.deepEqual(f({ vocation: 'all', text: 'exevo flam hur' }).map((sp) => sp.id), ['fire_wave']);
  assert.ok(f({ vocation: 'knight' }).every((sp) => sp.vocations.includes('knight')));
  const low = filterSpells(all, { ...DEFAULT_FILTERS, level: 'mine' }, { vocation: 'sorcerer', level: 20 });
  assert.ok(filterSpells(all, { ...DEFAULT_FILTERS, learnt: 'not' }, { vocation: 'sorcerer', level: 20 }).every((sp) => sp.level > 20));
  assert.equal(f({ vocation: 'all', kind: 'rune' }).length, 0, 'no runes yet (BACKLOG)');
  assert.ok(low.every((sp) => sp.level <= 20));
  const names = f({ sort: 'name' }).map((sp) => sp.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});

test('D3: Arquivo Mágico shows the selected spell in detail, with Combat Stats and the button to the bar', () => {
  const view = { filters: { ...DEFAULT_FILTERS, vocation: 'all' } };
  const acts = [];
  const ctx = { view, me: { vocation: 'sorcerer', level: 30 }, mine: [{ id: 'fire_wave', min: 10, max: 20, problem: null }], slots: Array(12).fill(null), keys: Array.from({ length: 12 }, (_, i) => `F${i + 1}`),
    icon: (id) => `icon:${id}`, act: (...a) => acts.push(a), openHotkeys: () => {}, redraw: () => {} };
  view.sel = 'fire_wave';
  const [root] = magicArchiveView(ctx);
  const detail = findAll(root, (n) => n.className === 'ma-detail')[0];
  assert.match(detail.textContent, /Fire Wave/);
  assert.match(detail.textContent, /exevo flam hur/);
  assert.match(detail.textContent, /Combat Stats/);
  assert.match(detail.textContent, /Level 18/);
  assert.match(detail.textContent, /Descrição/);
  const items = findAll(root, (n) => n.tagName === 'LI');
  assert.equal(items.length, Object.keys(SPELLS).length);
  const btn = findAll(detail, (n) => n.tagName === 'BUTTON' && n.attributes.name === 'ma-assign')[0];
  assert.match(btn.textContent, /Atribuir magia à barra de ação/);
  btn.listeners.click[0]();
  assert.deepEqual(acts[0], ['hotkeySet', { slot: 0, ref: { kind: 'spell', id: 'fire_wave' } }]);
  // clicking another spell in the list selects it
  const other = items.find((li) => li.attributes['data-spell'] === 'ice_wave');
  other.listeners.click[0]();
  assert.equal(view.sel, 'ice_wave');
});
