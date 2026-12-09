// M8: the hunt map is a grid of SQM like Tibia. Everyone steps one SQM at a
// time, nobody shares an SQM or walks through trees, creatures appear at the
// right edge, wander, chase the character around obstacles and attack it from
// any of the 8 SQM around it, more than one at a time.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { START, MAP_ROWS, walkable, isTree, doorX, roomStart } from '../src/data/map.js';
import { createCharacter, selectHunt, step, view, mapView, challengeBoss } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

const hunting = (seed = 7, level = 30, hunt = 'rats') =>
  selectHunt(createCharacter({ name: 'Teste', vocation: 'knight', seed, level }), hunt, { ignoreLevel: true });
const until = (s, pred, maxMs = 10 * 60000) => {
  for (let t = 0; t < maxMs; t += B.TICK_MS) {
    if (pred(s)) return s;
    s = step(s, B.TICK_MS);
  }
  throw new Error('condition never met');
};
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const bodies = (s) => [s.pos, ...(s.monster ? [s.monster] : []), ...s.creatures];

test('the map: rows 0-10, the middle rows and the start are always clear, trees elsewhere', () => {
  for (let x = 0; x < 500; x++) for (const y of [4, 5, 6]) assert.ok(walkable(x, y));
  assert.ok(!walkable(0, -1) && !walkable(0, MAP_ROWS));
  let trees = 0;
  for (let x = 0; x < 500; x++) for (let y = 0; y < MAP_ROWS; y++) trees += isTree(x, y) ? 1 : 0;
  assert.ok(trees > 100, `${trees} trees`);
});

test('a hunt starts at the start SQM with every creature of room 1 already in it', () => {
  const s = hunting();
  assert.deepEqual(s.pos, START);
  assert.equal(s.creatures.length, B.roomCreatures(1));
  for (const c of s.creatures) assert.ok(c.x >= roomStart(1) + B.ROOM_SAFE_SQM && c.x < doorX(1));
});

test('over 10 minutes: rooms full on entry, at most MAX_ATTACKERS coming at once, one body per SQM, nobody on a tree, steps of one SQM', () => {
  let s = hunting(3);
  const seen = new Map();
  for (let t = 0; t < 10 * 60000; t += B.TICK_MS) {
    const px = s.pos.x;
    s = step(s, B.TICK_MS);
    assert.ok(s.creatures.filter((c) => c.chase).length + (s.monster ? 1 : 0) <= B.MAX_ATTACKERS + 1);
    assert.ok(s.creatures.filter((c) => c.contact).length + (s.monster ? 1 : 0) <= B.MAX_ATTACKERS + 1);
    const keys = bodies(s).map((b) => `${b.x},${b.y}`);
    assert.equal(new Set(keys).size, keys.length, `two bodies on one SQM: ${keys}`);
    for (const b of bodies(s)) assert.ok(walkable(b.x, b.y), `on a tree or off the map: ${b.x},${b.y}`);
    for (const c of s.creatures) {
      const before = seen.get(c.uid);
      const bornX = c.move && c.move.ms === c.move.total - 0 ? c.x - c.move.dx : c.x; // may take its first step on the same tick
      if (!before) assert.ok(bornX >= roomStart(s.room.n) + B.ROOM_SAFE_SQM - 1 && bornX < doorX(s.room.n), 'placed in the room, away from the entrance');
      else assert.ok(cheb(before, c) <= 1, 'one SQM per step');
      seen.set(c.uid, { x: c.x, y: c.y });
    }
  }
  assert.ok(seen.size > 50, `${seen.size} creatures`);
});

test('creatures wander in every direction on their own', () => {
  let s = hunting(11, 8);
  const dirs = new Set();
  for (let t = 0; t < 5 * 60000; t += B.TICK_MS) {
    s = step(s, B.TICK_MS);
    for (const c of s.creatures) if (c.move && !c.chase) dirs.add(`${c.move.dx},${c.move.dy}`);
  }
  assert.ok(dirs.size >= 6, [...dirs].join(' '));
});

test('the character walks to the nearest creature, fights it from an adjacent SQM and stands still', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  assert.ok(s.pos.x > START.x, 'walked');
  assert.equal(cheb(s.pos, s.monster), 1);
  const at = { ...s.pos };
  while (s.phase === 'fighting') {
    assert.deepEqual(s.pos, at);
    s = step(s, B.TICK_MS);
  }
});

test('two creatures reach the character and both attack it', () => {
  const s = until(hunting(4, 8), (t) => t.monster && t.creatures.some((c) => c.contact));
  const other = s.creatures.find((c) => c.contact);
  assert.equal(cheb(other, s.pos), 1);
  assert.equal(view(s).map.creatures.filter((c) => c.attacking).length, 2);
});

test('after a kill the next creature already attacking becomes the target at once', () => {
  let s = until(hunting(4, 8), (t) => t.monster && t.creatures.some((c) => c.contact));
  const next = s.creatures.find((c) => c.contact).uid;
  const first = s.monster.uid;
  s = until(s, (t) => t.monster?.uid !== first || t.phase === 'dead');
  if (s.phase !== 'dead') assert.equal(s.monster.uid, next);
});

test('mapView interpolates steps between ticks and lists the fought creature too', () => {
  let s = step(hunting(), B.TICK_MS);
  s = until(s, (t) => t.move);
  const a = mapView(s).player.x;
  s = step(s, 50); // half a tick
  assert.ok(mapView(s).player.x !== a || mapView(s).player.y !== mapView(step(s, 0)).player.y);
  s = until(s, (t) => t.phase === 'fighting');
  const m = mapView(s);
  assert.equal(m.creatures.filter((c) => c.fighting).length, 1);
  assert.deepEqual(m.creatures.find((c) => c.fighting).sqm, { x: s.monster.x, y: s.monster.y });
});

test('the same seed gives the same map', () => {
  assert.deepEqual(step(hunting(9), 5 * 60000), step(hunting(9), 5 * 60000));
});

test('a challenged boss appears at the right side of the room, comes for the character, and the fight is one on one', () => {
  let s = until(hunting(4, 8), (t) => t.monster && t.creatures.some((c) => c.contact));
  s = challengeBoss(s);
  const boss = s.creatures.find((c) => c.id === 'rat_king');
  assert.ok(boss && boss.chase);
  assert.ok(boss.x >= doorX(s.room.n) - 4 && boss.x <= doorX(s.room.n) - 1);
  s = step(s, B.TICK_MS);
  assert.ok(!s.creatures.some((c) => c.contact && c.id !== 'rat_king'), 'others stop attacking');
  s = until(s, (t) => t.monster?.id === 'rat_king' || t.phase === 'dead');
  if (s.phase !== 'dead') assert.equal(view(s).boss.fighting, true);
});

test('old saves (M4 to M9) migrate to the grid and to room 1', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  const old = structuredClone(s);
  old.version = 4;
  for (const k of ['pos', 'move', 'facing', 'creatures', 'spawnMs', 'uidSeq']) delete old[k];
  for (const k of ['x', 'y', 'uid', 'facing']) delete old.monster[k];
  const m = migrate(old);
  assert.deepEqual(m.pos, { x: 0, y: 5 });
  assert.equal(m.monster, null);
  assert.ok(m.room.refill, 'the room fills up again on the next tick');
  const run = step(m, 60000); // keeps running
  assert.ok(!run.room.refill && run.session.kills > 0);
  const v6 = { ...structuredClone(old), version: 6, x: 12.4, phase: 'walking', monster: null, creatures: [{ uid: 1, id: 'rat', x: 14 }] };
  const m6 = migrate(v6);
  assert.deepEqual(m6.pos, { x: 0, y: 5 });
  assert.equal(m6.room.n, 1);
  assert.deepEqual(m6.creatures, []);
});
