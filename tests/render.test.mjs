// Direction and anchoring through placement() + blit(), the geometry the canvas renderer uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, placement, blit } from '../src/assets/catalog.mjs';
import { loadCatalog, loadImage } from './helpers.mjs';

const fb = (w, h) => ({ width: w, height: h, data: new Uint8Array(w * h * 4) });
const px = (img, x, y) => Array.from(img.data.slice((y * img.width + x) * 4, (y * img.width + x) * 4 + 4));

test('asymmetric sprite: facing east mirrors the west-facing rat, west keeps it', async () => {
  const cat = await loadCatalog();
  const r = resolve(cat, 'creature.rat');
  assert.equal(r.sprite.facing, 'west');
  const img = loadImage(cat, r);
  let asym = false;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (px(img, x, y)[3] !== px(img, 15 - x, y)[3]) asym = true;
  assert.ok(asym, 'the test sprite must be asymmetric');
  for (const facing of ['west', 'east']) {
    const f = fb(48, 48);
    const p = placement(r.sprite, { tx: 1, ty: 1, facing });
    assert.equal(p.flipX, facing === 'east');
    blit(f, img, p);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const sx = facing === 'east' ? 15 - x : x;
      const want = px(img, sx, y);
      if (want[3]) assert.deepEqual(px(f, 16 + x, 16 + y), want, `${facing} ${x},${y}`);
    }
  }
  assert.equal(placement(r.sprite, { facing: 'north' }).directionFallback, true);
});

test('multi-cell sprite: 32x32 boulder anchored at its bottom-right cell', async () => {
  const cat = await loadCatalog();
  const r = resolve(cat, 'object.boulder');
  assert.equal(r.sprite.width, 32);
  assert.equal(r.sprite.height, 32);
  const img = loadImage(cat, r);
  assert.equal(img.width, 32);
  assert.equal(img.height, 32);
  const p = placement(r.sprite, { tx: 5, ty: 5, tile: 16 });
  assert.deepEqual(p.cells, { x0: 4, y0: 4, x1: 5, y1: 5 });
  const f = fb(128, 128);
  blit(f, img, p);
  let drawn = 0;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const inside = x >= 64 && x < 96 && y >= 64 && y < 96;
    const got = px(f, x, y);
    if (!inside) { assert.equal(got[3], 0, `pixel outside the footprint at ${x},${y}`); continue; }
    const want = px(img, x - 64, y - 64);
    if (want[3]) { assert.deepEqual(got, want); drawn++; } else assert.equal(got[3], 0, 'transparency kept');
  }
  assert.ok(drawn > 300);
});

test('integer scaling keeps native pixels (nearest neighbour, no smoothing)', async () => {
  const cat = await loadCatalog();
  const r = resolve(cat, 'item.gold_coin');
  const img = loadImage(cat, r);
  const p = placement(r.sprite, { tx: 0, ty: 0, scale: 4 });
  assert.equal(p.dw, 64);
  const f = fb(64, 64);
  blit(f, img, p);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const want = px(img, x >> 2, y >> 2);
    if (want[3]) assert.deepEqual(px(f, x, y), want);
  }
});
