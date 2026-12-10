// M23.3: loot list ("Pegar tudo, menos a lista negra"): a listed item stays in
// the corpse, counts as "ignorado" in the Analyser; gold is always picked up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step, setLootBlacklist, view, STATE_VERSION } from '../src/engine/engine.js';
import { shouldLoot } from '../src/engine/loot.js';
import { execute } from '../src/engine/commands.js';
import { countOf } from '../src/engine/items.js';
import { migrate } from '../src/save/save.js';
import { settingsView, lootSearch } from '../src/ui/settings-view.js';
import { installFakeDom, findAll, inputsNamed } from './fake-dom.mjs';

const char = () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', level: 30, seed: 9 });
  s.settings.refillList = [];
  s.settings.autoSell = false;
  return s;
};
const run = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });
const hunt = (s, ms = 20 * 60000) => { let h = selectHunt(s, 'rats'); for (let t = 0; t < ms; t += 100) h = step(h, 100); return h; };

test('shouldLoot: listed items are left, coins always picked up', () => {
  const s = char();
  s.settings.lootBlacklist = ['cheese'];
  assert.equal(shouldLoot(s, 'cheese', 1), false);
  assert.equal(shouldLoot(s, 'worm', 1), true);
  assert.equal(shouldLoot(s, 'gold_coin', 5), true);
  assert.throws(() => setLootBlacklist(s, 'gold_coin', true), /sempre pegos/);
  assert.throws(() => setLootBlacklist(s, 'platinum_coin', true), /sempre pegos/);
  assert.equal(run(s, 'setLootBlacklist', { id: 'gold_coin', on: true }).result.ok, false);
});

test('a listed item never reaches the bag and is counted as ignorado; gold still comes in', () => {
  const free = hunt(char());
  assert.ok(countOf(free, 'cheese') > 0, 'rats drop cheese');
  const s = run(char(), 'setLootBlacklist', { id: 'cheese', on: true }).state;
  assert.deepEqual(s.settings.lootBlacklist, ['cheese']);
  const h = hunt(s);
  assert.ok(h.session.kills > 0);
  assert.equal(countOf(h, 'cheese'), 0);
  assert.ok(!(h.session.loot ?? []).some((e) => e.id === 'cheese'), 'not in Loot da sessão');
  assert.ok(h.session.ignored.items > 0);
  assert.equal(h.session.ignored.value, h.session.ignored.items * ITEMS.cheese.value);
  assert.ok(h.gold > s.gold, 'gold always picked up');
  assert.ok(h.log.some((l) => /Cheese \(ignorado\)/.test(l.text)));
  assert.deepEqual(view(h).session.ignored, h.session.ignored);
  // off the list again
  assert.deepEqual(setLootBlacklist(h, 'cheese', false).settings.lootBlacklist, []);
});

test('save 26 -> 27 adds the loot list and the ignorado counter', () => {
  const old = structuredClone(char());
  old.version = 26;
  delete old.settings.lootBlacklist;
  delete old.session.ignored;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.settings.lootBlacklist, []);
  assert.deepEqual(m.session.ignored, { items: 0, value: 0 });
});

test('Ajustes > Loot: search by name adds, × removes, coins never offered', () => {
  installFakeDom();
  const s = char();
  s.settings.lootBlacklist = ['worm'];
  assert.deepEqual(lootSearch(s, 'c'), [], 'needs 2 letters');
  assert.ok(lootSearch(s, 'chee').includes('cheese'));
  assert.ok(!lootSearch(s, 'coin').some((id) => ITEMS[id].kind === 'coin'));
  assert.ok(!lootSearch(s, 'worm').includes('worm'), 'already on the list');
  const calls = [];
  const view = {};
  const nodes = settingsView({ state: s, act: (t, a) => calls.push([t, a]), sprite: () => null, view });
  const search = inputsNamed(nodes, 'loot-search')[0];
  search.value = 'chee';
  search.dispatch('input');
  findAll(nodes, (n) => n.name === 'loot-add-cheese')[0].dispatch('click');
  findAll(nodes, (n) => n.name === 'loot-remove-worm')[0].dispatch('click');
  assert.deepEqual(calls, [['setLootBlacklist', { id: 'cheese', on: true }], ['setLootBlacklist', { id: 'worm', on: false }]]);
  assert.equal(view.lootQuery, 'chee');
});
