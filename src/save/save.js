// Save format and migrations. Pure module: the UI decides where the text goes
// (localStorage) and passes the real time; nothing here reads a clock.
//
//   { format: 'idle-v1.save', version: STATE_VERSION, savedAt: <ms since epoch>, state: <engine state> }
import { newCharms } from '../engine/charms.js';
import { newPrey } from '../engine/prey.js';
import { newTasks } from '../engine/tasks.js';
import { STATE_VERSION } from '../engine/engine.js';
import { newSpellState } from '../engine/spells.js';
import { STARTER_WEAPON, WEAPONS } from '../data/weapons.js';
import { emptyEquipment, emptyEquipmentTier, emptyEquipmentUid, newItemUid, stackHand } from '../engine/items.js';
import { DEFAULT_PREFS } from '../data/prefs.js';
import { normalizeLayout } from '../data/layout.js';
import { newLobby } from '../engine/lobby.js';
import { newBestiary } from '../engine/hunting.js';
import { newWorld } from '../engine/world.js';
import { newEcho } from '../engine/echo.js';
import { newBosstiary, boostedBossFor } from '../engine/bosstiary.js';
import { newSoulpit } from '../engine/soulpit.js';
import { ITEMS, AMMO_STACK } from '../data/items.js';
import { newForge } from '../engine/forge.js';
import { newHotbar, refreshDefault } from '../engine/hotbar.js';
import { renamedItem } from '../data/item-renames.js';
import { newFood } from '../engine/food.js';
import { DEFAULT_SETTINGS } from '../data/balance.js';
import { STAMINA } from '../data/death.js';
import { listFromHotbar, defaultRefillList, DEFAULT_REFILL_QTY, SPARE_SPEARS } from '../data/supplies.js';

export const SAVE_FORMAT = 'idle-v1.save';
export const SAVE_KEY = 'idle-v1.save';

export function serialize(state, savedAt) {
  return JSON.stringify({ format: SAVE_FORMAT, version: state.version, savedAt, state });
}

// Returns { state, savedAt } or throws with a readable message.
// ids.newId() makes the account and character ids of an old save (UUIDs in the
// browser); without it they get fixed local names.
export function deserialize(text, ids = {}) {
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    throw new Error('save ilegível (não é JSON)');
  }
  if (!doc || doc.format !== SAVE_FORMAT || typeof doc.state !== 'object') throw new Error('isto não é um save do Idle V1');
  if (doc.state.version > STATE_VERSION) throw new Error(`save de uma versão mais nova do jogo (${doc.state.version})`);
  return { state: migrate(doc.state, ids), savedAt: Number(doc.savedAt) || null };
}

// Brings an old state up to STATE_VERSION, one version at a time.
const MIGRATIONS = {
  // M1 -> M2: bag, equipment, gold
  1: (s) => {
    s.gold = 0;
    s.inventory = [];
    s.equipment = emptyEquipment();
    s.settings = { autoEquip: true };
    Object.assign(s.session, { gold: 0, items: 0 });
  },
  // M2 -> M3: shop, potions, death record
  2: (s) => {
    s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
    s.potionMs = 0;
    s.lastDeath = null;
    Object.assign(s.session, { spent: 0, potions: 0 });
  },
  // M3 -> M4: bosses
  3: (s) => {
    s.bossReadyAt = {};
    s.bossKills = {};
    s.session.bosses = 0;
  },
  // M4 -> M5: horizontal map (a monster already in a fight stands right in front)
  4: (s) => {
    s.x = 0;
    if (s.monster) s.monster.x = 2; // ENGAGE_TILES
  },
  // M5 -> M6: creatures walk on the map
  5: (s) => {
    s.creatures = [];
    s.spawnMs = 0;
    s.uidSeq = 0;
    if (s.phase === 'respawn') s.phase = 'walking';
    if (s.phase === 'approach') s.phase = s.monster ? 'fighting' : 'walking';
  },
  // M7 -> M8: grid of SQM (the creature being fought stands next to the character)
  6: (s) => {
    s.pos = { x: Math.round(s.x ?? 0), y: 5 };
    delete s.x;
    s.move = null;
    s.facing = 'east';
    s.creatures = [];
    if (s.monster) Object.assign(s.monster, { x: s.pos.x + 1, y: 5, facing: 'west' });
  },
  // M8 -> M9: the hunt is cut into rooms; an old save starts again in room 1
  7: (s) => {
    s.room = { n: 1, spawned: 0, killed: 0, cleared: false, boss: false, restartMs: 0 };
    s.banner = null;
    s.pos = { x: 0, y: 5 };
    s.move = null;
    s.creatures = [];
    s.spawnMs = 0;
    if (s.monster) Object.assign(s.monster, { x: 1, y: 5 });
  },
  // M9 -> M9.1: rooms are full when the character comes in; restart the current one
  8: (s) => {
    if (s.room && !s.room.cleared && !s.room.restartMs) {
      s.room.refill = true;
      s.monster = null;
      if (s.phase === 'fighting' || s.phase === 'resting') s.phase = 'walking';
    }
  },
  // M9.3 -> M9.4: mini boss chance per room (a setting)
  9: (s) => {
    s.settings.minibossChance ??= 0.2;
  },
  // M9.4 -> M10: forge. Every item already owned is tier 0; dust starts empty.
  10: (s) => {
    for (const e of s.inventory) if (ITEMS[e.id]?.kind === 'equipment') e.tier = 0;
    s.equipmentTier = emptyEquipmentTier();
    s.forge = newForge();
  },
  // M10.1 -> M10.2: influenced and fiendish creatures; no Premium yet
  11: (s) => {
    s.premium = false;
  },
  // M11.5 -> M12: spells. Every vocation has a magic level now; cooldowns start free.
  12: (s) => {
    s.player.skills.magic ??= { value: 0, tries: 0 };
    s.spells = newSpellState();
  },
  // M12 -> M13: melee/distance/wand attack. A character with no weapon worn or in
  // the bag gets the starting weapon of its vocation (it would fight with fists).
  13: (s) => {
    if (s.equipment.weapon) return;
    const voc = s.player.vocation;
    if (s.inventory.some((e) => ITEMS[e.id]?.slot === 'weapon' && (!ITEMS[e.id].vocations || ITEMS[e.id].vocations.includes(voc)))) return;
    s.equipment.weapon = STARTER_WEAPON[voc] ?? null;
    s.equipmentTier.weapon = 0;
  },
  // M14.3 -> M14.4: separate skills [WIKI]. The old melee skill goes to sword,
  // axe and club (it trained with any of them); every vocation gets every skill.
  14: (s) => {
    const sk = s.player.skills;
    const melee = sk.melee;
    delete sk.melee;
    for (const k of ['club', 'sword', 'axe']) sk[k] ??= melee ? { ...melee } : { value: 10, tries: 0 };
    for (const k of ['fist', 'distance', 'shielding']) sk[k] ??= { value: 10, tries: 0 };
    sk.magic ??= { value: 0, tries: 0 };
  },
  // M14.6 -> M15: hotkey bar. Everyone starts with the default bar (the same
  // spells and potions the automatic use picked before); it fills on the first tick.
  15: (s) => {
    s.hotbar = newHotbar();
  },
  // M16.4 -> M17: food. Not fed yet; potion slots become item slots (potions
  // and food). A default bar is rebuilt on the next tick with the cheese on it.
  16: (s) => {
    s.food = newFood();
    for (const e of s.hotbar?.slots ?? []) if (e?.kind === 'potion') e.kind = 'item';
    if (s.hotbar && !s.hotbar.custom) s.hotbar.level = 0;
  },
  // M19.1 -> M20.2: account (type 0, Player) and stable ids for the account, the
  // character and every item; personal preferences; empty audit log.
  17: (s, ids) => {
    s.account = { id: ids.newId?.() ?? 'local-account', type: 0 };
    s.player.id = ids.newId?.() ?? 'local-character';
    s.itemSeq = 0;
    for (const e of s.inventory) e.uid = newItemUid(s);
    s.equipmentUid = emptyEquipmentUid();
    for (const slot of Object.keys(s.equipment)) if (s.equipment[slot]) s.equipmentUid[slot] = newItemUid(s);
    s.prefs = { ...structuredClone(DEFAULT_PREFS), layout: null };
    s.audit = [];
  },
  // M20.2 -> M20.3: windows in the side bars, one layout per scene; a save
  // without one gets the default layout of each scene.
  18: (s) => {
    s.prefs = { ...structuredClone(DEFAULT_PREFS), ...s.prefs };
    s.prefs.layout = normalizeLayout(s.prefs.layout);
  },
  // M20.4 -> M20.5: the walkable lobby; the character appears at its start.
  19: (s) => {
    s.lobby = newLobby();
  },
  // M20.5 -> M21.2: the single number settings.refill (every potion of the
  // hotkey bar up to n) becomes the refill list: each potion of the bar that the
  // vocation uses, in the order of the slots, with qty n; n = 0: empty list.
  20: (s) => {
    s.settings ??= {};
    if (s.hotbar && !s.hotbar.custom) refreshDefault(s, true); // the default bar of its level, as the engine would build it
    const n = Number(s.settings.refill ?? DEFAULT_REFILL_QTY) || 0;
    s.settings.refillList = listFromHotbar(s, n);
    // a default bar still without potions (below level 8) would get them later
    // and refill them: keep that with the list a new character gets
    if (n > 0 && !s.settings.refillList.length && !s.hotbar?.custom) s.settings.refillList = defaultRefillList().map((x) => ({ ...x, qty: n }));
    delete s.settings.refill;
  },
  // M21.5 -> M22.3: invented equipment becomes real Tibia items (ITEM_RENAMES):
  // bag (tiers of the forge kept on each entry), equipment (tiers stay per
  // slot), Loot da sessão, hotkeys and the refill list.
  21: (s) => {
    const r = (x) => (x && typeof x.id === 'string' ? { ...x, id: renamedItem(x.id) } : x);
    s.inventory = (s.inventory ?? []).map(r);
    for (const slot of Object.keys(s.equipment ?? {})) if (s.equipment[slot]) s.equipment[slot] = renamedItem(s.equipment[slot]);
    if (s.session?.loot) s.session.loot = s.session.loot.map(r);
    if (s.hotbar?.slots) s.hotbar.slots = s.hotbar.slots.map(r);
    if (s.settings?.refillList) s.settings.refillList = s.settings.refillList.map(r);
  },
  // M22.3 -> M22.4: the Fire Imp is the Diabolic Imp of Tibia (creatures in the hunt).
  22: (s) => {
    const fix = (c) => { if (c?.id === 'fire_imp') c.id = 'diabolic_imp'; };
    for (const c of s.creatures ?? []) fix(c);
    fix(s.monster);
  },
  // M22.4 -> M22.6: the scene is always drawn at a whole scale; the old scale
  // mode (Preencher / Escala inteira) becomes zoom 'auto'. Layouts: the big
  // windows (Loja, Forja, Magias, Hunts) leave the side bars (they open in the
  // middle now), every other window stays docked where it was; nothing floats.
  23: (s) => {
    s.prefs ??= {};
    delete s.prefs.scale;
    s.prefs.zoom = 'auto';
    s.prefs.layout = normalizeLayout(s.prefs.layout);
  },
  // M22.6 -> M23.1: combat from Canary main. Fight mode (balanced, as Tibia
  // starts); the old attack timers (attackMs, contact) and round blocks go; the
  // creatures start their think/attack timers and block charges afresh.
  24: (s) => {
    s.player.fightMode ??= 'balanced';
    delete s.player.blocks;
    s.session && (s.session.damageTaken ??= 0);
    for (const c of [s.monster, ...(s.creatures ?? [])]) {
      if (!c) continue;
      delete c.attackMs;
      delete c.blocks;
    }
  },
  // M23.1 -> M23.2: the "Nunca vender" list
  25: (s) => {
    s.settings ??= {};
    s.settings.neverSell ??= [];
  },
  // M23.2 -> M23.3: the loot list (left in the corpse) and its Analyser counter
  26: (s) => {
    s.settings ??= {};
    s.settings.lootBlacklist ??= [];
    if (s.session) s.session.ignored ??= { items: 0, value: 0 };
  },
  // M24.3 -> M24.4: no more resting between creatures (old REST_* tuning keys are dropped by cleanTuning)
  27: (s) => {
    if (s.phase === 'resting') s.phase = 'walking';
  },
  // M24.4 -> C1: kills per creature (bestiary). Old saves start at 0: the kills
  // before this version were never recorded (BACKLOG).
  28: (s) => {
    s.bestiary ??= newBestiary();
  },
  // C2 -> C3: the world's day and boosted creature (set by the host's server save)
  29: (s) => {
    s.world ??= newWorld();
  },
  // C3 -> fix "300.9999999999977": natural regen left HP/mana fractional; whole numbers from now on
  30: (s) => {
    const p = s.player ?? {};
    for (const k of ['hp', 'mana', 'xp']) if (typeof p[k] === 'number') p[k] = Math.floor(p[k]);
    if (typeof s.gold === 'number') s.gold = Math.floor(s.gold);
    for (const k of ['xp', 'rawXp', 'gold', 'spent', 'damageTaken']) if (typeof s.session?.[k] === 'number') s.session[k] = Math.floor(s.session[k]);
    s.regenAcc = { hp: 0, mana: 0 };
  },
  // integer numbers -> Q1: arrows and bolts are items kept in a quiver (the 'ammo' slot).
  // Ammunition in the bag (looted bolts) moves into the quiver. A character
  // wearing a bow or crossbow had endless ammunition: it gets a plain quiver
  // full of it (600) and that ammunition on the refill list, so it keeps shooting.
  31: (s) => {
    s.quiver ??= [];
    s.equipment.ammo ??= null;
    if (s.equipmentTier) s.equipmentTier.ammo ??= 0;
    if (s.equipmentUid) s.equipmentUid.ammo ??= null;
    for (const e of [...(s.inventory ?? [])]) {
      if (ITEMS[e.id]?.kind !== 'ammo') continue;
      s.inventory.splice(s.inventory.indexOf(e), 1);
      const q = s.quiver.find((x) => x.id === e.id);
      if (q) q.count += e.count; else s.quiver.push({ id: e.id, count: e.count });
    }
    const ammo = WEAPONS[s.equipment.weapon]?.ammo;
    if (!ammo) return;
    if (!s.equipment.ammo) {
      s.equipment.ammo = 'quiver';
      if (s.equipmentUid) s.equipmentUid.ammo = newItemUid(s);
    }
    const full = ITEMS[s.equipment.ammo].quiverSlots * AMMO_STACK;
    const q = s.quiver.find((x) => x.id === ammo);
    if (q) q.count = Math.max(q.count, full); else s.quiver.push({ id: ammo, count: full });
    const list = (s.settings.refillList ??= []);
    if (!list.some((x) => x.id === ammo)) list.push({ id: ammo, qty: full });
  },
  // Q1 -> Q2: spears break now. A character with a spear in hand gets spares on
  // the refill list (first), bought on its next visit to the lobby.
  32: (s) => {
    const list = (s.settings.refillList ??= []);
    if (s.equipment?.weapon === 'spear' && !list.some((x) => x.id === 'spear')) list.unshift({ id: 'spear', qty: SPARE_SPEARS });
  },
  // Q2 -> Q3: spears stack in the hand; the spares in the bag go into it.
  33: (s) => {
    s.weaponCount = s.equipment?.weapon ? 1 : 0;
    s.notice ??= null;
    stackHand(s);
  },
  // Q3 -> C4: Major Charms, nothing unlocked nor assigned yet
  34: (s) => {
    s.charms ??= newCharms();
  },
  // C4 -> C5: Minor Charms. The echoes the majors already bought would have given
  // [CANARY iobestiary.cpp: 25t² + 25t + 50 per major stage]
  35: (s) => {
    s.charms.minor ??= {};
    s.charms.echoes ??= Object.values(s.charms.unlocked ?? {}).reduce((sum, stage) => sum + [0, 50, 150, 350][stage], 0);
  },
  // C5 -> C6: Prey, three slots with today's lists
  36: (s) => {
    s.prey ??= newPrey(s);
  },
  // C6 -> C7: Task Board (this week's tasks) and the extra slot (Bounty Talisman)
  37: (s) => {
    s.tasks ??= newTasks(s);
    s.equipment.extra ??= null;
    if (s.equipmentTier) s.equipmentTier.extra ??= 0;
    if (s.equipmentUid) s.equipmentUid.extra ??= null;
  },
  // F1: Echo Raids start empty (no raid of the day until the next server save).
  38: (s) => { s.echo = newEcho(); },
  // C8: Bosstiary starts empty (the kills already in s.bossKills pay their stages at the next kill);
  // the boss of the day of the current day, the same one serverSave would draw.
  // C9: Soulpit and Animus Mastery start empty
  40: (s) => { s.soulpit = newSoulpit(); },
  // G1: conditions on the character, none yet
  41: (s) => { s.player.conditions ??= []; },
  // G3: full stamina, no blessings; the old lastDeath (goldLost) is only shown, kept.
  // Old DEATH_XP_LOSS / DEATH_GOLD_LOSS values in the Ajustes are dropped by cleanTuning.
  42: (s) => {
    s.player.staminaMin ??= STAMINA.maxMin;
    s.player.staminaNextMs ??= null;
    s.player.blessings ??= [];
  },
  // H3: the record of deaths of the Bênçãos window starts with the last death, if any
  43: (s) => { s.deathLog ??= s.lastDeath ? [s.lastDeath] : []; },
  39: (s) => {
    s.bosstiary = newBosstiary();
    s.world = { ...(s.world ?? newWorld()) };
    s.world.boostedBoss = s.world.day == null ? null : boostedBossFor(s.world.day);
  },
};

export function migrate(state, ids = {}) {
  const s = structuredClone(state);
  while (s.version < STATE_VERSION) {
    MIGRATIONS[s.version](s, ids);
    s.version++;
  }
  return s;
}
