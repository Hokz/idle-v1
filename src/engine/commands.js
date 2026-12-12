// Command layer (M20.2). The interface never changes the game state: it sends
// commands ({ type, accountId, args }) through a transport, and the host (the
// local server today, a real server later) runs them here. Each command type
// needs one capability (src/data/capabilities.js); the engine checks it with
// can() before doing anything, so a command sent without permission is refused
// even if the interface shows the button by mistake.
//
//   execute(ctx, cmd) -> { state, result: { ok, error?, code?, value? }, effects }
//     ctx: { state, account, env: { now, tuning, speed } }   (env is read-only)
//     effects: things only the host can do (numbers of the data files, speed,
//              save text, a new character); the host applies them after.
//
// Pure: no DOM, no clock (env.now comes from the host), no randomness besides
// the state's own seed.
import * as E from './engine.js';
import * as Forge from './forge.js';
import * as Items from './items.js';
import { can } from './access.js';
import { audit } from './audit.js';
import { CAPABILITIES } from '../data/capabilities.js';
import { ITEMS, SLOTS } from '../data/items.js';
import { CORE_ID, SLIVER_ID } from '../data/forge.js';
import { HUNTS } from '../data/hunts.js';
import { geometryOf } from '../map/hunt-map.mjs';
import { PREF_CHOICES } from '../data/prefs.js';
import { DEFAULT_PREFS } from '../data/prefs.js';
import { normalizeLayout } from '../data/layout.js';
import * as Lobby from './lobby.js';
import * as Targeting from './targeting.js';
import * as Charms from './charms.js';
import * as Prey from './prey.js';
import * as Tasks from './tasks.js';

export class CommandError extends Error {
  constructor(message, code = 'invalid') {
    super(message);
    this.code = code;
  }
}
const fail = (msg, code) => { throw new CommandError(msg, code); };
const need = (cond, msg) => { if (!cond) fail(msg); };
function lobbyCmd(s, fn, code) {
  const n = structuredClone(s);
  n.lobby ??= Lobby.newLobby();
  const err = fn(n);
  if (err) throw new CommandError(err, code);
  return { state: n };
}
const isInt = (n) => Number.isInteger(n);
// runs fn on a copy; a returned sentence refuses the command
function change(s, fn) {
  const n = structuredClone(s);
  const err = fn(n);
  if (err) throw new CommandError(err);
  return { state: n };
}
// an engine error (a readable sentence) becomes the result of the command
const engineCall = (fn) => { try { return fn(); } catch (e) { throw new CommandError(e.message, 'invalid'); } };
const known = (id) => Boolean(ITEMS[id]);

// World rates a CM may change: the number lives in a data file (tuning group),
// except the mini boss chance, which lives in the state.
export const WORLD_RATES = {
  XP_RATE: { group: 'combate', label: 'Experiência' },
  SKILL_RATE: { group: 'combate', label: 'Treino de skill' },
  LOOT_RATE: { group: 'combate', label: 'Loot' },
  EXALTATION_OVERLOAD_ACTIVE: { group: 'forja-convergencia', label: 'Evento da forja (Exaltation Overload)' },
  minibossChance: { state: true, label: 'Chance de mini boss por sala' },
};

const QUERIES = {
  fusionQuote: (s, a) => Forge.fusionQuote(s, a.id, a.tier ?? 0, a.opts ?? {}),
  transferQuote: (s, a) => Forge.transferQuote(s, a.id, a.tier ?? 0, a.toId),
  convergenceFusionQuote: (s, a) => Forge.convergenceFusionQuote(s, a.id, a.otherId, a.tier ?? 0),
  convergenceTransferQuote: (s, a) => Forge.convergenceTransferQuote(s, a.id, a.tier ?? 0, a.toId),
};

const tuned = (env, group, key) => env?.tuning?.[group]?.[key];

// type -> { cap, run(s, args, ctx) -> { state?, value?, effects?, before?, after? } }
// `s` is the current state (never changed in place: engine actions return a copy).
export const COMMANDS = {
  // --- play (type 0) ---
  enterHunt: { cap: 'play', run: (s, a) => {
    const hunt = HUNTS.find((h) => h.id === a.huntId);
    need(hunt, 'hunt desconhecida');
    // M22.1: no level limit; another hunt is chosen only in the lobby
    if (s.huntId) fail('Volte ao lobby para escolher outra hunt.', 'in_hunt');
    return { state: E.selectHunt(s, hunt.id) };
  } },
  leaveHunt: { cap: 'play', run: (s) => ({ state: E.selectHunt(s, null) }) },
  equip: { cap: 'play', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.equip(s, a.id, a.tier ?? 0) }; } },
  unequip: { cap: 'play', run: (s, a) => { need(SLOTS.includes(a.slot), 'slot desconhecido'); return { state: E.unequip(s, a.slot) }; } },
  discard: { cap: 'play', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.discard(s, a.id, a.count ?? Infinity, a.tier ?? 0) }; } },
  useItem: { cap: 'play', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.useItem(s, a.id) }; } },
  buy: { cap: 'play', where: 'lobby', whereError: 'Compre no lobby.', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.buy(s, a.id, a.count ?? 1) }; } },
  buyBlessing: { cap: 'play', where: 'lobby', whereError: 'Compre as bênçãos no lobby.', run: (s, a) => ({ state: E.buyBlessing(s, a.id) }) }, // G3
  sell: { cap: 'play', where: 'lobby', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.sell(s, a.id, a.count ?? Infinity, a.tier ?? 0) }; } },
  sellBatch: { cap: 'play', where: 'lobby', run: (s, a) => ({ state: engineCall(() => E.sellBatch(s, a.items)) }) }, // Vender tudo (M23.2)
  useHotkey: { cap: 'play', run: (s, a) => { need(isInt(a.i), 'atalho inválido'); return { state: E.useHotkey(s, a.i) }; } },
  // editor of hotkeys (M23.6): assign, swap, clear; refused edits are errors
  hotkeySet: { cap: 'play', run: (s, a) => { need(isInt(a.slot), 'atalho inválido'); need(a.ref && typeof a.ref === 'object', 'nada para pôr'); return { state: engineCall(() => E.hotkeySet(s, a.slot, a.ref)) }; } },
  hotkeySwap: { cap: 'play', run: (s, a) => { need(isInt(a.a) && isInt(a.b), 'atalho inválido'); return { state: engineCall(() => E.hotkeySwap(s, a.a, a.b)) }; } },
  hotkeyClear: { cap: 'play', run: (s, a) => { need(isInt(a.slot), 'atalho inválido'); return { state: engineCall(() => E.hotkeyClear(s, a.slot)) }; } },
  setHotkeyAuto: { cap: 'play', run: (s, a) => ({ state: E.setHotkeyAuto(s, a.i, Boolean(a.on)) }) },
  resetHotbar: { cap: 'play', run: (s) => ({ state: E.resetHotbar(s) }) },
  addItemToHotbar: { cap: 'play', run: (s, a) => ({ state: E.addItemToHotbar(s, a.id) }) },
  removeItemFromHotbar: { cap: 'play', run: (s, a) => ({ state: E.removeItemFromHotbar(s, a.id) }) },
  // the Conversão tab also works in the hunt (user, 2026-12-10); fusion/transfer only in the lobby
  fuse: { cap: 'play', where: 'lobby', whereError: 'Fusão e transferência só no lobby.', run: (s, a) => ({ state: Forge.fuse(s, a.id, a.tier ?? 0, a.opts ?? {}) }) },
  transfer: { cap: 'play', where: 'lobby', whereError: 'Fusão e transferência só no lobby.', run: (s, a) => ({ state: Forge.transfer(s, a.id, a.tier ?? 0, a.toId) }) },
  convergenceFuse: { cap: 'play', where: 'lobby', whereError: 'Fusão e transferência só no lobby.', run: (s, a) => ({ state: Forge.convergenceFuse(s, a.id, a.otherId, a.tier ?? 0) }) },
  convergenceTransfer: { cap: 'play', where: 'lobby', whereError: 'Fusão e transferência só no lobby.', run: (s, a) => ({ state: Forge.convergenceTransfer(s, a.id, a.tier ?? 0, a.toId) }) },
  convertDustToSlivers: { cap: 'play', run: (s) => ({ state: Forge.convertDustToSlivers(s) }) },
  convertSliversToCore: { cap: 'play', run: (s) => ({ state: Forge.convertSliversToCore(s) }) },
  // the walkable lobby (M20.5)
  lobbyMoveTo: { cap: 'play', where: 'lobby', run: (s, a) => { need(isInt(a.x) && isInt(a.y), 'posição inválida'); return lobbyCmd(s, (n) => Lobby.moveTo(n, a.x, a.y), 'blocked'); } },
  lobbyWalk: { cap: 'play', where: 'lobby', run: (s, a) => lobbyCmd(s, (n) => Lobby.walk(n, a.dir), 'invalid') },
  lobbyUse: { cap: 'play', where: 'lobby', run: (s, a) => lobbyCmd(s, (n) => Lobby.useEntity(n, String(a.id ?? '')), 'blocked') },
  raiseDustLimit: { cap: 'play', run: (s) => ({ state: Forge.raiseDustLimit(s) }) },
  // Charms (C4/C5): unlock or raise a stage (charm points or echoes), put on / take off a creature
  charmUpgrade: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Charms.upgrade(n, String(a.id ?? ''))); }) },
  charmAssign: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Charms.assign(n, String(a.monsterId ?? ''), String(a.id ?? ''))); }) },
  // Prey (C6): choose a creature of a slot's list, or a new list (free once a day, else gold)
  preySelect: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Prey.select(n, a.slot, String(a.monsterId ?? ''))); }) },
  preyReroll: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Prey.reroll(n, a.slot)); }) },
  // Task Board (C7): take or reroll a bounty task, deliver a weekly task (lobby), talisman upgrades
  bountyTake: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Tasks.takeBounty(n, String(a.difficulty ?? ''))); }) },
  bountyReroll: { cap: 'play', run: (s) => change(s, (n) => { engineCall(() => Tasks.rerollBounty(n)); }) },
  deliverTask: { cap: 'play', where: 'lobby', whereError: 'Entregue no lobby.', run: (s, a) => ({ state: engineCall(() => E.deliverTask(s, a.i)) }) },
  // Soulpit (C9): start from the lobby with a core; Exalted Core on a core
  soulpitStart: { cap: 'play', where: 'lobby', whereError: 'O Soulpit começa no lobby.', run: (s, a) => ({ state: engineCall(() => E.startSoulpit(s, String(a.coreId ?? ''))) }) },
  soulCoreExalt: { cap: 'play', run: (s, a) => ({ state: engineCall(() => E.exaltSoulCore(s, String(a.coreId ?? ''))) }) },
  talismanUpgrade: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Tasks.upgradeTalisman(n, String(a.kind ?? ''))); }) },
  charmRemove: { cap: 'play', run: (s, a) => change(s, (n) => { engineCall(() => Charms.remove(n, String(a.monsterId ?? ''), a.tier === 'minor' ? 'minor' : 'major')); }) },
  // read-only previews with parameters (cost and chance of a forge action)
  query: { cap: 'play', run: (s, a) => {
    const q = QUERIES[a.name];
    need(q, 'consulta desconhecida');
    return { value: q(s, a.args ?? {}) };
  } },

  // --- play.automation (type 0): how the character plays by itself ---
  chooseAfterRun: { cap: 'play', run: (s, a) => ({ state: engineCall(() => E.chooseAfterRun(s, a.choice)) }) },
  setFightMode: { cap: 'play', run: (s, a) => ({ state: engineCall(() => E.setFightMode(s, a.mode)) }) },
  setNeverSell: { cap: 'play.automation', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: E.setNeverSell(s, a.id, Boolean(a.on)) }; } },
  resetSession: { cap: 'play', run: (s, a) => ({ state: engineCall(() => E.resetSession(s, a.scope)) }) }, // M23.5
  setLootBlacklist: { cap: 'play.automation', run: (s, a) => { need(known(a.id), 'item desconhecido'); return { state: engineCall(() => E.setLootBlacklist(s, a.id, Boolean(a.on))) }; } }, // M23.3
  setAutoEquip: { cap: 'play.automation', run: (s, a) => ({ state: E.setAutoEquip(s, Boolean(a.on)) }) },
  setSetting: { cap: 'play.automation', run: (s, a) => {
    if (a.key === 'minibossChance') fail('a chance de mini boss é uma taxa do mundo', 'forbidden');
    return { state: E.setSetting(s, a.key, a.value) };
  } },
  // the refill list (M21.2): each change refills at once (engine.refill)
  refillSet: { cap: 'play.automation', run: (s, a) => ({ state: engineCall(() => E.refillSet(s, a.id, a.qty)) }) },
  refillRemove: { cap: 'play.automation', run: (s, a) => ({ state: E.refillRemove(s, a.id) }) },
  refillMove: { cap: 'play.automation', run: (s, a) => ({ state: engineCall(() => E.refillMove(s, a.id, a.to)) }) },
  // target priority of the Battle List, and the creature clicked to attack (saved)
  setTargeting: { cap: 'play.automation', run: (s, a) => change(s, (n) => Targeting.setTargeting(n, a)) },
  attackCreature: { cap: 'play', run: (s, a) => {
    need(a.uid === null || isInt(a.uid), 'criatura inválida');
    return change(s, (n) => Targeting.lockTarget(n, a.uid));
  } },
  setHotkeyCond: { cap: 'play.automation', run: (s, a) => ({ state: E.setHotkeyCond(s, a.i, a.cond ?? null) }) },

  // --- options (type 0): personal preferences, never a game value ---
  setPreference: { cap: 'options', run: (s, a) => {
    need(a.key in DEFAULT_PREFS, 'preferência desconhecida');
    let v = a.value;
    if (a.key in PREF_CHOICES) { v = String(v); need(v in PREF_CHOICES[a.key], `${a.key} inválido`); }
    if (a.key === 'sound') v = Boolean(v);
    if (a.key === 'language') need(v === 'pt-BR', 'idioma indisponível');
    if (a.key === 'layout') { need(v === null || typeof v === 'object', 'layout inválido'); v = normalizeLayout(v); } // null: Restaurar padrão
    const n = structuredClone(s);
    n.prefs = { ...structuredClone(DEFAULT_PREFS), ...n.prefs, [a.key]: v };
    return { state: n };
  } },
  exportSave: { cap: 'save.export', run: () => ({ effects: [{ kind: 'exportSave' }] }) },
  newCharacter: { cap: 'character.create', run: (s, a) => {
    need(typeof a.vocation === 'string', 'escolha uma vocação');
    return { effects: [{ kind: 'newCharacter', name: String(a.name ?? ''), vocation: a.vocation }] };
  } },

  // --- GM (type 1) ---
  inspectCharacter: { cap: 'character.inspect', run: (s, a) => ({ effects: [{ kind: 'inspect', text: String(a.text ?? '') }] }) },
  teleport: { cap: 'gm.teleport', run: (s, a) => {
    need(s.huntId, 'teleporte só dentro de uma hunt por enquanto');
    need(isInt(a.x) && isInt(a.y) && geometryOf(s.huntId).walkable(a.x, a.y), 'esse SQM não é andável');
    const n = structuredClone(s);
    const before = { ...n.pos };
    n.pos = { x: a.x, y: a.y };
    n.move = null;
    n.monster = null;
    return { state: E.addLog(n, 'info', `Você se teleportou para ${a.x},${a.y}.`), before, after: { ...n.pos } };
  } },
  enterAnyHunt: { cap: 'gm.anyHunt', run: (s, a) => {
    const hunt = HUNTS.find((h) => h.id === a.huntId);
    need(hunt, 'hunt desconhecida');
    return { state: E.selectHunt(s, hunt.id), before: s.huntId, after: hunt.id };
  } },
  broadcast: { cap: 'gm.broadcast', run: (s, a) => {
    const text = String(a.text ?? '').trim().slice(0, 200);
    need(text, 'mensagem vazia');
    return { state: E.addLog(s, 'broadcast', text), after: text };
  } },
  mute: { cap: 'gm.moderate', run: () => fail('só no jogo online', 'unavailable') },
  kick: { cap: 'gm.moderate', run: () => fail('só no jogo online', 'unavailable') },

  // --- CM (type 2) ---
  setWorldRate: { cap: 'world.rates', run: (s, a, { env }) => {
    const r = WORLD_RATES[a.key];
    need(r, 'taxa desconhecida');
    if (r.state) {
      const n = E.setSetting(s, 'minibossChance', a.value);
      return { state: n, before: s.settings.minibossChance, after: n.settings.minibossChance };
    }
    return { effects: [{ kind: 'tuningValue', group: r.group, key: a.key, value: Number(a.value) }], before: tuned(env, r.group, a.key) ?? null, after: Number(a.value) };
  } },
  giveItem: { cap: 'staff.give', run: (s, a) => {
    const it = ITEMS[a.id];
    need(it, 'item desconhecido');
    const count = Math.max(1, Math.min(1000, Math.floor(Number(a.count) || 1)));
    const tier = Math.max(0, Math.floor(Number(a.tier) || 0));
    need(Items.validTier(a.id, tier), `tier inválido para ${it.name}`);
    const n = structuredClone(s);
    const got = Items.addItem(n, a.id, count, tier);
    need(got > 0, 'mochila cheia');
    return { state: E.addLog(n, 'info', `Recebeu ${got}x ${E.itemName(a.id, tier)}.`), after: { id: a.id, tier, count: got } };
  } },
  giveResource: { cap: 'staff.give', run: (s, a) => {
    const amount = Math.max(1, Math.min(1e9, Math.floor(Number(a.amount) || 0)));
    const n = structuredClone(s);
    let before, after;
    if (a.kind === 'gold') { before = n.gold; n.gold += amount; after = n.gold; }
    else if (a.kind === 'dust') { before = n.forge.dust; Forge.addDust(n, amount); after = n.forge.dust; }
    else if (a.kind === 'sliver' || a.kind === 'core') {
      const id = a.kind === 'sliver' ? SLIVER_ID : CORE_ID;
      before = Items.countOf(n, id);
      Items.addItem(n, id, amount);
      after = Items.countOf(n, id);
    } else fail('recurso desconhecido');
    return { state: E.addLog(n, 'info', `Recebeu ${amount} de ${a.kind}.`), before, after };
  } },
  auditLog: { cap: 'audit.view', run: (s) => ({ value: s.audit ?? [] }) },

  // --- Dev (type 3) ---
  setTuning: { cap: 'dev.balance', run: (s, a, { env }) => ({ effects: [{ kind: 'tuning', tuning: a.tuning ?? {} }], before: env?.tuning ?? {}, after: a.tuning ?? {} }) },
  setSpeed: { cap: 'dev.speed', run: (s, a, { env }) => {
    need([1, 5, 20].includes(a.speed), 'velocidade inválida');
    return { effects: [{ kind: 'speed', speed: a.speed }], before: env?.speed ?? 1, after: a.speed };
  } },
  importSave: { cap: 'save.import', run: (s, a) => ({ effects: [{ kind: 'importSave', text: String(a.text ?? '') }] }) },
  setState: { cap: 'dev.state', run: (s, a) => {
    const n = structuredClone(s);
    const before = {}, after = {};
    const num = (k, v, lo, hi) => { before[k] = k === 'accountType' ? n.account?.type : k === 'gold' ? n.gold : n.player[k]; const x = Math.max(lo, Math.min(hi, Math.floor(Number(v)))); need(Number.isFinite(x), `${k} inválido`); return x; };
    if ('gold' in a) n.gold = after.gold = num('gold', a.gold, 0, 1e12);
    if ('hp' in a) n.player.hp = after.hp = num('hp', a.hp, 1, 1e9);
    if ('mana' in a) n.player.mana = after.mana = num('mana', a.mana, 0, 1e9);
    if ('accountType' in a) { n.account = { ...n.account, type: after.accountType = num('accountType', a.accountType, 0, 2) }; } // 3 only with the dev flag
    need(Object.keys(after).length, 'nada para mudar');
    return { state: n, before, after };
  } },
  debugInfo: { cap: 'dev.tools', run: (s) => ({ value: { version: s.version, timeMs: s.timeMs, rng: s.rng, creatures: s.creatures.length, log: s.log.length, audit: s.audit?.length ?? 0 } }) },
};

// Runs one command. Never throws: a bad command comes back as { ok: false }.
export function execute(ctx, cmd) {
  const { state, account, env = {} } = ctx;
  const def = COMMANDS[cmd?.type];
  const t = env.now ?? null;
  if (!def) return { state, result: { ok: false, code: 'unknown', error: `comando desconhecido: ${cmd?.type}` }, effects: [] };
  const staff = CAPABILITIES[def.cap] >= 1;
  const args = cmd.args ?? {};
  if (!account || cmd.accountId !== account.id) return { state, result: { ok: false, code: 'forbidden', error: 'conta não reconhecida' }, effects: [] };
  if (!can(account, def.cap)) {
    let s = state;
    if (staff) { s = structuredClone(state); audit(s, { t, account, command: cmd.type, capability: def.cap, args, ok: false, error: 'sem permissão' }); }
    return { state: s, result: { ok: false, code: 'forbidden', error: 'sem permissão' }, effects: [] };
  }
  // Loja and Forja work only in the lobby (M20.4); the automatic refill and
  // sale of src/data/policy.js are part of the hunt and do not pass here
  if (def.where === 'lobby' && state.huntId) return { state, result: { ok: false, code: 'inHunt', error: def.whereError ?? 'só no lobby: volte da hunt primeiro' }, effects: [] };
  let out;
  try {
    out = def.run(state, args, { account, env }) ?? {};
  } catch (e) {
    return { state, result: { ok: false, code: e.code ?? 'invalid', error: e.message }, effects: [] };
  }
  let s = out.state ?? state;
  if (staff) {
    if (s === state) s = structuredClone(state);
    audit(s, { t, account, command: cmd.type, capability: def.cap, args: cmd.type === 'importSave' || cmd.type === 'inspectCharacter' ? { chars: String(args.text ?? '').length } : args, before: out.before, after: out.after });
  }
  return { state: s, result: { ok: true, ...(out.value !== undefined ? { value: out.value } : {}) }, effects: out.effects ?? [] };
}

export const capabilityOf = (type) => COMMANDS[type]?.cap ?? null;
