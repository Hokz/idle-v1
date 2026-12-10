// C1: kills per creature, recorded by src/engine/hunting.js for every death.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, STATE_VERSION, _rewardForTests as reward } from '../src/engine/engine.js';
import { offline } from '../src/engine/offline.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';
import { MONSTERS } from '../src/data/monsters.js';
import { BOSSES } from '../src/data/bosses.js';
import { VOCATIONS } from '../src/data/vocations.js';

const hunt = (voc = 'knight', level = 8, id = 'rats') => selectHunt(createCharacter({ name: 'T', vocation: voc, level, seed: 7 }), id);
const foe = (s, id, extra = {}) => {
  const c = { uid: 900 + s.creatures.length, id, hp: 0, maxHp: (MONSTERS[id] ?? BOSSES[id]).hp, x: 1, y: 1, ...extra };
  s.creatures.push(c);
  return c;
};

test('3 Rats killed -> kills.rat === 3', () => {
  const s = hunt();
  for (let i = 0; i < 3; i++) reward(s, VOCATIONS.knight, foe(s, 'rat'), MONSTERS.rat, false);
  assert.equal(s.bestiary.kills.rat, 3);
});

test('a creature killed by an area spell (not the target) also counts', () => {
  const s = hunt();
  const target = foe(s, 'cave_rat');
  s.monster = target;
  reward(s, VOCATIONS.knight, foe(s, 'rat'), MONSTERS.rat, false); // area
  reward(s, VOCATIONS.knight, target, MONSTERS.cave_rat, true); // target
  assert.deepEqual(s.bestiary.kills, { rat: 1, cave_rat: 1 });
});

test('a mini boss Rat is one kill of Rat (not 10)', () => {
  const s = hunt();
  reward(s, VOCATIONS.knight, foe(s, 'rat', { elite: true }), MONSTERS.rat, false);
  assert.equal(s.bestiary.kills.rat, 1);
});

test('a boss leaves the bestiary alone; bossKills still counts it', () => {
  const s = hunt();
  reward(s, VOCATIONS.knight, foe(s, 'rat_king'), BOSSES.rat_king, false);
  assert.deepEqual(s.bestiary.kills, {});
  assert.equal(s.bossKills.rat_king, 1);
});

test('offline 1 h: bestiary kills add up to summary.kills minus bosses', () => {
  const s = hunt('knight', 12, 'rats');
  const r = offline(s, 3600000);
  const sum = Object.values(r.state.bestiary.kills).reduce((a, b) => a + b, 0);
  assert.ok(r.summary.kills > 50, `kills ${r.summary.kills}`);
  assert.equal(sum, r.summary.kills - r.summary.bosses);
});

test('a save of the previous version gets an empty bestiary; serialize/parse keeps the kills', () => {
  const old = hunt();
  delete old.bestiary;
  old.version = 28;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.bestiary, { kills: {}, charmPoints: 0, charmPointsEarned: 0, completed: {}, seenLoot: {} });
  m.bestiary.kills.rat = 42;
  assert.equal(deserialize(serialize(m, 1)).state.bestiary.kills.rat, 42);
});
