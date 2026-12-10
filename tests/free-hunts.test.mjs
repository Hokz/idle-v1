// M22.1: hunts have no level limit and are chosen only in the lobby.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, step } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { HUNTS } from '../src/data/hunts.js';
import { windowAllowed, normalizeScene } from '../src/data/layout.js';

const char = (level = 1) => createCharacter({ name: 'Teste', vocation: 'knight', seed: 5, level, characterId: 'c1', accountId: 'a1' });
const run = (s, type, args = {}, accountType = 0) => execute({ state: s, account: { id: 'a1', accountType }, env: {} }, { id: 1, type, accountId: 'a1', args });

test('a level 1 character enters the level 130 hunt', () => {
  const r = run(char(1), 'enterHunt', { huntId: 'demons' });
  assert.equal(r.result.ok, true);
  assert.equal(r.state.huntId, 'demons');
});

test('inside a hunt, enterHunt fails with in_hunt; leaveHunt then enterHunt works', () => {
  const s = run(char(1), 'enterHunt', { huntId: 'rats' }).state;
  const again = run(s, 'enterHunt', { huntId: 'snakes' });
  assert.deepEqual([again.result.ok, again.result.code, again.result.error], [false, 'in_hunt', 'Volte ao lobby para escolher outra hunt.']);
  assert.equal(again.state.huntId, 'rats');
  const back = run(s, 'leaveHunt').state;
  assert.equal(back.huntId, null);
  const other = run(back, 'enterHunt', { huntId: 'snakes' });
  assert.equal(other.result.ok, true);
  assert.equal(other.state.huntId, 'snakes');
});

test('the GM teleport enters any hunt without a level check', () => {
  const r = run(char(1), 'enterAnyHunt', { huntId: 'demons' }, 1);
  assert.equal(r.result.ok, true);
  assert.equal(r.state.huntId, 'demons');
});

test('hunts carry only a recommended level', () => {
  for (const h of HUNTS) {
    assert.ok(Number.isInteger(h.recommendedLevel), h.id);
    assert.ok(!('minLevel' in h), h.id);
  }
});

test('the Hunts window lives only in the lobby', () => {
  const can = () => true;
  assert.equal(windowAllowed('hunts', 'lobby', can, true), true);
  assert.equal(windowAllowed('hunts', 'hunt', can, true), false);
  const saved = { left: [[{ id: 'character' }, { id: 'hunts' }]], right: [[{ id: 'bag' }]] };
  const n = normalizeScene(saved, 'hunt');
  assert.ok(!JSON.stringify(n).includes('"hunts"'), 'an old hunt layout loses the Hunts window');
});

test('levelling up in a hunt never moves the character to another hunt', () => {
  let s = run(char(8), 'enterHunt', { huntId: 'rats' }).state;
  s = step(s, 30 * 60_000);
  assert.ok(s.huntId === 'rats' || s.huntId === null, `still in Rats or back after death (${s.huntId})`);
});
