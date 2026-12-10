// Entry point (M20.2): starts the local server, connects the interface to it
// through a transport and hands it over. Online, only this file changes: the
// interface gets a WebSocketTransport instead.
import { createLocalServer, runInBrowser } from './server/local.js';
import { createLocalTransport, createDelayedTransport } from './net/transport.js';
import { DEV_FLAG_HOSTS } from './data/policy.js';
import { startGame } from './ui/game.js';

const params = new URLSearchParams(location.search);
// ?dev=1 makes this session a Dev account (type 3) on the hosts of
// src/data/policy.js. Not security: online, the type comes from the server.
const devFlag = params.get('dev') === '1' && DEV_FLAG_HOSTS.includes(location.hostname);
const server = createLocalServer({ storage: localStorage, devFlag });
// ?latency=200: every message takes 200 ms each way (to see the game over a slow network)
const latency = Number(params.get('latency')) || 0;
const transport = latency > 0 ? createDelayedTransport(server, latency) : createLocalTransport(server);
await startGame(transport); // listens first, so it sees the offline summary of the boot
server.boot();
runInBrowser(server);
