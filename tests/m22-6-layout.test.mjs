// M22.6: floating windows, the big windows in the middle, layout migration, and
// the engine never knows the size of the screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';
import { serialize, deserialize, SAVE_KEY } from '../src/save/save.js';
import { createLocalServer } from '../src/server/local.js';
import { WINDOWS, DEFAULT_LAYOUT, normalizeLayout, normalizeScene, openWindow, closeWindow, moveWindow, floatWindow, centerWindow, setWindow, findWindow, isOpen, clampToScreen, toggleWindow } from '../src/data/layout.js';

const memoryStorage = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const char = () => createCharacter({ name: 'Teste', vocation: 'knight', seed: 1, level: 8, characterId: 'c1', accountId: 'a1' });

test('Forja, Magias, Hunts and Loja are big windows in the middle, lobby only (Forja also in the hunt)', () => {
  for (const id of ['forge', 'spells', 'hunts', 'shop']) {
    assert.equal(WINDOWS[id].mode, 'center', id);
    assert.deepEqual(WINDOWS[id].scenes, id === 'forge' ? ['lobby', 'hunt'] : ['lobby'], id);
  }
  for (const id of ['character', 'bag', 'battle', 'settings']) assert.equal(WINDOWS[id].mode, undefined, id);
});

test('one big window at a time; opening another swaps it; Esc = close', () => {
  let l = structuredClone(DEFAULT_LAYOUT.lobby);
  l = openWindow(l, 'shop');
  assert.equal(l.center, 'shop');
  assert.deepEqual(findWindow(l, 'shop'), { side: 'center' });
  l = openWindow(l, 'forge');
  assert.equal(l.center, 'forge');
  assert.ok(!isOpen(l, 'shop'));
  l = closeWindow(l, 'forge');
  assert.equal(l.center, null);
  assert.equal(toggleWindow(toggleWindow(l, 'spells'), 'spells').center, null);
  assert.equal(moveWindow(openWindow(l, 'hunts'), 'hunts', 'left', 0).center, 'hunts', 'a big window never goes into a bar');
});

test('a big window can pop out to float and come back to the middle', () => {
  let l = openWindow(structuredClone(DEFAULT_LAYOUT.lobby), 'spells');
  l = floatWindow(l, 'spells', { x: 100, y: 80, w: 500, h: 400 });
  assert.equal(l.center, null);
  assert.deepEqual(l.floating, [{ id: 'spells', x: 100, y: 80, w: 500, h: 400, min: false }]);
  l = centerWindow(l, 'spells');
  assert.equal(l.center, 'spells');
  assert.deepEqual(l.floating, []);
});

test('any side window floats and docks back into a bar', () => {
  let l = structuredClone(DEFAULT_LAYOUT.hunt);
  l = floatWindow(l, 'battle', { x: 300, y: 200, w: 220, h: 180 });
  assert.deepEqual(findWindow(l, 'battle'), { side: 'floating', index: 0 });
  assert.ok(!l.right[0].some((w) => w.id === 'battle'));
  l = setWindow(l, 'battle', { x: 320, w: 260, min: true });
  assert.deepEqual(l.floating[0], { id: 'battle', x: 320, y: 200, w: 260, h: 180, min: true });
  l = moveWindow(l, 'battle', 'left', 0, 0);
  assert.deepEqual(l.left[0][0], { id: 'battle', h: null, min: true });
  assert.deepEqual(l.floating, []);
});

test('a floating window never leaves the screen', () => {
  assert.deepEqual(clampToScreen({ id: 'bag', x: 5000, y: -40, w: 300, h: 200 }, 1366, 768), { id: 'bag', x: 1066, y: 0, w: 300, h: 200 });
  assert.deepEqual(clampToScreen({ id: 'bag', x: 100, y: 900, w: 3000, h: 2000 }, 1366, 768), { id: 'bag', x: 0, y: 744, w: 1366, h: 744 });
  const n = normalizeScene({ left: [], right: [], floating: [{ id: 'bag', x: 'a', w: 10, h: 99999 }, { id: 'bag' }, { id: 'nope' }, { id: 'loot' }] }, 'lobby');
  assert.deepEqual(n.floating, [{ id: 'bag', x: 40, y: 60, w: 140, h: 2000, min: false }], 'junk fixed, duplicates and windows of another scene dropped');
});

test('migration: layouts of M20/M21 keep every window docked where it was; big windows leave the bars', () => {
  const s = char();
  s.version = 23;
  s.prefs = { scale: 'integer', sound: false, language: 'pt-BR', layout: {
    lobby: { left: [['character', 'equip'], ['forge']], right: [[{ id: 'bag', h: 200, min: false }, 'hunts', 'shop', 'spells']] },
    hunt: { left: [['character', 'skills']], right: [['loot', 'battle', 'analyser']] },
  } };
  const r = deserialize(serialize(s, 1));
  assert.equal(r.state.version, STATE_VERSION);
  const lay = r.state.prefs.layout;
  assert.deepEqual(lay.lobby.left.map((c) => c.map((w) => w.id)), [['character', 'equip'], []]);
  assert.deepEqual(lay.lobby.right, [[{ id: 'bag', h: 200, min: false }]]);
  assert.deepEqual([lay.lobby.floating, lay.lobby.center], [[], null]);
  assert.deepEqual(lay.hunt, DEFAULT_LAYOUT.hunt);
  assert.equal(r.state.prefs.zoom, 'auto');
  assert.equal(r.state.prefs.scale, undefined);
  assert.deepEqual(normalizeLayout(lay), lay, 'stable');
});

test('a floating window keeps x/y/w/h after a reload', () => {
  const now = () => 1000;
  const storage = memoryStorage({ [SAVE_KEY]: serialize(char(), 1000) });
  const a = createLocalServer({ storage, now, newId: () => 'x' });
  a.boot();
  const lobby = floatWindow(a.state.prefs.layout.lobby, 'bag', { x: 420, y: 130, w: 260, h: 300 });
  const r = a.receive({ id: 1, type: 'setPreference', accountId: a.account().id, args: { key: 'layout', value: { ...a.state.prefs.layout, lobby } } });
  assert.equal(r.ok, true);
  a.save();
  const b = createLocalServer({ storage, now, newId: () => 'y' });
  b.boot();
  assert.deepEqual(b.state.prefs.layout.lobby.floating, [{ id: 'bag', x: 420, y: 130, w: 260, h: 300, min: false }]);
});

test('zoom is a preference checked by the engine', () => {
  const now = () => 1000;
  const a = createLocalServer({ storage: memoryStorage({ [SAVE_KEY]: serialize(char(), 1000) }), now, newId: () => 'x' });
  a.boot();
  const set = (value) => a.receive({ id: 1, type: 'setPreference', accountId: a.account().id, args: { key: 'zoom', value } });
  assert.equal(set('2').ok, true);
  assert.equal(a.state.prefs.zoom, '2');
  assert.equal(set('fill').ok, false);
  assert.equal(set(3).ok, true);
  assert.equal(a.state.prefs.zoom, '3');
});

// A recording canvas: enough of the 2D context for map-view and lobby-view.
function fakeDom() {
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (t) => ({ width: String(t).length * 6 }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }) }) };
  globalThis.Image = class { set src(v) { this._src = v; this.width = 32; this.height = 32; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
}

test('the engine is independent of the viewport: 480x352 and 1920x1080 give the same game', async () => {
  fakeDom();
  const { createMapView } = await import('../src/ui/map-view.js');
  const { mapView } = await import('../src/engine/engine.js');
  const { loadCatalog } = await import('./helpers.mjs');
  const cat = await loadCatalog();
  const small = createMapView(cat), big = createMapView(cat);
  small.resize(1);
  big.resize(2, { devW: 1920, devH: 1080 });
  assert.deepEqual([small.view.viewW, small.view.viewH, big.view.viewW, big.view.viewH], [480, 352, 960, 540]);
  const run = (view) => {
    let s = selectHunt(createCharacter({ name: 'T', vocation: 'paladin', seed: 9, level: 20 }), 'cyclops');
    for (let i = 0; i < 400; i++) {
      s = step(s, 250);
      if (view) view.draw(mapView(s), { name: 'T', hpFrac: 1, assetKey: 'vocation.paladin' }, i, i * 250);
    }
    return s;
  };
  const a = run(small), b = run(big), c = run(null);
  assert.deepEqual(a, b, 'same state whatever the screen size');
  assert.deepEqual(a, c, 'drawing never changes the game');
});

test('scenery around the maps: never walkable, nothing inside the maps, enough for 61 x 35 SQM', async () => {
  const { borderAt, walkable, MAP_ROWS } = await import('../src/data/map.js');
  const { lobbyBorderAt, LOBBY_MAP } = await import('../src/data/lobby.js');
  let walls = 0, rocks = 0;
  for (let x = -30; x <= 200; x++) for (let y = -12; y < MAP_ROWS + 12; y++) {
    const b = borderAt(x, y);
    if (y >= 0 && y < MAP_ROWS) { assert.equal(b, null); continue; }
    assert.equal(walkable(x, y), false, `${x},${y}`);
    if (b === 'object.wall') walls++; else if (b) rocks++;
  }
  assert.ok(walls > 0 && rocks > 0);
  for (let x = 0; x < LOBBY_MAP.width; x++) for (let y = 0; y < LOBBY_MAP.height; y++) assert.equal(lobbyBorderAt(x, y), null);
});
