import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from '../src/assets/catalog.mjs';
import { layerOf, stackOrder, phaseFrame, stripFrame, MAX_ELEVATION } from '../src/ui/tile-stack.mjs';
import { bordersAt } from '../src/map/borders.mjs';
import { groundKey, terrainAt, TERRAIN_RANK, GROUND_VARIANTS, objectAt, walkable, blocksSight, OBJECT_FLAGS } from '../src/data/map.js';
import { loadCatalog } from './helpers.mjs';

const META = {
  'object.top': { top: true },
  'object.bottom': { bottom: true },
  'item.parcel': { elevation: 8 },
  'item.box': { elevation: 20 },
};

test('E2: the stack draws in the client order: ground, border, bottom, common, creature, top', () => {
  const { order } = stackOrder([
    { key: 'object.top' }, { key: 'creature.rat' }, { key: 'item.parcel' }, { key: 'object.bottom' },
    { key: 'tile.grass_border_n' }, { key: 'tile.grass_1' },
  ], META);
  assert.deepEqual(order.map((t) => t.key), ['tile.grass_1', 'tile.grass_border_n', 'object.bottom', 'item.parcel', 'creature.rat', 'object.top']);
  assert.deepEqual(order.map((t) => t.layer), ['ground', 'clip', 'bottom', 'common', 'creature', 'top']);
});

test('E2: an item with elevation 8 lifts what comes after it by 8 px, never past 24', () => {
  const a = stackOrder([{ key: 'tile.grass_1' }, { key: 'item.parcel' }, { key: 'creature.rat' }], META).order;
  assert.deepEqual(a.map((t) => t.lift), [0, 0, 8]);
  const b = stackOrder([{ key: 'item.parcel' }, { key: 'item.box' }, { key: 'item.parcel' }, { key: 'object.top' }], META);
  assert.deepEqual(b.order.map((t) => t.lift), [0, 8, 24, 24]);
  assert.equal(b.lift, MAX_ELEVATION);
});

test('E2: without meta.json the layers are the old ones (tiles under, every object common, no lift)', () => {
  for (const meta of [null, undefined, {}]) {
    assert.equal(layerOf(meta, 'tile.grass_1'), 'ground');
    assert.equal(layerOf(meta, 'tile.stone_border_se'), 'clip');
    assert.equal(layerOf(meta, 'object.boulder'), 'common');
    assert.equal(layerOf(meta, 'creature.rat'), 'creature');
    assert.deepEqual(stackOrder([{ key: 'item.parcel' }, { key: 'creature.rat' }], meta).order.map((t) => t.lift), [0, 0]);
    assert.equal(stripFrame(meta?.x, 2, { anim: 5 }), 1, 'the map counter, as before');
  }
});

test('E2: two neighbouring terrains draw a border; corners only when no side covers them', () => {
  const T = (x, y) => (x >= 1 ? 'grass' : 'dirt'); // grass to the east
  assert.deepEqual(bordersAt(T, 0, 0, TERRAIN_RANK), ['tile.grass_border_e']);
  assert.deepEqual(bordersAt(T, 1, 0, TERRAIN_RANK), [], 'the higher terrain gets no border');
  const one = (x, y) => (x === 1 && y === 1 ? 'grass' : 'dirt'); // a single grass SQM to the south-east
  assert.deepEqual(bordersAt(one, 0, 0, TERRAIN_RANK), ['tile.grass_border_se']);
  const L = (x, y) => (x === 1 || y === 1 ? 'stone' : 'dirt'); // stone east and south: two sides, no corner
  assert.deepEqual(bordersAt(L, 0, 0, TERRAIN_RANK), ['tile.stone_border_e', 'tile.stone_border_s']);
  const both = (x, y) => (y < 0 ? 'stone' : y > 0 ? 'grass' : 'dirt'); // lower terrain first
  assert.deepEqual(bordersAt(both, 0, 0, TERRAIN_RANK), ['tile.grass_border_s', 'tile.stone_border_n']);
});

test('E2: the hunt ground varies by SQM (fixed hash) and every key it uses has repo art', async () => {
  const cat = await loadCatalog();
  const seen = new Set();
  for (let x = -20; x < 200; x++) for (let y = -3; y < 14; y++) {
    const k = groundKey(x, y);
    assert.equal(k, groundKey(x, y));
    assert.ok(k.startsWith(`tile.${terrainAt(x, y)}_`), k);
    seen.add(k);
    for (const b of bordersAt(terrainAt, x, y, TERRAIN_RANK)) seen.add(b);
  }
  for (const t of TERRAIN_RANK) for (let v = 1; v <= GROUND_VARIANTS; v++) assert.ok(seen.has(`tile.${t}_${v}`), `${t} ${v} used`);
  assert.ok([...seen].some((k) => k.includes('_border_')), 'borders on the hunt map');
  for (const k of seen) {
    const r = resolve(cat, k);
    assert.equal(r.status, 'ok', k);
    assert.equal(r.visual.pack, 'gi-original', k);
  }
});

test('E2: walking and sight come from the objects flags (unpass/unsight), same SQM as before', () => {
  for (let x = -5; x < 170; x++) for (let y = 0; y < 11; y++) {
    const o = objectAt(x, y);
    assert.equal(walkable(x, y), !o || !OBJECT_FLAGS[o].unpass, `${x},${y}`);
    assert.equal(blocksSight(x, y), Boolean(o), `${x},${y}`);
  }
});

test('E2: a 100 ms animation changes frame 10 times a second; [min, max] phases draw in range', () => {
  const st = {};
  let changes = 0, last = phaseFrame(st, [100, 100, 100, 100], 0);
  for (let t = 1; t <= 1000; t++) { const f = phaseFrame(st, [100, 100, 100, 100], t); if (f !== last) changes++; last = f; }
  assert.equal(changes, 10);
  const r = {};
  phaseFrame(r, [[200, 400], 100], 0, () => 0.999);
  assert.equal(r.until, 400);
  const lo = {};
  phaseFrame(lo, [[200, 400], 100], 0, () => 0);
  assert.equal(lo.until, 200);
});

test('E2: a ground strip holds phases x patterns, picked by the SQM', () => {
  const m = { phases: [100, 100], patternW: 4, patternH: 4 };
  assert.equal(stripFrame(m, 32, { x: 5, y: 2, phase: 1 }), 16 + 2 * 4 + 1);
  assert.equal(stripFrame(m, 32, { x: -1, y: -1, phase: 0 }), 15);
  assert.equal(stripFrame({ phases: [100, 100, 100], patternW: 2 }, 3, { phase: 2 }), 2, 'patterns not in the strip: the phase');
});

function fakeCanvas() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : k === 'measureText' ? (t) => ({ width: String(t).length * 6 }) : k === 'drawImage' ? (...a) => calls.push(a) : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, calls };
}

test('E2: on the map a top item covers the creature on its SQM and an item with elevation lifts it', async () => {
  const { ctx, calls } = fakeCanvas();
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const file = (k) => resolve(cat, k).sprite.file;
  const corpse = 'object.corpse_rat_1';
  const rat = { uid: 1, name: 'Rat', assetKey: 'creature.rat', x: 8, y: 5, sqm: { x: 8, y: 5 }, hp: 10, maxHp: 10, facing: 'west' };
  const m = { player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [rat], corpses: [{ x: 8, y: 5, assetKey: corpse }], openThrough: 0 };
  const run = async (meta) => {
    const view = createMapView({ ...cat, meta });
    view.draw(m, { name: 'T', hpFrac: 1, assetKey: 'outfit.knight' }, 0, 0);
    await new Promise((r) => setTimeout(r, 20));
    calls.length = 0;
    view.draw(m, { name: 'T', hpFrac: 1, assetKey: 'outfit.knight' }, 0, 10);
    const i = (f) => calls.findIndex((a) => a[0]._src.endsWith(f));
    return { corpse: i(file(corpse)), rat: i(file('creature.rat')), ratY: calls[i(file('creature.rat'))]?.[6] };
  };
  const plain = await run(undefined);
  assert.ok(plain.corpse >= 0 && plain.rat > plain.corpse, 'no meta: corpse under the rat, as before');
  const top = await run({ [corpse]: { top: true } });
  assert.ok(top.corpse > top.rat, 'a top item is drawn after (over) the creature');
  const lifted = await run({ [corpse]: { elevation: 8 } });
  assert.equal(lifted.ratY, plain.ratY - 8, 'the rat stands 8 px higher');
});

test('E2: a magic effect with client phases plays each frame for its own time (22 x 40 ms), else 75 ms', async () => {
  const { effectFrameByPhases, effectFrame } = await import('../src/ui/fx.js');
  const ph = Array(22).fill(40);
  assert.equal(effectFrameByPhases(0, ph), 0);
  assert.equal(effectFrameByPhases(41, ph), 1);
  assert.equal(effectFrameByPhases(879, ph), 21);
  assert.equal(effectFrameByPhases(880, ph), null);
  assert.equal(effectFrameByPhases(120, [[100, 300], 50]), 1, 'a [min, max] phase lasts its min');
  assert.equal(effectFrame(80, 6), 1, 'no meta: 75 ms per frame as before');
});
