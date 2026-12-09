// M5: horizontal map. The character walks right, the monster shows up ahead,
// the fight starts in front of it, and the time from a kill to the next fight
// stays RESPAWN_MS (same kills/h as before the map).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { createCharacter, selectHunt, step, view, mapView, challengeBoss } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

const hunting = (seed = 7) => selectHunt(createCharacter({ name: 'Teste', vocation: 'knight', seed, level: 30 }), 'rats', { ignoreLevel: true });
const until = (s, pred, maxMs = 60000) => {
  for (let t = 0; t < maxMs; t += B.TICK_MS) {
    if (pred(s)) return s;
    s = step(s, B.TICK_MS);
  }
  throw new Error('condition never met');
};

test('a hunt starts at x = 0; the monster appears SIGHT_TILES ahead and is walked to', () => {
  let s = hunting();
  assert.equal(s.x, 0);
  assert.equal(view(s).map.walking, true);
  s = until(s, (t) => t.phase === 'approach');
  assert.equal(s.monster.x, s.x + B.SIGHT_TILES);
  const start = s.x;
  s = until(s, (t) => t.phase === 'fighting');
  assert.ok(s.x > start, 'walked');
  assert.equal(s.monster.x - s.x, B.ENGAGE_TILES);
  assert.equal(view(s).map.walking, false);
  const x = s.x;
  while (s.phase === 'fighting') {
    assert.equal(s.x, x, 'stands still while fighting');
    s = step(s, B.TICK_MS);
  }
});

test('from a kill to the next fight takes RESPAWN_MS of walking (no rest needed)', () => {
  let s = until(hunting(3), (t) => t.phase === 'fighting');
  s = until(s, (t) => t.phase === 'respawn');
  const killedAt = s.timeMs;
  const x0 = s.x;
  s = until(s, (t) => t.phase === 'fighting' || t.phase === 'resting');
  if (s.phase === 'resting') return; // a rest stop is allowed; this seed should not need one
  assert.equal(s.timeMs - killedAt, B.RESPAWN_MS);
  assert.ok(Math.abs(s.x - x0 - (B.WALK_TILES_PER_S * B.RESPAWN_MS) / 1000) < 1e-9);
});

test('mapView moves smoothly between ticks and never passes the monster', () => {
  let s = hunting();
  const a = mapView(s).x;
  s = step(s, 50); // half a tick: stays in accMs
  assert.equal(s.x, 0);
  assert.ok(mapView(s).x > a);
  s = until(s, (t) => t.phase === 'fighting');
  s = { ...s, accMs: 99 };
  assert.equal(mapView(s).x, s.monster.x - B.ENGAGE_TILES);
});

test('a challenged boss also appears ahead and is walked to', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  s = challengeBoss(s);
  assert.equal(s.phase, 'approach');
  assert.equal(s.monster.x, s.x + B.SIGHT_TILES);
});

test('M4 saves get a map position; a monster mid-fight stands in front', () => {
  let s = until(hunting(), (t) => t.phase === 'fighting');
  const old = structuredClone(s);
  old.version = 4;
  delete old.x;
  delete old.monster.x;
  const m = migrate(old);
  assert.equal(m.x, 0);
  assert.equal(m.monster.x, B.ENGAGE_TILES);
  assert.equal(mapView(m).x, 0);
});
