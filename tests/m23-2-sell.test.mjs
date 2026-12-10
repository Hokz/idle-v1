// M23.2: "Vender tudo" window (sellBatch), "Nunca vender" list, buying only in
// the lobby and the refill done when leaving for a hunt.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, buy, sellBatch, setNeverSell, STATE_VERSION } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { addItem, countOf } from '../src/engine/items.js';
import { migrate } from '../src/save/save.js';
import { applyTuning } from '../src/data/tuning.js';
import { sellRows, batchOf, sellAllView } from '../src/ui/sell-all-view.js';
import { installFakeDom, findAll, inputsNamed } from './fake-dom.mjs';

const char = () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 5 });
  s.settings.autoEquip = false;
  s.settings.refillList = [];
  return s;
};
const bagged = () => {
  const s = char();
  addItem(s, 'worm', 30);
  addItem(s, 'ham', 4);
  addItem(s, 'green_dragon_scale', 2);
  return s;
};
const run = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });

test('sellBatch sells only what is marked, in the asked amount, with one log line', () => {
  const s = bagged();
  const t = sellBatch(s, [{ id: 'worm', count: 10 }, { id: 'green_dragon_scale', count: 2 }]);
  assert.equal(countOf(t, 'worm'), 20);
  assert.equal(countOf(t, 'green_dragon_scale'), 0);
  assert.equal(countOf(t, 'ham'), 4, 'not marked: kept');
  assert.equal(t.gold - s.gold, 10 * ITEMS.worm.value + 2 * ITEMS.green_dragon_scale.value);
  assert.equal(t.log.length - s.log.length, 1);
  assert.match(t.log.at(-1).text, /12 itens \(2 tipos\)/);
});

test('sellBatch checks every entry first: one bad entry sells nothing', () => {
  const s = bagged();
  assert.throws(() => sellBatch(s, [{ id: 'worm', count: 5 }, { id: 'ham', count: 99 }]), /não tem/);
  assert.throws(() => sellBatch(s, [{ id: 'worm', count: 0 }]), /Quantidade/);
  assert.throws(() => sellBatch(s, [{ id: 'bone', count: 1 }]), /não compra/);
  assert.throws(() => sellBatch(s, []), /Nada marcado/);
  const r = run(s, 'sellBatch', { items: [{ id: 'worm', count: 5 }, { id: 'ham', count: 99 }] });
  assert.equal(r.result.ok, false);
  assert.equal(countOf(r.state ?? s, 'worm'), 30);
  const ok = run(s, 'sellBatch', { items: [{ id: 'worm', count: 30 }] });
  assert.equal(ok.result.ok, true);
  assert.equal(countOf(ok.state, 'worm'), 0);
});

test('Vender tudo is lobby only, and so is buying', () => {
  const s = selectHunt(bagged(), 'rats');
  assert.equal(run(s, 'sellBatch', { items: [{ id: 'worm', count: 1 }] }).result.ok, false);
  const r = run(s, 'buy', { id: 'health_potion', count: 1 });
  assert.equal(r.result.ok, false);
  assert.match(r.result.error, /Compre no lobby/);
  const t = buy(Object.assign(s, { gold: 1000 }), 'health_potion', 1);
  assert.equal(countOf(t, 'health_potion'), countOf(s, 'health_potion'));
  assert.equal(t.log.at(-1).text, 'Compre no lobby.');
});

test('Nunca vender: the automatic sale on return skips it; the command toggles it', () => {
  let s = bagged();
  s = run(s, 'setNeverSell', { id: 'ham', on: true }).state;
  assert.deepEqual(s.settings.neverSell, ['ham']);
  s.settings.autoSell = true;
  applyTuning({ politica: { AUTO_SELL_IN_HUNT: 0 } }); // loot sold back in the lobby
  try {
    const back = selectHunt(selectHunt(s, 'rats'), null);
    assert.equal(countOf(back, 'worm'), 0, 'loot sold on return');
    assert.equal(countOf(back, 'ham'), 4, 'never sold');
  } finally {
    applyTuning({});
  }
  assert.deepEqual(setNeverSell(s, 'ham', false).settings.neverSell, []);
});

test('the refill happens when leaving the lobby for a hunt', () => {
  const s = char();
  s.gold = 10000;
  s.settings.refillList = [{ id: 'health_potion', qty: 5 }];
  const h = selectHunt(s, 'rats');
  assert.equal(countOf(h, 'health_potion'), 5);
});

test('save 25 -> 26 adds an empty Nunca vender list', () => {
  const old = structuredClone(char());
  old.version = 25;
  delete old.settings.neverSell;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.settings.neverSell, []);
});

test('rows: equipped ids, forge tiers and the Nunca vender list start unmarked', () => {
  const s = bagged();
  s.settings.neverSell = ['ham'];
  const worn = Object.values(s.equipment).find(Boolean);
  addItem(s, worn, 1);
  addItem(s, 'sword', 1, 1);
  addItem(s, 'bone', 3);
  const rows = sellRows(s);
  const row = (id, tier = 0) => rows.find((r) => r.id === id && r.tier === tier);
  assert.equal(row('bone'), undefined, 'unsellable left out');
  assert.equal(row('worm').on, true);
  assert.equal(row('ham').on, false);
  assert.equal(row('ham').never, true);
  assert.equal(row('sword', 1).on, false);
  assert.equal(row('sword', 1).tier, 1);
  if (ITEMS[worn].value > 0) assert.equal(row(worn).on, false);
});

test('the window: live total, mark/unmark all, Vender sends one sellBatch with the marked rows', async () => {
  installFakeDom();
  const s = bagged();
  s.settings.neverSell = ['ham'];
  const calls = [];
  let closed = 0;
  const view = {};
  const draw = () => sellAllView({ state: s, act: async (t, a) => { calls.push([t, a]); return { ok: true }; }, sprite: () => null, itemName: (id) => ITEMS[id].name, view, redraw: () => {}, close: () => closed++ });
  let nodes = draw();
  const total = () => findAll(nodes, (n) => n.name === 'sell-total')[0].textContent;
  const all = 30 * ITEMS.worm.value + 2 * ITEMS.green_dragon_scale.value;
  assert.equal(total(), `${all.toLocaleString('pt-BR')} gold`);
  const count = inputsNamed(nodes, 'count-worm:0')[0];
  count.value = '10';
  count.dispatch('input');
  assert.equal(total(), `${(10 * ITEMS.worm.value + 2 * ITEMS.green_dragon_scale.value).toLocaleString('pt-BR')} gold`);
  const box = inputsNamed(nodes, 'pick-green_dragon_scale:0')[0];
  box.checked = false;
  box.dispatch('change');
  assert.equal(total(), `${(10 * ITEMS.worm.value).toLocaleString('pt-BR')} gold`);
  assert.equal(inputsNamed(nodes, 'pick-ham:0')[0].disabled, true);
  const sell = findAll(nodes, (n) => n.name === 'sell-confirm')[0];
  sell.dispatch('click');
  await new Promise((r) => setTimeout(r));
  assert.deepEqual(calls, [['sellBatch', { items: [{ id: 'worm', tier: 0, count: 10 }] }]]);
  assert.equal(closed, 1);
  // mark all keeps the Nunca vender row off
  nodes = draw();
  findAll(nodes, (n) => n.name === 'unmark-all')[0].dispatch('click');
  assert.deepEqual(batchOf(sellRows(s), view.picks), []);
  findAll(nodes, (n) => n.name === 'mark-all')[0].dispatch('click');
  assert.deepEqual(batchOf(sellRows(s), view.picks).map((b) => b.id).sort(), ['green_dragon_scale', 'worm']);
  // the Nunca vender box sends the command
  const never = inputsNamed(nodes, 'never-worm')[0];
  never.checked = true;
  never.dispatch('change');
  assert.deepEqual(calls.at(-1), ['setNeverSell', { id: 'worm', on: true }]);
});
