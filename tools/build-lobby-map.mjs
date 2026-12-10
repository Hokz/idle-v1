// Writes the lobby of src/data/lobby.js as a gi.map file for the map editor.
// Usage: node tools/build-lobby-map.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serializeMap } from '../src/map/mapfile.mjs';
import { LOBBY_MAP } from '../src/data/lobby.js';

const out = fileURLToPath(new URL('../assets/maps/lobby.json', import.meta.url));
writeFileSync(out, serializeMap(LOBBY_MAP));
console.log(`wrote ${out}: ${LOBBY_MAP.width}x${LOBBY_MAP.height}, ${LOBBY_MAP.entities.length} entities`);
