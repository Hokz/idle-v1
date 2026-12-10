// M24.4: no automatic rest between creatures. After a kill the character goes
// straight to the next creature, whatever its HP or mana.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { tuningGroups } from '../src/data/tuning.js';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

test('the rest numbers are gone from the balance and from Ajustes', () => {
  assert.equal(B.REST_BELOW, undefined);
  assert.equal(B.REST_UNTIL, undefined);
  const keys = tuningGroups().flatMap((g) => Object.keys(g.fields));
  assert.ok(!keys.includes('REST_BELOW') && !keys.includes('REST_UNTIL'));
});

test('a long hunt at low HP never enters a resting phase', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 7, seed: 1 }), 'rats');
  const phases = new Set();
  for (let t = 0; t < 10 * 60000; t += B.TICK_MS) {
    if (s.phase !== 'dead') s.player.hp = Math.min(s.player.hp, 60); // always well below the old 70% threshold
    s = step(s, B.TICK_MS);
    phases.add(s.phase);
  }
  assert.ok(!phases.has('resting'), [...phases].join(' '));
  assert.ok(phases.has('fighting') && phases.has('walking'), [...phases].join(' '));
});

test('an old save caught resting goes back to walking', () => {
  const s = selectHunt(createCharacter({ name: 'T', vocation: 'druid', level: 3, seed: 2 }), 'rats');
  s.version = 27;
  s.phase = 'resting';
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.phase, 'walking');
});
