// Walking in the lobby (M20.5). The character moves one cell per
// LOBBY_STEP_MS along a path found by A*; clicking a station or a portal walks
// next to it and then uses it. The engine checks the distance: a station is
// used only from a cell next to it. Pure: changes the state it is given (the
// callers clone it).
import { LOBBY_MAP, LOBBY_START, LOBBY_STEP_MS, entityById } from '../data/lobby.js';
import { walkGrid } from '../map/mapfile.mjs';
import { findPath, DIRS } from '../map/path.mjs';

const GRID = walkGrid(LOBBY_MAP);
const W = LOBBY_MAP.width, H = LOBBY_MAP.height;
export const walkable = (x, y) => x >= 0 && y >= 0 && x < W && y < H && GRID[y * W + x];

export function newLobby() {
  // move: the step in progress { dx, dy, ms left }; target: station or portal to use on arrival;
  // used: the last one used { id, n } (the interface opens its window when n changes)
  return { x: LOBBY_START.x, y: LOBBY_START.y, facing: 'south', path: [], move: null, target: null, used: null, n: 0 };
}

const next = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const facingTo = (from, to) => DIRS.find((d) => d.dx === Math.sign(to.x - from.x) && d.dy === Math.sign(to.y - from.y))?.facing;

// Where the character will stand once the step in progress ends.
const here = (l) => ({ x: l.x, y: l.y });

// Walk to a cell. Refused (returns an error text) if it cannot be reached.
export function moveTo(s, x, y) {
  const l = s.lobby;
  if (!walkable(x, y)) return 'não dá para andar até lá';
  const path = findPath(walkable, here(l), { x, y });
  if (!path) return 'caminho bloqueado';
  l.path = path;
  l.target = null;
  return null;
}

// One cell in a direction (arrows / WASD). Blocked: only turns to face it.
export function walk(s, dir) {
  const l = s.lobby;
  const d = DIRS.find((x) => x.facing === dir);
  if (!d) return 'direção desconhecida';
  l.target = null;
  const to = { x: l.x + d.dx, y: l.y + d.dy };
  if (!walkable(to.x, to.y)) { l.facing = d.facing; l.path = []; return null; }
  l.path = [to];
  return null;
}

// Walk next to a station or portal (the closest free cell beside it), then use it.
export function useEntity(s, id) {
  const l = s.lobby;
  const e = entityById(id);
  if (!e) return 'isso não existe no lobby';
  l.target = id;
  if (next(here(l), e) && !l.move) { l.path = []; return null; }
  let best = null;
  for (const d of DIRS) {
    const c = { x: e.x + d.dx, y: e.y + d.dy };
    if (!walkable(c.x, c.y)) continue;
    const p = findPath(walkable, here(l), c);
    if (p && (!best || p.length < best.length)) best = p;
  }
  if (!best) { l.target = null; return 'não dá para chegar perto'; }
  l.path = best;
  return null;
}

// Advances the walk by dt. Returns the entity reached and used, if any:
// { entity } for a station, the caller enters the hunt for a portal.
export function lobbyTick(s, dt) {
  const l = (s.lobby ??= newLobby());
  if (l.move) {
    l.move.ms -= dt;
    if (l.move.ms > 0) return null;
    dt = -l.move.ms;
    l.move = null;
  }
  if (l.path.length) {
    const to = l.path.shift();
    if (!walkable(to.x, to.y) || !next(l, to)) { l.path = []; return null; }
    l.facing = facingTo(l, to) ?? l.facing;
    l.move = { dx: to.x - l.x, dy: to.y - l.y, ms: LOBBY_STEP_MS - dt };
    l.x = to.x;
    l.y = to.y;
    return null;
  }
  if (!l.target) return null;
  const e = entityById(l.target);
  l.target = null;
  if (!e || !next(l, e)) return null; // the engine checks the distance
  l.facing = facingTo(l, e) ?? l.facing;
  l.used = { id: e.id, n: ++l.n };
  return e;
}

// Back from a hunt: at the starting cell, standing still.
export function resetLobby(s) {
  const n = s.lobby?.n ?? 0;
  s.lobby = { ...newLobby(), n, used: s.lobby?.used ?? null };
}
