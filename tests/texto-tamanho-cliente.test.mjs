import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog } from './helpers.mjs';

// Records each fillRect with the transform it was drawn under.
function fakeCanvas() {
  const rects = [];
  let tf = [1, 0, 0, 1, 0, 0];
  const stack = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k]
      : k === 'measureText' ? (t) => ({ width: String(t).length * 6 })
      : k === 'setTransform' ? (...a) => { tf = a; }
      : k === 'save' ? () => stack.push(tf) : k === 'restore' ? () => { tf = stack.pop() ?? tf; }
      : k === 'fillRect' ? (...a) => rects.push({ a, scale: tf[0], fill: o.fillStyle })
      : k === 'fillText' ? (t, x, y) => rects.push({ text: String(t), x, y, scale: tf[0] })
      : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, rects };
}

test('desktop zoom: the map grows, names and health bars keep the size of the client (screen px)', async () => {
  const { ctx, rects } = fakeCanvas();
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const m = { player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [], openThrough: 0 };
  const bar = (view) => {
    rects.length = 0;
    view.draw(m, { name: 'T', hpFrac: 1, assetKey: 'outfit.knight' }, 0, 0);
    return rects.find((r) => r.fill === '#000' && r.a[2] === 28 && r.a[3] === 4);
  };
  const desk = createMapView(cat);
  desk.resize(2, { devW: 1920, devH: 1080 });
  const b = bar(desk);
  assert.equal(b.scale, 1, 'the bar is 28 x 4 screen px, not 56 x 8');
  assert.equal(b.a[0], (960 / 2 - 16 + 16) * 2 - 14, 'at the zoomed SQM of the character');
  const phone = createMapView(cat);
  phone.resize(2);
  assert.equal(bar(phone).scale, 2, 'the phone canvas is scaled by the page: text keeps growing with it');
});

test('desktop zoom: the spell words stay over the character (not pushed to the left edge)', async () => {
  const { ctx, rects } = fakeCanvas();
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const view = createMapView(cat);
  view.resize(4, { devW: 1920, devH: 1080 }); // big zoom: 480 logical px wide, 1920 text px
  const m = { player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [], openThrough: 0 };
  view.say('exura', m.player.sqm, 0);
  rects.length = 0;
  view.draw(m, { name: 'T', hpFrac: 1, assetKey: 'outfit.knight' }, 0, 10);
  const say = rects.find((r) => r.text === 'exura');
  assert.ok(say, 'drawn');
  assert.ok(Math.abs(say.x + 15 - 960) < 40, `centred on the character (x=${say.x})`);
});

test('lobby: ground with the hunt terrains and borders; names in screen px', async () => {
  const { lobbyGround, lobbyTerrainAt } = await import('../src/ui/lobby-view.js');
  const { LOBBY_MAP } = await import('../src/data/lobby.js');
  const sand = LOBBY_MAP.placements.find((p) => p.layer === 'ground' && p.variant === 'sand');
  assert.equal(lobbyTerrainAt(sand.x, sand.y), 'dirt');
  assert.match(lobbyGround(sand.x, sand.y)[0], /^tile\.dirt_[1-4]$/);
  assert.ok(lobbyGround(sand.x, sand.y).some((k) => k.startsWith('tile.grass_border_')), 'grass lays its border on the road');
  assert.equal(lobbyTerrainAt(-5, -5), 'grass');
});
