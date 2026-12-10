// M20.5: the walkable lobby. Map format, collision, A*, stations, portals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, step, STATE_VERSION } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { serialize, deserialize } from '../src/save/save.js';
import { parseMap, serializeMap, checkMap, walkGrid } from '../src/map/mapfile.mjs';
import { findPath } from '../src/map/path.mjs';
import { LOBBY_MAP, LOBBY_START, LOBBY_STEP_MS, entityById } from '../src/data/lobby.js';
import { walkable } from '../src/engine/lobby.js';
import { HUNTS } from '../src/data/hunts.js';
import { VIEW_COLS, VIEW_ROWS } from '../src/data/map.js';
import { loadCatalog } from './helpers.mjs';

const char = (level = 8) => createCharacter({ name: 'Teste', vocation: 'knight', seed: 5, level, characterId: 'c1', accountId: 'a1' });
const run = (s, type, args = {}) => execute({ state: s, account: { id: 'a1', accountType: 0 }, env: {} }, { id: 1, type, accountId: 'a1', args });
const walkFor = (s, ms) => step(s, ms);
const at = (s) => ({ x: s.lobby.x, y: s.lobby.y });

test('the lobby is a gi.map 1.1 larger than the screen, with ground, objects and collision', async () => {
  const m = parseMap(readFileSync(new URL('../assets/maps/lobby.json', import.meta.url), 'utf8'));
  assert.equal(serializeMap(m), serializeMap(LOBBY_MAP), 'assets/maps/lobby.json is up to date (node tools/build-lobby-map.mjs)');
  assert.equal(m.version, '1.1');
  for (const l of ['ground', 'objects', 'collision']) assert.ok(m.layers.includes(l), l);
  assert.ok(m.width > VIEW_COLS && m.height > VIEW_ROWS);
  const ground = m.placements.filter((p) => p.layer === 'ground');
  assert.equal(ground.length, m.width * m.height, 'ground everywhere');
  // every drawn placement is a known assetKey (placeholders only for the collision marks)
  const cat = await loadCatalog();
  const issues = checkMap(m, cat).filter((i) => i.layer !== 'collision');
  assert.deepEqual(issues, []);
});

test('one portal per hunt, four stations with their windows', () => {
  const portals = LOBBY_MAP.entities.filter((e) => e.kind === 'portal');
  assert.deepEqual(portals.map((p) => p.huntId), HUNTS.map((h) => h.id));
  const stations = Object.fromEntries(LOBBY_MAP.entities.filter((e) => e.kind === 'station').map((e) => [e.id, e.window]));
  assert.deepEqual(stations, { merchant: 'shop', spell_teacher: 'spells', chest: 'bag', anvil: 'forge' });
});

test('collision: walls, boulders, stations and portals block; the outside blocks', () => {
  const grid = walkGrid(LOBBY_MAP);
  assert.equal(grid.length, LOBBY_MAP.width * LOBBY_MAP.height);
  assert.equal(walkable(0, 0), false);
  assert.equal(walkable(-1, 5), false);
  assert.equal(walkable(LOBBY_MAP.width, 5), false);
  for (const e of LOBBY_MAP.entities) assert.equal(walkable(e.x, e.y), false, e.id);
  assert.equal(walkable(3, 9), false, 'boulder');
  assert.equal(walkable(LOBBY_START.x, LOBBY_START.y), true);
});

test('A*: shortest path around obstacles, deterministic, null when unreachable', () => {
  // 5x5 with a wall in the middle column except the bottom row
  const rows = ['..#..', '..#..', '..#..', '..#..', '.....'];
  const w = (x, y) => y >= 0 && y < 5 && x >= 0 && x < 5 && rows[y][x] === '.';
  const p = findPath(w, { x: 0, y: 0 }, { x: 4, y: 0 });
  assert.equal(p.length, 12);
  assert.deepEqual(p.at(-1), { x: 4, y: 0 });
  for (let i = 0; i < p.length; i++) {
    const a = i ? p[i - 1] : { x: 0, y: 0 };
    assert.equal(Math.abs(a.x - p[i].x) + Math.abs(a.y - p[i].y), 1, 'one cell per step');
    assert.ok(w(p[i].x, p[i].y));
  }
  assert.deepEqual(findPath(w, { x: 0, y: 0 }, { x: 4, y: 0 }), p, 'same request, same path');
  assert.deepEqual(findPath(w, { x: 1, y: 1 }, { x: 1, y: 1 }), []);
  assert.equal(findPath(w, { x: 0, y: 0 }, { x: 2, y: 0 }), null, 'blocked target');
  const closed = (x, y) => w(x, y) && y < 4;
  assert.equal(findPath(closed, { x: 0, y: 0 }, { x: 4, y: 0 }), null, 'no way around');
});

test('moving: one cell per fixed step, by click (A*) or by arrows', () => {
  let s = char();
  assert.deepEqual(at(s), LOBBY_START);
  const goal = { x: LOBBY_START.x + 3, y: LOBBY_START.y - 2 };
  s = run(s, 'lobbyMoveTo', goal).state;
  s = walkFor(s, LOBBY_STEP_MS * 2);
  // a step puts the character on the next cell at once and lasts LOBBY_STEP_MS
  // (the screen slides it there): two full steps done, the third under way
  assert.equal(Math.abs(s.lobby.x - LOBBY_START.x) + Math.abs(s.lobby.y - LOBBY_START.y), 3);
  assert.equal(s.lobby.move.ms, LOBBY_STEP_MS);
  s = walkFor(s, LOBBY_STEP_MS * 3);
  assert.deepEqual(at(s), goal);
  s = walkFor(s, LOBBY_STEP_MS * 5);
  assert.deepEqual(at(s), goal, 'stops there');
  s = run(s, 'lobbyWalk', { dir: 'east' }).state;
  s = walkFor(s, LOBBY_STEP_MS);
  assert.deepEqual(at(s), { x: goal.x + 1, y: goal.y });
  assert.equal(s.lobby.facing, 'east');
  // into a wall: does not move
  let w = char();
  w.lobby.x = 1; w.lobby.y = 2;
  w = walkFor(run(w, 'lobbyWalk', { dir: 'west' }).state, LOBBY_STEP_MS * 2);
  assert.deepEqual(at(w), { x: 1, y: 2 });
  assert.equal(w.lobby.facing, 'west');
  assert.deepEqual([run(char(), 'lobbyMoveTo', { x: 0, y: 0 }).result.ok, run(char(), 'lobbyMoveTo', { x: 0, y: 0 }).result.code], [false, 'blocked']);
});

test('stations: walking to one opens its window only once next to it (checked by the engine)', () => {
  let s = char();
  const chest = entityById('chest');
  s = run(s, 'lobbyUse', { id: 'chest' }).state;
  s = walkFor(s, LOBBY_STEP_MS * 2);
  assert.equal(s.lobby.used, null, 'not there yet');
  s = walkFor(s, LOBBY_STEP_MS * 40);
  assert.equal(Math.abs(s.lobby.x - chest.x) + Math.abs(s.lobby.y - chest.y), 1, 'next to the chest');
  assert.deepEqual(s.lobby.used, { id: 'chest', n: 1 });
  // a target set by hand far away is not used: the engine checks the distance
  let far = char();
  far.lobby.target = 'anvil';
  far = walkFor(far, LOBBY_STEP_MS);
  assert.equal(far.lobby.used, null);
  assert.equal(run(char(), 'lobbyUse', { id: 'nope' }).result.ok, false);
});

test('portals: an open one enters its hunt; a locked one says the level it needs', () => {
  let s = char(8);
  s = walkFor(run(s, 'lobbyUse', { id: 'portal.rats' }).state, LOBBY_STEP_MS * 60);
  assert.equal(s.huntId, 'rats');
  assert.notEqual(s.phase, 'city');
  // in the hunt the lobby commands are refused
  assert.equal(run(s, 'lobbyWalk', { dir: 'north' }).result.code, 'inHunt');
  // back: at the start again
  s = run(s, 'leaveHunt').state;
  assert.deepEqual(at(s), LOBBY_START);
  let l = walkFor(run(char(8), 'lobbyUse', { id: 'portal.demons' }).state, LOBBY_STEP_MS * 80);
  assert.equal(l.huntId, null);
  assert.equal(l.lobby.used.id, 'portal.demons');
  assert.equal(l.lobby.used.locked, true);
  assert.match(l.log.at(-1).text, /Demons: precisa de level 130/);
});

test('an old save (v19) appears at the start of the lobby', () => {
  const s = char();
  s.version = 19;
  delete s.lobby;
  const r = deserialize(serialize(s, 1));
  assert.equal(r.state.version, STATE_VERSION);
  assert.deepEqual(at(r.state), LOBBY_START);
});
