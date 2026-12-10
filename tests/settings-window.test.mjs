// M21.1: Ajustes is a window of its own; the Loja keeps only Comprar and Vender.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, inputsNamed } from './fake-dom.mjs';
import { createCharacter } from '../src/engine/engine.js';
import { WINDOWS, DEFAULT_LAYOUT, isOpen, toggleWindow, windowAllowed, normalizeLayout } from '../src/data/layout.js';
import { settingsView } from '../src/ui/settings-view.js';
import { shopView } from '../src/ui/shop-view.js';

installFakeDom();
const make = () => createCharacter({ name: 'Teste', vocation: 'sorcerer', seed: 3, level: 20, characterId: 'c1', accountId: 'a1' });
const sprite = () => document.createElement('canvas');
const SETTING_INPUTS = ['potionHp', 'potionMana', 'autoSell', 'autoEquip'];

test('layout: the settings window exists, starts closed and opens/closes from the menu', () => {
  assert.deepEqual(WINDOWS.settings, { name: 'Ajustes', fit: true, needs: 'play.automation' });
  for (const sc of ['lobby', 'hunt']) {
    assert.ok(!isOpen(DEFAULT_LAYOUT[sc], 'settings'), `closed by default in ${sc}`);
    const opened = toggleWindow(DEFAULT_LAYOUT[sc], 'settings');
    assert.ok(isOpen(opened, 'settings'));
    assert.ok(!isOpen(toggleWindow(opened, 'settings'), 'settings'));
    assert.ok(windowAllowed('settings', sc, () => true, true), `allowed in ${sc}`);
  }
  // an old layout (saved before M21.1) does not get the window open
  assert.ok(!isOpen(normalizeLayout({ lobby: DEFAULT_LAYOUT.lobby }).lobby, 'settings'));
});

test('layout: an account without play.automation does not see Ajustes', () => {
  assert.equal(windowAllowed('settings', 'lobby', (c) => c !== 'play.automation', true), false);
  assert.equal(windowAllowed('settings', 'hunt', (c) => c !== 'play.automation', true), false);
});

test('UI smoke: the Loja has no automation input; Ajustes has them and they call setSetting', () => {
  const state = make();
  const sent = [];
  const act = (type, args) => { sent.push([type, args]); return Promise.resolve({ ok: true }); };
  const shop = shopView({ state, act, cmd: act, sprite, fact: () => ({}), statText: () => '', itemName: (id) => id, redraw: () => {} });
  for (const k of SETTING_INPUTS) assert.equal(inputsNamed(shop, k).length, 0, `no ${k} in the shop`);
  const win = settingsView({ state, act });
  for (const k of SETTING_INPUTS) assert.equal(inputsNamed(win, k).length, 1, `${k} in Ajustes`);
  const hp = inputsNamed(win, 'potionHp')[0];
  assert.equal(String(hp.value), '50');
  hp.value = '35';
  hp.dispatch('change');
  assert.deepEqual(sent.at(-1), ['setSetting', { key: 'potionHp', value: 0.35 }]);
  const mana = inputsNamed(win, 'potionMana')[0];
  mana.value = '20';
  mana.dispatch('change');
  assert.deepEqual(sent.at(-1), ['setSetting', { key: 'potionMana', value: 0.2 }]);
  assert.equal(inputsNamed(shop, 'refill-health_potion').length, 0, 'no refill list in the shop');
  assert.equal(inputsNamed(win, 'refill-health_potion').length, 1, 'refill list in Ajustes (M21.2)');
  const sell = inputsNamed(win, 'autoSell')[0];
  assert.equal(sell.checked, true);
  sell.checked = false;
  sell.dispatch('change');
  assert.deepEqual(sent.at(-1), ['setSetting', { key: 'autoSell', value: false }]);
});
