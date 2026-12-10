// The walkable lobby (M20.5): a gi.map 1.1 tile map larger than the screen,
// with the stations and one portal per hunt. Written here as rows of letters so
// it is easy to change; `node tools/build-lobby-map.mjs` writes the same map to
// assets/maps/lobby.json for the map editor (a test checks they match).
//
//   #  wall          .  grass        ,  sand (roads)        B  boulder
//   P  hunt portal (in the order of HUNTS)   @  where the character appears
//   M  merchant (Loja)   S  spell teacher (Magias)   C  chest (Mochila)   A  anvil (Forja)
//
// Walls, boulders, stations and portals go on the collision layer. Art comes only
// from assetKeys of assets/catalog/game-assets.json (a local sprite can replace any).
import { HUNTS } from './hunts.js';

export const LOBBY_ROWS = [
  '###############################',
  '#.P.P.P.P.P.P.P.P.P.P.P.P.P.P.#',
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#',
  '#..............,..............#',
  '#..............,..............#',
  '#..............,...B..........#',
  '#..............,..............#',
  '#..............,..............#',
  '#.......M,,,,,,,,,,,,,S.......#',
  '#..B.....,.....,.....,.....B..#',
  '#........,.....,.....,........#',
  '#........,.....,.....,........#',
  '#....,,,,,,,,,,@,,,,,,,,,,....#',
  '#........,.....,.....,........#',
  '#........,.....,.....,........#',
  '#.......C,,,,,,,,,,,,,A.......#',
  '#..............,..............#',
  '#..............,..............#',
  '#..B...........,...........B..#',
  '#..............,..............#',
  '#...........B..,..............#',
  '#.............................#',
  '###############################',
];

// One step of the character takes this long, whatever the distance (Tibia-like).
export const LOBBY_STEP_MS = 200;

// Stations: walk next to one and its window opens.
export const STATIONS = {
  M: { id: 'merchant', name: 'Comerciante', key: 'outfit.merchant', layer: 'creatures', window: 'shop' },
  S: { id: 'spell_teacher', name: 'Professor de magias', key: 'outfit.spell_teacher', layer: 'creatures', window: 'spells' },
  C: { id: 'chest', name: 'Baú', key: 'object.chest', layer: 'objects', window: 'bag' },
  A: { id: 'anvil', name: 'Bigorna', key: 'object.anvil', layer: 'objects', window: 'forge' },
};

export function buildLobbyMap(rows = LOBBY_ROWS, hunts = HUNTS) {
  const height = rows.length;
  const width = rows[0].length;
  const placements = [];
  const entities = [];
  let start = null;
  let portal = 0;
  const put = (x, y, layer, key, extra) => placements.push({ x, y, layer, key, ...extra });
  rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`lobby row ${y}: ${row.length} cells, expected ${width}`);
    [...row].forEach((ch, x) => {
      put(x, y, 'ground', 'tile.floor', { variant: ch === ',' || ch === '@' || STATIONS[ch] ? 'sand' : 'grass' });
      if (ch === '#') { put(x, y, 'objects', 'object.wall'); put(x, y, 'collision', 'object.collision'); }
      if (ch === 'B') { put(x, y, 'objects', 'object.boulder'); put(x, y, 'collision', 'object.collision'); }
      if (ch === '@') start = { x, y };
      if (STATIONS[ch]) {
        const st = STATIONS[ch];
        put(x, y, st.layer, st.key, st.layer === 'creatures' ? { facing: 'south' } : undefined);
        put(x, y, 'collision', 'object.collision');
        entities.push({ id: st.id, kind: 'station', name: st.name, window: st.window, x, y, key: st.key });
      }
      if (ch === 'P') {
        const h = hunts[portal++];
        if (!h) return;
        put(x, y, 'objects', 'object.portal');
        put(x, y, 'collision', 'object.collision');
        entities.push({ id: `portal.${h.id}`, kind: 'portal', name: h.name, huntId: h.id, x, y, key: 'object.portal' });
      }
    });
  });
  if (!start) throw new Error('lobby without @');
  if (portal < hunts.length) throw new Error(`lobby has ${portal} portals for ${hunts.length} hunts`);
  return { format: 'gi.map', version: '1.1', width, height, layers: ['ground', 'objects', 'creatures', 'collision'], name: 'Lobby', start, entities, placements };
}

export const LOBBY_MAP = buildLobbyMap();
export const LOBBY_START = LOBBY_MAP.start;
export const entityById = (id) => LOBBY_MAP.entities.find((e) => e.id === id) ?? null;

// M22.6: the scenery around the lobby, so a big screen never shows black:
// grass with a boulder here and there, from a fixed hash, as far as any screen
// can see. Never walkable (the engine only knows LOBBY_MAP). Returns the object
// standing on a cell outside the map ('object.boulder' or null); the ground is grass.
export function lobbyBorderAt(x, y) {
  if (x >= 0 && y >= 0 && x < LOBBY_MAP.width && y < LOBBY_MAP.height) return null;
  let h = (Math.imul(x, 2654435761) ^ Math.imul(y, 40503)) | 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) % 7 === 0 ? 'object.boulder' : null;
}
