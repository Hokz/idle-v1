// M20.2: command layer, accounts, permissions, audit log and transport.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';
import { execute, COMMANDS } from '../src/engine/commands.js';
import { can, capabilitiesOf } from '../src/engine/access.js';
import { CAPABILITIES, DEV } from '../src/data/capabilities.js';
import { DEV_FLAG_HOSTS, IMPORT_SAVE_MIN_TYPE } from '../src/data/policy.js';
import { createLocalServer } from '../src/server/local.js';
import { buildSnapshot } from '../src/server/readmodel.js';
import { createLocalTransport, createDelayedTransport } from '../src/net/transport.js';
import { serialize, deserialize, SAVE_KEY } from '../src/save/save.js';
import { applyTuning } from '../src/data/tuning.js';
import { windowAllowed } from '../src/data/layout.js';

const char = () => {
  const s = createCharacter({ name: 'Teste', vocation: 'knight', seed: 3, level: 8, characterId: 'c1', accountId: 'a1' });
  s.gold = 5000;
  return s;
};
const acc = (type) => ({ id: 'a1', accountType: type });
const run = (state, type, cmdType, args = {}) => execute({ state, account: acc(type), env: { now: 1000, tuning: {}, speed: 1 } }, { id: 1, type: cmdType, accountId: 'a1', args });

// One command per capability, with what it needs to be valid at the minimum type.
const SAMPLES = {
  play: ['buy', { id: 'health_potion', count: 1 }],
  'play.automation': ['setSetting', { key: 'potionHp', value: 0.4 }],
  options: ['setPreference', { key: 'zoom', value: '2' }],
  'save.export': ['exportSave', {}],
  'character.create': ['newCharacter', { name: 'Outro', vocation: 'druid' }],
  'character.inspect': ['inspectCharacter', { text: 'x' }],
  'gm.teleport': ['teleport', { x: 3, y: 5 }, (s) => selectHunt(s, 'rats')],
  'gm.anyHunt': ['enterAnyHunt', { huntId: 'demons' }],
  'gm.broadcast': ['broadcast', { text: 'Servidor reinicia em 5 min' }],
  'gm.moderate': ['mute', { target: 'x' }],
  'world.rates': ['setWorldRate', { key: 'minibossChance', value: 0.5 }],
  'staff.give': ['giveResource', { kind: 'gold', amount: 100 }],
  'audit.view': ['auditLog', {}],
  'dev.balance': ['setTuning', { tuning: {} }],
  'dev.speed': ['setSpeed', { speed: 5 }],
  'save.import': ['importSave', { text: 'x' }],
  'dev.state': ['setState', { gold: 1 }],
  'dev.tools': ['debugInfo', {}],
};

test('every capability of the table has a sample command that needs it', () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), Object.keys(CAPABILITIES).sort());
  for (const [capability, [type]] of Object.entries(SAMPLES)) assert.equal(COMMANDS[type].cap, capability, type);
  for (const [type, def] of Object.entries(COMMANDS)) assert.ok(def.cap in CAPABILITIES, `${type} needs a known capability`);
});

for (const [capability, [type, args, setup]] of Object.entries(SAMPLES)) {
  const min = CAPABILITIES[capability];
  test(`${capability} (minimum type ${min}): refused below, accepted at the minimum`, () => {
    const s = setup ? setup(char()) : char();
    if (min > 0) {
      const below = run(s, min - 1, type, args);
      assert.equal(below.result.ok, false);
      assert.equal(below.result.code, 'forbidden');
      assert.equal(below.effects.length, 0, 'no effect for the host');
      assert.deepEqual({ ...below.state, audit: [] }, { ...s, audit: [] }, 'state unchanged besides the audit line');
    }
    const at = run(s, min, type, args);
    assert.notEqual(at.result.code, 'forbidden', `${type} refused at type ${min}: ${at.result.error}`);
    if (capability !== 'gm.moderate') assert.equal(at.result.ok, true, `${type}: ${at.result.error}`);
    else assert.equal(at.result.code, 'unavailable'); // reserved for the online game
  });
}

test('hierarchy: each type has everything of the types below', () => {
  for (let t = 1; t <= 3; t++) for (const c of capabilitiesOf(acc(t - 1))) assert.ok(can(acc(t), c), `${t} has ${c}`);
  assert.ok(!can(acc(3), 'no.such.capability'));
  assert.ok(!can({ id: 'a1', accountType: 9 }, 'dev.tools'), 'a type out of range counts as 0');
});

test('a command from another account id is refused', () => {
  const r = execute({ state: char(), account: acc(3), env: {} }, { id: 1, type: 'buy', accountId: 'someone-else', args: { id: 'health_potion' } });
  assert.equal(r.result.code, 'forbidden');
});

test('a player cannot change the mini boss chance: it is a world rate (CM)', () => {
  const s = char();
  assert.equal(run(s, 0, 'setSetting', { key: 'minibossChance', value: 1 }).result.ok, false);
  assert.equal(run(s, 1, 'setWorldRate', { key: 'minibossChance', value: 1 }).result.code, 'forbidden');
  assert.equal(run(s, 2, 'setWorldRate', { key: 'minibossChance', value: 1 }).state.settings.minibossChance, 1);
});

test('actions of GM, CM and Dev go to the audit log with before and after; player actions do not', () => {
  let s = char();
  s = run(s, 0, 'buy', { id: 'health_potion', count: 1 }).state;
  assert.equal(s.audit.length, 0);
  s = run(s, 1, 'broadcast', { text: 'Olá' }).state;
  s = run(s, 2, 'giveResource', { kind: 'gold', amount: 50 }).state;
  s = run(s, 2, 'setWorldRate', { key: 'minibossChance', value: 0.3 }).state;
  s = run(s, 1, 'giveResource', { kind: 'gold', amount: 50 }).state; // refused: also audited
  assert.equal(s.audit.length, 4);
  const [b, g, w, refused] = s.audit;
  assert.deepEqual([b.command, b.accountType, b.after, b.t], ['broadcast', 1, 'Olá', 1000]);
  assert.equal(g.after - g.before, 50);
  assert.deepEqual([w.before, w.after], [0.2, 0.3]);
  assert.deepEqual([refused.ok, refused.command, refused.accountType], [false, 'giveResource', 1]);
  assert.equal(s.log.at(-1).kind, 'info');
});

test('type 0 does not get Ferramentas de Dev, GM tools or the audit in its snapshot', () => {
  const s = char();
  const p = buildSnapshot({ state: s, account: acc(0), tuning: {}, speed: 1 });
  assert.ok(!p.caps.includes('dev.balance'));
  assert.equal(p.tuning, undefined);
  assert.equal(p.worldRates, undefined);
  assert.equal(p.audit, undefined);
  const d = buildSnapshot({ state: s, account: acc(3), tuning: {}, speed: 1 });
  assert.ok(d.caps.includes('dev.balance') && d.tuning && d.worldRates && d.audit);
  // and the interface hides the tabs by capability, not by type
  const ui = readFileSync(new URL('../src/ui/game.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /accountType\s*===?\s*3/);
  const canOf = (snapshot) => (c) => snapshot.caps.includes(c);
  for (const scene of ['lobby', 'hunt']) {
    assert.equal(windowAllowed('tuning', scene, canOf(p)), false);
    assert.equal(windowAllowed('gm', scene, canOf(p)), false);
    assert.equal(windowAllowed('tuning', scene, canOf(d)), true);
  }
});

test('nothing in src/ui imports the engine, the server or the save', () => {
  const dir = new URL('../src/ui/', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => /\.m?js$/.test(n))) {
    const src = readFileSync(new URL(f, dir), 'utf8');
    for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) assert.doesNotMatch(m[1], /\/(engine|server|save)\//, `${f} imports ${m[1]}`);
  }
});

test('the dev flag hosts and the import lock live in src/data/policy.js', () => {
  assert.ok(DEV_FLAG_HOSTS.includes('localhost'));
  assert.equal(IMPORT_SAVE_MIN_TYPE, 3);
  assert.equal(CAPABILITIES['save.import'], IMPORT_SAVE_MIN_TYPE);
});

// --- the local server ---

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}
function fakeClock(t0 = 1_000_000) {
  let t = t0;
  return { now: () => t, advance: (ms) => { t += ms; } };
}
let idn = 0;
const newId = () => `id-${++idn}`;

test('server: without the dev flag the session is never Dev, even if the save says so', () => {
  const clock = fakeClock();
  const s = char();
  s.account.type = 3; // edited by hand in the browser
  const storage = memoryStorage({ [SAVE_KEY]: serialize(s, clock.now()) });
  const server = createLocalServer({ storage, now: clock.now, newId });
  server.boot();
  assert.equal(server.account().accountType, 2, 'capped below Dev');
  const dev = createLocalServer({ storage, now: clock.now, newId, devFlag: true });
  dev.boot();
  assert.equal(dev.account().accountType, DEV);
});

test('server: Dev speed and tuning go through the engine and the audit log', () => {
  const clock = fakeClock();
  const storage = memoryStorage({ [SAVE_KEY]: serialize(char(), clock.now()) });
  const server = createLocalServer({ storage, now: clock.now, newId, devFlag: true });
  server.boot();
  const id = server.account().id;
  assert.equal(server.receive({ id: 1, type: 'setSpeed', accountId: id, args: { speed: 20 } }).ok, true);
  assert.equal(server.speed, 20);
  assert.equal(server.receive({ id: 2, type: 'setTuning', accountId: id, args: { tuning: { combate: { XP_RATE: 2 } } } }).ok, true);
  assert.deepEqual(JSON.parse(storage.getItem('idle-v1.tuning')), { combate: { XP_RATE: 2 } });
  const audit = server.state.audit;
  assert.deepEqual(audit.map((a) => [a.command, a.before, a.after]), [['setSpeed', 1, 20], ['setTuning', {}, { combate: { XP_RATE: 2 } }]]);
  applyTuning({}); // back to defaults for the other tests
  const player = createLocalServer({ storage, now: clock.now, newId });
  player.boot();
  const r = player.receive({ id: 3, type: 'setSpeed', accountId: player.account().id, args: { speed: 20 } });
  assert.equal(r.code, 'forbidden');
  assert.equal(player.speed, 1);
});

test('server: a v17 save opens as a type 0 account with stable ids for account, character and items', () => {
  const s = char();
  s.inventory = [{ id: 'sword', count: 2, tier: 0 }, { id: 'cheese', count: 3 }];
  s.version = 17;
  for (const k of ['account', 'prefs', 'audit', 'itemSeq', 'equipmentUid']) delete s[k];
  delete s.player.id;
  for (const e of s.inventory) delete e.uid;
  const r = deserialize(serialize(s, 1), { newId });
  assert.equal(r.state.version, STATE_VERSION);
  assert.equal(r.state.account.type, 0);
  assert.match(r.state.account.id, /^id-/);
  assert.match(r.state.player.id, /^id-/);
  const uids = [...r.state.inventory.map((e) => e.uid), ...Object.values(r.state.equipmentUid).filter(Boolean)];
  assert.equal(new Set(uids).size, uids.length, 'all different');
  assert.ok(uids.every((u) => u.startsWith(`${r.state.player.id}:`)));
});

test('items keep their id when worn and taken off', () => {
  let s = createCharacter({ name: 'Teste', vocation: 'knight', seed: 3, level: 20, characterId: 'c1', accountId: 'a1' });
  s.gold = 5000;
  s.settings.autoEquip = false;
  s = run(s, 0, 'buy', { id: 'chain_armor', count: 1 }).state;
  const entry = s.inventory.find((e) => e.id === 'chain_armor');
  assert.ok(entry?.uid);
  s = run(s, 0, 'equip', { id: 'chain_armor', tier: 0 }).state;
  assert.equal(s.equipmentUid.armor, entry.uid);
  s = run(s, 0, 'unequip', { slot: 'armor' }).state;
  assert.equal(s.inventory.find((e) => e.id === 'chain_armor').uid, entry.uid);
});

// A client written only against the transport, as the interface is.
function client(transport) {
  let snap = null;
  let seq = 0;
  const waiting = new Map();
  transport.on('snapshot', (ev) => { snap = ev.snap; });
  transport.on('result', (ev) => { waiting.get(ev.id)?.(ev.result); waiting.delete(ev.id); });
  return {
    get snap() { return snap; },
    send: (type, args = {}) => new Promise((done) => { const id = ++seq; waiting.set(id, done); transport.send({ id, type, accountId: snap?.account.id, args }); }),
  };
}

test('with a fake transport of 200 ms each way the game keeps working', async () => {
  const clock = fakeClock();
  // fake timers on the same clock
  const timers = [];
  const later = (fn, ms) => timers.push({ at: clock.now() + ms, fn });
  const runTimers = () => { timers.sort((a, b) => a.at - b.at); while (timers.length && timers[0].at <= clock.now()) timers.shift().fn(); };
  const server = createLocalServer({ storage: memoryStorage(), now: clock.now, newId, randomSeed: () => 42 });
  const transport = createDelayedTransport(server, 200, { setTimeout: later });
  const c = client(transport);
  server.boot();
  const advance = async (ms) => {
    for (let t = 0; t < ms; t += 50) { clock.advance(50); server.tick(); runTimers(); await null; }
  };
  await advance(300);
  assert.equal(c.snap.state, null, 'no character yet');
  const created = c.send('newCharacter', { name: 'Lento', vocation: 'knight' });
  await advance(500);
  assert.equal((await created).ok, true);
  assert.equal(c.snap.state.player.name, 'Lento');
  const enter = c.send('enterHunt', { huntId: 'rats' });
  await advance(500);
  assert.equal((await enter).ok, true);
  await advance(120_000);
  const s = c.snap.state;
  assert.equal(s.huntId, 'rats');
  assert.ok(s.session.kills > 0, 'killed something over the slow transport');
  const other = c.send('enterHunt', { huntId: 'demons' });
  await advance(500);
  assert.deepEqual([(await other).ok, (await other).code, (await other).error], [false, 'in_hunt', 'Volte ao lobby para escolher outra hunt.'], 'another hunt only from the lobby');
  const dev = c.send('setSpeed', { speed: 20 });
  await advance(500);
  assert.equal((await dev).code, 'forbidden');
});

test('local transport: the snapshot with the effect arrives before the result', async () => {
  const server = createLocalServer({ storage: memoryStorage(), now: () => 1, newId, randomSeed: () => 1 });
  const t = createLocalTransport(server);
  const order = [];
  t.on('snapshot', (ev) => order.push(ev.snap.state ? 'snapshot+char' : 'snapshot'));
  t.on('result', () => order.push('result'));
  server.boot();
  t.send({ id: 1, type: 'newCharacter', accountId: server.account().id, args: { name: 'A', vocation: 'paladin' } });
  assert.deepEqual(order.slice(-2), ['snapshot+char', 'result']);
});

test('policy switches: with auto-sell in hunt off, the loot is kept in the hunt and sold back in the lobby', async () => {
  const { ITEMS } = await import('../src/data/items.js');
  const lootValue = (st) => st.inventory.reduce((n, e) => n + (ITEMS[e.id]?.kind === 'loot' ? ITEMS[e.id].value * e.count : 0), 0);
  applyTuning({ politica: { AUTO_SELL_IN_HUNT: 0 } });
  try {
    // M23.2: back in the lobby the refill list is bought too; empty here so the gold compares
    const strong = () => createCharacter({ name: 'Teste', vocation: 'knight', seed: 3, level: 20, characterId: 'c1', accountId: 'a1' });
    const noRefill = (st) => { st.settings.refillList = []; return st; };
    let s = selectHunt(noRefill(strong()), 'rotworms');
    for (let i = 0; i < 20000 && lootValue(s) === 0; i++) s = step(s, 100);
    const value = lootValue(s);
    assert.ok(value > 0, 'loot kept in the bag during the hunt');
    const back = run(s, 0, 'leaveHunt').state;
    assert.equal(lootValue(back), 0);
    assert.ok(back.gold >= s.gold + value);
  } finally {
    applyTuning({});
  }
  let s = selectHunt(createCharacter({ name: 'Teste', vocation: 'knight', seed: 3, level: 20 }), 'rotworms');
  for (let i = 0; i < 6000; i++) s = step(s, 100);
  assert.ok(s.session.kills > 5);
  assert.equal(lootValue(s), 0, 'default: sold during the hunt, as before');
});

test('a slow transport connected before boot gets the saved character first, never an empty snapshot', () => {
  const storage = memoryStorage({ [SAVE_KEY]: serialize(char(), 1) });
  const server = createLocalServer({ storage, now: () => 2, newId });
  const queue = [];
  const t = createDelayedTransport(server, 200, { setTimeout: (fn) => queue.push(fn) });
  const seen = [];
  t.on('snapshot', (ev) => seen.push(Boolean(ev.snap.state)));
  server.boot();
  queue.forEach((fn) => fn());
  assert.deepEqual(seen, [true]);
});
