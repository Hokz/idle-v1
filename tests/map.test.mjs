// Map Editor contract: save, reload, broken references and moved files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { newMap, place, serializeMap, parseMap, checkMap, MapVersionError } from '../src/map/mapfile.mjs';
import { resolve } from '../src/assets/catalog.mjs';
import { loadCatalog, loadImage } from './helpers.mjs';

function sample() {
  const m = newMap(8, 8);
  place(m, { x: 0, y: 0, layer: 'ground', key: 'tile.floor', variant: 'sand' });
  place(m, { x: 5, y: 5, layer: 'objects', key: 'object.boulder' });
  place(m, { x: 2, y: 3, layer: 'creatures', key: 'creature.rat', facing: 'east' });
  return m;
}
const refs = (m) => m.placements.map(({ x, y, layer, key, variant, facing }) => ({ x, y, layer, key, variant, facing }))
  .sort((a, b) => a.layer.localeCompare(b.layer) || a.y - b.y || a.x - b.x);

test('round trip: tile, object and creature keep keys, positions, layers and variants', async () => {
  const cat = await loadCatalog();
  const m = sample();
  const text = serializeMap(m);
  const back = parseMap(text);
  assert.deepEqual(refs(back), refs(m));
  assert.equal(serializeMap(back), text, 'saving again gives the same bytes');
  assert.deepEqual(checkMap(back, cat), []);
  assert.equal(back.placements.find((p) => p.key === 'tile.floor').variant, 'sand');
});

test('moving PNGs and a whole pack folder does not break a saved map', async () => {
  const src = fileURLToPath(new URL('../assets/', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'gi-move-'));
  try {
    cpSync(src, join(dir, 'assets'), { recursive: true });
    const text = serializeMap(sample());
    const before = await loadCatalog(pathToFileURL(join(dir, 'assets/catalog/game-assets.json')));
    const ratBefore = loadImage(before, resolve(before, 'creature.rat'));
    // 1) move one PNG to a sub-folder and update only the pack manifest
    mkdirSync(join(dir, 'assets/sprites/moved'), { recursive: true });
    renameSync(join(dir, 'assets/sprites/rat.png'), join(dir, 'assets/sprites/moved/rat.png'));
    const sj = JSON.parse(readFileSync(join(dir, 'assets/sprites/sprites.json'), 'utf8'));
    sj.sprites.rat.file = 'moved/rat.png';
    writeFileSync(join(dir, 'assets/sprites/sprites.json'), JSON.stringify(sj));
    // 2) move the whole original pack and update only the pack entry
    mkdirSync(join(dir, 'assets/art'), { recursive: true });
    renameSync(join(dir, 'assets/packs/gi-original'), join(dir, 'assets/art/original'));
    const ga = JSON.parse(readFileSync(join(dir, 'assets/catalog/game-assets.json'), 'utf8'));
    ga.packs['gi-original'].manifest = '../art/original/pack.json';
    writeFileSync(join(dir, 'assets/catalog/game-assets.json'), JSON.stringify(ga));

    const cat = await loadCatalog(pathToFileURL(join(dir, 'assets/catalog/game-assets.json')));
    const map = parseMap(text);
    assert.deepEqual(checkMap(map, cat), []);
    assert.deepEqual(loadImage(cat, resolve(cat, 'creature.rat')), ratBefore, 'same pixels after the move');
    assert.equal(loadImage(cat, resolve(cat, 'object.boulder')).width, 32);
    assert.equal(serializeMap(map), text, 'the map file itself never changed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('broken references are reported and saved back unchanged', async () => {
  const cat = await loadCatalog();
  cat.assets['item.old_sword'] = { removed: true, replacedBy: 'item.sword' };
  delete cat.assets['tile.floor'].variants.sand;
  cat.assets['creature.no_art_yet'] = { kind: 'creature', visual: null, visualStatus: 'pending' };
  const original = JSON.stringify({
    format: 'gi.map', version: '1.0', width: 4, height: 4, layers: ['ground', 'objects', 'creatures'], editorNote: 'kept',
    placements: [
      { x: 0, y: 0, layer: 'ground', key: 'tile.floor', variant: 'sand' },
      { x: 1, y: 0, layer: 'objects', key: 'item.old_sword' },
      { x: 2, y: 0, layer: 'creatures', key: 'creature.ghost_of_nothing', facing: 'east', customTag: 7 },
      { x: 3, y: 0, layer: 'creatures', key: 'creature.no_art_yet' },
      { x: 3, y: 3, layer: 'creatures', key: 'creature.rat' },
    ],
  }, null, 1) + '\n';
  const map = parseMap(original);
  const issues = checkMap(map, cat);
  assert.deepEqual(issues.map((i) => [i.key, i.status]), [
    ['tile.floor', 'variant-removed'],
    ['item.old_sword', 'removed'],
    ['creature.ghost_of_nothing', 'unknown-key'],
    ['creature.no_art_yet', 'visual-pending'],
  ]);
  assert.equal(issues[1].replacedBy, 'item.sword');
  const saved = serializeMap(map);
  assert.equal(saved, original, 'an editor that saves without edits keeps every original value');
  assert.equal(JSON.parse(saved).placements[2].customTag, 7);
});

test('maps of another major version are refused', () => {
  assert.throws(() => parseMap({ format: 'gi.map', version: '2.0', placements: [] }), MapVersionError);
  assert.equal(parseMap({ format: 'gi.map', version: '1.4', width: 1, height: 1, placements: [] }).version, '1.4');
});

test('the demo map used by the page resolves completely', async () => {
  const cat = await loadCatalog();
  const map = parseMap(readFileSync(new URL('../assets/maps/demo.json', import.meta.url), 'utf8'));
  assert.deepEqual(checkMap(map, cat), []);
});
