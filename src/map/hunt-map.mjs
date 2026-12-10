// E5: the geometry of a hunt, the same questions answered either by the map
// drawn by code (src/data/map.js, hash rooms) or by a hand-made gi.map file
// (assets/maps/<hunt>.json, made with the map editor). The engine and the map
// view ask geometryOf(huntId); a hunt whose map is not registered (no `map` in
// hunts.js, or the file did not load) keeps the map drawn by code.
//
// Rooms in a hand-made map (decided when Rats moved, E5): a room is an AREA of
// the map. The door placements (key object.door_closed) cut the map from left
// to right: area 1 is everything left of the first door column, area n ends at
// door column n. The hunt keeps its loop (clear the area, its door opens, the
// boss after the last). The creatures of an area are the spawn points inside
// it ({ x, y, creature, count, respawn }), filled once when the character
// comes in; `respawn` (seconds, as Canary's spawntime) is kept for later.
import * as P from '../data/map.js';
import { walkGrid, parseMap } from './mapfile.mjs';

export const DOOR_KEY = 'object.door_closed';
const OUTSIDE = 'stone';

export const PROCEDURAL = {
  rooms: P.ROOMS,
  rows: P.MAP_ROWS,
  walkable: P.walkable,
  isDoor: P.isDoor,
  roomStart: P.roomStart,
  doorX: P.doorX,
  doorRoom: (x) => Math.floor(x / P.ROOM_W) + 1,
  entry: (n) => ({ x: P.roomStart(n), y: P.START.y }),
  laneY: P.START.y,
  spawns: null, // creatures by balance.js roomCreatures
  groundKey: P.groundKey,
  terrainAt: P.terrainAt,
  objectAt: P.objectAt,
};

const TERRAIN = /^tile\.([a-z]+)_\d+$/; // tile.<terrain>_<n>: its terrain, for the borders
export const terrainOfKey = (key) => key?.match(TERRAIN)?.[1] ?? null;

export function huntGeometry(doc) {
  const W = doc.width, H = doc.height;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const ground = new Array(W * H).fill(null), objects = new Array(W * H).fill(null);
  for (const p of doc.placements) {
    if (!inMap(p.x, p.y)) continue;
    if (p.layer === 'ground') ground[p.y * W + p.x] = p.key;
    if (p.layer === 'objects') objects[p.y * W + p.x] = p.key;
  }
  const walk = walkGrid(doc);
  const doors = [...new Set(doc.placements.filter((p) => p.layer === 'objects' && p.key === DOOR_KEY).map((p) => p.x))].sort((a, b) => a - b);
  const rooms = doors.length + 1;
  const start = doc.start ?? { x: 0, y: Math.floor(H / 2) };
  const g = {
    rooms,
    rows: H,
    walkable: (x, y) => inMap(x, y) && walk[y * W + x],
    isDoor: (x, y) => inMap(x, y) && objects[y * W + x] === DOOR_KEY,
    roomStart: (n) => (n <= 1 ? 0 : n > rooms ? Infinity : doors[n - 2] + 1),
    doorX: (n) => (n < rooms ? doors[n - 1] : W),
    doorRoom: (x) => doors.filter((d) => d < x).length + 1,
    laneY: start.y,
    spawns: doc.spawns ?? [],
    // outside the map: stone, like the scenery of the map drawn by code
    groundKey: (x, y) => (inMap(x, y) ? ground[y * W + x] : P.variantKey(OUTSIDE, x, y)),
    terrainAt: (x, y) => (inMap(x, y) ? terrainOfKey(ground[y * W + x]) : OUTSIDE),
    objectAt: (x, y) => (inMap(x, y) ? objects[y * W + x] : null),
  };
  // where the character appears in area n: the entrance, else the walkable SQM of
  // the area's first column nearest to the entrance's row
  g.entry = (n) => {
    if (n <= 1) return { ...start };
    const x = g.roomStart(n);
    for (let d = 0; d < H; d++) for (const y of [start.y - d, start.y + d]) if (g.walkable(x, y)) return { x, y };
    return { x, y: start.y };
  };
  return g;
}

const MAPS = new Map(); // huntId -> geometry
export function registerHuntMap(huntId, doc) { MAPS.set(huntId, huntGeometry(doc)); }
export function unregisterHuntMap(huntId) { MAPS.delete(huntId); }
export const geometryOf = (huntId) => MAPS.get(huntId) ?? PROCEDURAL;

// Loads the hand-made map of every hunt that has one (hunts.js `map`, a path
// from the game's root). A map that does not load leaves that hunt on the map
// drawn by code. Returns the ids registered.
export async function loadHuntMaps(hunts, readText) {
  const done = [];
  await Promise.all(hunts.filter((h) => h.map).map(async (h) => {
    try { registerHuntMap(h.id, parseMap(await readText(h.map))); done.push(h.id); }
    catch (e) { console.warn(`map of ${h.id} not loaded (${h.map}): ${e.message}`); }
  }));
  return done;
}
