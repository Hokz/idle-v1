// Pure simulation. No DOM, no wall clock, no unseeded randomness: the only inputs are
// the state and the elapsed time, and the state is plain JSON.
//
//   step(state, dtMs) -> new state      (fixed 100 ms ticks, leftover kept in accMs)
//   createCharacter({ name, vocation, seed }) -> state
//   selectHunt(state, huntId) -> new state
//   view(state) -> numbers the UI shows (max HP, XP progress, XP/h, hunt list...)
import * as B from '../data/balance.js';
import { VOCATIONS, SKILL_ORDER } from '../data/vocations.js';
import { MONSTERS, behaviourOf } from '../data/monsters.js';
import { HUNTS, huntById } from '../data/hunts.js';
import { seedToRng, range, pickWeighted } from './rng.js';
import { ITEMS, SLOTS } from '../data/items.js';
import { SHOP_SELLS, shopPrice } from '../data/shop.js';
import { BOSSES, bossOfHunt, CHALLENGE_COOLDOWN_MS } from '../data/bosses.js';
import { nextFloat } from './rng.js';
import * as Items from './items.js';
import * as Loot from './loot.js';
import { experienceFor, lowLevelBonus } from './experience.js';
import { newForge } from './forge.js';
import * as Influence from './influence.js';
import * as TierFx from './tier-effects.js';
import * as Charms from './charms.js';
import * as Prey from './prey.js';
import * as Tasks from './tasks.js';
import { NAMES as FORGE_NAMES, TRANSCENDENCE_MS, MOMENTUM_COOLDOWN_MS, FIENDISH_STACKS } from '../data/forge.js';
import * as Spells from './spells.js';
import * as W from '../data/weapons.js';
import * as Combat from './combat.js';
import { ELEMENT_NAMES, SPELLS, SPELL_FX } from '../data/spells.js';
import * as Supplies from '../data/supplies.js';
import * as Hotbar from './hotbar.js';
import * as Food from './food.js';
import * as F from '../data/food.js';
import { HOTBAR_SIZE, HOTBAR_KEYS } from '../data/hotbar.js';
import { START } from '../data/map.js';
import { geometryOf } from '../map/hunt-map.mjs';
import * as P from '../data/policy.js';
import { defaultPrefs } from '../data/prefs.js';
import * as Lobby from './lobby.js';
import * as Hunting from './hunting.js';
import { newWorld } from './world.js';
import * as Boosted from './boosted.js';
import * as Bosstiary from './bosstiary.js';
import { BOOSTED_BOSS_LOOT_BONUS, BOOSTED_BOSS_KILL_BONUS } from '../data/bosstiary.js';
import * as Targeting from './targeting.js';
import * as Corpses from '../data/corpses.js';
import * as Echo from './echo.js';
import * as Conditions from './conditions.js';
import * as Death from './death.js';
import { STAMINA, BLESSING_IDS } from '../data/death.js';
import { RUNES } from '../data/runes.js';
import * as Soulpit from './soulpit.js';
import { SOULPIT_WAVES, SOULPIT_TIME_MS, SOULPIT_WAVE_DELAY_MS, SOULPIT_BOSS_STACKS, SOULPIT_ABILITIES, ABILITY_NAMES } from '../data/soulpit.js';

export { equipProblem, bagUsed, potionProblem, runeProblem } from './items.js';

export const STATE_VERSION = 44;

// Monster or boss by id.
export function creature(id) {
  return MONSTERS[id] ?? BOSSES[id];
}
export const MAX_FRAME_MS = B.MAX_FRAME_MS;
export const OFFLINE_SUMMARY_MS = B.OFFLINE_SUMMARY_MS;
export const OFFLINE_MAX_MS = B.OFFLINE_MAX_MS; // default; offlineMaxMs() follows the Ajustes screen
export const offlineMaxMs = () => B.OFFLINE_MAX_MS;

// ---------------------------------------------------------------------------
// Creation and actions

// ids (M20.2): stable ids of the account and the character, given by the host
// (UUIDs in the browser); the engine never makes them up from a clock.
export function createCharacter({ name, vocation, seed = 1, level = B.START_LEVEL, characterId = 'local-character', accountId = 'local-account', accountType = 0 }) {
  const voc = VOCATIONS[vocation];
  if (!voc) throw new Error(`unknown vocation: ${vocation}`);
  const skills = {};
  for (const sk of Object.keys(voc.skillMultiplier)) skills[sk] = { value: B.typicalSkill(voc, sk, level), tries: 0 };
  const s = {
    version: STATE_VERSION,
    seed: String(seed),
    rng: seedToRng(seed),
    timeMs: 0,
    accMs: 0,
    account: { id: accountId, type: accountType }, // type 0..2 offline; Dev (3) only with the dev flag (src/data/policy.js)
    player: {
      id: characterId,
      name: String(name).trim() || 'Sem nome',
      vocation,
      level,
      xp: B.xpForLevel(level),
      hp: B.maxHp(voc, level),
      mana: B.maxMana(voc, level),
      skills,
      fightMode: B.DEFAULT_FIGHT_MODE, // offensive | balanced | defensive (M23.1)
      conditions: [], // burning, poisoned... on the character, with who applied them (G1, conditions.js)
      staminaMin: STAMINA.maxMin, // G3: minutes of stamina (42 h full), death.js
      staminaNextMs: null, // G3: timeMs up to which the stamina is already paid (null: out of combat)
      blessings: [], // G3: ids of the blessings bought (lost on death)
    },
    huntId: null,
    phase: 'city', // city | walking | fighting | dead
    pos: { ...START }, // SQM of the character on the hunt map
    move: null, // step in progress: { dx, dy, ms, total } (pos is already the destination)
    facing: 'east', // north | east | south | west
    creatures: [], // on the map, not being fought: { uid, id, hp, maxHp, x, y, move, facing, wanderMs, chase, contact,
    //   thinkMs, attackTicks, lastMelee, extraMelee, block } (attacks: M23.1)
    spawnMs: 0,
    uidSeq: 0,
    room: newRoom(1), // room of the hunt the character is in (M9)
    banner: null, // { t, text }: big message on the map for a few seconds
    notice: null, // { t, text }: why the character is stuck in the lobby (Q3)
    timerMs: 0,
    playerAttackMs: 0,
    monster: null,
    gold: 0,
    inventory: [], // [{ id, count }], equipment also { tier } (M10)
    quiver: [], // [{ id, count }]: arrows and bolts, in the quiver worn (Q1)
    weaponCount: 1, // spears/stars stacked in the hand (Q3); 1 for any other weapon
    equipment: { ...Items.emptyEquipment(), ...W.STARTER_ARMOR, ...W.STARTER_KIT[vocation] }, // Dawnport kit + leather set (M16)
    equipmentTier: Items.emptyEquipmentTier(), // tier of what is worn, per slot (M10)
    equipmentUid: Items.emptyEquipmentUid(), // id of each item worn (M20.2)
    itemSeq: 0, // counter of item ids (M20.2)
    forge: newForge(), // { dust, dustLimit } (M10)
    avatarUntil: 0, // Transcendence avatar ends at this timeMs (M10.4)
    spells: Spells.newSpellState(), // cooldowns of spells and groups (M12)
    hotbar: null, // hotkey bar (M15), built below
    food: Food.newFood(), // foods eaten and the regeneration while fed (M17)
    regenAcc: { hp: 0, mana: 0 }, // fraction of natural regen still below one point
    premium: false, // no Premium in the game yet (dust needs it; see forge.js FREE_DUST_TEST)
    settings: { ...B.DEFAULT_SETTINGS, neverSell: [], lootBlacklist: [] },
    prefs: defaultPrefs(),
    lobby: Lobby.newLobby(), // where the character stands in the lobby (M20.5) // personal preferences (M20.2): scale, layout...
    audit: [], // what GM/CM/Dev accounts did (M20.2)
    potionMs: 0,
    lastDeath: null, // { t, by, xpLost, levelFrom, levelTo, itemsLost, blessingsLost, condition? }
    deathLog: [], // H3: the last DEATH_LOG_MAX deaths (lastDeath entries), oldest first, for the Bênçãos window
    bossReadyAt: {}, // huntId -> timeMs when the challenge is available again
    bossKills: {}, // bossId -> count (the boosted boss counts 3, C8)
    bosstiary: Bosstiary.newBosstiary(), // boss points and the stage paid per boss (C8)
    soulpit: Soulpit.newSoulpit(), // Animus Masteries, wins and the challenge under way (C9)
    world: newWorld(), // day of the world and its boosted creature, set by serverSave (C3)
    echo: Echo.newEcho(), // Echo Raids (F1): area cooldowns, Wardens defeated, raid of the day
    bestiary: Hunting.newBestiary(), // kills per creature, stages, charm points (C1/C2)
    charms: Charms.newCharms(), // unlocked stages, the major and minor on each creature, echoes (C4/C5)
    session: newSession(),
    log: [],
    fx: [],
    corpses: [], // { id, x, y, t }: bodies on the floor until CORPSE_GONE_MS
    fxSeq: 0,
  };
  for (const slot of Object.keys(s.equipment)) if (s.equipment[slot]) s.equipmentUid[slot] = Items.newItemUid(s);
  s.prey = Prey.newPrey(s); // three prey slots with their lists (C6)
  s.tasks = Tasks.newTasks(s); // bounty, weekly tasks, talisman (C7)
  Hotbar.refreshDefault(s, spendsMana(voc));
  s.settings.refillList = Supplies.defaultRefillList(); // M21.2
  if (s.equipment.weapon === 'spear') { // spares for when it breaks (Q2)
    s.settings.refillList.unshift({ id: 'spear', qty: Supplies.SPARE_SPEARS });
    Items.addItem(s, 'spear', Supplies.SPARE_SPEARS - 1);
    Items.stackHand(s); // 10 spears in the hand (Q3)
  }
  return s;
}

function newRoom(n) {
  return { n, spawned: 0, killed: 0, cleared: false, boss: false, restartMs: 0 };
}

// Loot da sessão: count and value of each item looted, the newest on top.
function noteLoot(s, id, count) {
  const list = (s.session.loot ??= []);
  const i = list.findIndex((e) => e.id === id);
  const e = i >= 0 ? list.splice(i, 1)[0] : { id, count: 0, value: 0 };
  e.count += count;
  e.value += (ITEMS[id].value ?? 0) * count;
  e.t = s.timeMs;
  list.unshift(e);
}

function newSession() {
  // gold: earned (coins + sales); spent: potions drunk (at shop price) + equipment bought
  // loot: items looted this session, one entry per item, the newest first (Loot da sessão, M20.3)
  return { timeMs: 0, xp: 0, kills: 0, deaths: 0, attacks: 0, gold: 0, items: 0, spent: 0, potions: 0, bosses: 0, damageTaken: 0, rawXp: 0, lootValue: 0, echoRaids: 0, wardens: 0, dealt: {}, taken: {}, loot: [], ignored: { items: 0, value: 0 } };
  // ignored: what fell and was left in the corpse by the loot list (M23.3)
  // lootValue: gold + value of the items picked up; dealt/taken: { source: { element: damage } } (Hunt Analyser)
}

function noteDamage(s, side, source, element, n) {
  if (n <= 0) return;
  const by = ((s.session[side] ??= {})[source] ??= {});
  by[element] = (by[element] ?? 0) + n;
}

// Reset button of the Hunt Analyser and of Loot da sessão (M23.5): only the
// session counters; XP, gold, bag and the character stay as they are.
//   'analyser': XP/h, gold/h, damage, kills, deaths, time, items... (the loot list stays)
//   'loot':     the Loot da sessão list and its "ignorado" counter
//   'all':      both (the "zerar sessão" of Ferramentas de Dev)
export const RESET_SCOPES = ['analyser', 'loot', 'all'];
export function resetSession(state, scope) {
  if (!RESET_SCOPES.includes(scope)) throw new Error('escopo inválido');
  const s = structuredClone(state);
  if (scope === 'all') { s.session = newSession(); return s; }
  if (scope === 'analyser') s.session = { ...newSession(), loot: s.session.loot ?? [], ignored: s.session.ignored ?? { items: 0, value: 0 } };
  else { s.session.loot = []; s.session.ignored = { items: 0, value: 0 }; }
  log(s, 'info', scope === 'analyser' ? 'Hunt Analyser zerado.' : 'Loot da sessão zerado.');
  return s;
}

// --- Bag and equipment actions (each returns a new state; problems go to the log)

export function equip(state, itemId, tier = 0) {
  const s = structuredClone(state);
  const err = Items.equipItem(s, itemId, tier);
  log(s, err ? 'info' : 'equip', err ? `Não deu para equipar ${ITEMS[itemId]?.name ?? itemId}: ${err}.` : `Você equipou ${itemName(itemId, tier)}.`);
  return s;
}

export function unequip(state, slot) {
  const s = structuredClone(state);
  const id = s.equipment[slot];
  const tier = s.equipmentTier[slot] ?? 0;
  const err = Items.unequipItem(s, slot);
  log(s, err ? 'info' : 'equip', err ? `Não deu para tirar: ${err}.` : `Você tirou ${itemName(id, tier)}.`);
  return s;
}

export function discard(state, itemId, count = Infinity, tier = 0) {
  const s = structuredClone(state);
  const n = Math.min(count, Items.countOf(s, itemId, tier));
  if (n > 0 && Items.removeItem(s, itemId, n, tier)) log(s, 'info', `Você jogou fora ${n}x ${itemName(itemId, tier)}.`);
  return s;
}

// Fight mode (M23.1) [CANARY player.cpp fightMode]: offensive, balanced or defensive.
export function setFightMode(state, mode) {
  if (!Combat.FIGHT_MODES.includes(mode)) throw new Error(`Modo de luta desconhecido: ${mode}`);
  const s = structuredClone(state);
  s.player.fightMode = mode;
  return s;
}

export function setAutoEquip(state, on) {
  const s = structuredClone(state);
  s.settings.autoEquip = Boolean(on);
  if (s.settings.autoEquip) autoEquip(s);
  return s;
}

// --- Blessings (G3, SYS-01.11): bought in the lobby, the price by level, lost on death

// id of one blessing, or 'all' for every one still missing. Errors go to the log.
export function buyBlessing(state, id) {
  const s = structuredClone(state);
  const p = s.player;
  p.blessings ??= [];
  if (s.huntId) { log(s, 'info', 'Compre as bênçãos no lobby.'); return s; }
  const want = id === 'all' ? BLESSING_IDS.filter((b) => !p.blessings.includes(b)) : [id];
  if (!want.every((b) => BLESSING_IDS.includes(b))) { log(s, 'info', 'Bênção desconhecida.'); return s; }
  const missing = want.filter((b) => !p.blessings.includes(b));
  if (!missing.length) { log(s, 'info', 'Você já tem essa bênção.'); return s; }
  const cost = missing.reduce((g, b) => g + Death.blessingPrice(b, p.level), 0);
  if (s.gold < cost) { log(s, 'info', `Gold insuficiente: ${thousands(cost)} gold.`); return s; }
  s.gold -= cost;
  p.blessings.push(...missing);
  p.blessings.sort((a, b) => BLESSING_IDS.indexOf(a) - BLESSING_IDS.indexOf(b));
  log(s, 'shop', `Você recebeu ${missing.length === 1 ? `a bênção ${Death.blessing(missing[0]).name}` : `${missing.length} bênçãos`} por ${thousands(cost)} gold.`);
  return s;
}

export const DEATH_LOG_MAX = 50;

// What the Bênçãos section and window show: each blessing, its price now and if
// it is held; and what the next death would cost (XP and item loss chances)
// with the blessings held, with none and with all 7 that count (H3). The
// Bless charm depends on the killer and is left out.
export function blessingsView(state) {
  const p = state.player;
  const list = BLESSING_IDS.map((id) => ({ ...Death.blessing(id), price: Death.blessingPrice(id, p.level), has: (p.blessings ?? []).includes(id) }));
  const counting = Death.countingBlessings(p.blessings);
  const all = BLESSING_IDS.filter((id) => Death.blessing(id).countsForLoss).length;
  const cost = (blessings) => ({ blessings, xp: Death.deathLoss({ level: p.level, xp: p.xp, blessings, promoted: Boolean(p.promoted) }), items: Death.itemLossChances(blessings) });
  return { list, counting, itemLoss: Death.itemLossChances(counting), allPrice: list.filter((b) => !b.has).reduce((g, b) => g + b.price, 0), death: { now: cost(counting), none: cost(0), all: cost(all) } };
}

// --- Shop and potions (M3)

export function buy(state, itemId, count = 1) {
  const s = structuredClone(state);
  if (s.huntId) { // supplies and items only in the lobby (M23.2)
    log(s, 'info', 'Compre no lobby.');
    return s;
  }
  const price = shopPrice(itemId);
  const it = ITEMS[itemId];
  const n = Math.floor(count);
  if (price === null || n < 1) {
    log(s, 'info', 'A loja não vende isso.');
    return s;
  }
  if (s.gold < price * n) {
    log(s, 'info', `Gold insuficiente para ${n}x ${it.name}.`);
    return s;
  }
  const got = Items.addItem(s, itemId, n); // ammunition: only what the quiver takes (Q1)
  if (!got) {
    log(s, 'info', it.kind === 'ammo' ? (s.equipment.ammo ? 'Quiver cheio.' : 'Equipe um quiver para guardar munição.') : 'Mochila cheia.');
    return s;
  }
  s.gold -= price * got;
  if (it.kind !== 'potion' && it.kind !== 'ammo') s.session.spent += price * got;
  log(s, 'shop', `Você comprou ${got}x ${it.name} por ${price * got} gold.`);
  if (it.kind === 'equipment' && s.settings.autoEquip) autoEquip(s);
  return s;
}

export function sell(state, itemId, count = Infinity, tier = 0) {
  const s = structuredClone(state);
  const it = ITEMS[itemId];
  const n = Math.min(Math.floor(count), Items.countOf(s, itemId, tier));
  if (!it || !(it.value > 0)) {
    log(s, 'info', 'A loja não compra isso.');
    return s;
  }
  if (n < 1 || !Items.removeItem(s, itemId, n, tier)) return s;
  s.gold += it.value * n;
  s.session.gold += it.value * n;
  log(s, 'shop', `Você vendeu ${n}x ${itemName(itemId, tier)} por ${it.value * n} gold.`);
  return s;
}

// "Vender tudo" (M23.2): sells a list of { id, tier, count } at once. Everything is
// checked first (item known, the NPC buys it, the bag has that many); one bad
// entry refuses the whole list. One log line with the total.
export function sellBatch(state, items) {
  if (!Array.isArray(items) || !items.length) throw new Error('Nada marcado para vender.');
  const want = new Map();
  for (const e of items) {
    const it = ITEMS[e?.id];
    const tier = e?.tier ?? 0;
    const n = e?.count;
    if (!it) throw new Error('item desconhecido');
    if (!(it.value > 0) || it.sellable === false) throw new Error(`A loja não compra ${it.name}.`);
    if (!Number.isInteger(n) || n < 1) throw new Error(`Quantidade inválida de ${it.name}.`);
    const k = `${e.id}:${tier}`;
    want.set(k, { id: e.id, tier, count: (want.get(k)?.count ?? 0) + n });
  }
  for (const w of want.values()) if (Items.countOf(state, w.id, w.tier) < w.count) throw new Error(`Você não tem ${w.count}x ${itemName(w.id, w.tier)}.`);
  const s = structuredClone(state);
  let gold = 0, pieces = 0;
  for (const w of want.values()) {
    Items.removeItem(s, w.id, w.count, w.tier);
    gold += ITEMS[w.id].value * w.count;
    pieces += w.count;
  }
  s.gold += gold;
  s.session.gold += gold;
  log(s, 'shop', `Você vendeu ${pieces} ${pieces === 1 ? 'item' : 'itens'} (${want.size} ${want.size === 1 ? 'tipo' : 'tipos'}) por ${thousands(gold)} gold.`);
  return s;
}

// "Nunca vender" (M23.2): the item never comes marked in Vender tudo and the
// automatic sale skips it. settings.neverSell = [ids].
export function setNeverSell(state, id, on) {
  if (!ITEMS[id]) throw new Error('item desconhecido');
  const s = structuredClone(state);
  const list = new Set(s.settings.neverSell ?? []);
  if (on) list.add(id); else list.delete(id);
  s.settings.neverSell = [...list];
  return s;
}
// Loot list (M23.3): `on` puts the item on the list (left in the corpse).
export function setLootBlacklist(state, id, on) {
  if (!ITEMS[id]) throw new Error('item desconhecido');
  if (!Loot.canBlacklist(id)) throw new Error('Gold e platinum são sempre pegos.');
  const s = structuredClone(state);
  const list = new Set(s.settings.lootBlacklist ?? []);
  if (on) list.add(id); else list.delete(id);
  s.settings.lootBlacklist = [...list];
  log(s, 'info', on ? `${ITEMS[id].name} não será mais pego.` : `${ITEMS[id].name} volta a ser pego.`);
  return s;
}
export const neverSells = (s, id) => (s.settings.neverSell ?? []).includes(id);

// Uses a potion or a food straight from the bag (M17: any usable item).
export function useItem(state, itemId) {
  const s = structuredClone(state);
  if (s.phase === 'dead') return s;
  const err = applyItem(s, itemId);
  if (err) {
    const text = err === 'You are full.' ? err : `Não deu para usar ${ITEMS[itemId]?.name ?? itemId}: ${err}.`;
    log(s, 'info', text);
    if (s.hotbar) s.hotbar.msg = { t: s.timeMs, text };
  }
  return s;
}
export const usePotion = useItem;

// Uses one item from the bag: drinks a potion or eats a food. Returns null or
// the reason it was not used.
function applyItem(s, id) {
  const it = ITEMS[id];
  if (it?.kind === 'food') {
    const err = Food.eat(s, id);
    if (!err) log(s, 'food', `Você comeu ${it.name}. Alimentado por ${clockText(Food.fedMs(s))}.`);
    return err;
  }
  if (it?.kind !== 'potion') return 'não dá para usar';
  const r = Items.drink(s, id);
  if (typeof r === 'string') return r;
  potionUsed(s, id, r);
  return null;
}

// "12:05" (min:s) or "1:02:05"
function clockText(ms) {
  const t = Math.ceil(ms / 1000);
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const p2 = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${p2(m)}:${p2(sec)}` : `${m}:${p2(sec)}`;
}

// Food on the bar with automatic use: eats the first one there is when the
// character is no longer fed (M17), anywhere but dead.
function autoEat(s) {
  if (Food.fedMs(s) > 0 || !s.hotbar) return;
  for (const e of s.hotbar.slots) {
    if (!e?.auto || e.kind !== 'item' || ITEMS[e.id]?.kind !== 'food') continue;
    if (Hotbar.itemProblem(s, e.id)) continue;
    applyItem(s, e.id);
    return;
  }
}

// Changes one setting; numbers are kept inside SETTING_LIMITS.
export function setSetting(state, key, value) {
  const s = structuredClone(state);
  if (!(key in B.DEFAULT_SETTINGS)) throw new Error(`unknown setting: ${key}`);
  if (typeof B.DEFAULT_SETTINGS[key] === 'boolean') s.settings[key] = Boolean(value);
  else {
    const [lo, hi] = B.SETTING_LIMITS[key];
    const v = Number(value);
    s.settings[key] = Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : B.DEFAULT_SETTINGS[key]));
  }
  if (key === 'autoEquip' && s.settings.autoEquip) autoEquip(s);
  return s;
}

// --- the refill list (M21.2): what to refill, which item and how many -------

// Adds or changes an item of the list (qty 0 removes it). Throws a readable
// error for an item that cannot be refilled or a bad quantity.
export function refillSet(state, id, qty) {
  if (!Supplies.canRefill(state, id)) throw new Error('Este item não pode ser reabastecido.');
  const n = Number(qty);
  if (!Number.isInteger(n) || n < 0 || n > Supplies.REFILL_MAX) throw new Error(`Quantidade inválida: use um número inteiro de 0 a ${Supplies.REFILL_MAX}.`);
  const s = structuredClone(state);
  const list = (s.settings.refillList ??= []);
  const at = list.findIndex((x) => x.id === id);
  if (n === 0) { if (at >= 0) list.splice(at, 1); }
  else if (at >= 0) list[at].qty = n;
  else list.push({ id, qty: n });
  refill(s);
  return s;
}

export function refillRemove(state, id) {
  const s = structuredClone(state);
  s.settings.refillList = (s.settings.refillList ?? []).filter((x) => x.id !== id);
  refill(s);
  return s;
}

// Moves an item of the list to position `to` (0 = first priority).
export function refillMove(state, id, to) {
  const s = structuredClone(state);
  const list = (s.settings.refillList ??= []);
  const from = list.findIndex((x) => x.id === id);
  if (from < 0) throw new Error('Este item não está na lista.');
  if (!Number.isInteger(to)) throw new Error('posição inválida');
  const [x] = list.splice(from, 1);
  list.splice(Math.max(0, Math.min(list.length, to)), 0, x);
  refill(s);
  return s;
}

// Replaces the whole list (tests and tools; the screen uses the commands above).
export function setRefillList(state, list) {
  const s = structuredClone(state);
  s.settings.refillList = structuredClone(list);
  return s;
}

function potionUsed(s, id, gain) {
  s.session.potions++;
  s.session.spent += shopPrice(id) ?? 0;
  fx(s, ITEMS[id].restores === 'hp' ? 'heal' : 'mana', gain);
  // Tibia: blue sparkles and "Aaaah..." over the one who drank [CANARY data/scripts/actions/items/potions.lua]
  fx(s, 'magic', 0, undefined, { effect: 'magic_blue' });
  fx(s, 'say', 0, undefined, { text: 'Aaaah...', kind: 'potion' });
  log(s, 'potion', `Você usou ${ITEMS[id].name} (+${gain} ${ITEMS[id].restores === 'hp' ? 'HP' : 'mana'}).`);
}

// Mages pay mana per attack; with spells on, every vocation spends mana (M12).
export function spendsMana(voc) {
  return voc.usesMana || Spells.spellsOn();
}

// Goes down the refill list (M21.2) in order and tops each item up to its
// quantity, as far as the gold goes (after each kill, on arrival and when the
// list changes). Skips what the shop no longer sells and what this character
// cannot use (vocation, or level not reached yet: Items.potionProblem).
function refill(s) {
  const list = s.settings.refillList;
  if (!list?.length) return;
  if (!P.AUTO_REFILL_IN_HUNT && s.huntId) return; // locked to the lobby (src/data/policy.js)
  for (const { id, qty } of list) {
    const price = shopPrice(id);
    if (!price || !ITEMS[id]) continue;
    if (!Supplies.vocationUses(s.player.vocation, id)) continue;
    if (ITEMS[id].kind === 'potion' && Items.potionProblem(s, id)) continue;
    if (ITEMS[id].kind === 'rune' && Items.runeProblem(s, id)) continue; // G2: only runes it can use
    if (ITEMS[id].kind === 'equipment' && Items.equipProblem(s, id)) continue; // spare spears/stars: only once usable (Q2)
    const have = Items.countOf(s, id) + (s.equipment.weapon === id ? Items.handCount(s) : 0); // spears in the hand count (Q3)
    if (have >= qty) continue;
    const want = Math.min(qty - have, Math.floor(s.gold / price));
    const k = want < 1 ? 0 : Items.addItem(s, id, want); // ammunition: what the quiver takes (Q1)
    if (k < 1) continue;
    s.gold -= price * k;
    log(s, 'shop', `Reabastecido: ${k}x ${ITEMS[id].name} por ${price * k} gold.`);
  }
  Items.stackHand(s); // bought spears go into the hand (Q3)
}

// Sells every creature product in the bag (automatic sale done in the lobby,
// when src/data/policy.js keeps it out of the hunt).
function sellLoot(s) {
  let gold = 0;
  for (const e of [...s.inventory]) {
    const it = ITEMS[e.id];
    if (it?.kind !== 'loot' || neverSells(s, e.id)) continue;
    gold += it.value * e.count;
    Items.removeItem(s, e.id, e.count, e.tier ?? 0);
  }
  if (!gold) return;
  s.gold += gold;
  log(s, 'shop', `Loot vendido no lobby por ${gold} gold.`);
}

function autoEquip(s) {
  for (const id of Items.equipBest(s)) {
    const slot = ITEMS[id].slot;
    log(s, 'equip', `Você equipou ${itemName(id, s.equipment[slot] === id ? s.equipmentTier[slot] : 0)}.`);
  }
}

// " (influenced 3)" / " (fiendish)" after a creature's name
function forgeTag(c) {
  if (c?.fiendish) return ` (${FORGE_NAMES.fiendish.toLowerCase()})`;
  return c?.stacks ? ` (${FORGE_NAMES.influenced.toLowerCase()} ${c.stacks})` : '';
}

// "Sword" or "Sword (tier 2)"
export function itemName(id, tier = 0) {
  return tier > 0 ? `${ITEMS[id].name} (tier ${tier})` : ITEMS[id].name;
}

// Changes hunt at any moment. The current monster is left behind.
// huntId null goes back to the lobby (phase 'city', M19). Any hunt at any level (M22.1);
// the player's command enterHunt only works from the lobby.
export function selectHunt(state, huntId) {
  const s = structuredClone(state);
  if (huntId === null) goLobby(s);
  else goHunt(s, huntId);
  return s;
}

function goLobby(s) {
  if (s.soulpit?.run) { endSoulpit(s, false, 'left'); return; } // C9: leaving the pit loses it (the core is gone)
  s.huntId = null;
  s.monster = null;
  s.creatures = [];
  s.corpses = [];
  if (s.phase !== 'dead') s.phase = 'city';
  // [PROPOSTA] the lobby is the temple: its NPC heals the conditions [WIKI Burning/Poisoned: "Asking an NPC in a Temple to heal you"]
  Conditions.cureAll(s.player);
  log(s, 'info', 'Você volta para o lobby.');
  if (!P.AUTO_SELL_IN_HUNT && s.settings.autoSell) sellLoot(s);
  if (!P.AUTO_REFILL_IN_HUNT) refill(s);
  Lobby.resetLobby(s);
}

// After a death or a completed hunt (boss killed) the player has a few seconds
// to choose: 'restart' the hunt from room 1 or go back to the 'lobby'. With no
// choice (offline too) the Ajustes setting decides (deathToLobby / bossToLobby).
export const runChoice = (state) => (state.phase === 'dead' ? 'death' : state.room?.restartMs > 0 ? 'boss' : null);

export function chooseAfterRun(state, choice) {
  if (!['restart', 'lobby'].includes(choice)) throw new Error(`unknown choice: ${choice}`);
  if (!runChoice(state)) throw new Error('nothing to choose');
  const s = structuredClone(state);
  endRun(s, choice);
  return s;
}

function endRun(s, choice) {
  const p = s.player;
  if (s.phase === 'dead') {
    p.hp = Items.maxHpOf(s);
    p.mana = Items.maxManaOf(s);
    refill(s);
    s.phase = 'city';
  }
  if (s.room) s.room.restartMs = 0;
  if (s.soulpit?.exitToLobby) { // C9: a death in the Soulpit never restarts the pit nor its hunt
    s.soulpit.exitToLobby = false;
    choice = 'lobby';
  }
  if (choice === 'lobby' || !s.huntId) {
    if (s.huntId) goLobby(s);
    s.phase = 'city';
    return;
  }
  s.phase = 'walking';
  enterMap(s, 1);
  log(s, 'info', `Nova rodada: de volta à sala 1 de ${huntById(s.huntId).name}.`);
}

// Enters a hunt, changing `s` (selectHunt, and the portals of the lobby).
function goHunt(s, huntId) {
  const hunt = huntById(huntId);
  if (!hunt) throw new Error(`unknown hunt: ${huntId}`);
  if (!s.huntId) refill(s); // still in the lobby: the last refill before leaving (M23.2)
  s.notice = null;
  s.huntId = huntId;
  s.monster = null;
  enterMap(s);
  if (s.phase !== 'dead') s.phase = 'walking';
  log(s, 'info', `Indo para a hunt ${hunt.name}.`);
}

// A station or portal of the lobby reached (M20.5). A station only opens its
// window (the interface sees lobby.used change); a portal enters its hunt (any
// level, M22.1).
function useLobby(s, e) {
  if (e.kind !== 'portal') return;
  goHunt(s, huntById(e.huntId).id);
}

// ---------------------------------------------------------------------------
// Time

export function step(state, dtMs) {
  const s = structuredClone(state);
  s.accMs += Math.max(0, dtMs);
  while (s.accMs >= B.TICK_MS) {
    tick(s);
    s.accMs -= B.TICK_MS;
  }
  return s;
}

// Order of one tick (G1, SYS-02.10) [REGRA DO MOTOR]: the real server is
// asynchronous and CipSoft's order is not public, so the engine fixes one, the
// same online and offline:
//   0. (any phase) the clock, food (M17) and Prey (C6), as before
//   1. conditions: the character's, then the creatures' (conditionsStep)
//   2. regeneration (out of combat: regen)
//   3. the character's attacks (basicAttack, shootFromRange)
//   4. spells and potions (autoHotbar)
//   5. the creatures' attacks (creaturesAttack)
//   6. deaths and loot: resolved at the end of the step whose damage took the HP
//      to 0 (reward / die), before the next step: a creature killed in 3 does not
//      attack in 5, and a character killed in 1 does not attack at all.
function tick(s) {
  const p = s.player;
  const voc = VOCATIONS[p.vocation];
  s.timeMs += B.TICK_MS;
  s.session.timeMs += B.TICK_MS;
  s.playerAttackMs = Math.max(0, s.playerAttackMs - B.TICK_MS);
  s.potionMs = Math.max(0, s.potionMs - B.TICK_MS);
  if (s.corpses?.length) s.corpses = s.corpses.filter((c) => s.timeMs - c.t < Corpses.CORPSE_GONE_MS);
  Hotbar.refreshDefault(s, spendsMana(voc)); // new spells and potions on the default bar (M15)
  if (s.phase !== 'dead') { // food (M17): regenerates in any phase, combat included
    autoEat(s);
    Food.foodTick(s, B.TICK_MS);
  }

  if (s.huntId && (s.phase === 'walking' || s.phase === 'fighting')) Prey.tick(s, B.TICK_MS); // C6: hunting any creature
  switch (s.phase) {
    case 'city': {
      regen(s, voc);
      const used = Lobby.lobbyTick(s, B.TICK_MS);
      if (used) useLobby(s, used);
      break;
    }
    case 'dead':
      s.timerMs -= B.TICK_MS;
      if (s.timerMs <= 0) endRun(s, s.settings.deathToLobby ? 'lobby' : 'restart');
      break;
    case 'walking':
      if (conditionsStep(s, voc)) break; // 1 (G1)
      if (s.soulpit?.run && soulpitTick(s)) break; // C9: waves and the 10 minutes
      echoTick(s);
      regen(s, voc);
      if (s.room.refill) { // an old save (M9) in the middle of a room: start it again, full
        enterMap(s, s.room.n);
        break;
      }
      if (s.room.restartMs > 0) {
        s.room.restartMs -= B.TICK_MS;
        if (s.room.restartMs <= 0) endRun(s, s.settings.bossToLobby ? 'lobby' : 'restart');
        break;
      }
      creaturesTick(s, true);
      if (creaturesAttack(s, voc)) break; // ranged creatures shoot while it walks (M23.1)
      // finish the step under way first, so a ranged weapon can stop and shoot
      if (s.move) { s.move.ms -= B.TICK_MS; if (s.move.ms > 0) break; s.move = null; }
      if (s.soulpit?.run && !s.creatures.some((c) => c.soulpit)) { regen(s, voc); break; } // C9: waits for the next wave
      if (!shootFromRange(s, voc)) walk(s);
      break;
    case 'fighting':
      if (conditionsStep(s, voc) || !s.monster) break; // 1 (G1): the target may have died of one
      if (s.soulpit?.run && soulpitTick(s)) break;
      if (echoTick(s)) break;
      creaturesTick(s, true);
      fight(s, voc);
      break;
  }
  if (s.ammoOut) ammoTrip(s);
}

// F1: raid creatures past their 10 minutes leave; the Warden's aura follows it.
// Returns true when the creature being fought left (the fight ends).
function echoTick(s) {
  const r = Echo.tick(s);
  if (r.vanished) log(s, 'info', r.vanished === 1 ? 'Um eco se desfaz no ar.' : `${r.vanished} ecos se desfazem no ar.`);
  if (!r.lostTarget) return false;
  s.phase = 'walking';
  return true;
}

// --- Map (grid of SQM)

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
// E5: the hunt's map, drawn by code or hand-made (src/map/hunt-map.mjs)
const geo = (s) => geometryOf(s.huntId);
// How many creatures room n holds: the spawn points of its area on a hand-made
// map, else balance.js (M9, M16.3).
function roomTotal(s, n) {
  const G = geo(s);
  if (!G.spawns) return B.roomCreatures(n, huntById(s.huntId));
  return spawnsOf(G, n).reduce((t, sp) => t + (sp.count ?? 1), 0);
}
const spawnsOf = (G, n) => G.spawns.filter((sp) => G.doorRoom(sp.x) === n && !G.isDoor(sp.x, sp.y) && MONSTERS[sp.creature]);

// Puts the character at the start of room n with nobody around.
function enterMap(s, n = 1) {
  s.room = newRoom(n);
  s.pos = geo(s).entry(n);
  s.move = null;
  s.facing = 'east';
  s.creatures = [];
  s.corpses = [];
  s.spawnMs = 0;
  populate(s);
}

// Every creature of the room is already in it when the character comes in,
// spread over the room away from the entrance.
function populate(s) {
  const r = s.room;
  const hunt = huntById(s.huntId);
  if (!hunt || s.soulpit?.run) return; // C9: the Soulpit brings its own waves
  const G = geo(s);
  if (G.spawns) placeSpawns(s, G, r);
  else {
    const spots = [];
    for (let x = G.roomStart(r.n) + B.ROOM_SAFE_SQM; x < G.doorX(r.n); x++) for (let y = 0; y < G.rows; y++) if (free(s, x, y)) spots.push([x, y]);
    const total = roomTotal(s, r.n);
    // C3: the boosted creature respawns 2x faster [CANARY spawn_monster.cpp]; rooms are filled once,
    // so here it weighs 2x in the room [INFERIDO: no respawn timer in the game]
    const pool = hunt.monsters.map((x) => (Boosted.isBoosted(s, x.id) ? { ...x, weight: x.weight * Boosted.BOOSTED_RESPAWN } : x));
    for (let i = 0; i < total && spots.length; i++) {
      const [x, y] = spots.splice(Math.floor(nextFloat(s) * spots.length), 1)[0];
      const m = MONSTERS[pickWeighted(s, pool).id];
      s.creatures.push(newRoomCreature(s, m, r.n, x, y));
    }
  }
  r.spawned = s.creatures.length;
  // random event: one of them is a mini boss (chance per room set by the player)
  if (s.creatures.length && nextFloat(s) < (s.settings.minibossChance ?? B.DEFAULT_SETTINGS.minibossChance)) {
    const c = s.creatures[Math.floor(nextFloat(s) * s.creatures.length)];
    c.elite = true;
    c.hp = c.maxHp = c.maxHp * B.MINIBOSS_FACTOR;
    const name = MONSTERS[c.id].name;
    log(s, 'boss', `Um mini boss ${name} está nesta sala!`);
    banner(s, `Mini boss: ${name}!`);
  }
  Influence.onRoomPopulated(s); // influenced are born now; fiendish marks of this room take a creature
  const raid = Echo.onRoomPopulated(s, (pos, n) => freeNear(s, pos, n)); // F1: the raid of the day
  if (raid) echoWarn(s, raid);
}

// Up to n free SQM of the room, nearest to pos first (pos itself when free).
function freeNear(s, pos, n) {
  const G = geo(s); // E5: a hand-made map or the rooms by code
  const spots = [];
  for (let x = G.roomStart(s.room.n); x < G.doorX(s.room.n); x++) for (let y = 0; y < G.rows; y++) if (free(s, x, y)) spots.push([x, y]);
  return spots.sort((a, b) => cheb(a[0], a[1], pos.x, pos.y) - cheb(b[0], b[1], pos.x, pos.y)).slice(0, n);
}

// An Echo Raid has just fired: console and banner (own text).
function echoWarn(s, raid) {
  const name = MONSTERS[raid.creatures[0]?.id ?? '']?.name ?? '';
  if (raid.kind === 'warden') {
    log(s, 'boss', `Um eco antigo de ${name} se ergue: um Echo Warden fortalece as criaturas ao redor!`);
    banner(s, 'Echo Warden!');
  } else {
    log(s, 'info', `O ar treme com uma presença do passado: ecos de ${name} surgem por perto.`);
    banner(s, 'Echo Raid!');
  }
}

function newRoomCreature(s, m, n, x, y) {
  const hp = Math.round(m.hp * (m.hpFactor ?? 1)); // same in every room (M24.1)
  return { uid: ++s.uidSeq, id: m.id, hp, maxHp: hp, lvl: n, x, y, move: null, facing: 'west', wanderMs: Math.round(range(s, 0, B.WANDER_MAX_MS) / B.TICK_MS) * B.TICK_MS, chase: true };
}

// E5: a hand-made map puts each spawn point's creatures on it, or on the free
// SQM of its area nearest to it (rings around it), when it is taken.
function placeSpawns(s, G, r) {
  const left = G.roomStart(r.n), right = G.doorX(r.n) - 1;
  for (const sp of spawnsOf(G, r.n)) {
    const m = MONSTERS[sp.creature];
    for (let i = 0; i < (sp.count ?? 1); i++) {
      let at = null;
      for (let d = 0; !at && d < Math.max(G.rows, right - left + 1); d++) {
        const ring = [];
        for (let x = sp.x - d; x <= sp.x + d; x++) for (let y = sp.y - d; y <= sp.y + d; y++)
          if (cheb(x, y, sp.x, sp.y) === d && x >= left && x <= right && free(s, x, y)) ring.push([x, y]);
        if (ring.length) at = ring[Math.floor(nextFloat(s) * ring.length)];
      }
      if (!at) break;
      s.creatures.push(newRoomCreature(s, m, r.n, at[0], at[1]));
    }
  }
}

// Highest door that is open: every door behind the character, and the one of
// its room once the room is cleared (the last room has no way out).
function openThrough(s) {
  const room = s.room;
  return room.cleared && room.n < geo(s).rooms ? room.n : room.n - 1;
}

function doorOpen(s, x) {
  return geo(s).doorRoom(x) <= openThrough(s);
}

function facingOf(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy) && dx !== 0) return dx > 0 ? 'east' : 'west';
  return dy > 0 ? 'south' : 'north';
}

// Nobody shares an SQM: character, the creature being fought, the others, trees.
function free(s, x, y, self = null) {
  const G = geo(s);
  if (!G.walkable(x, y)) return false;
  if (G.isDoor(x, y) && !doorOpen(s, x)) return false;
  if (s.pos.x === x && s.pos.y === y) return false;
  if (s.monster && s.monster.x === x && s.monster.y === y) return false;
  return !s.creatures.some((c) => c !== self && c.x === x && c.y === y);
}

// One step toward (tx, ty): the free neighbour that gets closest (Chebyshev,
// then straight distance; straight steps win ties). A sideways step is taken
// only when nothing gets closer, to go around something. null if stuck.
function stepToward(s, from, tx, ty, self) {
  const d0 = cheb(from.x, from.y, tx, ty);
  const m0 = Math.abs(from.x - tx) + Math.abs(from.y - ty);
  let best = null, bestScore = Infinity;
  for (const [dx, dy] of DIRS) {
    const x = from.x + dx, y = from.y + dy;
    if (!free(s, x, y, self)) continue;
    const d = cheb(x, y, tx, ty), m = Math.abs(x - tx) + Math.abs(y - ty);
    if (d > d0 || (d === d0 && m >= m0)) continue;
    const score = d * 100 + m * 2 + (dx && dy ? 1 : 0);
    if (score < bestScore) { best = [dx, dy]; bestScore = score; }
  }
  return best;
}

// First step of the shortest walk (8 directions, around trees and bodies) to an
// SQM next to (tx, ty). Searches a window around the walker; null if there is
// no way, or if it is already next to it.
const SEARCH_SQM = 12;
function pathStep(s, from, tx, ty, self) {
  if (cheb(from.x, from.y, tx, ty) <= 1) return null;
  const key = (x, y) => (x - from.x + SEARCH_SQM) * 32 + y;
  const seen = new Map([[key(from.x, from.y), null]]);
  let frontier = [[from.x, from.y]];
  while (frontier.length) {
    const next = [];
    for (const [x, y] of frontier) {
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (seen.has(k) || Math.abs(nx - from.x) > SEARCH_SQM || !free(s, nx, ny, self)) continue;
        seen.set(k, [x, y]);
        if (cheb(nx, ny, tx, ty) <= 1) {
          // walk back to the first step
          let cur = [nx, ny], prev = seen.get(k);
          while (prev && (prev[0] !== from.x || prev[1] !== from.y)) { cur = prev; prev = seen.get(key(prev[0], prev[1])); }
          return [cur[0] - from.x, cur[1] - from.y];
        }
        next.push([nx, ny]);
      }
    }
    frontier = next;
  }
  return null;
}

function startStep(e, dx, dy, stepMs) {
  e.x += dx; e.y += dy;
  const total = dx && dy ? Math.round(stepMs * B.DIAGONAL_FACTOR) : stepMs;
  e.move = { dx, dy, ms: total, total };
  e.facing = facingOf(dx, dy);
}

function advance(e) {
  if (!e.move) return;
  e.move.ms -= B.TICK_MS;
  if (e.move.ms <= 0) e.move = null;
}

// The character: goes for the nearest creature and fights it from an adjacent
// SQM; with nobody around it keeps walking right along the middle of the map.
function walk(s) {
  if (s.move) {
    s.move.ms -= B.TICK_MS;
    if (s.move.ms > 0) return;
    s.move = null;
  }
  if (!Conditions.canWalk(s.player)) return; // G1: rooted
  if (fleeStep(s)) return; // G1: feared
  const G = geo(s), ROOMS = G.rooms;
  // a save made on the other map (the hunt got or lost its hand-made map): the room starts again
  if (!G.walkable(s.pos.x, s.pos.y)) return enterMap(s, s.room.n);
  if (s.pos.x >= G.roomStart(s.room.n + 1)) enterRoom(s, s.room.n + 1);
  const near = nearest(s);
  if (near && cheb(near.x, near.y, s.pos.x, s.pos.y) <= 1 && !near.move) return engage(s, near);
  let st = near ? pathStep(s, s.pos, near.x, near.y, null) : null;
  if (near && !st) { // the chosen one can't be reached: fight the best one next to the character
    const adj = Targeting.pick(s, s.creatures.filter((c) => cheb(c.x, c.y, s.pos.x, s.pos.y) <= 1 && !c.move));
    if (adj) return engage(s, adj);
  }
  // with nobody to fight: wait in the middle of the room (the creatures come in
  // from its right side), and go through the door once it opens
  const tx = s.room.cleared && s.room.n < ROOMS ? s.pos.x + 3 : Math.min(s.pos.x + 3, G.roomStart(s.room.n) + B.ROOM_WAIT_SQM);
  if (!st && !(near && cheb(near.x, near.y, s.pos.x, s.pos.y) <= 1)) {
    // through the open door: find the way around the trees to the next room
    if (s.room.cleared && s.room.n < ROOMS) st = pathStep(s, s.pos, G.roomStart(s.room.n + 1) + 1, G.laneY, null);
    if (!st && tx > s.pos.x) st = stepToward(s, s.pos, tx, G.laneY, null);
  }
  if (!st) return;
  const e = { x: s.pos.x, y: s.pos.y };
  const dr = Conditions.drunkStep(s, s.player, st); // G1: drunk may turn the step
  if (dr !== st && free(s, s.pos.x + dr[0], s.pos.y + dr[1])) st = dr;
  startStep(e, st[0], st[1], Math.round(B.PLAYER_STEP_MS * Conditions.stepFactor(s.player))); // paralysed: slower
  s.pos = { x: e.x, y: e.y };
  s.move = e.move;
  s.facing = e.facing;
}

// Feared [WIKI Special_Conditions]: one step away from the creature that applied it,
// when it is on the map. Returns true when the character is feared (it does not hunt).
function fleeStep(s) {
  const f = Conditions.get(s.player, 'feared');
  if (!f) return false;
  const c = [s.monster, ...s.creatures].find((x) => x && f.source?.uid != null && x.uid === f.source.uid);
  if (!c) return true;
  const st = stepToward(s, s.pos, s.pos.x + Math.sign(s.pos.x - c.x) * 2, s.pos.y + Math.sign(s.pos.y - c.y) * 2, null);
  if (!st) return true;
  const e = { x: s.pos.x, y: s.pos.y };
  startStep(e, st[0], st[1], Math.round(B.PLAYER_STEP_MS * Conditions.stepFactor(s.player)));
  s.pos = { x: e.x, y: e.y };
  s.move = e.move;
  s.facing = e.facing;
  return true;
}

// The character walked through the door into the next room.
function enterRoom(s, n) {
  s.room = newRoom(n);
  s.creatures = [];
  s.spawnMs = 0;
  populate(s);
  const ROOMS = geo(s).rooms;
  log(s, 'info', `Sala ${n} de ${ROOMS}.`);
  banner(s, `Sala ${n} de ${ROOMS}`);
}

function banner(s, text) {
  s.banner = { t: s.timeMs, text };
}

// The creature to go for: the clicked one, else the Battle List priority
// (src/engine/targeting.js; default: the nearest, as before).
function nearest(s) {
  return Targeting.pick(s, s.creatures);
}

function engage(s, c) {
  s.creatures = s.creatures.filter((o) => o.uid !== c.uid);
  // the creature keeps its attack timers and block charges (M23.1)
  const { move, contact, chase, wanderMs, danceMs, ...keep } = c;
  s.monster = { ...keep, lvl: c.lvl ?? 1, facing: facingOf(s.pos.x - c.x, s.pos.y - c.y) };
  s.facing = facingOf(c.x - s.pos.x, c.y - s.pos.y);
  s.phase = 'fighting';
}

// The creatures' own movement. `aggro` is false when they must not come for the
// character (nothing passes false since M24.4 removed resting); the others wander. One that hunts the character
// follows the flags of its Canary script (M23.1) [CANARY monster.cpp]:
// targetDistance (1 walks up to it; more keeps that distance and attacks from
// there), runHealth (runs away at that HP or less), staticAttackChance (chance to
// stand still instead of dancing around once in place); its speed gives its step.
function creaturesTick(s, aggro) {
  const r = s.room;
  const left = geo(s).roomStart(r.n), right = geo(s).doorX(r.n) - 1;
  for (const c of s.creatures) {
    advance(c);
    const m = creature(c.id);
    const d = cheb(c.x, c.y, s.pos.x, s.pos.y);
    if (aggro && d <= B.AGGRO_SQM) c.chase = true; // the room's creatures come for the character as soon as it enters
    const hunting = aggro && c.chase;
    c.contact = hunting && d <= 1 && !c.move && !s.move; // next to the character: it can pick this one
    // standing: it looks at the character; walking: where it steps (startStep)
    if (hunting && !c.move) c.facing = facingOf(s.pos.x - c.x, s.pos.y - c.y);
    if (c.move) continue;
    const stepMs = Combat.stepDuration(m.speed ?? B.DEFAULT_CREATURE_SPEED);
    if (hunting) {
      const st = huntStep(s, c, m, d, left, right);
      if (st) startStep(c, st[0], st[1], stepMs * (st[2] ?? 1));
      continue;
    }
    c.wanderMs -= B.TICK_MS;
    if (c.wanderMs > 0) continue;
    c.wanderMs = Math.round(range(s, B.WANDER_MIN_MS, B.WANDER_MAX_MS) / B.TICK_MS) * B.TICK_MS;
    const [dx, dy] = DIRS[Math.floor(nextFloat(s) * DIRS.length)];
    if (free(s, c.x + dx, c.y + dy, c) && c.x + dx >= left && c.x + dx <= right) startStep(c, dx, dy, stepMs);
  }
}

// Fleeing at runHealth or less [CANARY monster.cpp isFleeing]; runHealth is in HP of
// the script's creature, scaled to this one's max HP (balance, rooms, mini boss).
function isFleeing(c, m = creature(c.id)) {
  const run = behaviourOf(m).runHealth;
  return run > 0 && c.hp <= run * (c.maxHp / (m.hp || c.maxHp));
}

// Next step of a creature that hunts the character: [dx, dy, cost] or null.
function huntStep(s, c, m, d, left, right) {
  const bh = behaviourOf(m);
  const inRoom = (st) => st && c.x + st[0] >= left && c.x + st[0] <= right;
  if (isFleeing(c, m)) return inRoom(awayStep(s, c)) ? awayStep(s, c) : null; // [CANARY getDistanceStep flee]
  const td = Math.max(1, bh.targetDistance);
  if (d > td) { // walk up to its distance
    const st = pathStep(s, c, s.pos.x, s.pos.y, c) ?? stepToward(s, c, s.pos.x, s.pos.y, c);
    return inRoom(st) ? st : null;
  }
  if (d < td) { const st = awayStep(s, c); return inRoom(st) && cheb(c.x + st[0], c.y + st[1], s.pos.x, s.pos.y) > d ? st : null; }
  // in place: once per think it may dance to another SQM at the same distance
  // [CANARY monster.cpp doFollowCreature / getDanceStep]
  c.danceMs = (c.danceMs ?? 0) - B.TICK_MS;
  if (c.danceMs > 0 || s.move) return null;
  c.danceMs = B.CREATURE_THINK_MS;
  if (bh.staticAttackChance >= Combat.uniform(s, 1, 100)) return null;
  const opts = [];
  for (const [dx, dy] of DIRS.slice(0, 4)) { // getDanceStep tries the 4 straight directions
    const x = c.x + dx, y = c.y + dy;
    if (x < left || x > right || !free(s, x, y, c)) continue;
    if (cheb(x, y, s.pos.x, s.pos.y) !== d) continue; // keeps its distance (and its attack)
    opts.push([dx, dy, d <= 1 ? B.TARGET_NEARBY_STEP_COST : 1]);
  }
  return opts.length ? opts[Math.floor(nextFloat(s) * opts.length)] : null;
}

// The free neighbour farthest from the character (straight steps win ties).
function awayStep(s, c) {
  let best = null, bd = cheb(c.x, c.y, s.pos.x, s.pos.y);
  for (const [dx, dy] of DIRS) {
    const x = c.x + dx, y = c.y + dy;
    if (!free(s, x, y, c)) continue;
    const d = cheb(x, y, s.pos.x, s.pos.y);
    if (d > bd) { best = [dx, dy]; bd = d; }
  }
  return best;
}

// 1. Conditions (G1): the character's first, then the creatures'. The damage of a
// turn is reduced only by the elemental protections, like a spell's [CANARY
// ConditionDamage::doDamage: combatBlockHit without defense and armor].
// [INFERIDO] without mitigation: Canary's integer cut (1 - 1 x mitigation% -> 0)
// would turn the last turns of poison into 0, and the wiki says they hit 1 [WIKI Poisoned].
// A death belongs to whoever applied it. Returns true if the character died.
function conditionsStep(s, voc) {
  const p = s.player;
  for (const d of Conditions.conditionsTick(s, p, B.TICK_MS)) {
    const { dmg, block } = Combat.blockHit(s, d.amount, { ...playerBlock(s), mitigation: 0 }, { defense: false, armor: false, element: d.element, who: p });
    const by = d.source?.name ?? 'condição';
    p.hp -= dmg;
    s.session.damageTaken = (s.session.damageTaken ?? 0) + dmg;
    noteDamage(s, 'taken', by, d.element, dmg);
    fx(s, 'player', dmg, undefined, { block, element: d.element });
    log(s, 'hurt', dmg > 0 ? `Você perde ${dmg} de vida (${CONDITION_NAMES[d.type]}, de ${by}).` : `${CONDITION_NAMES[d.type]}: não causa dano.`);
    if (p.hp <= 0) {
      die(s, voc, d.source?.kind === 'creature' ? (creature(d.source.id) ?? { name: by }) : { name: by }, d.type);
      return true;
    }
  }
  for (const c of [s.monster, ...s.creatures]) {
    if (!c?.conditions?.length || c.hp <= 0) continue;
    const m = creature(c.id);
    for (const d of Conditions.conditionsTick(s, c, B.TICK_MS)) {
      const { dmg, block } = Combat.blockHit(s, d.amount, { ...creatureDefense(c, m), mitigation: 0 }, { defense: false, armor: false, element: d.element, who: c });
      c.hp -= dmg;
      noteDamage(s, 'dealt', CONDITION_NAMES[d.type], d.element, dmg);
      fx(s, c === s.monster ? 'monster' : 'spellhit', dmg, undefined, { x: c.x, y: c.y, block: dmg ? 'none' : block, element: d.element, race: m.race ?? 'blood' });
      log(s, 'hit', `${m.name} perde ${dmg} de vida (${CONDITION_NAMES[d.type]}).`);
      if (c.hp <= 0) { reward(s, voc, c, m, c === s.monster); break; } // the character's condition: its XP and loot
    }
  }
  return false;
}
export const CONDITION_NAMES = { burning: 'queimando', poisoned: 'envenenado', bleeding: 'sangrando', electrified: 'eletrificado', freezing: 'congelando', dazzled: 'ofuscado', cursed: 'amaldiçoado', drunk: 'bêbado', paralysed: 'paralisado', rooted: 'enraizado', feared: 'com medo' };

// Natural regeneration (M1), out of combat (lobby and walking); off when only food regenerates (food.js).
// M24.4: there is no stop to rest any more, the character goes straight to the next creature.
function regen(s, voc) {
  if (!F.NATURAL_REGEN_ON) return;
  const p = s.player;
  const mh = Items.maxHpOf(s);
  const mm = Items.maxManaOf(s);
  const r = B.regenPerSecond(voc, mh, mm);
  // whole points only, as in Tibia: the fraction waits in regenAcc for the next tick
  // (adding it straight to HP/mana is what showed "+300.9999999999977")
  const acc = (s.regenAcc ??= { hp: 0, mana: 0 });
  acc.hp += (r.hp * B.TICK_MS) / 1000;
  acc.mana += (r.mana * B.TICK_MS) / 1000;
  const hp = Math.floor(acc.hp), mana = Math.floor(acc.mana);
  acc.hp -= hp;
  acc.mana -= mana;
  p.hp = Math.min(mh, p.hp + hp);
  p.mana = Math.min(mm, p.mana + mana);
}

function bossOnMap(s, boss) {
  return s.monster?.id === boss.id || s.creatures.some((c) => c.id === boss.id);
}

// Always on the right side of the room, in a free SQM (the last column first).
// `lvl` is the room it belongs to: later rooms have more HP, hit harder and
// give more XP (balance.js). Returns false if there is no room for it.
function spawnCreature(s, m, { chase = false, lvl = 1 } = {}) {
  const G = geo(s), right = G.doorX(s.room.n) - 1;
  for (let x = right; x > right - 4; x--) {
    const rows = [];
    for (let y = 0; y < G.rows; y++) if (free(s, x, y)) rows.push(y);
    if (!rows.length) continue;
    const y = rows[Math.floor(nextFloat(s) * rows.length)];
    const hp = Math.round(m.hp * (m.hpFactor ?? 1));
    s.creatures.push({ uid: ++s.uidSeq, id: m.id, hp, maxHp: hp, lvl, x, y, move: null, facing: 'west', wanderMs: 0, chase });
    log(s, m.boss ? 'boss' : 'info', m.boss ? `O chefe ${m.name} apareceu!` : `${m.name} aparece.`);
    return true;
  }
  return false;
}

// After the last room: the boss of the hunt comes for the character.
function spawnBoss(s) {
  const boss = bossOfHunt(s.huntId);
  if (!boss || bossOnMap(s, boss)) return;
  s.room.boss = true;
  spawnCreature(s, boss, { chase: true });
}

// Calls the boss of the current hunt now: it appears at the right edge and comes for you.
// Available once every CHALLENGE_COOLDOWN_MS of game time per hunt.
export function challengeBoss(state) {
  const s = structuredClone(state);
  const boss = s.huntId && bossOfHunt(s.huntId);
  if (!boss || s.phase === 'dead') return s;
  if ((s.bossReadyAt[s.huntId] ?? 0) > s.timeMs) {
    log(s, 'info', `${boss.name} ainda não pode ser desafiado.`);
    return s;
  }
  s.bossReadyAt[s.huntId] = s.timeMs + CHALLENGE_COOLDOWN_MS;
  spawnCreature(s, boss, { chase: true });
  return s;
}

// --- Soulpit (C9) [WIKI Soulpit] ---------------------------------------------------
// From the lobby [PROPOSTA: the game has no obelisk]: the core is consumed and the
// character goes to room 1 of the hunt of that species; the room gets the pit's waves
// instead of its creatures. Same combat, map and clock (s.timeMs) as any hunt.
export function startSoulpit(state, coreId) {
  const s = structuredClone(state);
  if (s.huntId || s.phase !== 'city') throw new Error('O Soulpit só começa no lobby.');
  const it = ITEMS[coreId];
  if (it?.kind !== 'soulcore' || Items.countOf(s, coreId) < 1) throw new Error('Esse Soul Core não está na mochila.');
  const hunt = HUNTS.find((h) => h.monsters.some((x) => x.id === it.species));
  if (!hunt) throw new Error(`Nenhuma hunt tem ${MONSTERS[it.species]?.name ?? it.species}.`);
  Items.removeItem(s, coreId, 1);
  (s.soulpit ??= Soulpit.newSoulpit()).run = { species: it.species, wave: 0, endsAt: s.timeMs + SOULPIT_TIME_MS, spawnInMs: SOULPIT_WAVE_DELAY_MS, ability: null };
  goHunt(s, hunt.id);
  log(s, 'boss', `Soulpit: o ${it.name} se desfaz e as almas de ${MONSTERS[it.species].name} despertam. 4 ondas, 10 minutos.`);
  banner(s, 'Soulpit!');
  return s;
}

export function exaltSoulCore(state, coreId) {
  const s = structuredClone(state);
  const got = Soulpit.exalt(s, coreId);
  log(s, 'loot', `Exalted Core: o ${ITEMS[coreId].name} virou ${ITEMS[got].name}.`);
  return s;
}

// Each tick of the pit: the clock, the resilience of its creatures and the next wave
// when the last one is clear. Returns true when the challenge ended.
function soulpitTick(s) {
  const r = s.soulpit.run;
  if (s.timeMs >= r.endsAt) {
    endSoulpit(s, false, 'time');
    return true;
  }
  const pit = [s.monster, ...s.creatures].filter((c) => c?.soulpit);
  for (const c of pit) c.takenK = Soulpit.takenFactor(c, s.timeMs);
  if (pit.length) return false;
  if (r.spawnInMs === null) {
    if (r.wave >= SOULPIT_WAVES.length) {
      endSoulpit(s, true);
      return true;
    }
    r.spawnInMs = SOULPIT_WAVE_DELAY_MS; // the wave is clear: a short countdown [WIKI Soulpit]
  }
  r.spawnInMs -= B.TICK_MS;
  if (r.spawnInMs <= 0) {
    r.spawnInMs = null;
    spawnWave(s);
  }
  return false;
}

function spawnWave(s) {
  const r = s.soulpit.run;
  const m = MONSTERS[r.species];
  const G = geo(s);
  const spots = [];
  for (let x = G.roomStart(1) + B.ROOM_SAFE_SQM; x < G.doorX(1); x++) for (let y = 0; y < G.rows; y++) if (free(s, x, y)) spots.push([x, y]);
  r.wave++;
  for (const stacks of Soulpit.waveStacks(r.wave - 1)) {
    if (!spots.length) break;
    const [x, y] = spots.splice(Math.floor(nextFloat(s) * spots.length), 1)[0];
    const c = newRoomCreature(s, m, 1, x, y);
    Object.assign(c, { soulpit: true, stacks, bornMs: s.timeMs });
    Influence.scaleHp(c, Influence.hpFactor(c)); // Sinister Embrace [CANARY monster.cpp applyStacks]
    if (stacks === SOULPIT_BOSS_STACKS) {
      c.soulpitBoss = true;
      c.ability = r.ability = SOULPIT_ABILITIES[Math.floor(nextFloat(s) * SOULPIT_ABILITIES.length)];
    }
    c.takenK = Soulpit.takenFactor(c, s.timeMs);
    s.creatures.push(c);
  }
  log(s, 'boss', `Soulpit: onda ${r.wave} de ${SOULPIT_WAVES.length}${r.ability && r.wave === SOULPIT_WAVES.length ? ` (a criatura final tem ${ABILITY_NAMES[r.ability]})` : ''}.`);
  banner(s, `Soulpit: onda ${r.wave}/${SOULPIT_WAVES.length}`);
}

// won: the Animus Mastery of the species to whoever is alive at the end [WIKI Animus_Mastery].
function endSoulpit(s, won, why = null) {
  const sp = s.soulpit;
  const r = sp.run;
  sp.run = null;
  sp.last = { species: r.species, won, why, t: s.timeMs };
  const name = MONSTERS[r.species].name;
  if (won) {
    sp.masteries[r.species] = true;
    sp.runs++;
    log(s, 'level', `Soulpit vencido! Animus Mastery de ${name}: +${Math.round(Soulpit.animusFor(s, r.species) * 1000) / 10}% de XP contra ela.`);
    banner(s, `Animus Mastery: ${name}!`);
  } else log(s, 'info', `Soulpit perdido: ${{ death: 'você morreu', time: 'os 10 minutos acabaram', left: 'você saiu' }[why]}. O Soul Core de ${name} foi consumido.`);
  if (why === 'death') {
    sp.exitToLobby = true; // the death penalty runs as usual; then the lobby
    return;
  }
  s.monster = null;
  s.creatures = [];
  goLobby(s);
}

// A creature of the pit died: XP only (the final one 29x [WIKI Soulpit]); no loot, no kill
// count, no bestiary, no forge drops [WIKI Soulpit] [CANARY player.cpp onKilledMonster].
function soulpitReward(s, voc, dead, m, isTarget) {
  const { final: gain } = experienceFor(s, m, dead);
  s.player.xp += gain;
  s.session.xp += gain;
  (s.corpses ??= []).push({ id: m.id, x: dead.x ?? s.pos.x + 1, y: dead.y ?? s.pos.y, t: s.timeMs });
  if (isTarget) s.monster = null;
  else s.creatures = s.creatures.filter((c) => c !== dead);
  if (isTarget) {
    const next = Targeting.pick(s, s.creatures);
    if (next?.contact) engage(s, next);
    else s.phase = 'walking';
  }
  log(s, dead.soulpitBoss ? 'boss' : 'kill', `Você ${dead.soulpitBoss ? 'derrotou a alma final de' : 'dissipou'} ${m.name}.`);
  if (gain) {
    fx(s, 'xp', gain);
    log(s, 'kill', `Você ganhou ${thousands(gain)} pontos de experiência.`);
  }
  if (levelUp(s) && s.settings.autoEquip) autoEquip(s);
}

// Offline progress lives in its own module (M20.2): ./offline.js
export { offline } from './offline.js';
export { serverSave } from './world.js';

function fight(s, voc) {
  const p = s.player;
  const mon = s.monster;
  const m = creature(mon.id);
  // Momentum and Transcendence are checked every 2 s of combat (M10.4)
  const tierFx = TierFx.onCombatTick(s, B.TICK_MS);
  if (tierFx.includes('transcendence')) log(s, 'level', `Transcendence: você assume a forma de Avatar por ${TRANSCENDENCE_MS / 1000} s.`);
  if (tierFx.includes('momentum') && Spells.momentum(s, MOMENTUM_COOLDOWN_MS)) log(s, 'level', `Momentum: as magias voltam ${MOMENTUM_COOLDOWN_MS / 1000} s mais cedo.`);
  // 3. the character's basic attack (G1 order, SYS-02.10); its kill ends this tick
  if (s.playerAttackMs <= 0 && basicAttack(s, voc, mon)) return kill(s, voc, m);

  // 4. potions and spells through the hotkey bar (M15); a kill by spell ends this tick
  if (autoHotbar(s, voc)) return;

  // 5. the target and every creature hunting the character run their attacks (M23.1)
  creaturesAttack(s, voc);
}

// Spells (M12) and potions (M3), through the hotkey bar (M15): the bar is read
// from the first slot to the last, and each slot that is on automatic and ready
// is used (src/data/hotbar.js). Healing spells, attack spells and potions have
// their own cooldowns, so one of each can go in the same tick. Returns true if
// the creature being fought died.
function autoHotbar(s, voc) {
  const p = s.player;
  if (!Conditions.canUseItems(p)) return false; // feared: no spells nor items (G1)
  const foes = [s.monster, ...s.creatures].filter(Boolean);
  let healed = false, attacked = false;
  for (const e of s.hotbar.slots) {
    if (!e || !e.auto) continue;
    const rune = e.kind === 'item' ? RUNES[e.id] : null; // G2: a rune is used like the spell it carries
    if (rune) {
      if (Hotbar.slotProblem(s, e) || Spells.readyAt(s, rune) > s.timeMs) continue;
      const c = e.cond ?? {};
      if (rune.group === 'healing') {
        if (healed || p.hp >= (c.hpBelow ?? Spells.healBelow()) * Items.maxHpOf(s)) continue;
        castRune(s, voc, rune, null);
        healed = true;
        continue;
      }
      if (attacked || !foes.length) continue;
      const pick = aimSpell(s, rune, Hotbar.aimed(rune) ? Hotbar.orderFoes(foes, c.target, s.pos) : foes);
      if (pick.hits.length < (c.minCreatures ?? 1)) continue;
      if (rune.condition && pick.hits.every((f) => Conditions.immuneTo(f, rune.condition.type) || Conditions.has(f, rune.condition.type))) continue;
      attacked = true;
      if (castRune(s, voc, rune, pick)) return true;
      continue;
    }
    if (e.kind === 'item') {
      if (ITEMS[e.id]?.kind !== 'potion') continue; // food: autoEat, every tick
      if (s.potionMs > 0 || Hotbar.slotProblem(s, e)) continue;
      const it = ITEMS[e.id];
      const low = it.restores === 'hp' ? p.hp < s.settings.potionHp * Items.maxHpOf(s)
        : spendsMana(voc) && p.mana < s.settings.potionMana * Items.maxManaOf(s);
      if (!low) continue;
      const r = Items.drink(s, e.id);
      if (typeof r !== 'string') potionUsed(s, e.id, r);
      continue;
    }
    if (!Spells.spellsOn()) continue;
    const sp = SPELLS[e.id];
    if (Spells.spellOff(sp) || Spells.spellProblem(s, sp) || Spells.readyAt(s, sp) > s.timeMs) continue;
    const c = e.cond ?? {};
    if (c.manaAbove != null && p.mana < c.manaAbove * Items.maxManaOf(s)) continue;
    if (sp.group === 'healing') {
      if (healed || p.hp >= (c.hpBelow ?? Spells.healBelow()) * Items.maxHpOf(s)) continue;
      castHeal(s, voc, sp);
      healed = true;
    } else {
      if (attacked || !foes.length) continue;
      if (c.manaAbove == null && p.mana - sp.mana < Spells.manaReserve(s)) continue;
      const pick = aimSpell(s, sp, Hotbar.aimed(sp) ? Hotbar.orderFoes(foes, c.target, s.pos) : foes);
      if (pick.hits.length < (c.minCreatures ?? 1)) continue;
      attacked = true;
      if (pick.facing) s.facing = pick.facing; // waves and Front Sweep: turn to the best side first (M21.5)
      if (castAttack(s, voc, sp, pick)) return true;
    }
  }
  return false;
}

function castHeal(s, voc, heal) {
  const p = s.player;
  const [a, b] = Spells.spellRange(s, heal);
  p.mana -= heal.mana;
  Spells.startCooldowns(s, heal);
  const before = p.hp;
  p.hp = Math.min(Items.maxHpOf(s), p.hp + Combat.normal(s, Math.round(a), Math.round(b)));
  fx(s, 'heal', Math.round(p.hp - before));
  fx(s, 'magic', 0, undefined, { effect: 'magic_blue' }); // every healing spell here: CONST_ME_MAGIC_BLUE [CANARY spells/healing/*.lua]
  if (!heal.charges) fx(s, 'say', 0, undefined, { text: heal.words, kind: 'spell' }); // the words over the caster, as the client shows a spell (a rune has none)
  log(s, 'heal', `Você usa ${heal.name}${heal.charges ? '' : ` (${heal.words})`} e recupera ${Math.round(p.hp - before)} de vida.`);
  s.session.heals = (s.session.heals ?? 0) + 1;
  train(s, voc, 'magic', heal.mana);
}

// Where an attack spell lands: a 'direction' spell tries the 4 facings and takes
// the one with the most expected damage (tie: towards the target). { cells, hits, facing }
function aimSpell(s, sp, foes) {
  const a = Spells.aim(s, sp, foes, expectedDamage);
  return sp.target === 'direction' ? a : { cells: a.cells, hits: a.hits, facing: null };
}

// `pick` = { cells, hits } (Spells.spellTargets). Returns true if the creature
// being fought died.
function castAttack(s, voc, sp, pick) {
  const p = s.player;
  p.mana -= sp.mana;
  Spells.startCooldowns(s, sp);
  s.session.spells = (s.session.spells ?? 0) + 1;
  const [a, b] = Spells.spellRange(s, sp);
  const roll = Combat.normal(s, a, b); // spell formulas roll with normal_random (combat.cpp)
  const first = Combat.critical(s); // one roll per cast, as Canary (M14.3)
  const tfx = TierFx.onPlayerAttack(s); // Onslaught and the avatar apply to spells too
  const hits = [];
  // C4: offensive charms trigger once per cast, on the main target only (the
  // creature being fought, else the first hit) [INFERIDO from WIKI Updates/15.25.3a4a52]
  const main = pick.hits.includes(s.monster) ? s.monster : pick.hits[0];
  let anyCrit = false;
  for (const f of pick.hits) {
    const m = creature(f.id);
    const crit = Charms.critical(s, f.id, first); // Low Blow / Savage Blow of this creature (C4)
    let dmg = 0, block = 'none';
    for (const part of sp.echo ? [1, sp.echo] : [1]) {
      const r = Combat.blockHit(s, Tasks.damageUp(s, f.id, Prey.damageUp(s, f.id, Math.round(roll * part * crit.mult * tfx.factor))), creatureDefense(f, m), { armor: Spells.blockedByArmor(sp), element: sp.element, who: f });
      dmg += r.dmg;
      if (!r.dmg) block = r.block;
    }
    f.hp -= dmg;
    noteDamage(s, 'dealt', sp.name, sp.element, dmg);
    hits.push(`${m.name} ${dmg}`);
    fx(s, f === s.monster ? 'monster' : 'spellhit', dmg, undefined, { x: f.x, y: f.y, block: dmg ? 'none' : block, crit: crit.crit && dmg > 0, element: sp.element, race: m.race ?? 'blood' });
    if (crit.crit && dmg > 0) anyCrit = true;
    if (f === main && dmg > 0) charmHit(s, f, m);
  }
  // E4: the client's effect on each SQM hit and the missile to the target, by name
  const sfx = SPELL_FX[sp.id] ?? (sp.charges ? { effect: sp.effect, missile: sp.missile } : {}); // G2: a rune's from its script
  const aimed = ['target', 'targetArea', 'chain'].includes(sp.target) && pick.hits?.[0];
  fx(s, 'spell', 0, undefined, { cells: pick.cells, element: sp.element, effect: sfx.effect ?? null,
    ...(aimed && sfx.missile ? { missile: sfx.missile, from: { ...s.pos }, to: { x: pick.hits[0].x, y: pick.hits[0].y } } : {}) });
  if (!sp.charges) fx(s, 'say', 0, undefined, { text: sp.words, kind: 'spell' });
  const extra = (anyCrit ? ' (crítico!)' : '') + (tfx.fx.includes('onslaught') ? ' (Onslaught!)' : '');
  log(s, 'hit', `Você usa ${sp.name} (${sp.charges ? '' : `${sp.words}, `}${ELEMENT_NAMES[sp.element]}): ${hits.join(', ')}${extra}.`);
  train(s, voc, 'magic', sp.mana);
  // creatures killed by the spell: the others first, the target last
  for (const f of pick.hits) if (f !== s.monster && f.hp <= 0) reward(s, voc, f, creature(f.id), false);
  if (s.monster && s.monster.hp <= 0) {
    kill(s, voc, creature(s.monster.id));
    return true;
  }
  return false;
}

// G2: a rune from the bag. Same path as the spell it carries: healing (castHeal),
// damage (castAttack, by level and magic level), and its condition on each creature
// hit (Soulfire). The group is blocked, there is no cooldown of its own
// (src/data/runes.js). One charge per use; at 0 the rune leaves the bag.
// `pick` = { cells, hits } for an attack rune. Returns true if the target died.
function castRune(s, voc, r, pick) {
  Items.spendRuneCharge(s, r.id);
  if (r.group === 'healing') {
    castHeal(s, voc, r);
    return false;
  }
  if (r.min) return castAttack(s, voc, r, pick) || runeCondition(s, voc, r, pick);
  Spells.startCooldowns(s, r);
  s.session.spells = (s.session.spells ?? 0) + 1;
  fx(s, 'spell', 0, undefined, { cells: pick.cells, element: r.element, effect: r.effect,
    ...(r.missile && pick.hits[0] ? { missile: r.missile, from: { ...s.pos }, to: { x: pick.hits[0].x, y: pick.hits[0].y } } : {}) });
  log(s, 'hit', `Você usa ${r.name} em ${pick.hits.map((f) => creature(f.id).name).join(', ')}.`);
  return runeCondition(s, voc, r, pick);
}

function runeCondition(s, voc, r, pick) {
  if (!r.condition) return false;
  for (const f of pick.hits) {
    if (f.hp <= 0) continue;
    const res = Conditions.applyCondition(f, r.condition, { kind: 'player', name: s.player.name }, s);
    if (res === 'immune') log(s, 'hit', `${creature(f.id).name} é imune a ficar ${CONDITION_NAMES[r.condition.type]}.`);
  }
  return false;
}

// --- Hotkey bar: the player's own use and editing (M15) -------------------------

// The player presses slot i (click or F1..F12). Same cooldowns as the automatic
// use; no HP/mana limits (the player decides). Problems go to the log.
export function useHotkey(state, i) {
  const s = structuredClone(state);
  const voc = VOCATIONS[s.player.vocation];
  const e = s.hotbar?.slots[i];
  if (!e || s.phase === 'dead') return s;
  const say = (text) => { log(s, 'info', text); s.hotbar.msg = { t: s.timeMs, text }; return s; };
  if (!Conditions.canUseItems(s.player)) return say('Você está com medo: não pode usar magias nem itens.'); // G1
  const name = e.kind === 'item' ? ITEMS[e.id].name : SPELLS[e.id].name;
  const problem = Hotbar.slotProblem(s, e);
  if (problem === 'You are full.') return say(problem);
  if (problem) return say(`${name}: ${problem}.`);
  const left = Hotbar.slotCooldown(s, e, B.POTION_COOLDOWN_MS).leftMs;
  if (left > 0) return say(`${name}: espere ${Math.ceil(left / 1000)} s.`);
  const rune = e.kind === 'item' ? RUNES[e.id] : null;
  if (e.kind === 'item' && !rune) {
    const err = applyItem(s, e.id);
    if (err) return say(err === 'You are full.' ? err : `${name}: ${err}.`);
    return s;
  }
  const sp = rune ?? SPELLS[e.id];
  if (rune) {
    if (rune.group === 'healing') { castRune(s, voc, rune, null); return s; }
    const foes = s.phase === 'fighting' ? [s.monster, ...s.creatures].filter(Boolean) : [];
    const pick = foes.length ? aimSpell(s, rune, Hotbar.aimed(rune) ? Hotbar.orderFoes(foes, e.cond?.target, s.pos) : foes) : { hits: [] };
    if (!pick.hits.length) return say(`${name}: nenhuma criatura ${foes.length ? 'na área' : 'para atacar'}.`);
    castRune(s, voc, rune, pick);
    return s;
  }
  if (sp.group === 'healing') {
    castHeal(s, voc, sp);
    return s;
  }
  const foes = s.phase === 'fighting' ? [s.monster, ...s.creatures].filter(Boolean) : [];
  const pick = foes.length ? aimSpell(s, sp, Hotbar.aimed(sp) ? Hotbar.orderFoes(foes, e.cond?.target, s.pos) : foes) : { hits: [] };
  if (!pick.hits.length) return say(`${name}: nenhuma criatura ${foes.length ? 'na área' : 'para atacar'}.`);
  if (pick.facing) s.facing = pick.facing;
  castAttack(s, voc, sp, pick);
  return s;
}

function editHotbar(state, fn) {
  const s = structuredClone(state);
  s.hotbar ??= Hotbar.newHotbar();
  const err = fn(s);
  if (err) log(s, 'info', `Barra de atalhos: ${err}.`);
  return s;
}
export const setHotkey = (state, i, entry) => editHotbar(state, (s) => Hotbar.setSlot(s, i, entry));
export const moveHotkey = (state, from, to) => editHotbar(state, (s) => Hotbar.moveSlot(s, from, to));
// Editor of hotkeys (M23.6): strict versions for the commands (a refused edit
// is an error the screen shows, not a log line). ref = { kind: 'spell' | 'item', id }.
function strictHotbar(state, fn) {
  const s = structuredClone(state);
  s.hotbar ??= Hotbar.newHotbar();
  const err = fn(s);
  if (err) throw new Error(`Barra de atalhos: ${err}.`);
  return s;
}
export function hotkeySet(state, slot, ref) {
  if (!ref) throw new Error('Barra de atalhos: nada para pôr.');
  const old = state.hotbar?.slots?.[slot];
  return strictHotbar(state, (s) => Hotbar.setSlot(s, slot, { kind: ref.kind, id: ref.id, auto: ref.auto ?? old?.auto ?? true }));
}
export const hotkeySwap = (state, a, b) => strictHotbar(state, (s) => Hotbar.moveSlot(s, a, b));
export const hotkeyClear = (state, slot) => strictHotbar(state, (s) => Hotbar.setSlot(s, slot, null));
export const setHotkeyCond = (state, i, cond) => editHotbar(state, (s) => Hotbar.setCond(s, i, cond));
export const setHotkeyAuto = (state, i, on) => editHotbar(state, (s) => Hotbar.setAuto(s, i, on));
export const addItemToHotbar = (state, id) => editHotbar(state, (s) => Hotbar.addToBar(s, id));
export const removeItemFromHotbar = (state, id) => editHotbar(state, (s) => Hotbar.removeFromBar(s, id));
export const resetHotbar = (state) => editHotbar(state, (s) => { Hotbar.resetDefault(s, spendsMana(VOCATIONS[s.player.vocation])); });

// For the screen: each slot with its cooldown and what blocks it.
export function hotbarView(state) {
  const s = state;
  const slots = (s.hotbar?.slots ?? Array(HOTBAR_SIZE).fill(null)).map((e, i) => {
    if (!e) return { i, key: HOTBAR_KEYS[i], empty: true };
    const cd = Hotbar.slotCooldown(s, e, B.POTION_COOLDOWN_MS);
    const base = { i, key: HOTBAR_KEYS[i], kind: e.kind, id: e.id, auto: e.auto, ...cd, problem: Hotbar.slotProblem(s, e) };
    if (e.kind === 'item') return { ...base, name: ITEMS[e.id].name, assetKey: ITEMS[e.id].assetKey, itemKind: ITEMS[e.id].kind, restores: ITEMS[e.id].restores ?? null, count: Items.countOf(s, e.id) };
    const sp = SPELLS[e.id];
    return { ...base, name: sp.name, words: sp.words, mana: sp.mana, group: sp.group, element: sp.element, target: sp.target, area: sp.area ?? null, level: sp.level, cond: { ...(e.cond ?? {}) }, aimed: Hotbar.aimed(sp) };
  });
  return { custom: Boolean(s.hotbar?.custom), slots, groups: Spells.groupCooldowns(s), msg: s.hotbar?.msg && s.timeMs - s.hotbar.msg.t < 4000 ? s.hotbar.msg.text : null, choices: Hotbar.choices(s) };
}

// --- Creature attacks (M23.1) [CANARY monster.cpp onThink / doAttacking / canUseSpell]
// Every creature hunting the character thinks every CREATURE_THINK_MS: attackTicks
// adds up that time and each attack of its script is checked once per its own
// interval, then needs range and goes off on chance% (uniform 1..100). Melee:
// adjacent, never while fleeing, MELEE_MIN_GAP_MS apart; a melee that could not
// reach is kept and goes off as soon as it can (extraMeleeAttack). When no attack
// is waiting for its interval, attackTicks starts again from 0.
// Returns true if the character died.
function creaturesAttack(s, voc) {
  const list = [...(s.monster ? [s.monster] : []), ...s.creatures.filter((c) => c.chase)];
  for (const c of list) {
    if (s.phase === 'dead') return true;
    if (c.hp <= 0) continue; // died this tick (Parry, Carnage)
    if (creatureThink(s, voc, c)) return true;
  }
  return false;
}

function creatureThink(s, voc, c) {
  c.thinkMs = (c.thinkMs ?? 0) + B.TICK_MS;
  if (c.thinkMs < B.CREATURE_THINK_MS) return false;
  c.thinkMs -= B.CREATURE_THINK_MS;
  const interval = B.CREATURE_THINK_MS;
  const m = creature(c.id);
  const bh = behaviourOf(m);
  c.attackTicks = (c.attackTicks ?? 0) + interval;
  const d = cheb(c.x, c.y, s.pos.x, s.pos.y);
  const fleeing = isFleeing(c, m);
  let reset = true;
  for (const at of bh.attacks) {
    const melee = at.name === 'melee';
    if (melee && fleeing) continue;
    if (c.extraMelee) c.lastMelee = s.timeMs;
    else if (melee && c.lastMelee != null && s.timeMs - c.lastMelee < B.MELEE_MIN_GAP_MS) continue;
    if (!melee || !c.extraMelee) {
      if (at.interval > c.attackTicks) { reset = false; continue; }
      if (c.attackTicks % at.interval >= interval) continue; // already used this round
    }
    const reach = melee ? 1 : at.range;
    if (reach && d > reach) { if (melee) c.extraMelee = true; continue; }
    if (at.chance < Combat.uniform(s, 1, 100)) continue;
    if (melee) c.extraMelee = false; // lastMelee is set only while a melee is pending [CANARY canUseSpell]
    if (!c.move) c.facing = facingOf(s.pos.x - c.x, s.pos.y - c.y); // mid-step it keeps looking where it walks
    if (creatureCast(s, voc, c, m, at, d)) return true;
    if (c.hp <= 0) return false; // killed by Parry (C4)
  }
  if (reset) c.attackTicks = 0;
  return false;
}

// Does the attack reach the character? Melee and aimed attacks: yes (range was
// checked); a beam/wave: within its length; a ball around the creature: its radius.
function reaches(at, d) {
  if (at.name === 'melee' || at.target || !at.area) return true;
  return at.area.kind === 'beam' ? d <= at.area.length : d <= at.area.radius;
}

// One attack on the character [CANARY combat.cpp getCombatDamage: normal_random(min, max)].
// Melee: defense and armor; physical spells: armor; elemental: mitigation and
// protections only. Damage x the balance factor (M16), room, mini boss and forge.
function creatureCast(s, voc, c, m, at, d) {
  const p = s.player;
  const melee = at.name === 'melee';
  const el = at.element ?? 'physical';
  if (!melee && at.range > 1) fx(s, 'shot', 0, undefined, { from: { x: c.x, y: c.y }, to: { ...s.pos }, element: el });
  if (!reaches(at, d)) return false;
  const tfx = TierFx.onMonsterAttack(s); // Ruse dodges, the avatar takes 15% off (M10.4)
  if (tfx.dodged) {
    fx(s, 'player', 0, undefined, { block: 'miss', element: el });
    log(s, 'hurt', `Você se esquiva do ataque de ${m.name} (Ruse).`);
    return false;
  }
  const charm = Charms.onCreatureAttack(s, c.id); // C4: Dodge or Parry on this creature
  if (charm === 'dodge') { // [CANARY game.cpp combatChangeHealth: CHARM_DODGE returns before any damage]
    fx(s, 'player', 0, undefined, { block: 'miss', element: el });
    log(s, 'hurt', `Você se esquiva do ataque de ${m.name} (Dodge).`);
    return false;
  }
  const k = (m.dmgFactor ?? 1) * (c.elite ? B.MINIBOSS_FACTOR : 1) * Influence.dmgFactor(c) * Echo.dmgFactor(c)
    * (c.soulpit ? Soulpit.damageFactor(c) * Soulpit.critFactor(s, c) : 1); // C9: Enrage, Overpower
  const raw = Prey.damageDown(s, c.id, Math.round(tfx.factor * Combat.normal(s, Math.round(at.min * k), Math.round(at.max * k)))); // C6: prey defense
  const { dmg, block } = Combat.blockHit(s, raw, playerBlock(s), { defense: melee, armor: melee || el === 'physical', element: el, who: p });
  if (el === 'manadrain') {
    const lost = Math.min(Math.floor(p.mana), dmg);
    p.mana -= lost;
    // without mana there is nothing to drain: no number and no puff (the hit was not blocked)
    noteDamage(s, 'taken', m.name, el, lost);
    if (lost || block !== 'none') fx(s, 'player', lost, undefined, { block: lost ? 'none' : block, element: el });
    log(s, 'hurt', lost ? `${m.name} drena ${lost} de mana.` : `O ataque de ${m.name} não drena mana.`);
    if (charm === 'parry') parry(s, voc, c, m, lost);
    return false;
  }
  p.hp -= dmg;
  s.session.damageTaken = (s.session.damageTaken ?? 0) + dmg;
  noteDamage(s, 'taken', m.name, el, dmg);
  if (el === 'lifedrain' && dmg > 0) c.hp = Math.min(c.maxHp, c.hp + dmg); // [CANARY game.cpp combatChangeHealth] the drain heals it
  fx(s, 'player', dmg, undefined, { block, element: el });
  const what = melee ? 'ataque' : `ataque de ${ELEMENT_NAMES[el] ?? el}`;
  log(s, 'hurt', dmg > 0 ? `${m.name} causa ${dmg} de dano em você${melee ? '' : ` (${ELEMENT_NAMES[el] ?? el})`}.`
    : block === 'defense' ? `Você bloqueia o ${what} de ${m.name}.` : block === 'armor' ? `O ${what} de ${m.name} bate na sua armadura.` : block === 'immune' ? `O ${what} de ${m.name} não causa dano.` : `${m.name} erra o ataque.`);
  if (melee && hasShield(s)) train(s, voc, 'shielding', 1); // only with a shield, never with a two-handed weapon
  if (p.hp <= 0) {
    die(s, voc, m);
    return true;
  }
  if (dmg > 0) hitConditions(s, c, m, at); // G1: a blocked or missed hit brings none
  if (charm === 'parry') parry(s, voc, c, m, dmg);
  return false;
}

// G1: after a creature's hit with damage [CANARY combat.cpp CombatConditionFunc]:
// the charm Cleanse on that creature may take one condition away (and then the
// hit brings none); else the attack's condition is applied (immunity of Cleanse
// and stacking in conditions.js).
function hitConditions(s, c, m, at) {
  const p = s.player;
  if (p.conditions?.length && Charms.cleanses(s, c.id)) {
    const type = Conditions.cleanse(s, p);
    if (type) { log(s, 'heal', `Cleanse (charm): você deixa de estar ${CONDITION_NAMES[type]}.`); return; }
  }
  if (!at.condition) return;
  const r = Conditions.applyCondition(p, at.condition, { kind: 'creature', id: c.id, name: m.name, uid: c.uid }, s);
  if (r === 'applied' || r === 'replaced') log(s, 'hurt', `${m.name} deixa você ${CONDITION_NAMES[at.condition.type]}.`);
}

// --- Charms (C4) ------------------------------------------------------------------

// An offensive charm on the creature just hit (the main target): its own number,
// in the charm's element colour, after the hit's.
function charmHit(s, f, m) {
  const h = Charms.onPlayerHit(s, f, { hp: Items.maxHpOf(s), mana: Items.maxManaOf(s) });
  if (!h) return;
  f.hp -= h.dmg;
  noteDamage(s, 'dealt', `Charm ${h.charm.name}`, h.element, h.dmg);
  fx(s, f === s.monster ? 'monster' : 'spellhit', h.dmg, undefined, { x: f.x, y: f.y, block: h.dmg ? 'none' : 'immune', element: h.element, race: m.race ?? 'blood' });
  log(s, 'hit', h.dmg ? `${h.charm.name} (charm): ${h.dmg} de dano ${ELEMENT_NAMES[h.element] ?? 'neutro'} em ${m.name}.` : `${h.charm.name} (charm): ${m.name} não sofre dano desse elemento.`);
}

// Parry [CANARY bestiary_charms.lua "Any damage taken is reflected to the aggressor"]
// [CANARY game.cpp combatBlockHit: reflects damage.primary + secondary after the
// character's blockHit; the character still takes it]. Neutral damage, no armor.
function parry(s, voc, c, m, taken) {
  if (taken <= 0 || c.hp <= 0) return;
  c.hp -= taken;
  noteDamage(s, 'dealt', 'Charm Parry', 'neutral', taken);
  fx(s, c === s.monster ? 'monster' : 'spellhit', taken, undefined, { x: c.x, y: c.y, block: 'none', element: 'neutral', race: m.race ?? 'blood' });
  log(s, 'hit', `Parry (charm): ${taken} de dano refletido em ${m.name}.`);
  if (c.hp <= 0) reward(s, voc, c, m, c === s.monster);
}

// Carnage [WIKI Carnage] on the creature that died: neutral damage on the 4
// squares next to it. A creature killed by it does not trigger another.
function carnage(s, voc, dead) {
  const dmg = Charms.onKill(s, dead);
  if (!dmg) return;
  const hit = [s.monster, ...s.creatures].filter((c) => c && c.hp > 0 && Math.abs(c.x - dead.x) + Math.abs(c.y - dead.y) === 1);
  log(s, 'hit', `Carnage (charm): ${dmg} de dano em volta de ${creature(dead.id).name}${hit.length ? '' : ' (ninguém perto)'}.`);
  for (const c of hit) {
    c.hp -= dmg;
    noteDamage(s, 'dealt', 'Charm Carnage', 'neutral', dmg);
    fx(s, c === s.monster ? 'monster' : 'spellhit', dmg, undefined, { x: c.x, y: c.y, block: 'none', element: 'neutral', race: creature(c.id).race ?? 'blood' });
  }
  for (const c of hit) if (c.hp <= 0) reward(s, voc, c, creature(c.id), c === s.monster, { carnage: true });
}

// --- Basic attack: melee, distance, wand/rod and fists -------------------------
// Tibia global formulas (TibiaWiki Formulae, Canary): src/engine/combat.js (M14).

// [min, max] of the basic attack with what is worn now, and the weapon.
export function basicAttackRange(s) {
  const p = s.player;
  const w = W.weaponOf(s.equipment?.weapon);
  if (w.type === 'wand') return { w, ...Combat.wandRange(w) };
  const g = Items.gearStats(s);
  const f = Combat.attackFactor(fightModeOf(s)); // getAttackFactor (M23.1)
  if (w.fist) return { w, ...Combat.fistRange(p.level, (p.skills.fist?.value ?? B.START_SKILL.fist) + (g.skills.fist ?? 0), f) };
  const k = W.weaponSkill(w);
  const skill = (p.skills[k]?.value ?? B.START_SKILL.sword) + (g.skills[k] ?? 0); // sword/axe/club/distance (M14.4) + the items' (M22.3)
  const raw = { attack: w.attack, elementAttack: w.elementAttack ?? 0 };
  return { w, ...(w.type === 'distance' ? Combat.distanceRange(p.level, skill, raw, f) : Combat.meleeRange(p.level, skill, raw, f)) };
}

export const fightModeOf = (s) => s.player.fightMode ?? B.DEFAULT_FIGHT_MODE;

// One basic attack on `f` (the target, or a creature shot from range).
// Returns true if it died.
function basicAttack(s, voc, f) {
  const p = s.player;
  const m = creature(f.id);
  const { w, min, max, physicalShare } = basicAttackRange(s);
  s.playerAttackMs = B.ATTACK_INTERVAL_MS;
  if (!useAmmo(s)) return false; // a bow with no arrows in the quiver does not shoot (Q1)
  s.session.attacks++;
  const ranged = w.type !== 'melee';
  // hit chance [WIKI] by distance and skill, + the bow's modifier; hit if
  // chance >= uniform_random(1, 100) [CANARY WeaponDistance::useWeapon]
  const chance = w.type === 'distance' ? Combat.hitChance(w.hitKind, cheb(f.x, f.y, s.pos.x, s.pos.y), p.skills.distance.value + (Items.gearStats(s).skills.distance ?? 0), w.hitBonus) : 100;
  if (chance < Combat.uniform(s, 1, 100)) {
    fx(s, 'shot', 0, undefined, { from: { ...s.pos }, to: { x: f.x, y: f.y }, element: 'physical', miss: true, missile: W.missileOf(s.equipment?.weapon) });
    fx(s, f === s.monster ? 'monster' : 'spellhit', 0, undefined, { x: f.x, y: f.y, block: 'miss', element: 'physical', race: m.race ?? 'blood' }); // grey puff (M22.2)
    log(s, 'hit', `Você erra ${m.name}.`);
    train(s, voc, W.weaponSkill(w), B.SKILL_TRIES_MISS);
    return false;
  }
  const crit = Charms.critical(s, f.id); // 5% for +10% [WIKI], before Onslaught (M14.3); Low/Savage Blow (C4)
  const raw = Combat.normal(s, min, max) * crit.mult; // normal_random: concentrated in the middle
  const tfx = TierFx.onPlayerAttack(s); // Onslaught, Transcendence (M10.4)
  let dmg;
  let block = 'none';
  let parts; // the numbers shown: one per element, physical first (M22.5)
  if (w.type === 'wand') {
    // elemental: no defense or armor; mitigation and the element resistance (M14.2)
    ({ dmg, block } = Combat.blockHit(s, Tasks.damageUp(s, f.id, Prey.damageUp(s, f.id, Math.max(0, Math.round(raw * tfx.factor)))), creatureDefense(f, m), { element: w.element, who: f }));
    // 15.25: a shot gives the item's mana back (user kept it, 2026-12-09)
    const before = p.mana;
    p.mana = Math.min(Items.maxManaOf(s), p.mana + (w.mana ?? 0) * B.WAND_MANA_GENERATION);
    if (p.mana > before) fx(s, 'mana', Math.round(p.mana - before));
  } else {
    // physical part : element part, by the raw attack values; melee meets defense
    // and armor, distance only armor; the element part neither (M14.2)
    const total = Tasks.damageUp(s, f.id, Prey.damageUp(s, f.id, Math.round(raw * tfx.factor))); // C7: talisman // C6: prey damage, before defense [CANARY combat.cpp]
    const phys = Math.trunc(total * physicalShare), elem = total - phys;
    const st = creatureDefense(f, m);
    const r = Combat.blockHit(s, phys, st, { defense: w.type === 'melee', armor: true, element: 'physical', who: f });
    const ed = elem ? Combat.blockHit(s, elem, st, { element: w.element, who: f }).dmg : 0;
    dmg = r.dmg + ed;
    block = dmg ? 'none' : r.block;
    parts = [[r.dmg, 'physical'], [ed, w.element]].filter(([d]) => d > 0);
  }
  if (!parts?.length) parts = [[dmg, w.type === 'wand' ? w.element ?? 'physical' : 'physical']];
  f.hp -= dmg;
  for (const [d, element] of parts) noteDamage(s, 'dealt', 'Ataque básico', element, d);
  if (ranged) fx(s, 'shot', dmg, undefined, { from: { ...s.pos }, to: { x: f.x, y: f.y }, element: w.element ?? 'physical', missile: W.missileOf(s.equipment?.weapon) });
  for (const [d, element] of parts) fx(s, f === s.monster ? 'monster' : 'spellhit', d, undefined, { x: f.x, y: f.y, block, crit: crit.crit && dmg > 0, element, race: m.race ?? 'blood' }); // physical colour = target's blood (M24.2)
  const extra = (crit.crit && dmg > 0 ? ' (crítico!)' : '') + (tfx.fx.includes('onslaught') && dmg > 0 ? ' (Onslaught!)' : '');
  log(s, 'hit', dmg > 0 ? `Você ${w.fist ? 'soca' : voc.verb} ${m.name}: ${dmg} de dano${extra}.`
    : block === 'defense' ? `${m.name} bloqueia o seu ataque.` : block === 'armor' ? `Seu ataque bate na armadura de ${m.name}.`
    : block === 'immune' ? `${m.name} não sofre dano desse elemento.` : `Seu ataque não causa dano em ${m.name}.`);
  if (dmg > 0) charmHit(s, f, m); // C4: a separate number, after the hit [CANARY game.cpp applyCharmRune]
  if (w.type !== 'wand') train(s, voc, W.weaponSkill(w), dmg > 0 ? B.SKILL_TRIES_HIT : B.SKILL_TRIES_MISS); // the weapon's skill; fists train fist (M14.4); blocked = miss
  return f.hp <= 0;
}

// Bows and crossbows spend one of their ammunition per shot, hit or miss
// [CANARY weapons.cpp onUsedWeapon, removeWeaponAmmunition = true]. With none
// left the shot does not happen and the character goes to refill (tick).
function useAmmo(s) {
  const wid = s.equipment?.weapon;
  const bc = W.WEAPONS[wid]?.breakChance;
  if (bc && Combat.uniform(s, 1, 100) <= bc) breakWeapon(s, wid); // this throw still happens
  const a = Items.ammoNeeded(s);
  if (!a) return true;
  if (!Items.canShoot(s)) {
    s.ammoOut = true;
    return false;
  }
  Items.removeItem(s, a, 1);
  s.session.spent += shopPrice(a) ?? 0; // supplies of the Analyser, like potions
  return true;
}

// A spear or star breaks [CANARY breakChance] (Q2): gone with its tier; a spare
// from the bag goes to the hand, else the character goes to refill (tick).
function breakWeapon(s, id) {
  const left = Items.handCount(s) - 1;
  s.session.spent += shopPrice(id) ?? 0; // a supply, like ammunition
  if (left > 0) { // the stack in the hand gets one smaller (Q3)
    s.weaponCount = left;
    if (left === LOW_SPEARS) warn(s, `Restam ${left} ${ITEMS[id].name} na mão.`);
    return;
  }
  s.weaponCount = 0;
  s.equipment.weapon = null;
  s.equipmentTier.weapon = 0;
  if (s.equipmentUid) s.equipmentUid.weapon = null;
  if (Items.countOf(s, id) > 0 && !Items.equipItem(s, id)) return log(s, 'info', `Sua última ${ITEMS[id].name} quebrou: pegou ${Items.handCount(s)} da mochila.`);
  s.brokeWeapon = id;
  s.ammoOut = true;
}

// Out of ammunition in a hunt (Q1), or the last spear broke (Q2): back to the
// lobby (sells, refills by the list), and straight back to room 1 of the same
// hunt if it can shoot again; otherwise it stays in the lobby. Offline too.
function ammoTrip(s) {
  s.ammoOut = false;
  const broke = s.brokeWeapon;
  s.brokeWeapon = null;
  const huntId = s.huntId;
  if (!huntId || s.phase === 'dead') return;
  const name = ITEMS[broke ?? Items.ammoNeeded(s)]?.name ?? 'munição';
  const why = broke ? `Acabaram as ${name}s (a última quebrou)` : `Acabou a munição (${name}) no quiver`;
  log(s, 'info', `${why}: voltando ao lobby para reabastecer.`);
  goLobby(s);
  if (broke && !s.equipment.weapon && Items.countOf(s, broke) > 0) Items.equipItem(s, broke);
  if (broke ? s.equipment.weapon === broke : Items.canShoot(s)) {
    goHunt(s, huntId);
    warn(s, `${why}: reabastecido no lobby, de volta à sala 1.`); // after the room banner, so it is the one shown (Q3)
    return;
  }
  const text = `${why} e não deu para comprar mais: ${broke ? `coloque ${name} na lista de reabastecimento e tenha gold` : `tenha um quiver, ${name} na lista de reabastecimento e gold`} para voltar a caçar.`;
  log(s, 'info', text);
  s.notice = { t: s.timeMs, text }; // stays on the lobby until the next hunt (Q3)
}

// A warning the player must see (Q3): the big text on the map and a log line.
const LOW_SPEARS = 5; // [INFERIDO] the stack in the hand is almost gone
function warn(s, text) {
  banner(s, text);
  log(s, 'info', text);
}

// Distance weapons and wands: with a creature in range the character stops and
// shoots it instead of walking up to it (it still fights up close once a
// creature reaches it). Returns true if it stood to shoot.
function shootFromRange(s, voc) {
  if (s.move) return false;
  const w = W.weaponOf(s.equipment?.weapon);
  if (w.type === 'melee' || (w.range ?? 1) <= 1) return false;
  // a creature already standing next to the character: fight it (it hits back),
  // unless the player clicked one still in range
  const lock = Targeting.locked(s);
  const ld = lock ? cheb(lock.x, lock.y, s.pos.x, s.pos.y) : Infinity;
  const lockIn = ld <= w.range && !(ld <= 1 && !lock.move);
  if (!lockIn && s.creatures.some((c) => cheb(c.x, c.y, s.pos.x, s.pos.y) <= 1 && !c.move)) return false;
  // adjacent and standing: engage it instead; the rest in range, by priority
  const best = Targeting.pick(s, s.creatures.filter((c) => { const d = cheb(c.x, c.y, s.pos.x, s.pos.y); return d <= w.range && !(d <= 1 && !c.move); }));
  if (!best) return false;
  s.facing = facingOf(best.x - s.pos.x, best.y - s.pos.y);
  s.shotUid = best.uid;
  if (s.playerAttackMs <= 0 && basicAttack(s, voc, best)) {
    s.shotUid = null;
    reward(s, voc, best, creature(best.id), false);
  }
  return true;
}

// Current max hit of the player (basic attack) and damage reduction, with equipment.
function playerMaxHit(s) {
  return basicAttackRange(s).max;
}

// The player's defense numbers (M23.1) [CANARY player.cpp]: getDefense with the fight
// A shield (or spellbook) in hand: shielding trains and defends only then.
const hasShield = (s) => Boolean(s.equipment?.shield) && !ITEMS[s.equipment?.weapon]?.twoHanded;

// mode (the defense factor drops while it attacked within its attack interval),
// armor of the worn items (getArmor), mitigation (calculateMitigation), protections.
function playerBlock(s) {
  const p = s.player;
  const voc = VOCATIONS[p.vocation];
  const w = W.weaponOf(s.equipment?.weapon);
  const g = Items.gearStats(s);
  const shield = hasShield(s) ? { ...ITEMS[s.equipment.shield], spellbook: /spellbook/.test(s.equipment.shield) } : null;
  const skillOf = (k) => (p.skills[k]?.value ?? 0) + (g.skills[k] ?? 0);
  const twoHanded = Boolean(s.equipment?.weapon && ITEMS[s.equipment.weapon]?.twoHanded);
  const mode = fightModeOf(s);
  const attacked = s.playerAttackMs > 0; // attacked within its attack interval
  return {
    defense: Combat.playerDefense(skillOf, w, shield, Combat.defenseFactor(mode, attacked), mode),
    armor: g.armor * B.ARMOR_MULTIPLIER,
    mitigation: Combat.playerMitigation(skillOf('shielding'), voc.mitigation, w, twoHanded, shield, mode),
    protections: g.protections,
    elements: {},
  };
}

// A creature's defense numbers: forge stacks (never the mini boss factor, M23.1).
function creatureDefense(f, m = creature(f.id)) {
  const st = Combat.creatureDefense(m, f, FIENDISH_STACKS);
  // C9: Soulpit resilience and Enrage (f.takenK, set each tick): damage taken x takenK, after the mitigation cap
  if (f.soulpit && f.takenK !== undefined && f.takenK !== 1) st.mitigation = 100 - (100 - st.mitigation) * f.takenK;
  return st;
}

// Damage a spell is expected to leave on `f` (to choose the spell).
function expectedDamage(f, dmg, sp) {
  const st = creatureDefense(f);
  if (Spells.blockedByArmor(sp) && st.armor > 0) { const [lo, hi] = Combat.armorRange(st.armor); dmg -= (lo + hi) / 2; }
  if (!B.NOT_MITIGABLE.includes(sp.element)) dmg *= 1 - st.mitigation / 100;
  dmg *= 1 - (st.elements[sp.element] ?? 0) / 100;
  return Math.max(0, dmg);
}

export function combatStats(state) {
  const pb = playerBlock(state);
  return { ...Items.gearStats(state), maxHit: playerMaxHit(state), defense: pb.defense, armorTotal: pb.armor, mitigation: pb.mitigation, maxHp: Items.maxHpOf(state), maxMana: Items.maxManaOf(state) };
}

function kill(s, voc, m) {
  reward(s, voc, s.monster, m, true);
}

// A creature died: XP, loot, room progress and forge. `isTarget`: it was the
// creature being fought (the character then picks the next one or rests); else
// it was hit by an area spell and the fight goes on (M12).
export { reward as _rewardForTests, castAttack as _castForTests };
function reward(s, voc, dead, m, isTarget, opts = {}) {
  if (dead) { // a creature dies once, even when two effects kill it in the same tick (C4)
    if (dead.rewarded) {
      if (s.monster === dead) s.monster = null;
      return;
    }
    dead.rewarded = true;
  }
  if (dead?.soulpit) { soulpitReward(s, voc, dead, m, isTarget); return; }
  const p = s.player;
  const elite = Boolean(dead?.elite);
  Death.useStamina(s); // G3: before the XP, which reads the stamina left [CANARY player.lua onGainExperience]
  const { raw, final: gain, parts } = experienceFor(s, m, dead); // M24.1: Tibia global
  if (parts.boosted > 1) s.session.boostedXp = (s.session.boostedXp ?? 0) + gain - Math.round(gain / parts.boosted); // C3: the boosted part, for the Analyser
  if (elite) s.session.minibosses = (s.session.minibosses ?? 0) + 1;
  p.xp += gain;
  s.session.xp += gain;
  s.session.rawXp = (s.session.rawXp ?? 0) + raw;
  s.session.kills++;
  const events = Hunting.onCreatureKilled(s, m, { dead, elite }); // C1: bestiary, tasks, prey... hang there
  if (m.boss) s.session.bosses++; // s.bossKills is counted by the Bosstiary (C8)
  const body = { id: m.id, x: dead?.x ?? s.pos.x + 1, y: dead?.y ?? s.pos.y, t: s.timeMs };
  (s.corpses ??= []).push(body); // its body stays on the floor
  if (isTarget) s.monster = null;
  else s.creatures = s.creatures.filter((c) => c !== dead);
  if (!dead?.echoUntil) roomKill(s, m); // raid creatures are extra: the room's count stays
  const ward = Echo.onWardenKilled(s, dead, m);
  if (isTarget) {
    const next = Targeting.pick(s, s.creatures); // by priority: a far one means walking to it
    if (next?.contact) engage(s, next);
    else s.phase = 'walking'; // straight to the next creature, no rest (M24.4)
  }
  const kind = m.boss || elite ? 'boss' : 'kill';
  log(s, kind, `Você ${m.boss ? 'derrotou o chefe' : elite ? 'derrotou o mini boss' : 'matou'} ${m.name}${forgeTag(dead)}.`);
  // the XP of this kill, white over the character and in the console, as Tibia (M22.2)
  fx(s, 'xp', gain);
  log(s, kind, `Você ganhou ${thousands(gain)} pontos de experiência.`);
  for (const ev of events) if (ev.xp) { p.xp += ev.xp; s.session.xp += ev.xp; } // C7: task rewards
  const leveled = levelUp(s);
  for (const ev of events) {
    if (ev.kind === 'echoTrigger') echoWarn(s, Echo.trigger(s, ev.id, body, (pos, n) => freeNear(s, pos, n)));
    if (ev.kind === 'bountyDone') log(s, 'level', `Bounty task de ${m.name} completa${ev.tier !== 'normal' ? ` (${ev.tier})` : ''}: ${ev.points} bounty points, 1 reroll token e ${thousands(ev.xp)} de experiência.`);
    if (ev.kind === 'weeklyKillDone') log(s, 'level', `Task semanal de ${m.name} completa: ${thousands(ev.xp)} de experiência.`);
    if (ev.kind === 'bosstiaryStage') log(s, 'info', `Bosstiary: ${m.name} chegou ao estágio ${ev.stage}/3 e deu ${ev.points} boss points.`);
    if (ev.kind === 'bestiaryStage') log(s, 'info', `Bestiary: você liberou novos detalhes de ${m.name} (estágio ${ev.stage}/3)${ev.charmPoints ? ` e recebeu ${ev.charmPoints} charm points` : ''}.`);
  }
  const boosted = !m.boss && Boosted.isBoosted(s, m.id); // C3: one more loot roll [CANARY ondroploot_boosted.lua]
  const preyLoot = m.boss ? 0 : Prey.extraLootRolls(s, m.id) + Tasks.extraLootRolls(s, m.id); // C6: a whole second table [WIKI Prey_System]; C7: talisman
  const bossEquip = m.boss ? Bosstiary.extraEquipmentRolls(s, m) : 0; // C8: boss points / boosted boss [CANARY reward_chest.lua]
  const loots = Death.staminaLoots(p.staminaMin ?? STAMINA.maxMin); // G3: 14 h or less of stamina, no loot [WIKI Stamina]
  if (loots) takeLoot(s, m, (elite ? B.MINIBOSS_LOOT_ROLLS : 1) + (boosted ? Boosted.BOOSTED_LOOT_ROLLS : 0) + preyLoot, body, bossEquip);
  const core = loots && Soulpit.rollCore(s, m, dead); // C9
  if (core && Items.addItem(s, core, 1)) log(s, 'loot', `Soul Core: ${ITEMS[core].name}!`);
  if (ward) log(s, 'loot', `Echo Warden: ${ITEMS[ward.scroll].name} e ${ITEMS[ward.catalyst].name}${ward.charmPoints ? `; primeiro Warden de ${m.name}: ${ward.charmPoints} charm points` : ''}.`);
  const forged = Influence.onKill(s, dead, m);
  if (forged.dust || forged.slivers) {
    log(s, 'loot', `Forja: ${[forged.dust ? `${forged.dust} ${FORGE_NAMES.dust}` : null, forged.slivers ? `${forged.slivers}x ${FORGE_NAMES.sliver}` : null].filter(Boolean).join(', ')}.`);
  }
  if (leveled && s.settings.autoEquip) autoEquip(s);
  refill(s);
  if (dead && !opts.carnage) carnage(s, voc, dead);
}

// The character's level after XP went up; true if it rose.
function levelUp(s) {
  const p = s.player;
  let leveled = false;
  while (p.xp >= B.xpForLevel(p.level + 1)) {
    const before = [Items.maxHpOf(s), Items.maxManaOf(s)];
    p.level++;
    p.hp += Items.maxHpOf(s) - before[0];
    p.mana += Items.maxManaOf(s) - before[1];
    leveled = true;
    log(s, 'level', `Você subiu para o level ${p.level}!`);
  }
  return leveled;
}

// Delivery Task (C7) [PROPOSTA]: the items leave the bag in the lobby, the XP comes at once.
export function deliverTask(state, i) {
  const s = structuredClone(state);
  const d = s.tasks.weekly.delivery[i];
  const xp = Tasks.deliver(s, i);
  s.player.xp += xp;
  log(s, 'level', `Entrega de ${d.need}x ${ITEMS[d.itemId].name}: ${thousands(xp)} de experiência.`);
  levelUp(s);
  return s;
}

// Room progress after a kill: the door opens when the room is empty, the boss
// comes after the last room, and its death starts a new round from room 1.
function roomKill(s, m) {
  const r = s.room;
  if (m.boss) {
    if (!r.boss) return; // a challenged boss does not count for the rooms
    r.boss = false;
    r.restartMs = B.HUNT_RESTART_MS;
    s.creatures = [];
    log(s, 'boss', `Hunt ${huntById(s.huntId).name} completa! Escolha: nova rodada ou lobby.`);
    banner(s, 'Hunt completa!');
    return;
  }
  if (r.cleared) return;
  r.killed++;
  if (r.killed < roomTotal(s, r.n)) return;
  r.cleared = true;
  const ROOMS = geo(s).rooms;
  if (r.n < ROOMS) {
    log(s, 'info', `Sala ${r.n} limpa! A porta se abre.`);
    banner(s, `Sala ${r.n} limpa!`);
  } else {
    const boss = bossOfHunt(s.huntId);
    log(s, 'boss', `As ${ROOMS} salas estão limpas. ${boss.name} desperta!`);
    banner(s, `Salas limpas! ${boss.name} apareceu!`);
    spawnBoss(s);
  }
}

// at: the corpse, where the loot rises from (not the current target)
// equipRolls: extra rolls of the table that keep only equipment (Bosstiary, C8)
function takeLoot(s, m, rolls = 1, at = null, equipRolls = 0) {
  const got = [];
  for (let i = 0; i < rolls + equipRolls; i++) {
    for (const g of Items.rollLoot(s, m, { equipmentOnly: i >= rolls })) {
      const same = got.find((x) => x.id === g.id);
      if (same) same.count += g.count;
      else got.push(g);
    }
  }
  if (!m.boss) for (const { id } of got) (s.bestiary.seenLoot[m.id] ??= {})[id] = true; // very rare shows in the bestiary once looted (C2)
  const kept = [];
  let goldGain = 0;
  const left = [];
  for (const { id, count } of got) {
    const it = ITEMS[id];
    if (!Loot.shouldLoot(s, id, count)) { // on the loot list: stays in the corpse (M23.3)
      const ig = (s.session.ignored ??= { items: 0, value: 0 });
      ig.items += count;
      ig.value += (it.value ?? 0) * count;
      left.push({ id, count });
      continue;
    }
    if (it.kind === 'coin') {
      Items.addItem(s, id, count);
      goldGain += it.coinValue * count;
      continue;
    }
    if (it.kind === 'loot' && s.settings.autoSell && !neverSells(s, id) && (P.AUTO_SELL_IN_HUNT || !s.huntId)) {
      goldGain += it.value * count;
      s.gold += it.value * count;
      kept.push({ id, count, sold: true });
      s.session.items += count;
      continue;
    }
    if (Items.addItem(s, id, count)) {
      kept.push({ id, count });
      s.session.items += count;
    } else log(s, 'info', `Mochila cheia: ${it.name} ficou no chão.`);
  }
  s.session.gold += goldGain;
  s.session.lootValue = (s.session.lootValue ?? 0) + goldGain + kept.reduce((v, k) => v + (k.sold ? 0 : (ITEMS[k.id].value ?? 0) * k.count), 0);
  for (const { id, count } of kept) noteLoot(s, id, count);
  if (!goldGain && !kept.length && !left.length) return;
  const named = ({ id, count }) => (count > 1 ? `${count}x ${ITEMS[id].name}` : ITEMS[id].name);
  const parts = [...(goldGain ? [`${goldGain} gold`] : []), ...kept.map((k) => named(k) + (k.sold ? ' (vendido)' : '')), ...left.map((k) => `${named(k)} (ignorado)`)];
  log(s, 'loot', `Loot de ${m.name}: ${parts.join(', ')}.`);
  if (!goldGain && !kept.length) return;
  fx(s, 'loot', goldGain, kept, at ? { x: at.x, y: at.y } : undefined);
  if (kept.some(({ id }) => ITEMS[id].kind === 'equipment') && s.settings.autoEquip) autoEquip(s);
}

// m: the creature that killed (or applied the condition that killed: `cond`)
// G3 [WIKI Death] [CANARY Player::death]: XP, skills and magic level lose the same
// share (blessings, promotion and the Bless charm reduce it), the level can go
// down, items can be lost (by blessings), the blessings are gone. Gold stays
// (it is the bank here [PROPOSTA]). HP/mana full at the temple: endRun.
function die(s, voc, m, cond = null) {
  const p = s.player;
  Conditions.cureAll(p); // back at the temple with nothing on [WIKI Death]
  const bless = Death.countingBlessings(p.blessings);
  const loss = Death.deathLoss({ level: p.level, xp: p.xp, blessings: bless, promoted: Boolean(p.promoted), charm: Charms.blessReduction(s, m.id) });
  const share = p.xp > 0 ? loss / p.xp : 0;
  const levelFrom = p.level;
  p.xp -= loss;
  p.level = Math.min(p.level, B.levelForXp(p.xp));
  for (const [id, sk] of Object.entries(p.skills)) Death.loseSkill(sk, share, (v) => B.skillTriesFor(voc, id, v), B.START_SKILL[id] ?? 0);
  const itemsLost = loseItems(s, bless);
  const blessingsLost = (p.blessings ?? []).length;
  p.blessings = [];
  p.staminaNextMs = null; // out of combat
  p.hp = 0;
  s.session.xp -= loss;
  s.session.deaths++;
  s.lastDeath = { t: s.timeMs, by: m.name, xpLost: loss, levelFrom, levelTo: p.level, itemsLost, blessingsLost };
  s.monster = null;
  s.creatures = [];
  s.phase = 'dead';
  s.timerMs = B.DEATH_RETURN_MS;
  if (s.soulpit?.run) endSoulpit(s, false, 'death'); // C9: no mastery, the core is gone
  if (cond) s.lastDeath.condition = cond;
  (s.deathLog ??= []).push(s.lastDeath);
  if (s.deathLog.length > DEATH_LOG_MAX) s.deathLog.splice(0, s.deathLog.length - DEATH_LOG_MAX);
  log(s, 'death', `Você foi morto por ${m.name}${cond ? ` (${CONDITION_NAMES[cond]})` : ''} e perdeu ${thousands(loss)} de XP${p.level < levelFrom ? `, caindo para o level ${p.level}` : ''}.`);
  if (itemsLost.length) log(s, 'death', `Itens perdidos: ${itemsLost.map((e) => (e.count > 1 ? `${e.count}x ${ITEMS[e.id].name}` : ITEMS[e.id].name)).join(', ')}.`);
}

// G3: the bag (one roll, all of it) and each piece worn (one roll each), with the
// chances of the blessings [WIKI Blessings]. The Bounty Talisman (slot extra) is
// not an item of the world and stays [REGRA DO MOTOR]. Returns [{ id, count }].
function loseItems(s, blessings) {
  const worn = SLOTS.filter((slot) => slot !== 'extra' && s.equipment[slot]);
  const roll = Death.rollItemLoss(s, blessings, worn);
  const lost = [];
  if (roll.bag) {
    for (const e of s.inventory) lost.push({ id: e.id, count: e.count });
    s.inventory = [];
  }
  for (const slot of roll.slots) {
    const n = slot === 'weapon' ? Items.handCount(s) : 1;
    const quiver = slot === 'ammo' ? (s.quiver ?? []).map((e) => ({ id: e.id, count: e.count })) : [];
    lost.push({ id: Items.loseSlot(s, slot), count: n }, ...quiver);
  }
  return lost;
}

function train(s, voc, skill, amount) {
  const sk = s.player.skills[skill];
  if (!sk) return;
  sk.tries += amount;
  let need = B.skillTriesFor(voc, skill, sk.value);
  while (sk.tries >= need) {
    sk.tries -= need;
    sk.value++;
    log(s, 'skill', `Você avançou em ${skillLabel(skill)}: ${sk.value}.`);
    need = B.skillTriesFor(voc, skill, sk.value);
  }
}

const SKILL_LABEL = { fist: 'fist fighting', club: 'club fighting', sword: 'sword fighting', axe: 'axe fighting', distance: 'distance fighting', shielding: 'shielding', magic: 'magic level' };
function skillLabel(skill) {
  return SKILL_LABEL[skill] ?? skill;
}

// A line on the log, from a command of the host (GM broadcast, items given...).
export function addLog(state, kind, text) {
  const s = structuredClone(state);
  log(s, kind, text);
  return s;
}

function log(s, kind, text) {
  s.log.push({ t: s.timeMs, kind, text });
  if (s.log.length > B.LOG_LINES) s.log.splice(0, s.log.length - B.LOG_LINES);
}

// 6000 -> "6.000" (pt-BR), without the locale tables (the engine stays deterministic)
export function thousands(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function fx(s, on, amount, items, extra) {
  s.fx.push({ id: ++s.fxSeq, t: s.timeMs, on, amount, ...(items ? { items } : {}), ...(extra ?? {}) });
  if (s.fx.length > B.FX_KEPT) s.fx.splice(0, s.fx.length - B.FX_KEPT);
}

// ---------------------------------------------------------------------------
// Read-only numbers for the UI (no rules there).

// Totals of one side of the Hunt Analyser damage: by element and by source, biggest first.
function damageSums(bySource = {}, hours) {
  const els = {}, srcs = {};
  for (const [src, by] of Object.entries(bySource)) for (const [el, n] of Object.entries(by)) {
    els[el] = (els[el] ?? 0) + n;
    srcs[src] = (srcs[src] ?? 0) + n;
  }
  const sorted = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
  const total = Object.values(els).reduce((a, b) => a + b, 0);
  return { total, perHour: hours > 0 ? total / hours : 0, byElement: sorted(els), bySource: sorted(srcs) };
}

export function view(state) {
  const p = state.player;
  const voc = VOCATIONS[p.vocation];
  const from = B.xpForLevel(p.level);
  const to = B.xpForLevel(p.level + 1);
  const hours = state.session.timeMs / 3600000;
  const mon = state.monster ? { ...state.monster, ...pick(creature(state.monster.id), ['name', 'assetKey', 'boss']) } : null;
  const boss = state.huntId ? bossOfHunt(state.huntId) : null;
  return {
    vocation: voc,
    light: lightView(),
    conditions: Conditions.iconsOf(p).map((c) => ({ ...c, name: CONDITION_NAMES[c.type] })), // G1: icons under the HP bar
    stamina: { min: p.staminaMin ?? STAMINA.maxMin, max: STAMINA.maxMin, text: Death.staminaText(p.staminaMin ?? STAMINA.maxMin), mult: Death.staminaMult(p.staminaMin ?? STAMINA.maxMin, Boolean(state.premium)) }, // G3
    outfit: p.outfit ?? voc.outfit, // E4: { id, head, body, legs, feet, addons }; per character later (colour choice is BACKLOG)
    maxHp: Items.maxHpOf(state),
    maxMana: Items.maxManaOf(state),
    combat: combatStats(state),
    bag: { used: Items.bagUsed(state), size: B.BAG_SLOTS },
    potions: ['hp', 'mana'].map((kind) => {
      const id = Items.bestPotion(state, kind, state.inventory.map((e) => e.id));
      return { kind, id, count: id ? Items.countOf(state, id) : 0 };
    }),
    potionReady: state.potionMs <= 0,
    food: foodView(state),
    xpLevelStart: from,
    xpNextLevel: to,
    xpProgress: (p.xp - from) / (to - from),
    monster: mon,
    hunt: state.huntId ? huntById(state.huntId) : null,
    hunts: huntList(state),
    boosted: boostedView(state), // C3: Criatura do dia
    boostedBoss: boostedBossView(state), // C8: Boss do dia
    lowLevelBonus: lowLevelBonus(p.level), // Bônus de level baixo (M24.1)
    skills: SKILL_ORDER.filter((id) => p.skills[id]).map((id) => [id, p.skills[id]]).map(([id, sk]) => {
      const need = B.skillTriesFor(voc, id, sk.value);
      return { id, value: sk.value, progress: sk.tries / need, tries: sk.tries, need };
    }),
    session: {
      ...state.session,
      xpPerHour: hours > 0 ? state.session.xp / hours : 0,
      rawXpPerHour: hours > 0 ? (state.session.rawXp ?? 0) / hours : 0, // XP bruta (M24.1)
      killsPerHour: hours > 0 ? state.session.kills / hours : 0,
      goldPerHour: hours > 0 ? state.session.gold / hours : 0,
      profitPerHour: hours > 0 ? (state.session.gold - state.session.spent) / hours : 0,
      lootPerHour: hours > 0 ? (state.session.lootValue ?? 0) / hours : 0,
      damage: { dealt: damageSums(state.session.dealt, hours), taken: damageSums(state.session.taken, hours) },
    },
    boss: boss && {
      id: boss.id, name: boss.name, assetKey: boss.assetKey, kills: state.bossKills[boss.id] ?? 0,
      readyInMs: Math.max(0, (state.bossReadyAt[state.huntId] ?? 0) - state.timeMs),
      fighting: state.monster?.id === boss.id || (state.creatures ?? []).some((c) => c.id === boss.id),
    },
    deadSeconds: state.phase === 'dead' ? Math.ceil(state.timerMs / 1000) : 0,
    choice: runChoice(state) && { // after a death or a completed hunt: restart or lobby
      kind: runChoice(state),
      seconds: Math.ceil((state.phase === 'dead' ? state.timerMs : state.room.restartMs) / 1000),
      default: state.settings[state.phase === 'dead' ? 'deathToLobby' : 'bossToLobby'] ? 'lobby' : 'restart',
    },
    room: state.huntId && state.room ? { n: state.room.n, of: geo(state).rooms, killed: state.room.killed, total: roomTotal(state, state.room.n), cleared: state.room.cleared, boss: state.room.boss } : null,
    banner: state.banner && state.timeMs - state.banner.t < B.BANNER_MS ? state.banner.text : null,
    notice: !state.huntId ? state.notice?.text ?? null : null, // why it is stuck in the lobby (Q3)
    map: mapView(state),
    status: statusText(state),
  };
}

// Hunts for the lobby and the Hunts window (M19): recommended level range up to
// the next hunt, its creatures and boss; `recommended` is the highest hunt whose
// recommended level the character has (all hunts are open, M22.1).
export function boostedView(state) {
  const m = MONSTERS[state.world?.boosted];
  return m ? { id: m.id, name: m.name, assetKey: m.assetKey, day: state.world.day } : null;
}

export function boostedBossView(state) {
  const b = BOSSES[state.world?.boostedBoss];
  return b ? { id: b.id, name: b.name, assetKey: b.assetKey, day: state.world.day, lootBonus: BOOSTED_BOSS_LOOT_BONUS, killBonus: BOOSTED_BOSS_KILL_BONUS } : null;
}

export function huntList(state) {
  const best = (HUNTS.filter((h) => h.recommendedLevel <= state.player.level).at(-1) ?? HUNTS[0]).id;
  return HUNTS.map((h, i) => {
    const next = HUNTS.slice(i + 1).find((x) => x.recommendedLevel > h.recommendedLevel);
    const boss = bossOfHunt(h.id);
    return {
      id: h.id, name: h.name, recommendedLevel: h.recommendedLevel, maxLevel: next ? next.recommendedLevel - 1 : null,
      current: h.id === state.huntId, recommended: h.id === best,
      boosted: h.monsters.some((m) => Boosted.isBoosted(state, m.id)), // C3
      monsters: h.monsters.map((m) => ({ id: m.id, name: MONSTERS[m.id].name, assetKey: MONSTERS[m.id].assetKey })),
      boss: boss && { id: boss.id, name: boss.name, assetKey: boss.assetKey, kills: state.bossKills?.[boss.id] ?? 0, boosted: Bosstiary.isBoostedBoss(state, boss.id) }, // C8
    };
  });
}

// Food (M17): time fed, the ceiling and what the current food gives.
export function foodView(state) {
  const cur = Food.currentFood(state);
  return {
    fedMs: Food.fedMs(state), maxMs: F.FOOD_MAX_MS, tickMs: F.FOOD_TICK_MS,
    current: cur && { id: cur.id, name: ITEMS[cur.id]?.name ?? cur.id, hp: cur.hp, mana: cur.mana, buffs: cur.buffs },
    naturalRegen: Boolean(F.NATURAL_REGEN_ON),
  };
}

function statusText(state) {
  switch (state.phase) {
    case 'city': return 'No lobby: vida e mana regeneram. Escolha uma hunt.';
    case 'dead': return `Você morreu. ${state.settings.deathToLobby ? 'Lobby' : 'Nova rodada'} em ${Math.ceil(state.timerMs / 1000)} s.`;
    case 'walking': return (state.creatures ?? []).length ? `Indo atrás de ${creature(nearest(state).id).name}.` : 'Andando pela hunt...';
    default: return `Caçando em ${huntById(state.huntId)?.name ?? ''}.`;
  }
}

// Where everything is on the map, in SQM, with steps in progress interpolated
// (the leftover accMs too) so the screen moves smoothly at any frame rate.
// E3: how the map is lit (Ajustes > Luz), for the hunt and the lobby; only the screen uses it
const lightView = () => ({ on: B.LIGHT_ON, ambient: B.AMBIENT_LIGHT, color: B.AMBIENT_LIGHT_COLOR, scale: B.LIGHT_SCALE, player: B.PLAYER_LIGHT });

export function mapView(state) {
  const t = state.accMs ?? 0;
  const at = (x, y, mv) => {
    if (!mv) return { x, y };
    const left = Math.max(0, mv.ms - t) / mv.total;
    return { x: x - mv.dx * left, y: y - mv.dy * left };
  };
  const pos = state.pos ?? START;
  const me = at(pos.x, pos.y, state.move);
  const info = (c) => pick(creature(c.id), ['name', 'assetKey', 'boss']);
  const creatures = (state.creatures ?? []).map((c) => ({
    uid: c.uid, id: c.id, hp: c.hp, maxHp: c.maxHp, ...info(c), elite: Boolean(c.elite), stacks: c.stacks ?? 0, fiendish: Boolean(c.fiendish), warden: Boolean(c.warden), empowered: Boolean(c.empowered), fighting: c.uid === state.shotUid && state.phase === 'walking', attacking: Boolean(c.contact), locked: c.uid === state.targetUid,
    ...at(c.x, c.y, c.move), sqm: { x: c.x, y: c.y }, facing: c.facing ?? 'west', moving: Boolean(c.move),
  }));
  const m = state.monster;
  if (m) creatures.push({ uid: m.uid ?? 0, id: m.id, hp: m.hp, maxHp: m.maxHp, ...info(m), elite: Boolean(m.elite), stacks: m.stacks ?? 0, fiendish: Boolean(m.fiendish), warden: Boolean(m.warden), empowered: Boolean(m.empowered), fighting: true, attacking: true, locked: m.uid === state.targetUid,
    x: m.x ?? pos.x + 1, y: m.y ?? pos.y, sqm: { x: m.x ?? pos.x + 1, y: m.y ?? pos.y }, facing: m.facing ?? 'west', moving: false });
  const corpses = (state.corpses ?? []).map((c) => ({ x: c.x, y: c.y, assetKey: Corpses.corpseKey(c.id, Corpses.corpseStage(state.timeMs - c.t)) }));
  return { player: { ...me, sqm: { ...pos }, facing: state.facing ?? 'east', moving: Boolean(state.move) }, creatures, corpses, walking: state.phase === 'walking',
    openThrough: state.room ? openThrough(state) : 0,
    huntId: state.huntId ?? null, // E5: which map to draw (src/map/hunt-map.mjs)
    light: lightView() };
}

function pick(o, keys) {
  return Object.fromEntries(keys.map((k) => [k, o[k]]));
}
