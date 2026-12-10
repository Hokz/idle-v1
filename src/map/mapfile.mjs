// Map file format gi.map 1.x. Pure module, shared by the game and the future Map Editor.
//
// A map stores asset references only by assetKey (+ optional variant and facing).
// It never stores file names, atlas coordinates or client ids, so moving a PNG or
// reorganising a pack does not touch saved maps.
//
// Broken references (unknown key, removed key, removed variant) are reported by
// `checkMap` and are kept verbatim by `parseMap` -> `serializeMap`, so an editor
// can show them and still save the file without losing the original value.
import { resolve, parseVersion } from '../assets/catalog.mjs';

export const MAP_FORMAT = 'gi.map';
export const MAP_MAJOR = 1;
export const MAP_MINOR = 1;
// 1.1 (M20.5): the collision layer. A placement there (key object.collision)
// marks a cell nobody walks on; it is never drawn in the game.
export const LAYERS = ['ground', 'objects', 'creatures', 'collision'];
export const COLLISION_KEY = 'object.collision';
const KNOWN_PLACEMENT = new Set(['x', 'y', 'layer', 'key', 'variant', 'facing']);

export class MapVersionError extends Error {
  constructor(found) {
    super(`incompatible map: ${found} (this reader understands ${MAP_FORMAT} ${MAP_MAJOR}.x)`);
    this.name = 'MapVersionError';
  }
}

export function newMap(width, height) {
  return { format: MAP_FORMAT, version: `${MAP_MAJOR}.${MAP_MINOR}`, width, height, layers: [...LAYERS], placements: [] };
}

export function place(map, { x, y, layer, key, variant, facing }) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= map.width || y >= map.height)
    throw new RangeError(`position ${x},${y} outside ${map.width}x${map.height}`);
  if (!map.layers.includes(layer)) throw new RangeError(`unknown layer ${layer}`);
  const p = { x, y, layer, key };
  if (variant !== undefined) p.variant = variant;
  if (facing !== undefined) p.facing = facing;
  map.placements = map.placements.filter((q) => !(q.x === x && q.y === y && q.layer === layer));
  map.placements.push(p);
  return p;
}

// Deterministic text: fixed key order, placements sorted by layer, y, x.
// Unknown fields (top-level and per placement) are written back unchanged.
export function serializeMap(map) {
  const order = (l) => { const i = map.layers.indexOf(l); return i < 0 ? 1e9 : i; };
  const placements = [...map.placements].sort((a, b) => order(a.layer) - order(b.layer) || a.y - b.y || a.x - b.x)
    .map((p) => {
      const out = { x: p.x, y: p.y, layer: p.layer, key: p.key };
      if (p.variant !== undefined) out.variant = p.variant;
      if (p.facing !== undefined) out.facing = p.facing;
      for (const [k, v] of Object.entries(p)) if (!KNOWN_PLACEMENT.has(k)) out[k] = v;
      return out;
    });
  const head = { format: map.format, version: map.version, width: map.width, height: map.height, layers: map.layers };
  const extra = Object.fromEntries(Object.entries(map).filter(([k]) => !(k in head) && k !== 'placements'));
  return JSON.stringify({ ...head, ...extra, placements }, null, 1) + '\n';
}

export function parseMap(text) {
  const doc = typeof text === 'string' ? JSON.parse(text) : structuredClone(text);
  const v = parseVersion(doc.version);
  if (doc.format !== MAP_FORMAT || !v || v.major !== MAP_MAJOR) throw new MapVersionError(`${doc.format} ${doc.version}`);
  if (!Array.isArray(doc.placements)) doc.placements = [];
  if (!Array.isArray(doc.layers)) doc.layers = [...LAYERS];
  return doc;
}

// Checks every placement against a catalog. Returns one entry per placement
// that does not resolve to a drawable visual; the placement itself is untouched.
export function checkMap(map, cat) {
  const issues = [];
  map.placements.forEach((p, i) => {
    const r = resolve(cat, p);
    if (r.status !== 'ok') issues.push({ index: i, x: p.x, y: p.y, layer: p.layer, key: p.key, variant: p.variant, status: r.status, replacedBy: r.replacedBy });
  });
  return issues;
}

// Walkable cells of a map: walk[y * width + x] is false where the collision
// layer has a placement (and outside the map).
export function walkGrid(map) {
  const walk = new Array(map.width * map.height).fill(true);
  for (const p of map.placements) if (p.layer === 'collision') walk[p.y * map.width + p.x] = false;
  return walk;
}
