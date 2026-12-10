// Corpses: the body of a dead creature stays on the floor, decays at 30 s and is gone at 60 s.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step, mapView, _rewardForTests as reward } from '../src/engine/engine.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { CORPSE_IDS, corpseKey } from '../src/data/corpses.js';
import catalog from '../assets/catalog/game-assets.json' with { type: 'json' };

const hunt = () => selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 7 }), 'rats');
const kill = (s) => {
  const c = { uid: 999, id: 'rat', hp: 0, maxHp: 20, x: 5, y: 3 };
  s.creatures.push(c);
  reward(s, VOCATIONS.knight, c, MONSTERS.rat, false);
};
// lets the time pass with nobody left in the room (the next rooms may add corpses of their own)
const wait = (s, ms) => { s.creatures = []; s.room.cleared = true; return step(s, ms); };

test('a killed creature leaves its corpse where it died: fresh, then decayed, then gone', () => {
  let s = hunt();
  kill(s);
  assert.deepEqual(mapView(s).corpses, [{ x: 5, y: 3, assetKey: 'object.corpse_rat_1' }]);
  s = wait(s, 29_900);
  assert.equal(mapView(s).corpses[0].assetKey, 'object.corpse_rat_1');
  s = wait(s, 200);
  assert.equal(mapView(s).corpses[0].assetKey, 'object.corpse_rat_2');
  const t0 = s.corpses[0].t;
  s = wait(s, 30_000);
  assert.ok(s.corpses.every((c) => c.t > t0), 'removed from the state at 60 s: nothing piles up in the save');
});

test('entering a hunt again clears the corpses', () => {
  const s = hunt();
  kill(s);
  const again = selectHunt(s, 'rats');
  assert.equal(again.corpses.length, 0);
});

test('every creature and boss has both corpse keys in the catalog', () => {
  for (const id of CORPSE_IDS) for (const st of [1, 2]) assert.ok(catalog.assets[corpseKey(id, st)], corpseKey(id, st));
});
