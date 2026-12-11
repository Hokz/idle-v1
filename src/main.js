// Entry point (M20.2): starts the local server, connects the interface to it
// through a transport and hands it over. Online, only this file changes: the
// interface gets a WebSocketTransport instead.
import { createLocalServer, runInBrowser } from './server/local.js';
import { createLocalTransport, createDelayedTransport } from './net/transport.js';
import { DEV_FLAG_HOSTS } from './data/policy.js';
import { startGame } from './ui/game.js';
import { loadLocalSkin } from './ui/local-skin.js';
import { HUNTS } from './data/hunts.js';
import { loadHuntMaps } from './map/hunt-map.mjs';

const params = new URLSearchParams(location.search);
// ?dev=1 makes this session a Dev account (type 3) on the hosts of
// src/data/policy.js. Not security: online, the type comes from the server.
const devFlag = params.get('dev') === '1' && DEV_FLAG_HOSTS.includes(location.hostname);
// E5: hand-made hunt maps (assets/maps/<hunt>.json) before the engine runs
const fetchText = async (path) => { const r = await fetch(new URL(`../${path}`, import.meta.url), { cache: 'no-cache' }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.text(); };
if (params.get('editor') === '1' && devFlag) {
  // E5: the map editor instead of the game (?dev=1&editor=1), a development tool
  const [{ startMapEditor }, { loadCatalog }] = await Promise.all([import('./ui/map-editor.js'), import('./ui/asset-renderer.js')]);
  await startMapEditor(document.getElementById('app'), { cat: await loadCatalog(), fetchText });
} else {
  await loadHuntMaps(HUNTS, fetchText);
  await loadLocalSkin(); // H4: local-sprites/ui/skin.css when the PC has it
  const server = createLocalServer({ storage: localStorage, devFlag });
  // ?latency=200: every message takes 200 ms each way (to see the game over a slow network)
  const latency = Number(params.get('latency')) || 0;
  const transport = latency > 0 ? createDelayedTransport(server, latency) : createLocalTransport(server);
  await startGame(transport); // listens first, so it sees the offline summary of the boot
  server.boot();
  runInBrowser(server);
}
