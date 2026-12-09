// The hunt map: a strip MAP_ROWS SQM tall that goes on forever to the right,
// seen like the Tibia client (VIEW_COLS x VIEW_ROWS SQM of 32 px around the
// character). Obstacles (trees) come from a fixed hash of the SQM, so the
// engine and the screen agree on them without storing the map.

export const SQM_PX = 32;
export const MAP_ROWS = 11; // y = 0..10
export const VIEW_COLS = 15;
export const VIEW_ROWS = 11;
export const START = { x: 0, y: 5 };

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
  return hash(x, y) % TREE_EVERY === 0;
}

export function walkable(x, y) {
  return inside(x, y) && !isTree(x, y);
}
