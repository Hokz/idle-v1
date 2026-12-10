// M20.4: the hunt scene. Combat is the same with the same seed, whichever way
// the commands arrive; Loja and Forja only in the lobby, checked by the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { createLocalServer } from '../src/server/local.js';
import { createDelayedTransport } from '../src/net/transport.js';
import { windowAllowed } from '../src/data/layout.js';

const make = () => createCharacter({ name: 'Teste', vocation: 'knight', seed: 11, level: 8, characterId: 'c1', accountId: 'a1' });
const run = (s, type, args = {}) => execute({ state: s, account: { id: 'a1', accountType: 0 }, env: {} }, { id: 1, type, accountId: 'a1', args });

test('same seed, same combat: through commands or straight into the engine', () => {
  let a = selectHunt(make(), 'rats');
  let b = run(make(), 'enterHunt', { huntId: 'rats' }).state;
  let c = run(make(), 'enterHunt', { huntId: 'rats' }).state;
  for (let i = 0; i < 3000; i++) { a = step(a, 100); b = step(b, 100); c = step(c, 100); }
  assert.ok(a.session.kills > 0);
  assert.deepEqual(b, a);
  assert.deepEqual(c, b);
});

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

// A whole session through the local server and a slow transport, twice.
function session() {
  let t = 1_000_000;
  const timers = [];
  const server = createLocalServer({ storage: memoryStorage(), now: () => t, newId: (() => { let n = 0; return () => `id-${++n}`; })(), randomSeed: () => 99 });
  const transport = createDelayedTransport(server, 200, { setTimeout: (fn, ms) => timers.push({ at: t + ms, fn }) });
  let snap = null;
  transport.on('snapshot', (ev) => { snap = ev.snap; });
  server.boot();
  const advance = (ms) => {
    for (let i = 0; i < ms; i += 50) {
      t += 50;
      server.tick();
      timers.sort((x, y) => x.at - y.at);
      while (timers.length && timers[0].at <= t) timers.shift().fn();
    }
  };
  advance(300);
  transport.send({ id: 1, type: 'newCharacter', accountId: snap.account.id, args: { name: 'Igual', vocation: 'paladin' } });
  advance(600);
  transport.send({ id: 2, type: 'enterHunt', accountId: snap.account.id, args: { huntId: 'rats' } });
  advance(180_000);
  return server.state;
}

test('same seed, same combat: two sessions over a slow transport end identical', () => {
  const a = session();
  const b = session();
  assert.ok(a.session.kills > 0);
  assert.deepEqual(b, a);
});

test('Loja and Forja: refused by the engine during a hunt, fine in the lobby', () => {
  const lobby = make();
  lobby.gold = 1000;
  const hunt = selectHunt(lobby, 'rats');
  for (const [type, args] of [['buy', { id: 'health_potion', count: 1 }], ['sell', { id: 'dagger', count: 1 }], ['fuse', { id: 'dagger', tier: 0 }], ['transfer', { id: 'dagger', tier: 1, toId: 'axe' }], ['convergenceFuse', { id: 'dagger', otherId: 'axe', tier: 0 }], ['convergenceTransfer', { id: 'dagger', tier: 1, toId: 'axe' }]]) {
    const r = run(hunt, type, args);
    assert.deepEqual([r.result.ok, r.result.code], [false, 'inHunt'], type);
    assert.equal(r.state, hunt);
  }
  const bought = run(lobby, 'buy', { id: 'health_potion', count: 1 });
  assert.equal(bought.result.ok, true);
  assert.equal(bought.state.gold, 950);
});

test('Forja Conversão works during a hunt: dust -> slivers -> core and raising the dust limit', () => {
  let s = selectHunt(make(), 'rats');
  s.forge.dust = 2000;
  s.forge.dustLimit = 2000;
  const count = (x, id) => x.inventory.filter((e) => e.id === id).reduce((n, e) => n + e.count, 0);
  for (let i = 0; i < 17; i++) s = ok(run(s, 'convertDustToSlivers'));
  assert.equal(count(s, 'forge_sliver'), 51);
  s = ok(run(s, 'convertSliversToCore'));
  assert.equal(count(s, 'exalted_core'), 1);
  const limit = s.forge.dustLimit;
  s = ok(run(s, 'raiseDustLimit'));
  assert.ok(s.forge.dustLimit > limit);
  assert.ok(s.huntId, 'still in the hunt');
  function ok(r) { assert.equal(r.result.ok, true, r.result.error); return r.state; }
});

test('the automatic refill still buys potions in the hunt (src/data/policy.js)', () => {
  let s = make();
  s.gold = 5000;
  s = selectHunt(s, 'rats');
  const potions = (x) => x.inventory.filter((e) => e.id === 'health_potion').reduce((n, e) => n + e.count, 0);
  assert.ok(potions(s) > 0, 'refilled when entering');
});

test('Loja, Forja and Magias windows are not available in the hunt; the Log is the console on desktop', () => {
  const any = () => true;
  for (const id of ['shop', 'spells']) {
    assert.equal(windowAllowed(id, 'hunt', any), false, id);
    assert.equal(windowAllowed(id, 'lobby', any), true, id);
  }
  assert.equal(windowAllowed('forge', 'hunt', any), true, 'Forja opens in the hunt (only Conversão works)');
  assert.equal(windowAllowed('forge', 'lobby', any), true);
  assert.equal(windowAllowed('log', 'hunt', any, true), false);
  assert.equal(windowAllowed('log', 'hunt', any, false), true, 'phone keeps the Log tab');
});
