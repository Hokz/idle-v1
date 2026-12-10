// Transport (M20.2): the only way the interface talks to the game.
//
//   transport.send(command)        command = { id, type, accountId, args }
//   transport.on(type, fn)         type = 'snapshot' | 'result' | 'offline' | 'saved'
//   transport.off(type, fn)
//
// LocalTransport hands commands to the local server in the same page.
// DelayedTransport adds a fixed delay both ways and copies every message, like
// a network would (tests, ?latency=200). A WebSocketTransport for the online
// game will have the same three methods.

function hub() {
  const handlers = new Map();
  return {
    on(type, fn) { if (!handlers.has(type)) handlers.set(type, new Set()); handlers.get(type).add(fn); },
    off(type, fn) { handlers.get(type)?.delete(fn); },
    emit(ev) { for (const fn of handlers.get(ev.type) ?? []) fn(ev); },
  };
}

export function createLocalTransport(server) {
  const h = hub();
  server.connect((ev) => h.emit(ev));
  return { send: (cmd) => { server.receive(cmd); }, on: h.on, off: h.off, kind: 'local' };
}

export function createDelayedTransport(server, delayMs, { setTimeout: later = globalThis.setTimeout } = {}) {
  const h = hub();
  server.connect((ev) => { const copy = structuredClone(ev); later(() => h.emit(copy), delayMs); });
  return {
    send: (cmd) => { const copy = structuredClone(cmd); later(() => server.receive(copy), delayMs); },
    on: h.on, off: h.off, kind: `delayed ${delayMs} ms`,
  };
}
