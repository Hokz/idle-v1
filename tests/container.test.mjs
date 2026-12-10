// M21.3: containers in the style of the Tibia client (Mochila, Loot da sessão, Loja).
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, findAll } from './fake-dom.mjs';
import { containerColumns, containerGrid, cellCount, CELL, GAP } from '../src/ui/container-view.js';
import { shopView } from '../src/ui/shop-view.js';
import { createCharacter } from '../src/engine/engine.js';
import { ITEMS } from '../src/data/items.js';

installFakeDom();
const sprite = () => document.createElement('canvas');
const cells = (g) => findAll(g, (n) => n.className?.split(' ').includes('cslot'));
const counts = (g) => findAll(g, (n) => n.className === 'cnt');

test('columns for widths 176, 352 and 140 (34 px cells, 3 px gap)', () => {
  assert.equal(CELL, 34);
  assert.equal(GAP, 3);
  assert.equal(containerColumns(176), 4);
  assert.equal(containerColumns(352), 9);
  assert.equal(containerColumns(140), 3);
  assert.equal(containerColumns(156), 4, 'a 176 px bar minus frame, padding and a thin scrollbar still fits 4');
  assert.equal(containerColumns(10), 1, 'never 0');
});

test('Mochila with 0, 1 and 40 entries renders and fills its capacity with empty cells', () => {
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].kind !== 'coin');
  for (const n of [0, 1, 40]) {
    const entries = ids.slice(0, n).map((id, i) => ({ id, count: i % 3 === 0 ? 1 : i + 2, tier: i === 5 ? 2 : 0 }));
    const g = containerGrid(entries, { cols: 4, sprite, capacity: 40 });
    assert.equal(cells(g).length, 40, `${n} entries`);
    assert.equal(findAll(g, (n2) => n2.className === 'cslot empty').length, 40 - n);
    assert.equal(g.style.gridTemplateColumns, 'repeat(4, 34px)');
  }
});

test('count 1 shows no number; the count and the tier go in the corners; no label under a slot', () => {
  const g = containerGrid([{ id: 'health_potion', count: 1 }, { id: 'mana_potion', count: 37 }, { id: 'sword', count: 1, tier: 3 }], { cols: 4, sprite });
  const cs = counts(g);
  assert.equal(cs.length, 1);
  assert.equal(cs[0].textContent, '37');
  assert.equal(findAll(g, (n) => n.className === 'ctier')[0].textContent, 'T3');
  assert.equal(findAll(g, (n) => n.tagName === 'SMALL').length, 0, 'no text label');
  assert.match(cells(g)[2].attributes.title, /Sword \(tier 3\)/);
});

test('Loot fills the last row only', () => {
  assert.equal(cellCount(0, 4, { fillRow: true }), 4);
  assert.equal(cellCount(5, 4, { fillRow: true }), 8);
  assert.equal(cellCount(8, 4, { fillRow: true }), 8);
});

test('Loja: Comprar and Vender are grids; a click shows the action row', () => {
  const state = createCharacter({ name: 'T', vocation: 'knight', level: 20, seed: 1 });
  state.gold = 1000;
  state.inventory.push({ id: 'worm_bait', count: 12, tier: 0 });
  const view = {};
  const sent = [];
  const ctx = { state, act: (t, a) => sent.push([t, a]), cmd: () => {}, sprite, fact: () => ({}), statText: () => '', itemName: (id) => ITEMS[id].name, redraw: () => {}, cols: 4, view };
  let nodes = shopView(ctx);
  assert.equal(findAll(nodes, (n) => n.className === 'cgrid').length, 2);
  assert.equal(findAll(nodes, (n) => n.attributes?.name === 'shop-action').length, 0);
  findAll(nodes, (n) => n.attributes?.['data-id'] === 'health_potion')[0].dispatch('click');
  assert.deepEqual(view.sel, { side: 'buy', id: 'health_potion', tier: 0 });
  nodes = shopView(ctx);
  findAll(nodes, (n) => n.attributes?.name === 'buy-10')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['buy', { id: 'health_potion', count: 10 }]);
  findAll(nodes, (n) => n.attributes?.name === 'buy-all')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['buy', { id: 'health_potion', count: 20 }], '1000 gold / 50');
  view.sel = { side: 'sell', id: 'worm_bait', tier: 0 };
  nodes = shopView(ctx);
  findAll(nodes, (n) => n.attributes?.name === 'sell-all')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['sell', { id: 'worm_bait', count: Infinity, tier: 0 }]);
});
