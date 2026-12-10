import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseMap, serializeMap, checkMap, place } from '../src/map/mapfile.mjs';
import { registerHuntMap, unregisterHuntMap, geometryOf, PROCEDURAL, loadHuntMaps } from '../src/map/hunt-map.mjs';
import { findPath } from '../src/map/path.mjs';
import { HUNTS } from '../src/data/hunts.js';
import * as eng from '../src/engine/engine.js';
import { loadCatalog } from './helpers.mjs';

const RATS = readFileSync(new URL('../assets/maps/rats.json', import.meta.url), 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout may have CRLF
const hunt = (id, steps = 0, level = 8) => {
  let s = eng.selectHunt(eng.createCharacter({ name: 'Teste', vocation: 'knight', seed: 7, level }), id);
  for (let i = 0; i < steps; i++) s = eng.step(s, 100);
  return s;
};

test('E5: the Rats map is a gi.map whose every reference resolves, and it reads back unchanged', async () => {
  const doc = parseMap(RATS);
  assert.equal(serializeMap(doc), RATS);
  assert.deepEqual(checkMap(doc, await loadCatalog()).filter((i) => i.layer !== 'collision'), [], 'the collision layer is never drawn');
  assert.equal(HUNTS.find((h) => h.id === 'rats').map, 'assets/maps/rats.json');
  const G = (registerHuntMap('rats', doc), geometryOf('rats'));
  try {
    assert.ok(G.walkable(doc.start.x, doc.start.y), 'the entrance is walkable');
    assert.ok(G.rooms > 1, 'doors cut it in areas');
    for (let n = 1; n <= G.rooms; n++) assert.ok(G.spawns.some((sp) => G.doorRoom(sp.x) === n), `area ${n} has spawns`);
  } finally { unregisterHuntMap('rats'); }
});

test('E5: checkMap points at a key that was removed from the catalog', async () => {
  const doc = parseMap(RATS);
  place(doc, { x: 2, y: 2, layer: 'objects', key: 'object.removed_thing' });
  const issues = checkMap(doc, await loadCatalog()).filter((i) => i.layer !== 'collision');
  assert.equal(issues.length, 1);
  assert.equal(issues[0].key, 'object.removed_thing');
});

test('E5: a hunt with a map uses its spawns and collision instead of the hash rooms', () => {
  const plain = hunt('rats');
  registerHuntMap('rats', parseMap(RATS));
  try {
    const s = hunt('rats');
    const G = geometryOf('rats');
    const doc = parseMap(RATS);
    assert.deepEqual(s.pos, doc.start);
    const inArea1 = doc.spawns.filter((sp) => G.doorRoom(sp.x) === 1);
    assert.equal(s.creatures.length, inArea1.reduce((t, sp) => t + sp.count, 0), 'one creature per spawn count');
    for (const c of s.creatures) {
      assert.ok(G.walkable(c.x, c.y), `${c.x},${c.y} is not on the collision layer`);
      assert.ok(inArea1.some((sp) => Math.max(Math.abs(sp.x - c.x), Math.abs(sp.y - c.y)) <= 3 && sp.creature === c.id), `${c.id} at ${c.x},${c.y} near its spawn`);
    }
    assert.notDeepEqual(s.creatures.map((c) => [c.x, c.y]), plain.creatures.map((c) => [c.x, c.y]));
    // the character clears the first area and walks through its door
    let t = s;
    for (let i = 0; i < 6000 && t.room?.n === 1; i++) t = eng.step(t, 100);
    assert.equal(t.room.n, 2, 'reached area 2');
    assert.ok(t.pos.x > G.doorX(1));
  } finally { unregisterHuntMap('rats'); }
});

test('E5: a hunt without a map plays exactly as before', () => {
  const before = hunt('snakes', 300);
  registerHuntMap('rats', parseMap(RATS));
  try { assert.deepEqual(hunt('snakes', 300), before); } finally { unregisterHuntMap('rats'); }
  assert.equal(geometryOf('snakes'), PROCEDURAL);
});

test('E5: paths go around the collision layer', () => {
  const G = (registerHuntMap('rats', parseMap(RATS)), geometryOf('rats'));
  try {
    const path = findPath(G.walkable, { x: 1, y: 5 }, { x: 13, y: 5 });
    assert.ok(path?.length, 'there is a way');
    for (const c of path) assert.ok(G.walkable(c.x, c.y), `${c.x},${c.y}`);
    assert.equal(findPath(G.walkable, { x: 1, y: 5 }, { x: 1, y: 0 }), null, 'a wall is never reached');
  } finally { unregisterHuntMap('rats'); }
});

test('E5: a map that does not load leaves the hunt on the map drawn by code', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    const done = await loadHuntMaps([{ id: 'x', map: 'assets/maps/none.json' }], async () => { throw new Error('404'); });
    assert.deepEqual(done, []);
    assert.equal(geometryOf('x'), PROCEDURAL);
  } finally { console.warn = warn; }
});
