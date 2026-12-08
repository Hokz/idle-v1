import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { decodePng, encodePng, crop } from '../tools/png.mjs';

const dir = new URL('../assets/sprites/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('sprites.json', dir), 'utf8'));
const map = JSON.parse(readFileSync(new URL('../tools/sprite-map.json', import.meta.url), 'utf8'));

test('sprites.json lists every id of the sprite map, and nothing else', () => {
  const expected = Object.values(map.groups).flatMap((g) => Object.keys(g)).sort();
  assert.deepEqual(Object.keys(manifest.sprites).sort(), expected);
});

test('every listed PNG exists, is transparent RGBA and matches width*frames x height', () => {
  for (const [id, s] of Object.entries(manifest.sprites)) {
    const file = new URL(s.file, dir);
    assert.ok(existsSync(file), `${id}: missing ${s.file}`);
    const img = decodePng(readFileSync(file));
    assert.equal(img.width, s.width * s.frames, `${id} width`);
    assert.equal(img.height, s.height, `${id} height`);
    let transparent = 0, opaque = 0;
    for (let i = 3; i < img.data.length; i += 4) img.data[i] ? opaque++ : transparent++;
    assert.ok(opaque > 0, `${id} is empty`);
    if (!id.startsWith('slot_') && s.group !== 'tiles') assert.ok(transparent > 0, `${id} has no transparent background`);
  }
});

test('no stray PNG in assets/sprites', () => {
  const files = new Set(Object.values(manifest.sprites).map((s) => s.file));
  for (const f of readdirSync(dir)) if (f.endsWith('.png')) assert.ok(files.has(f), `stray ${f}`);
});

test('required sets: 4 outfits, 2-3 monsters + 1 boss per hunt', () => {
  const g = (name) => Object.keys(map.groups[name]);
  assert.deepEqual(g('outfits').sort(), ['druid', 'knight', 'paladin', 'sorcerer']);
  const hunts = {
    rats: ['rat', 'cave_rat', 'rat_king'],
    worms: ['worm', 'carrion_worm', 'worm_mother'],
    cyclops: ['cyclops', 'cyclops_brute', 'cyclops_chief'],
    dragons: ['dragon_hatchling', 'dragon', 'dragon_lord', 'elder_wyrm'],
    spiders: ['giant_spider', 'poison_spider', 'spider_queen'],
    demons: ['demon', 'fire_imp', 'archdemon'],
  };
  for (const ids of Object.values(hunts)) for (const id of ids) assert.ok(manifest.sprites[id], id);
  assert.ok(g('items').length >= 40);
});

test('PNG encoder/decoder round-trips pixels exactly', () => {
  const img = decodePng(readFileSync(new URL('rat.png', dir)));
  const again = decodePng(encodePng(crop(img, 0, 0, img.width, img.height)));
  assert.deepEqual(again, img);
});
