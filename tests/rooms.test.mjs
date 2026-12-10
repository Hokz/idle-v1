// M9: every hunt is cut into 10 rooms. A room's door opens only when all of
// its creatures are dead; later rooms have more, tougher creatures; the boss
// appears after the last room and its death starts a new round from room 1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { ROOMS, roomStart, doorX, isDoor, isWall, walkable } from '../src/data/map.js';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { MONSTERS } from '../src/data/monsters.js';
import { migrate } from '../src/save/save.js';
import { serialize, deserialize } from '../src/save/save.js';

const hunting = (level = 60, seed = 2, voc = 'knight') =>
  selectHunt(createCharacter({ name: 'Teste', vocation: voc, seed, level }), 'cyclops', { ignoreLevel: true }); // rats and rotworms hold at most 4 per room (M16.3)
const until = (s, pred, maxMs = 30 * 60000, dt = 1000) => {
  for (let t = 0; t < maxMs; t += dt) {
    if (pred(s)) return s;
    s = step(s, dt);
  }
  throw new Error('condition never met');
};

test('the map: a wall column after every room, with a door in the middle rows', () => {
  for (let n = 1; n <= ROOMS; n++) {
    const x = doorX(n);
    assert.equal(x, roomStart(n + 1) - 1);
    for (let y = 0; y < 11; y++) assert.equal(isWall(x, y), !isDoor(x, y));
    for (const y of [4, 5, 6]) assert.ok(isDoor(x, y) && walkable(x, y));
  }
});

test('more creatures, and tougher ones, room after room', () => {
  // each creature hits less in a crowded room, but the room as a whole hits harder
  const roomThreat = (n) => B.roomCreatures(n) * B.roomHit(n);
  for (let n = 2; n <= ROOMS; n++) {
    assert.ok(B.roomCreatures(n) > B.roomCreatures(n - 1));
    assert.ok(B.roomHp(n) >= B.roomHp(n - 1) && roomThreat(n) > roomThreat(n - 1));
  }
  assert.ok(B.roomHp(ROOMS) > 1.3);
});

test('the door stays shut until the room is cleared, then the character walks into the next one', () => {
  let s = hunting();
  for (let t = 0; t < 10 * 60000 && !s.room.cleared; t += 100) {
    s = step(s, 100);
    assert.ok(s.pos.x < doorX(1), 'never past a closed door');
    for (const c of s.creatures) assert.ok(c.x >= roomStart(1) && c.x < doorX(1), 'creatures stay in their room');
  }
  assert.equal(s.room.killed, B.roomCreatures(1));
  assert.equal(s.session.kills, B.roomCreatures(1));
  assert.ok(view(s).banner);
  s = until(s, (t) => t.room.n === 2);
  assert.ok(s.pos.x >= roomStart(2));
  assert.deepEqual([s.room.killed, s.room.cleared], [0, false]);
  assert.equal(s.creatures.length, B.roomCreatures(2), 'the next room is already full');
  assert.ok(s.log.some((l) => l.text === `Sala 2 de ${ROOMS}.`));
});

test('the whole room comes for the character at once', () => {
  let s = hunting(8, 3);
  s = step(s, 15000);
  assert.ok(s.creatures.every((c) => c.chase));
  let most = 0;
  for (let t = 0; t < 120000 && s.room.n < 3; t += 100) {
    s = step(s, 100);
    most = Math.max(most, s.creatures.filter((c) => c.contact).length + (s.monster ? 1 : 0));
  }
  assert.ok(most >= 3, `at most ${most} attacking together`);
});

test('later rooms spawn their creatures stronger', () => {
  const plain = (c) => !c.elite && !c.stacks && !c.fiendish; // no mini boss or forge bonus
  const s = until(hunting(), (t) => t.room.n === 5 && t.creatures.some(plain));
  const c = s.creatures.find(plain);
  assert.equal(c.lvl, 5);
  assert.equal(c.maxHp, Math.round(MONSTERS[c.id].hp * MONSTERS[c.id].hpFactor * B.roomHp(5)));
  assert.ok(c.maxHp > MONSTERS[c.id].hp * MONSTERS[c.id].hpFactor);
});

test('after the last room the boss comes; killing it starts a new round from room 1', () => {
  let s = until(selectHunt(createCharacter({ name: 'Teste', vocation: 'knight', seed: 2, level: 60 }), 'rats', { ignoreLevel: true }), (t) => t.room.n === ROOMS && t.room.cleared, 60 * 60000);
  assert.ok(s.room.boss);
  assert.ok(s.creatures.some((c) => c.id === 'rat_king') || s.monster?.id === 'rat_king');
  assert.ok(view(s).banner.includes('Rat King'));
  s = until(s, (t) => t.session.bosses > 0);
  assert.equal(s.bossKills.rat_king, 1);
  s = until(s, (t) => t.room.n === 1 && !t.room.restartMs, 60000, 100);
  assert.equal(s.pos.x, roomStart(1));
});

test('dying sends the character back to the start of the same room', () => {
  const weak = selectHunt(createCharacter({ name: 'Teste', vocation: 'sorcerer', seed: 1, level: 20 }), 'cyclops', { ignoreLevel: true });
  let s = until(weak, (t) => t.phase === 'dead', 60 * 60000);
  const n = s.room.n;
  s = until(s, (t) => t.phase !== 'dead', 60000, 100);
  assert.equal(s.room.n, n);
  assert.equal(s.pos.x, roomStart(n));
  assert.equal(s.room.killed, 0);
});

test('rooms survive save and load, and old saves start in room 1', () => {
  const s = until(hunting(), (t) => t.room.n === 3);
  assert.deepEqual(deserialize(serialize(s, 0)).state.room, s.room);
  const old = structuredClone(s);
  old.version = 7;
  delete old.room;
  assert.equal(migrate(old).room.n, 1);
});

test('mini boss: with chance 100% every room has one, 10x HP; with 0% none', async () => {
  const { setSetting } = await import('../src/engine/engine.js');
  const base = createCharacter({ name: 'Teste', vocation: 'knight', seed: 5, level: 60 });
  let s = selectHunt(setSetting(base, 'minibossChance', 1), 'rats', { ignoreLevel: true });
  const elites = s.creatures.filter((c) => c.elite);
  assert.equal(elites.length, 1);
  assert.equal(elites[0].maxHp, Math.round(MONSTERS[elites[0].id].hp * MONSTERS[elites[0].id].hpFactor * B.roomHp(1)) * B.MINIBOSS_FACTOR);
  assert.ok(view(s).map.creatures.some((c) => c.elite));
  s = until(s, (t) => (t.session.minibosses ?? 0) > 0, 10 * 60000, 100);
  assert.ok(s.log.some((l) => l.text.startsWith('Você derrotou o mini boss')));
  const none = selectHunt(setSetting(base, 'minibossChance', 0), 'rats', { ignoreLevel: true });
  assert.equal(none.creatures.filter((c) => c.elite).length, 0);
  assert.equal(setSetting(base, 'minibossChance', 7).settings.minibossChance, 1, 'kept within 0-100%');
});

test('Rats and Rotworms rooms hold at most 4 creatures up to the boss (user, 2026-12-10)', async () => {
  const { HUNTS } = await import('../src/data/hunts.js');
  for (const id of ['rats', 'rotworms']) {
    const h = HUNTS.find((x) => x.id === id);
    assert.equal(h.maxPerRoom, 4);
    for (let n = 1; n <= 10; n++) assert.equal(B.roomCreatures(n, h), Math.min(4, B.roomCreatures(n)));
  }
  const cyc = HUNTS.find((x) => x.id === 'cyclops');
  assert.equal(B.roomCreatures(10, cyc), 21, 'other hunts keep 3..21');
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 2, level: 40 }), 'rats', { ignoreLevel: true });
  s = until(s, (t) => t.room.n >= 6, 30 * 60000, 500);
  assert.ok(s.creatures.length + (s.monster ? 1 : 0) <= 4);
});
