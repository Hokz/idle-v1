// I1: the integration layer: registry of systems, contracts and the connector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SYSTEMS, SYSTEM_IDS, STATUSES, validateArgs } from '../src/integration/systems.js';
import { createConnector } from '../src/integration/connector.js';
import { COMMANDS } from '../src/engine/commands.js';
import { WINDOWS, WINDOW_IDS, windowAllowed } from '../src/data/layout.js';
import { CAPABILITIES } from '../src/data/capabilities.js';
import { buildSnapshot } from '../src/server/readmodel.js';
import { createCharacter } from '../src/engine/engine.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const account = { id: 'a1', accountType: 3 };
const snap = () => buildSnapshot({ state: createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 }), account, tuning: {}, speed: 1, lastSave: 0 });
const pick = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

test('every connected system reads paths the snapshot has and sends commands the engine knows', () => {
  const s = snap();
  for (const id of SYSTEM_IDS) {
    const sys = SYSTEMS[id];
    assert.ok(sys.name && STATUSES[sys.status], id);
    if (sys.status !== 'connected') continue;
    assert.ok(Array.isArray(sys.commands), `${id}: a connected system names its commands`);
    for (const c of sys.commands) assert.ok(COMMANDS[c], `${id}: comando ${c}`);
    for (const p of sys.reads) assert.notEqual(pick(s, p), undefined, `${id}: lê ${p}`);
    assert.ok(WINDOWS[sys.window], `${id}: janela ${sys.window}`);
  }
});

test('every window of the game belongs to a system; mock and pending systems have no window yet', () => {
  const byWindow = new Map();
  for (const id of SYSTEM_IDS) if (SYSTEMS[id].window) byWindow.set(SYSTEMS[id].window, id);
  for (const w of WINDOW_IDS) if (!WINDOWS[w].reserved && w !== 'systems' && w !== 'sellall') assert.ok(byWindow.has(w), `janela ${w} sem sistema`);
  for (const id of SYSTEM_IDS) if (SYSTEMS[id].status !== 'connected') { assert.equal(SYSTEMS[id].window, null, id); assert.equal(typeof SYSTEMS[id].commands, 'object', id); }
  for (const id of SYSTEM_IDS) if (SYSTEMS[id].status === 'mock') assert.ok(SYSTEMS[id].mock().constructor === Object, `${id}: mock() dá um objeto`);
});

test('the Sistemas window is a Dev window in the middle of the screen', () => {
  assert.equal(WINDOWS.systems.needs, 'dev.tools');
  assert.equal(WINDOWS.systems.mode, 'center');
  assert.equal(CAPABILITIES['dev.tools'], 3);
  assert.equal(windowAllowed('systems', 'lobby', () => false), false);
  assert.equal(windowAllowed('systems', 'hunt', () => true), true);
});

test('validateArgs: the schema of a mock command', () => {
  const schema = { recipeId: 'string', count: 'int' };
  assert.equal(validateArgs(schema, { recipeId: 'x', count: 2 }), '');
  assert.match(validateArgs(schema, { recipeId: 'x' }), /falta count/);
  assert.match(validateArgs(schema, { recipeId: '', count: 2 }), /recipeId/);
  assert.match(validateArgs(schema, { recipeId: 'x', count: -1 }), /count/);
  assert.match(validateArgs(schema, { recipeId: 'x', count: 1, extra: 1 }), /inesperado/);
  assert.match(validateArgs(schema, null), /objeto/);
  assert.equal(validateArgs({ on: 'bool', items: 'array' }, { on: true, items: [] }), '');
});

test('the connector: connected systems go through cmd, mocks never do, pending answers unavailable', async () => {
  const sent = [];
  let current = null;
  const c = createConnector({ cmd: async (type, args) => { sent.push([type, args]); return type === 'discard' ? { ok: false, code: 'invalid', error: 'nada' } : { ok: true }; }, snapshot: () => current, mocks: true });
  assert.equal(c.read('inventory').status, 'loading');
  current = snap();
  const r = c.read('inventory');
  assert.equal(r.status, 'ready');
  assert.ok('state.inventory' in r.data && 'state.gold' in r.data);
  assert.deepEqual(await c.send('inventory', 'useItem', { id: 'health_potion' }), { ok: true });
  assert.deepEqual(sent, [['useItem', { id: 'health_potion' }]]);
  // a command outside the contract is refused before the transport
  assert.equal((await c.send('inventory', 'fuse', {})).code, 'contract');
  assert.equal(sent.length, 1);
  // a refused command shows as an error state until the next success
  assert.equal((await c.send('inventory', 'discard', { id: 'x' })).ok, false);
  assert.equal(c.read('inventory').status, 'error');
  await c.send('inventory', 'useItem', { id: 'health_potion' });
  assert.equal(c.read('inventory').status, 'ready');
  // mock: demo data flagged, commands validated and answered without touching anything
  const m = c.read('crafting');
  assert.equal(m.status, 'mock');
  assert.equal(m.data.mock, true);
  assert.ok(m.data.recipes.length);
  assert.deepEqual(await c.send('crafting', 'craft', { recipeId: 'demo.bandage', count: 1 }), { ok: true, mock: true });
  assert.equal((await c.send('crafting', 'craft', { recipeId: 'demo.bandage' })).code, 'invalid');
  assert.equal(sent.length, 3, 'a mock command never reaches cmd');
  // mock data only when asked for
  assert.equal(createConnector({ cmd: async () => ({ ok: true }), snapshot: () => current }).read('crafting').status, 'unavailable');
  // pending
  assert.equal(c.read('imbuing').status, 'unavailable');
  assert.equal((await c.send('imbuing', 'imbue', { slot: 'a', imbuementId: 'b' })).code, 'unavailable');
  assert.throws(() => c.read('nope'), /desconhecido/);
});

test('docs/integracao-gameplay.md lists every system with its status', () => {
  const doc = readFileSync(`${root}docs/integracao-gameplay.md`, 'utf8');
  for (const id of SYSTEM_IDS) assert.ok(doc.includes(`\`${id}\``), id);
  for (const s of Object.values(STATUSES)) assert.ok(doc.includes(s), s);
});
