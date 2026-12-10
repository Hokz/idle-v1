import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLight, ambientRgb, lightKey, LIGHT_DOWNSCALE } from '../src/ui/light.js';
import { applyTuning, tuningGroups } from '../src/data/tuning.js';
import * as B from '../src/data/balance.js';
import { from8bit } from '../src/data/colors.js';
import { loadCatalog } from './helpers.mjs';

// A canvas context that records what is drawn on it.
function recorder() {
  const log = [];
  const ctx = new Proxy({ state: {} }, {
    get: (o, k) => {
      if (k in o.state) return o.state[k];
      if (k === 'createRadialGradient') return (...a) => { const g = { a, stops: [], addColorStop: (p, c) => g.stops.push([p, c]) }; log.push({ gradient: g }); return g; };
      if (k === 'getContext') return () => ctx;
      return (...a) => log.push({ [k]: a, op: o.state.globalCompositeOperation, fill: o.state.fillStyle });
    },
    set: (o, k, v) => { o.state[k] = v; return true; },
  });
  return { ctx, log };
}
const OPTS = { on: 1, ambient: 40, color: 215, scale: 1, sqmPx: 32, w: 480, h: 352 };

test('E3: at full ambient light, or switched off, nothing is laid over the scene', () => {
  const scene = recorder();
  const light = createLight(() => recorder().ctx);
  assert.equal(light.draw(scene.ctx, [{ x: 10, y: 10, brightness: 3, color: 206 }], { ...OPTS, ambient: 255 }), false);
  assert.equal(light.draw(scene.ctx, [], { ...OPTS, on: 0 }), false);
  assert.equal(scene.log.length, 0, 'the scene is exactly the scene');
  assert.equal(light.redraws, 0);
});

test('E3: a torch on the floor lights the SQM around it; the map is laid with multiply at a quarter size', () => {
  const scene = recorder();
  const map = recorder();
  map.ctx.width = 0; map.ctx.height = 0;
  const light = createLight(() => map.ctx);
  const torch = { x: 5 * 32 + 16, y: 4 * 32 + 16, brightness: 3, color: 206 };
  assert.equal(light.draw(scene.ctx, [torch], OPTS), true);
  assert.equal(map.ctx.width, 480 / LIGHT_DOWNSCALE);
  const fill = map.log.find((e) => e.fillRect && e.op === 'source-over');
  const [r, g, b] = ambientRgb(40, 215);
  assert.equal(fill.fill, `rgb(${r},${g},${b})`, 'the dark first');
  const grad = map.log.find((e) => e.gradient).gradient;
  assert.deepEqual(grad.a, [torch.x, torch.y, 0, torch.x, torch.y, 96], 'radius = brightness x SQM');
  assert.match(grad.stops[0][1], /^rgba\(255,204,102,1\)$/, `colour 206 = ${from8bit(206)}`);
  assert.ok(map.log.some((e) => e.fillRect && e.op === 'lighter'), 'glows add up');
  const laid = scene.log.find((e) => e.drawImage);
  assert.equal(laid.op, 'multiply');
  assert.deepEqual(laid.drawImage.slice(1), [0, 0, 480, 352]);
});

test('E3: the light map is not redrawn while nothing changes', () => {
  const light = createLight(() => recorder().ctx);
  const scene = recorder();
  const src = [{ x: 100, y: 100, brightness: 2, color: 215 }];
  for (let i = 0; i < 10; i++) light.draw(scene.ctx, src, OPTS);
  assert.equal(light.redraws, 1);
  light.draw(scene.ctx, [{ ...src[0], x: 132 }], OPTS);
  assert.equal(light.redraws, 2, 'a source moved');
  light.draw(scene.ctx, [{ ...src[0], x: 132 }], { ...OPTS, ambient: 60 });
  assert.equal(light.redraws, 3, 'the ambient changed');
  assert.notEqual(lightKey(src, 40, 1, 480, 352), lightKey(src, 40, 2, 480, 352));
});

test('E3: AMBIENT_LIGHT, LIGHT_SCALE and LIGHT_ON are on the Ajustes screen and reach the map view', async () => {
  const { createCharacter, selectHunt, mapView } = await import('../src/engine/engine.js');
  const hunt = selectHunt(createCharacter({ name: 'L', vocation: 'knight', seed: 1 }), 'rats');
  assert.deepEqual(mapView(hunt).light, { on: 1, ambient: B.AMBIENT_LIGHT, color: 215, scale: 1, player: B.PLAYER_LIGHT });
  const g = tuningGroups().find((x) => x.id === 'luz');
  assert.deepEqual(Object.keys(g.fields).sort(), ['AMBIENT_LIGHT', 'LIGHT_ON', 'LIGHT_SCALE']);
  applyTuning({ luz: { AMBIENT_LIGHT: 255, LIGHT_ON: 0 } });
  assert.equal(B.AMBIENT_LIGHT, 255);
  assert.equal(B.LIGHT_ON, 0);
  assert.equal(mapView(hunt).light.on, 0);
  applyTuning({});
  assert.equal(B.LIGHT_ON, 1);
});

test('E3: on the map the character always has light, and an item with the light flag glows', async () => {
  const scene = recorder();
  const lightMaps = [];
  globalThis.document = { createElement: () => { const r = recorder(); lightMaps.push(r); return { width: 0, height: 0, style: {}, getContext: () => r.ctx }; } };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const sceneCanvas = scene.ctx;
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const view = createMapView({ ...cat, meta: { 'object.corpse_rat_1': { light: { brightness: 4, color: 206 } } } });
  void sceneCanvas;
  const m = { player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [], corpses: [{ x: 9, y: 5, assetKey: 'object.corpse_rat_1' }], openThrough: 0,
    light: { on: 1, ambient: 40, color: 215, scale: 1, player: B.PLAYER_LIGHT } };
  view.draw(m, { name: 'T', hpFrac: 1, assetKey: 'outfit.knight' }, 0, 0);
  const lm = lightMaps.find((r) => r.log.some((e) => e.gradient));
  assert.ok(lm, 'a light map was drawn');
  const radii = lm.log.filter((e) => e.gradient).map((e) => e.gradient.a[5]);
  assert.deepEqual(radii.sort((a, b) => a - b), [B.PLAYER_LIGHT.brightness * 32, 4 * 32], 'the character and the glowing item');
});
