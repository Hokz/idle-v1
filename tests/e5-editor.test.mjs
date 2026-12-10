import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newMap, parseMap, serializeMap, COLLISION_KEY } from '../src/map/mapfile.mjs';
import { huntGeometry } from '../src/map/hunt-map.mjs';
import { bordersAt } from '../src/map/borders.mjs';
import { TERRAIN_RANK } from '../src/data/map.js';
import { editorPalette, paint, erase, bucket, pick, brushKey, startMapEditor } from '../src/ui/map-editor.js';
import { installFakeDom, findAll } from './fake-dom.mjs';
import { loadCatalog } from './helpers.mjs';

test('E5 editor: the palette groups the catalog; borders and corpses are not offered', async () => {
  const p = editorPalette(await loadCatalog());
  assert.ok(p.ground.includes('terrain:grass') && p.ground.includes('terrain:dirt'));
  assert.ok(!p.ground.some((k) => k.includes('_border_')));
  assert.ok(p.objects.includes('object.wall') && !p.objects.some((k) => k.startsWith('object.corpse_')) && !p.objects.includes(COLLISION_KEY));
  assert.ok(p.creatures.includes('rat'));
});

test('E5 editor: paints, fills, erases and picks; ground borders follow the E2 rule', () => {
  const d = newMap(6, 4);
  bucket(d, 'ground', 0, 0, 'terrain:grass');
  assert.equal(d.placements.filter((p) => p.layer === 'ground').length, 24, 'the bucket filled the whole map');
  assert.match(pick(d, 'ground', 3, 2), /^terrain:grass$/);
  paint(d, 'ground', 2, 1, 'terrain:dirt');
  assert.equal(pick(d, 'ground', 2, 1), 'terrain:dirt');
  assert.equal(d.placements.find((p) => p.x === 2 && p.y === 1 && p.layer === 'ground').key, brushKey('terrain:dirt', 2, 1));
  const G = huntGeometry(d);
  assert.ok(bordersAt(G.terrainAt, 2, 1, TERRAIN_RANK).includes('tile.grass_border_n'), 'grass lays its border on the dirt');
  // bucket over the grass leaves the dirt alone
  bucket(d, 'ground', 0, 0, 'terrain:stone');
  assert.equal(pick(d, 'ground', 2, 1), 'terrain:dirt');
  assert.equal(pick(d, 'ground', 5, 3), 'terrain:stone');
  paint(d, 'objects', 4, 2, 'object.boulder');
  paint(d, 'collision', 4, 2);
  assert.equal(huntGeometry(d).walkable(4, 2), false);
  erase(d, 'collision', 4, 2);
  assert.equal(huntGeometry(d).walkable(4, 2), true);
  paint(d, 'spawns', 3, 1, { creature: 'rat', count: 3, respawn: 60 });
  paint(d, 'spawns', 3, 1, { creature: 'cave_rat', count: 2, respawn: 30 });
  assert.deepEqual(d.spawns, [{ x: 3, y: 1, creature: 'cave_rat', count: 2, respawn: 30 }], 'one spawn per SQM');
  assert.deepEqual(pick(d, 'spawns', 3, 1), { creature: 'cave_rat', count: 2, respawn: 30 });
  paint(d, 'start', 0, 2);
  assert.deepEqual(d.start, { x: 0, y: 2 });
});

test('E5 editor: opens, paints, saves and reads a map back without losing anything', async () => {
  installFakeDom();
  const cat = await loadCatalog();
  const rats = readFileSync(new URL('../assets/maps/rats.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout may have CRLF
  const root = document.createElement('main');
  const drawn = [];
  const st = await startMapEditor(root, { cat, fetchText: async () => rats, drawRef: async (ctx, c, key) => { drawn.push(key); } });
  const button = (name) => findAll(root, (n) => n.tagName === 'BUTTON' && n.attributes.name === name)[0];
  button('ed-open-rats').dispatch('click');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(serializeMap(st.doc), rats, 'opened unchanged');
  assert.ok(drawn.some((k) => k.includes('_border_')), 'borders drawn by the rule');
  const cv = findAll(root, (n) => n.tagName === 'CANVAS' && n.className === 'map-editor-canvas')[0];
  button('ed-layer-objects').dispatch('click');
  st.brush = 'object.boulder';
  const px = 16 * st.zoom;
  cv.dispatch('pointerdown', { clientX: 5 * px + 1, clientY: 3 * px + 1 });
  assert.equal(st.doc.placements.find((p) => p.layer === 'objects' && p.x === 5 && p.y === 3)?.key, 'object.boulder');
  const saved = serializeMap(st.doc);
  const back = parseMap(saved);
  assert.equal(serializeMap(back), saved, 'saved and read back the same');
  assert.deepEqual(back.spawns, parseMap(rats).spawns);
  assert.deepEqual(back.start, parseMap(rats).start);
});
