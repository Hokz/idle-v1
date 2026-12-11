// I1: the connector between a window (presentation) and the game (domain), by
// system id. The UI never touches the engine: a connected system's command goes
// through `cmd` (the same path game.js uses: transport -> server -> commands.js,
// local today, the network later), a mock system's command is validated and
// answered without changing anything, a pending system answers unavailable.
//   createConnector({ cmd, snapshot, mocks })
//     cmd(type, args) -> Promise<result>   result = { ok, code?, error?, value? }
//     snapshot()      -> the last server snapshot, or null before the first one
//     mocks           true shows mock data (demo / dev only)
//   read(id)  -> { status: 'loading' | 'ready' | 'mock' | 'unavailable' | 'error', data?, reason? }
//   send(id, type, args) -> Promise<result>
import { SYSTEMS, STATUSES, validateArgs } from './systems.js';

const must = (id) => { const s = SYSTEMS[id]; if (!s) throw new Error(`sistema desconhecido: ${id}`); return s; };
const pick = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);

export function createConnector({ cmd, snapshot, mocks = false }) {
  const lastError = new Map(); // system id -> last failed result
  return {
    read(id) {
      const sys = must(id);
      if (sys.status === 'mock') return mocks ? { status: 'mock', data: { ...sys.mock(), mock: true } } : { status: 'unavailable', reason: STATUSES.mock };
      if (sys.status !== 'connected') return { status: 'unavailable', reason: STATUSES[sys.status] };
      const snap = snapshot();
      if (!snap?.state) return { status: 'loading' };
      const out = { status: lastError.has(id) ? 'error' : 'ready', data: Object.fromEntries(sys.reads.map((p) => [p, pick(snap, p)])) };
      if (lastError.has(id)) out.error = lastError.get(id).error;
      return out;
    },
    async send(id, type, args = {}) {
      const sys = must(id);
      const known = Array.isArray(sys.commands) ? sys.commands.includes(type) : type in sys.commands;
      if (!known) return { ok: false, code: 'contract', error: `${type} não é um comando de ${sys.name}` };
      if (sys.status === 'mock') {
        const problem = validateArgs(sys.commands[type], args);
        return problem ? { ok: false, code: 'invalid', error: problem } : { ok: true, mock: true }; // nothing happened
      }
      if (sys.status !== 'connected') return { ok: false, code: 'unavailable', error: `${sys.name}: ${STATUSES[sys.status]}` };
      const r = await cmd(type, args);
      if (r.ok) lastError.delete(id); else lastError.set(id, r);
      return r;
    },
    clearError: (id) => { lastError.delete(must(id) && id); },
  };
}
