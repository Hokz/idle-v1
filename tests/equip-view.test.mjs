// M21.4: the equipment panel in the Tibia arrangement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, findAll } from './fake-dom.mjs';
import { equipView, EQUIP_GRID, ammoOf } from '../src/ui/equip-view.js';
import { createCharacter } from '../src/engine/engine.js';
import { ITEMS, SLOTS } from '../src/data/items.js';

installFakeDom();
const sprites = [];
const sprite = (key) => { const c = document.createElement('canvas'); c.dataset.key = key; sprites.push(key); return c; };
const char = (voc = 'knight') => createCharacter({ name: 'T', vocation: voc, level: 30, seed: 1 });
const cellOf = (nodes, slot) => findAll(nodes, (n) => n.attributes?.['data-slot'] === slot)[0];
const draw = (state, extra = {}) => equipView({ state, sprite, selected: null, onSlot: () => {}, onBackpack: () => {}, act: () => {}, inHunt: false, ...extra });

test('3 x 4 grid in the Tibia order', () => {
  assert.deepEqual(EQUIP_GRID.map((r) => r[0]), ['amulet', 'weapon', 'ring', 'soul']);
  assert.deepEqual(EQUIP_GRID.map((r) => r[1]), ['head', 'armor', 'legs', 'boots']);
  assert.deepEqual(EQUIP_GRID.map((r) => r[2]), ['backpack', 'shield', 'ammo', 'cap']);
});

test('empty equipment: silhouettes, never text under a slot; Soul and Cap show a dash', () => {
  const s = char();
  for (const k of SLOTS) s.equipment[k] = null;
  const nodes = draw(s);
  for (const slot of SLOTS) {
    const c = cellOf(nodes, slot);
    assert.ok(c.className.includes('empty'), slot);
    assert.equal(findAll(c, (n) => n.tagName === 'IMG' && n.className.includes('silhouette')).length, 1, `${slot} silhouette`);
    assert.equal(c.textContent, '', `${slot} has no text`);
  }
  assert.match(cellOf(nodes, 'soul').textContent, /—/);
  assert.match(cellOf(nodes, 'cap').textContent, /—/);
});

test('complete equipment: every slot draws its item', () => {
  const s = char();
  const pick = (slot) => Object.values(ITEMS).find((it) => it.kind === 'equipment' && it.slot === slot && (!it.vocations || it.vocations.includes('knight')) && !it.twoHanded)?.id;
  for (const k of SLOTS) s.equipment[k] = pick(k);
  sprites.length = 0;
  const nodes = draw(s);
  for (const slot of SLOTS) assert.ok(!cellOf(nodes, slot).className.includes('empty'), slot);
  for (const slot of SLOTS) assert.ok(sprites.includes(ITEMS[s.equipment[slot]].assetKey), slot);
  assert.equal(ammoOf(s), null, 'a knight has no ammunition');
  assert.ok(cellOf(nodes, 'ammo').className.includes('empty'));
});

test('with a bow the ammunition slot shows the arrow, faded and not clickable', () => {
  const s = char('paladin');
  s.equipment.weapon = 'bow';
  s.equipment.shield = null;
  sprites.length = 0;
  const nodes = draw(s);
  assert.equal(ammoOf(s), 'arrow');
  const ammo = cellOf(nodes, 'ammo');
  assert.equal(ammo.attributes.title, 'Munição fornecida pela arma (Arrow)');
  assert.ok(ammo.className.includes('ammo'));
  assert.equal(ammo.tagName, 'DIV', 'not a button');
  assert.ok(sprites.includes('item.arrow'));
});

test('clicking a slot with an item selects it and shows "Tirar"', () => {
  const s = char();
  let picked = null;
  const sent = [];
  let nodes = draw(s, { onSlot: (slot) => { picked = slot; }, act: (t, a) => sent.push([t, a]) });
  cellOf(nodes, 'weapon').dispatch('click');
  assert.equal(picked, 'weapon');
  nodes = draw(s, { selected: 'weapon', onSlot: (slot) => { picked = slot; }, act: (t, a) => sent.push([t, a]) });
  assert.ok(cellOf(nodes, 'weapon').className.includes('on'));
  const tirar = findAll(nodes, (n) => n.attributes?.name === 'unequip')[0];
  assert.equal(tirar.textContent, 'Tirar');
  tirar.dispatch('click');
  assert.deepEqual(sent.at(-1), ['unequip', { slot: 'weapon' }]);
});

test('combat buttons: the stances change the fight mode (M23.1), Stop leaves the hunt; follow and PvP say "Em breve"', () => {
  const sent = [];
  const nodes = draw(char(), { inHunt: true, act: (t, a) => sent.push(a ? [t, a] : t) });
  for (const name of ['follow', 'pvp']) {
    const b = findAll(nodes, (n) => n.attributes?.name === name)[0];
    assert.ok(b.disabled, name);
    assert.equal(b.attributes.title, 'Em breve');
  }
  const bal = findAll(nodes, (n) => n.attributes?.name === 'stance-balanced')[0];
  assert.ok(bal.className.includes('on'), 'balanced is the default');
  for (const [name, mode] of [['stance-offense', 'offensive'], ['stance-balanced', 'balanced'], ['stance-defense', 'defensive']]) {
    const b = findAll(nodes, (n) => n.attributes?.name === name)[0];
    assert.ok(!b.disabled, name);
    b.dispatch('click');
    assert.deepEqual(sent.at(-1), ['setFightMode', { mode }]);
  }
  findAll(nodes, (n) => n.attributes?.name === 'stop')[0].dispatch('click');
  assert.equal(sent.at(-1), 'leaveHunt');
});
