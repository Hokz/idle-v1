import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from '../src/assets/catalog.mjs';
import { forgeMarker, FORGE_ICON_PX, FORGE_COUNT_GAP, FORGE_ICON_DY } from '../src/ui/map-view.js';
import { loadCatalog } from './helpers.mjs';

test('D2: forgeMarker sits right of the health bar, 5 px down; count 2 px right of the icon, none for fiendish', () => {
  assert.equal(forgeMarker({ stacks: 0 }, 100, 50), null);
  const inf = forgeMarker({ stacks: 3 }, 100, 50);
  assert.deepEqual(inf, { key: 'ui.icon_influenced', x: 100, y: 50 + FORGE_ICON_DY, count: '3', countX: 100 + FORGE_ICON_PX + FORGE_COUNT_GAP });
  const fie = forgeMarker({ fiendish: true, stacks: 0 }, 100, 50);
  assert.equal(fie.key, 'ui.icon_fiendish');
  assert.equal(fie.count, null);
});

test('D2: the two marker keys have original 11x11 art in the repo, no client PNG', async () => {
  const cat = await loadCatalog();
  for (const k of ['ui.icon_influenced', 'ui.icon_fiendish']) {
    const r = resolve(cat, k);
    assert.equal(r.status, 'ok', k);
    assert.equal(r.visual.pack, 'gi-original', k);
    assert.deepEqual([r.sprite.width, r.sprite.height], [11, 11], k);
  }
});

function fakeCanvas() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : k === 'fillText' ? (t, x, y) => calls.push({ text: String(t), x, y, fill: o.fillStyle, shadow: o.shadowColor }) : k === 'measureText' ? (t) => ({ width: String(t).length * 6 }) : k === 'drawImage' ? (...a) => calls.push({ img: a }) : k === 'save' ? () => calls.push({ save: true }) : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, calls };
}

test('D2: the map draws the icon right of the bar with the count 3 beside it; fiendish: icon, no number, orange name glow', async () => {
  const { ctx, calls } = fakeCanvas();
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const view = createMapView(cat);
  const crit = (o) => ({ uid: 1, name: 'Rat', assetKey: 'creature.rat', x: 8, y: 5, sqm: { x: 8, y: 5 }, hp: 10, maxHp: 10, facing: 'west', ...o });
  const m = (c) => ({ player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [c], walking: false, openThrough: 0 });
  const player = { name: 'T', hpFrac: 1 };
  view.draw(m(crit({ stacks: 3 })), player, 0, 0);
  await new Promise((r) => setTimeout(r, 20)); // icons load
  calls.length = 0;
  view.draw(m(crit({ stacks: 3 })), player, 0, 10);
  const icon = calls.find((c) => c.img && c.img[7] === 11 && c.img[8] === 11);
  assert.ok(icon, '11x11 icon drawn');
  const three = calls.filter((c) => c.text === '3');
  assert.ok(three.length > 0, 'count 3 drawn');
  assert.ok(three.every((c) => c.x > icon.img[5] + 11), 'count right of the icon, outside it');
  assert.ok(!calls.some((c) => c.text === '!'), 'no old badge');

  calls.length = 0;
  view.draw(m(crit({ fiendish: true, stacks: 0 })), player, 0, 20);
  await new Promise((r) => setTimeout(r, 20));
  calls.length = 0;
  view.draw(m(crit({ fiendish: true, stacks: 0 })), player, 0, 30);
  assert.equal(calls.filter((c) => c.img && c.img[7] === 11).length, 1, 'fiendish icon');
  assert.ok(!calls.some((c) => /^\d$/.test(c.text ?? '')), 'fiendish shows no number');
  assert.ok(calls.some((c) => c.text === 'Rat' && c.shadow === '#ff8a1f'), 'orange glow on the name');
});

test('D2: the Battle List shows the same icon with the count beside it', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { forgeBadgeEl } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  assert.equal(forgeBadgeEl(cat, { stacks: 0 }), null);
  const inf = forgeBadgeEl(cat, { stacks: 4 });
  const img = findAll(inf, (n) => n.tagName === 'IMG')[0];
  assert.match(img.attributes.src, /icon_influenced\.png$/);
  assert.equal(findAll(inf, (n) => n.tagName === 'B')[0].textContent, '4');
  const fie = forgeBadgeEl(cat, { fiendish: true });
  assert.match(findAll(fie, (n) => n.tagName === 'IMG')[0].attributes.src, /icon_fiendish\.png$/);
  assert.equal(findAll(fie, (n) => n.tagName === 'B').length, 0, 'fiendish: no number');
});
