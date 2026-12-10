// The hunt map: a strip MAP_ROWS SQM tall that goes on forever to the right,
// seen like the Tibia client (VIEW_COLS x VIEW_ROWS SQM of 32 px around the
// character). Obstacles (trees) come from a fixed hash of the SQM, so the
// engine and the screen agree on them without storing the map.

export const SQM_PX = 32;
export const MAP_ROWS = 11; // y = 0..10
export const VIEW_COLS = 15;
export const VIEW_ROWS = 11;
export const START = { x: 0, y: 5 };

// Rooms (M9): every hunt is cut into ROOMS rooms of ROOM_SQM columns each. A
// wall column closes each room on the right, with a door in rows 4-6 that the
// engine keeps shut until the room is cleared. Room n (1..ROOMS) spans
// x = (n-1)*ROOM_W .. (n-1)*ROOM_W + ROOM_SQM - 1 and its wall is at doorX(n).
export const ROOMS = 10;
export const ROOM_SQM = 15; // as wide as the screen
export const ROOM_W = ROOM_SQM + 1; // the room plus its wall
export const DOOR_ROWS = [4, 5, 6];

export const roomStart = (n) => (n - 1) * ROOM_W;
export const doorX = (n) => (n - 1) * ROOM_W + ROOM_SQM;
export const isWallColumn = (x) => ((x % ROOM_W) + ROOM_W) % ROOM_W === ROOM_SQM || x < 0;
export const isDoor = (x, y) => x >= 0 && isWallColumn(x) && DOOR_ROWS.includes(y);
export const isWall = (x, y) => inside(x, y) && isWallColumn(x) && !isDoor(x, y);

const TREE_EVERY = 9; // about one SQM in nine, away from the middle lanes

function hash(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function inside(x, y) {
  return y >= 0 && y < MAP_ROWS;
}

// A tree stands on this SQM (blocks walking). Rows 4-6 stay clear so there is
// always a way forward, and so does the start.
export function isTree(x, y) {
  if (!inside(x, y)) return false;
  if (y >= 4 && y <= 6) return false;
  if (x >= -2 && x <= 3) return false;
  const col = ((x % ROOM_W) + ROOM_W) % ROOM_W;
  if (col === 0 || col >= ROOM_SQM - 1) return false; // nothing against the walls
  return hash(x, y) % TREE_EVERY === 0;
}

// Ground anyone can stand on, doors included (the engine decides if a door is open).
export function walkable(x, y) {
  return inside(x, y) && !isTree(x, y) && (!isWallColumn(x) || isDoor(x, y));
}

// E2: the ground under every SQM. A dirt path along the middle lanes, grass
// around it inside the strip, stone outside; TERRAIN_RANK says who lays its
// border over whom (src/map/borders.mjs). Each terrain has GROUND_VARIANTS
// pictures (tile.<terrain>_1..N), picked by the same fixed hash.
export const TERRAIN_RANK = ['dirt', 'grass', 'stone'];
export const GROUND_VARIANTS = 4;
export function terrainAt(x, y) {
  if (!inside(x, y)) return 'stone';
  return y >= 4 && y <= 6 ? 'dirt' : 'grass';
}
export const variantKey = (terrain, x, y) => `tile.${terrain}_${(hash(x, y) >>> 3) % GROUND_VARIANTS + 1}`;
export const groundKey = (x, y) => variantKey(terrainAt(x, y), x, y);

// What stands on a SQM (one object at most): a tree, a wall, a door or the
// scenery outside the strip. Doors are 'object.door'; the engine and the map
// decide if it is open.
export function objectAt(x, y) {
  if (!inside(x, y)) return borderAt(x, y);
  if (isTree(x, y)) return 'object.boulder';
  if (isWallColumn(x)) return isDoor(x, y) ? 'object.door' : 'object.wall';
  return null;
}

// E2: what each map object does to walking and to sight, the client's flags
// unpass and unsight [DAT flags 13, 15] for the art each one stands for.
export const OBJECT_FLAGS = {
  'object.boulder': { unpass: true, unsight: true },
  'object.wall': { unpass: true, unsight: true },
  'object.door': { unpass: false, unsight: true }, // the engine shuts it until the room is cleared
};
export const blocksSight = (x, y) => Boolean(OBJECT_FLAGS[objectAt(x, y)]?.unsight);

// M22.6: the scenery around the strip, so a big screen never shows black. Not
// walkable and never seen by the engine (creatures stay inside the rooms): a
// wall along the top and the bottom of the strip, then rocky ground with
// boulders, from the same fixed hash, as far as any screen can see.
// Returns the object standing there ('object.wall', 'object.boulder' or null);
// the ground under it is always 'tile.floor'.
export function borderAt(x, y) {
  if (inside(x, y)) return null;
  if (y === -1 || y === MAP_ROWS) return 'object.wall';
  return hash(x, y) % 4 === 0 ? 'object.boulder' : null;
}
