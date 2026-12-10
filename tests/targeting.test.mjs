// Target priority in the hunt (Battle List) and attacking a clicked creature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { rank } from '../src/engine/targeting.js';

const run = (state, type, args = {}) => execute({ state, account: { id: 'a1', accountType: 0 }, env: { now: 1, tuning: {}, speed: 1 } }, { id: 1, type, accountId: 'a1', args });
const hunt = () => selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 5, accountId: 'a1' }), 'rats');
const foe = (uid, x, hp, maxHp, extra = {}) => ({ uid, id: 'rat', x, y: 5, hp, maxHp, ...extra });

test('each priority puts the right creature first; ties go to the nearest', () => {
  const s = hunt();
  s.pos = { x: 0, y: 5 };
  const list = [foe(1, 1, 20, 20), foe(2, 3, 5, 50), foe(3, 5, 10, 10), foe(4, 7, 30, 30, { stacks: 2 }), foe(5, 9, 40, 40, { fiendish: true }), foe(6, 11, 60, 60, { elite: true })];
  const first = (order, special = false) => { s.settings.targeting = { order, special }; return rank(s, list)[0].uid; };
  assert.equal(first('nearest'), 1);
  assert.equal(first('lowestHpPct'), 2);
  assert.equal(first('lowestHp'), 2);
  assert.equal(first('lowestMaxHp'), 3);
  assert.equal(first('highestMaxHp'), 6);
  assert.deepEqual((s.settings.targeting = { order: 'nearest', special: true }, rank(s, list).map((c) => c.uid)), [6, 5, 4, 1, 2, 3]);
  s.targetUid = 3;
  assert.equal(first('nearest', true), 3, 'the clicked creature beats any priority');
});

test('setTargeting is saved in the settings and refuses unknown orders', () => {
  const r = run(hunt(), 'setTargeting', { order: 'lowestHpPct', special: true });
  assert.ok(r.result.ok);
  assert.deepEqual(r.state.settings.targeting, { order: 'lowestHpPct', special: true });
  assert.equal(run(r.state, 'setTargeting', { order: 'x' }).result.ok, false);
});

test('clicking another creature mid-fight lets go of the current one and goes for it', () => {
  let s = hunt();
  for (let i = 0; i < 2000 && s.phase !== 'fighting'; i++) s = step(s, B.TICK_MS);
  assert.equal(s.phase, 'fighting');
  const other = s.creatures.at(-1);
  const before = s.monster.uid;
  const r = run(s, 'attackCreature', { uid: other.uid });
  assert.ok(r.result.ok, r.result.error);
  s = r.state;
  assert.equal(s.targetUid, other.uid);
  assert.ok(s.creatures.some((c) => c.uid === before), 'the old target is back in the room');
  for (let i = 0; i < 3000 && s.monster?.uid !== other.uid && s.creatures.some((c) => c.uid === other.uid); i++) s = step(s, B.TICK_MS);
  assert.ok(s.monster?.uid === other.uid || !s.creatures.some((c) => c.uid === other.uid), 'it fought the clicked creature');
  assert.equal(run(s, 'attackCreature', { uid: 99999 }).result.ok, false);
});
