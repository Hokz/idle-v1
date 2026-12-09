// M5/M6: horizontal map with creatures that walk on their own. They always
// appear at the right edge, more than one can be on the map, they wander, and
// the character walks right and fights the first one that gets close.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { createCharacter, selectHunt, step, view, mapView, challengeBoss } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

const hunting = (seed = 7, level = 30, hunt = 'rats') =>
  selectHunt(createCharacter({ name: 'Teste', vocation: 'knight', seed, level }), hunt, { ignoreLevel: true });
const until = (s, pred, maxMs = 120000) => {
  for (let t = 0; t < maxMs; t += B.TICK_MS) {
    if (pred(s)) return s;
    s = step(s, B.TICK_MS);
  }
  throw new Error('condition never met');
};

test('a hunt starts at x = 0 and the first creature appears at the right edge', () => {
  let s = hunting();
  assert.equal(s.x, 0);
  assert.equal(s.phase, 'walking');
  s = step(s, B.TICK_MS);
  assert.equal(s.creatures.length, 1);
  assert.ok(Math.abs(s.creatures[0].x - (s.x + B.SPAWN_AHEAD_TILES)) <= (2 * B.CREATURE_TILES_PER_S * B.TICK_MS) / 1000 + 0.41);
});

test('every creature is born at the right edge, never more than MAX_CREATURES at once', () => {
  let s = hunting(3);
  const seen = new Set();
  for (let t = 0; t < 10 * 60000; t += B.TICK_MS) {
    const before = s.x;
    s = step(s, B.TICK_MS);
    const onMap = s.creatures.length + (s.monster ? 1 : 0);
    assert.ok(onMap <= B.MAX_CREATURES, `${onMap} on the map`);
    for (const c of s.creatures) {
      if (seen.has(c.uid)) continue;
      seen.add(c.uid);
      assert.ok(c.x >= before + B.SPAWN_AHEAD_TILES - 0.5, `uid ${c.uid} born at ${c.x - s.x} tiles`);
    }
  }
  assert.ok(seen.size > 50);
});

test('creatures wander both ways on their own and never pass the character', () => {
  let s = hunting(11, 8);
  const dirs = new Set();
  for (let t = 0; t < 5 * 60000; t += B.TICK_MS) {
    s = step(s, B.TICK_MS);
    for (const c of s.creatures) dirs.add(c.dir);
    for (const c of s.creatures) assert.ok(c.x - s.x >= B.ENGAGE_TILES - 1e-9);
  }
  assert.ok(dirs.has(1) && dirs.has(-1) && dirs.has(0), [...dirs].join(','));
});

test('more than one creature can be on the map at the same time', () => {
  const s = until(hunting(5, 8), (t) => t.creatures.length + (t.monster ? 1 : 0) >= 2);
  assert.ok(view(s).map.creatures.length >= 2);
});

test('the character walks to the nearest creature, stops ENGAGE_TILES away and stands still while fighting', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  assert.ok(s.x > 0, 'walked');
  assert.ok(Math.abs(s.monster.x - s.x - B.ENGAGE_TILES) < 1e-9);
  const x = s.x;
  while (s.phase === 'fighting') {
    assert.equal(s.x, x);
    s = step(s, B.TICK_MS);
  }
});

test('mapView moves smoothly between ticks and lists the fought creature too', () => {
  let s = step(hunting(), B.TICK_MS);
  const a = mapView(s).x;
  s = step(s, 50);
  assert.ok(mapView(s).x > a);
  s = until(s, (t) => t.phase === 'fighting');
  const m = mapView(s);
  assert.equal(m.creatures.filter((c) => c.fighting).length, 1);
  assert.equal(m.creatures.find((c) => c.fighting).id, s.monster.id);
});

test('the same seed gives the same map', () => {
  assert.deepEqual(step(hunting(9), 5 * 60000), step(hunting(9), 5 * 60000));
});

test('a challenged boss appears at the right edge and comes for the character', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  s = challengeBoss(s);
  const boss = s.creatures.find((c) => c.id === 'rat_king');
  assert.ok(boss && boss.chase);
  assert.ok(Math.abs(boss.x - (s.x + B.SPAWN_AHEAD_TILES)) < 1e-9);
  s = until(s, (t) => t.monster?.id === 'rat_king');
  assert.equal(view(s).boss.fighting, true);
});

test('M4 and M5 saves migrate: map position, no creatures yet, walking again', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  const old = structuredClone(s);
  old.version = 4;
  for (const k of ['x', 'creatures', 'spawnMs', 'uidSeq']) delete old[k];
  delete old.monster.x;
  delete old.monster.uid;
  const m = migrate(old);
  assert.equal(m.x, 0);
  assert.equal(m.monster.x, B.ENGAGE_TILES);
  assert.deepEqual(m.creatures, []);
  const v5 = { ...structuredClone(old), version: 5, x: 3, phase: 'respawn', monster: null };
  assert.equal(migrate(v5).phase, 'walking');
  step(m, 60000); // keeps running
});

test('creatures do not body block: two reach the character and both attack', () => {
  let s = hunting(4, 8);
  s = until(s, (t) => t.monster && t.creatures.some((c) => c.contact), 10 * 60000);
  const other = s.creatures.find((c) => c.contact);
  assert.ok(Math.abs(other.x - s.monster.x) < 1e-9, 'stands at the same spot as the target');
  assert.equal(view(s).map.creatures.filter((c) => c.attacking).length, 2);
  const hurtBy = new Set();
  for (let t = 0; t < 6000 && s.phase === 'fighting'; t += B.TICK_MS) {
    const n = s.log.length;
    s = step(s, B.TICK_MS);
    for (const l of s.log.slice(n)) if (l.kind === 'hurt') hurtBy.add(l.text.split(' ')[0] + l.text.split(' ')[1]);
  }
  assert.ok(hurtBy.size >= 1);
});

test('after a kill the next creature already attacking becomes the target at once', () => {
  let s = until(hunting(4, 8), (t) => t.monster && t.creatures.some((c) => c.contact), 10 * 60000);
  const next = s.creatures.find((c) => c.contact).uid;
  const first = s.monster.uid;
  s = until(s, (t) => t.monster?.uid !== first || t.phase === 'dead');
  if (s.phase !== 'dead') assert.equal(s.monster.uid, next);
});

test('a boss fight is one on one: other creatures stop attacking and no new ones spawn', () => {
  let s = until(hunting(4, 8), (t) => t.monster && t.creatures.some((c) => c.contact), 10 * 60000);
  s = challengeBoss(s);
  const n = s.creatures.length;
  s = step(s, B.TICK_MS);
  assert.ok(!s.creatures.some((c) => c.contact && c.id !== 'rat_king'));
  s = step(s, 5 * B.SPAWN_EVERY_MS);
  assert.ok(s.creatures.filter((c) => c.id !== 'rat_king').length <= n);
});
