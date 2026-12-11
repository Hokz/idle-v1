// M21.2: the refill list (what, which item, how many), its commands and the
// migration from the single number settings.refill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, setRefillList, refillSet, refillMove, refillRemove, STATE_VERSION } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { countOf } from '../src/engine/items.js';
import { migrate } from '../src/save/save.js';
import { REFILL_KINDS, REFILL_MAX, refillOptions, listFromHotbar } from '../src/data/supplies.js';
import { ITEMS } from '../src/data/items.js';
import { SHOP_SELLS } from '../src/data/shop.js';
import * as P from '../src/data/policy.js';
import { applyTuning } from '../src/data/tuning.js';
import { installFakeDom, findAll, inputsNamed } from './fake-dom.mjs';
import { settingsView, refillCost } from '../src/ui/settings-view.js';

const char = (vocation = 'knight', level = 20) => setRefillList(createCharacter({ name: 'Teste', vocation, level, seed: 5, characterId: 'c1', accountId: 'a1' }), []);
const run = (s, type, args = {}, accountType = 0) => execute({ state: s, account: { id: 'a1', accountType }, env: {} }, { id: 1, type, accountId: 'a1', args });

test('options: shop items of the refill kinds that the vocation uses, by kind', () => {
  assert.deepEqual(REFILL_KINDS, ['potion', 'rune', 'ammo']);
  const k = refillOptions(char('knight'));
  assert.deepEqual(Object.keys(k), REFILL_KINDS);
  assert.ok(k.potion.some((x) => x.id === 'strong_health_potion'), 'knights drink strong health');
  assert.ok(!refillOptions(char('sorcerer')).potion.some((x) => x.id === 'strong_health_potion'), 'sorcerers do not');
  // G2: the runes of the shop the knight may use (above its level too: bought once reached)
  assert.deepEqual(k.rune.map((x) => x.id), SHOP_SELLS.filter((x) => ITEMS[x.id].kind === 'rune' && (ITEMS[x.id].vocations ?? ['knight']).includes('knight')).map((x) => x.id));
  assert.ok(k.rune.length && !k.rune.some((x) => x.id === 'holy_missile'), 'Holy Missile is for paladins');
  assert.deepEqual(k.ammo, []);
  for (const x of k.potion) assert.equal(ITEMS[x.id].kind, 'potion');
});

test('order of the list decides when the gold runs out in the middle', () => {
  let s = char('knight');
  s.gold = 50 * 5 + 56 * 2; // 5 health + 2 mana
  s = setRefillList(s, [{ id: 'health_potion', qty: 5 }, { id: 'mana_potion', qty: 10 }]);
  s = refillMove(s, 'health_potion', 0); // any change refills
  assert.equal(countOf(s, 'health_potion'), 5);
  assert.equal(countOf(s, 'mana_potion'), 2, 'what was left of the gold');
  assert.equal(s.gold, 0);
  let t = char('knight');
  t.gold = 50 * 5 + 56 * 2;
  t = setRefillList(t, [{ id: 'health_potion', qty: 5 }, { id: 'mana_potion', qty: 10 }]);
  t = refillMove(t, 'mana_potion', 0);
  assert.equal(countOf(t, 'mana_potion'), 6, 'mana first now: 362 gold / 56');
  assert.equal(countOf(t, 'health_potion'), 0);
});

test('an item that already has its quantity is not bought', () => {
  let s = char('knight');
  s.gold = 10000;
  s.inventory.push({ id: 'health_potion', count: 30 });
  s = refillSet(s, 'health_potion', 20);
  assert.equal(countOf(s, 'health_potion'), 30);
  assert.equal(s.gold, 10000);
});

test('an item of another vocation is never bought, even in an edited save', () => {
  let s = char('sorcerer', 60);
  s.gold = 100000;
  s.settings.refillList = [{ id: 'strong_health_potion', qty: 10 }, { id: 'mana_potion', qty: 3 }];
  s = selectHunt(s, 'rats');
  assert.equal(countOf(s, 'strong_health_potion'), 0);
  assert.equal(countOf(s, 'mana_potion'), 3);
  assert.throws(() => refillSet(char('sorcerer'), 'strong_health_potion', 5), /não pode ser reabastecido/);
});

test('AUTO_REFILL_IN_HUNT = 0 blocks the refill in the hunt and frees it in the lobby', () => {
  try {
    applyTuning({ politica: { AUTO_REFILL_IN_HUNT: 0 } });
    assert.equal(P.AUTO_REFILL_IN_HUNT, 0);
    let s = char('knight');
    s.gold = 10000;
    s = selectHunt(s, 'rats');
    s = refillSet(s, 'health_potion', 10);
    assert.equal(countOf(s, 'health_potion'), 0, 'not in the hunt');
    s = selectHunt(s, null);
    assert.equal(countOf(s, 'health_potion'), 10, 'back in the lobby');
  } finally {
    applyTuning({});
  }
});

test('commands: refillSet / refillRemove / refillMove, play.automation, readable errors', () => {
  let s = char('knight');
  s.gold = 100000;
  let r = run(s, 'refillSet', { id: 'health_potion', qty: 40 });
  assert.equal(r.result.ok, true);
  assert.equal(countOf(r.state, 'health_potion'), 40, 'refills at once');
  r = run(r.state, 'refillSet', { id: 'mana_potion', qty: 15 });
  assert.deepEqual(r.state.settings.refillList, [{ id: 'health_potion', qty: 40 }, { id: 'mana_potion', qty: 15 }]);
  r = run(r.state, 'refillMove', { id: 'mana_potion', to: 0 });
  assert.deepEqual(r.state.settings.refillList.map((x) => x.id), ['mana_potion', 'health_potion']);
  r = run(r.state, 'refillSet', { id: 'mana_potion', qty: 0 });
  assert.deepEqual(r.state.settings.refillList.map((x) => x.id), ['health_potion'], 'qty 0 removes');
  r = run(r.state, 'refillRemove', { id: 'health_potion' });
  assert.deepEqual(r.state.settings.refillList, []);
  const bad = run(s, 'refillSet', { id: 'sword', qty: 5 });
  assert.equal(bad.result.ok, false);
  assert.equal(bad.result.error, 'Este item não pode ser reabastecido.');
  assert.equal(run(s, 'refillSet', { id: 'health_potion', qty: REFILL_MAX + 1 }).result.ok, false);
  assert.equal(run(s, 'refillSet', { id: 'health_potion', qty: 2.5 }).result.ok, false);
  assert.equal(run(s, 'refillSet', { id: 'nope', qty: 5 }).result.error, 'Este item não pode ser reabastecido.');
});

test('migration: settings.refill = n becomes the potions of the bar with qty n; 0 = empty list', () => {
  const old = createCharacter({ name: 'Velho', vocation: 'knight', level: 20, seed: 2 });
  const bar = old.hotbar.slots.filter((e) => e?.kind === 'item' && ITEMS[e.id].kind === 'potion').map((e) => e.id);
  assert.ok(bar.length >= 1);
  const asV20 = (n) => { const x = structuredClone(old); x.version = 20; x.settings = { ...x.settings, refill: n }; delete x.settings.refillList; return x; };
  const m = migrate(asV20(25));
  assert.equal(m.version, STATE_VERSION);
  assert.equal('refill' in m.settings, false, 'the old number is gone');
  assert.deepEqual(m.settings.refillList, bar.map((id) => ({ id, qty: 25 })), 'same order as the slots');
  assert.deepEqual(migrate(asV20(0)).settings.refillList, []);
  assert.deepEqual(listFromHotbar(old, 20).map((x) => x.id), bar);
});

test('a new character starts with health and mana potion up to 20, bought from level 1 (no level in global)', () => {
  let s = createCharacter({ name: 'Novo', vocation: 'druid', level: 1, seed: 1 });
  assert.deepEqual(s.settings.refillList, [{ id: 'health_potion', qty: 20 }, { id: 'mana_potion', qty: 20 }]);
  assert.equal('refill' in s.settings, false);
  s.gold = 5000;
  assert.equal(countOf(selectHunt(s, 'rats'), 'health_potion'), 20);
});

test('UI: the Reabastecer section lists the items, the cost and the add tabs', () => {
  installFakeDom();
  let s = char('knight');
  s.gold = 100;
  s.settings.refillList = [{ id: 'health_potion', qty: 10 }, { id: 'mana_potion', qty: 5 }];
  const sent = [];
  const act = (type, args) => { sent.push([type, args]); };
  const view = {};
  const nodes = settingsView({ state: s, act, sprite: () => document.createElement('canvas'), view });
  assert.equal(refillCost(s), 10 * 50 + 5 * 56);
  const cost = findAll(nodes, (n) => n.attributes?.name === 'refill-cost')[0];
  assert.match(cost.textContent, /Custo para completar agora: 780 gold/);
  assert.ok(cost.classList.contains('bad'), 'red above the gold');
  const qty = inputsNamed(nodes, 'refill-health_potion')[0];
  qty.value = '35';
  qty.dispatch('change');
  assert.deepEqual(sent.at(-1), ['refillSet', { id: 'health_potion', qty: 35 }]);
  findAll(nodes, (n) => n.attributes?.name === 'refill-plus-mana_potion')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['refillSet', { id: 'mana_potion', qty: 15 }]);
  findAll(nodes, (n) => n.attributes?.name === 'refill-up-mana_potion')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['refillMove', { id: 'mana_potion', to: 0 }]);
  findAll(nodes, (n) => n.attributes?.name === 'refill-remove-health_potion')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['refillRemove', { id: 'health_potion' }]);
  findAll(nodes, (n) => n.attributes?.name === 'refill-add-strong_health_potion')[0].dispatch('click');
  assert.deepEqual(sent.at(-1), ['refillSet', { id: 'strong_health_potion', qty: 50 }]);
  view.addKind = 'rune';
  const runes = settingsView({ state: s, act, view });
  assert.ok(findAll(runes, (n) => n.attributes?.name === 'refill-add-sudden_death').length, 'G2: runes on sale');
});
