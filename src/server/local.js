// Local server (M20.2): plays the part of the game server inside the browser.
// It owns the state, runs commands through the engine (src/engine/commands.js),
// moves time forward, saves, computes offline progress and tells the clients
// what changed. The interface talks to it only through a transport
// (src/net/transport.js), the same way it will talk to a real server.
//
// Events it sends: { type: 'snapshot', snap } | { type: 'result', id, result }
//                  | { type: 'offline', summary } | { type: 'saved', at } | { type: 'notice', text }
import { createCharacter, step, MAX_FRAME_MS, OFFLINE_SUMMARY_MS } from '../engine/engine.js';
import { offline } from '../engine/offline.js';
import { serverSave } from '../engine/world.js';
import { worldDay, serverSavesBetween } from './clock.js';
import { execute } from '../engine/commands.js';
import { serialize, deserialize, SAVE_KEY } from '../save/save.js';
import { applyTuning } from '../data/tuning.js';
import { buildSnapshot } from './readmodel.js';
import { DEV } from '../data/capabilities.js';
import { ITEMS } from '../data/items.js';
import { VOCATIONS } from '../data/vocations.js';

export const TUNING_KEY = 'idle-v1.tuning';
export const SAVE_EVERY_MS = 10000;

// storage: { getItem, setItem, removeItem } (localStorage in the browser)
// now(): real time in ms; newId(): a new unique id (crypto.randomUUID)
// devFlag: the session is a Dev account (type 3) while true (see src/data/policy.js)
export function createLocalServer({ storage, now = () => Date.now(), newId = () => crypto.randomUUID(), randomSeed = () => Math.floor(Math.random() * 2 ** 32), devFlag = false } = {}) {
  let state = null;
  let booted = false;
  let tuning = {};
  let speed = 1;
  let lastSave = 0;
  let lastTick = 0;
  let pendingAccountId = newId(); // before the first character exists
  const clients = new Set();

  const emit = (ev) => { for (const c of clients) c(ev); };
  const account = () => {
    const stored = state?.account ?? { id: pendingAccountId, type: 0 };
    return { id: stored.id, accountType: devFlag ? DEV : Math.min(stored.type ?? 0, DEV - 1) };
  };
  const snapshot = () => buildSnapshot({ state, account: account(), tuning, speed, lastSave });
  const publish = () => emit({ type: 'snapshot', snap: snapshot() });

  function read(key) {
    try { return storage?.getItem(key) ?? null; } catch { return null; }
  }
  function write(key, value) {
    try {
      if (value === null) storage?.removeItem(key);
      else storage?.setItem(key, value);
      return true;
    } catch { return false; }
  }

  function save() {
    if (!state) return false;
    lastSave = now();
    const ok = write(SAVE_KEY, serialize(state, lastSave));
    if (ok) emit({ type: 'saved', at: lastSave });
    return ok;
  }

  // C3: the world's day follows Berlin's 10:00 server save
  function daily() {
    if (state) state = serverSave(state, worldDay(now()));
  }

  function runOffline(ms) {
    const end = now();
    const r = offline(state, ms, serverSavesBetween(end - ms, end));
    state = r.state;
    if (ms >= OFFLINE_SUMMARY_MS) emit({ type: 'offline', summary: r.summary });
    save();
  }

  function setTuning(next) {
    tuning = applyTuning(next);
    write(TUNING_KEY, Object.keys(tuning).length ? JSON.stringify(tuning) : null);
  }

  // things only the host can do, asked by the engine after a command passed
  function applyEffect(e, result) {
    if (e.kind === 'tuning') setTuning(e.tuning);
    else if (e.kind === 'tuningValue') setTuning({ ...tuning, [e.group]: { ...(tuning[e.group] ?? {}), [e.key]: e.value } });
    else if (e.kind === 'speed') speed = e.speed;
    else if (e.kind === 'exportSave') { save(); result.value = serialize(state, lastSave); }
    else if (e.kind === 'importSave') {
      const r = deserialize(e.text, { newId });
      const audit = [...(state?.audit ?? []), ...(r.state.audit ?? [])];
      state = r.state;
      state.audit = audit.slice(-500);
      save();
    } else if (e.kind === 'newCharacter') {
      if (!VOCATIONS[e.vocation]) throw new Error('vocação desconhecida');
      const keep = state ? { account: state.account, audit: state.audit, prefs: state.prefs } : { account: { id: pendingAccountId, type: 0 } };
      state = createCharacter({ name: e.name, vocation: e.vocation, seed: randomSeed(), characterId: newId(), accountId: keep.account.id, accountType: keep.account.type });
      if (keep.audit) state.audit = keep.audit;
      if (keep.prefs) state.prefs = keep.prefs;
      save();
    } else if (e.kind === 'inspect') {
      const r = deserialize(e.text);
      const p = r.state.player;
      result.value = {
        name: p.name, level: p.level, vocation: VOCATIONS[p.vocation]?.name ?? p.vocation, gold: r.state.gold, huntId: r.state.huntId,
        skills: Object.fromEntries(Object.entries(p.skills).map(([k, v]) => [k, v.value])),
        equipment: Object.fromEntries(Object.entries(r.state.equipment).filter(([, id]) => id).map(([slot, id]) => [slot, ITEMS[id]?.name ?? id])),
        savedAt: r.savedAt,
      };
    }
  }

  function receive(cmd) {
    const id = cmd?.id ?? null;
    let result;
    if (!state && !['newCharacter', 'importSave'].includes(cmd?.type)) result = { ok: false, code: 'nocharacter', error: 'crie um personagem primeiro' };
    else {
      const blank = state ?? { audit: [] }; // commands before the first character run on an empty state
      const out = execute({ state: blank, account: account(), env: { now: now(), tuning, speed } }, cmd);
      result = out.result;
      if (state) state = out.state;
      if (result.ok) {
        try {
          for (const e of out.effects) applyEffect(e, result);
        } catch (err) {
          result = { ok: false, code: 'invalid', error: err.message };
        }
      }
    }
    publish(); // the snapshot first: when the result arrives, the client already sees its effect
    emit({ type: 'result', id, result });
    return result;
  }

  // Moves the game to real time `t` (ms). A long gap (tab in background, phone
  // asleep) counts as offline time, like before.
  function tick(t = now()) {
    const dt = lastTick ? t - lastTick : 0;
    lastTick = t;
    if (!state) return publish();
    if (dt > MAX_FRAME_MS) runOffline(dt);
    else if (dt > 0) state = step(state, dt * speed);
    daily();
    if (now() - lastSave >= SAVE_EVERY_MS) save();
    publish();
  }

  // Loads the save and the tuning of this browser; returns the offline summary, if any.
  function boot() {
    try { tuning = applyTuning(JSON.parse(read(TUNING_KEY) ?? '{}')); } catch { tuning = applyTuning({}); }
    const text = read(SAVE_KEY);
    let error = null;
    if (text) {
      try {
        const r = deserialize(text, { newId });
        state = r.state;
        const away = r.savedAt ? now() - r.savedAt : 0;
        lastTick = now();
        if (away > 0) runOffline(away);
        daily();
      } catch (e) {
        error = e.message;
        state = null;
        emit({ type: 'notice', text: `O save deste navegador não pôde ser lido (${error}). Comece um novo personagem.` });
      }
    }
    // M20.1 kept the screen scale in its own key; the scale modes are gone
    // since M22.6 (always a whole scale, zoom in the save): drop the key
    if (read('idle-v1.prefs') !== null) storage.removeItem?.('idle-v1.prefs');
    booted = true;
    publish();
    return { error };
  }

  return {
    boot, tick, save, receive,
    // a client that connects before boot() gets its first snapshot from boot()
    connect(fn) { clients.add(fn); if (booted) fn({ type: 'snapshot', snap: snapshot() }); return () => clients.delete(fn); },
    // for tests and tools
    get state() { return state; },
    get speed() { return speed; },
    account,
    snapshot,
  };
}

// Runs the server in the browser: ticks on animation frames (a background tab
// gets none, so the gap becomes offline time, as before) and saves when the
// page goes away.
export function runInBrowser(server, win = globalThis) {
  const loop = () => { server.tick(); win.requestAnimationFrame(loop); };
  win.requestAnimationFrame(loop);
  win.addEventListener('pagehide', () => server.save());
  win.document?.addEventListener('visibilitychange', () => { if (win.document.hidden) server.save(); });
}
