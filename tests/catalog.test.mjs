import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseGameAssets, resolve, validateGameAssets, IncompatibleVersionError, KEY_RE, applyLocalPack, fitPlacement } from '../src/assets/catalog.mjs';
import { loadCatalog, GAME_ASSETS } from './helpers.mjs';

const raw = () => JSON.parse(readFileSync(GAME_ASSETS, 'utf8'));

test('game-assets.json loads, every key is valid and every visual exists in its pack', async () => {
  const cat = await loadCatalog();
  assert.equal(cat.doc.format, 'gi.game-assets');
  assert.deepEqual(validateGameAssets(cat), []);
  for (const k of Object.keys(cat.assets)) assert.match(k, KEY_RE);
});

test('every pack records origin, license and permission', async () => {
  const cat = await loadCatalog();
  for (const [id, p] of Object.entries(cat.packs)) {
    for (const f of ['origin', 'license', 'permission']) assert.ok(p.provenance?.[f], `${id}: provenance.${f}`);
    assert.ok(cat.packManifests[id], `${id}: manifest not loaded`);
  }
});

test('the game bundle holds no client data: no source ids, no client files', () => {
  const doc = raw();
  const text = JSON.stringify(doc);
  for (const banned of ['appearanceId', 'spriteIds', 'sourceKey', '"source"']) assert.ok(!text.includes(banned), banned);
  const root = fileURLToPath(new URL('../', import.meta.url));
  const walk = (d) => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (f === '.git' || f === 'node_modules' || p.endsWith('local-sprites') || p.endsWith(join('tests', 'out'))) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const f of walk(root)) {
    assert.ok(!/(\.bmp\.lzma|appearances-.*\.dat|staticdata-.*\.dat|catalog-content\.json|spell-icons-\d+x\d+\.png|spellgroup-icons-.*\.png|modifications\.png)$/.test(f), `client file in repo: ${f}`);
  }
});

test('world rules are separate from visuals and stay unknown without an approved source', () => {
  for (const [k, e] of Object.entries(raw().assets)) {
    if (e.kind === 'ui' || e.kind === 'spell' || e.removed) continue;
    assert.ok(e.world, `${k}: world block`);
    assert.equal(e.world.rulesSource, null, k);
    for (const f of ['collision', 'blocksProjectiles', 'speed', 'stackable', 'interaction']) assert.equal(e.world[f], 'unknown', `${k}.${f}`);
  }
});

test('resolve: ok, visual pending, unknown key, removed key, removed variant', async () => {
  const cat = await loadCatalog();
  assert.equal(resolve(cat, 'creature.rat').status, 'ok');
  assert.equal(resolve(cat, { key: 'tile.floor', variant: 'sand' }).status, 'ok');
  cat.assets['creature.no_art_yet'] = { kind: 'creature', visual: null, visualStatus: 'pending', pendingReason: 'sem arte' };
  const pend = resolve(cat, 'creature.no_art_yet');
  assert.equal(pend.status, 'visual-pending');
  assert.equal(pend.reason, 'sem arte');
  assert.deepEqual(resolve(cat, 'boss.dragons'), { status: 'removed', key: 'boss.dragons', replacedBy: 'boss.elder_wyrm' });
  assert.equal(resolve(cat, 'creature.does_not_exist').status, 'unknown-key');
  assert.equal(resolve(cat, { key: 'tile.floor', variant: 'lava' }).status, 'variant-removed');
  cat.assets['item.old_sword'] = { removed: true, replacedBy: 'item.sword' };
  assert.deepEqual(resolve(cat, 'item.old_sword'), { status: 'removed', key: 'item.old_sword', replacedBy: 'item.sword' });
});

test('version policy: other major refused, newer minor read with unknown fields kept', () => {
  const doc = raw();
  assert.throws(() => parseGameAssets({ ...doc, version: '2.0' }), IncompatibleVersionError);
  assert.throws(() => parseGameAssets({ ...doc, format: 'something.else' }), IncompatibleVersionError);
  const newer = { ...doc, version: '1.7', futureField: { a: 1 } };
  const cat = parseGameAssets(newer);
  assert.equal(cat.version.minor, 7);
  assert.deepEqual(cat.doc.futureField, { a: 1 });
});

test('local pack: repoints only the keys it lists, leaves the bundle alone, ignores bad input', async () => {
  const cat = await loadCatalog();
  const local = {
    tile: 32, fit: true,
    sprites: { r: { file: 'r.png', width: 32, height: 32, frames: 2, facing: 'west' } },
    assets: { 'creature.rat': 'r', 'creature.nope': 'r', 'creature.cave_rat': 'missing' },
  };
  const out = applyLocalPack(cat, local, new URL('http://x/local-sprites/pack.json'));
  assert.deepEqual(out.localApplied, ['creature.rat']);
  const r = resolve(out, 'creature.rat');
  assert.equal(r.status, 'ok');
  assert.equal(r.visual.pack, 'local');
  assert.equal(r.fit, true);
  assert.equal(out.packBase.local.href, 'http://x/local-sprites/');
  assert.equal(resolve(out, 'creature.cave_rat').visual.pack, resolve(cat, 'creature.cave_rat').visual.pack);
  assert.notEqual(resolve(cat, 'creature.rat').visual.pack, 'local');
  assert.equal(applyLocalPack(cat, null, new URL('http://x/')), cat);
  assert.equal(applyLocalPack(cat, { sprites: {} }, new URL('http://x/')), cat);
});

test('fitPlacement: any sprite size fits the cell, bottom-centred, mirrored by facing', () => {
  const big = fitPlacement({ width: 64, height: 64, frames: 2, facing: 'west' }, { tile: 16, scale: 5, frame: 1, facing: 'east' });
  assert.deepEqual([big.sx, big.dx, big.dy, big.dw, big.dh, big.flipX], [64, 0, 0, 80, 80, true]);
  const small = fitPlacement({ width: 32, height: 32, frames: 1, facing: 'west' }, { tile: 16, scale: 2, facing: 'west' });
  assert.deepEqual([small.dw, small.dh, small.flipX], [32, 32, false]);
});
