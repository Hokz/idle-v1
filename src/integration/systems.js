// I1: the integration layer's registry. One entry per system of the game, with
// the window that shows it (src/data/layout.js), its status and its contract:
//   reads     paths into the server snapshot (src/server/readmodel.js) the window reads
//   commands  names of src/engine/commands.js the window sends (the engine validates the args)
//   events    transport events it listens to (src/net/transport.js)
// status:
//   connected  real data and real commands, through the transport (the server is the authority)
//   mock       the reference client has it, the Idle has no rules yet: `mock()` gives demo
//              data and `commands` carry an args schema so handlers can be written now;
//              a mock command never changes gold, items, XP or anything else
//   pending    named, nothing else yet
// No gameplay rule is invented here: a mock is a shape, not a balance.
export const STATUSES = { connected: 'conectado', mock: 'simulado (mock)', pending: 'aguardando gameplay' };

const live = (name, window, reads, commands = []) => ({ name, window, status: 'connected', reads, commands, events: ['snapshot', 'result'] });
const mock = (name, reads, commands, data) => ({ name, window: null, status: 'mock', reads, commands, events: ['snapshot'], mock: () => structuredClone(data) });
const pending = (name, reads, commands = {}) => ({ name, window: null, status: 'pending', reads, commands, events: [] });

export const SYSTEMS = {
  // --- connected: what the Idle already has ----------------------------------------
  character: live('Personagem', 'character', ['view.vocation', 'view.maxHp', 'view.maxMana', 'view.xpProgress', 'view.xpNextLevel', 'view.food', 'view.conditions', 'state.player']),
  inventory: live('Inventário (Mochila)', 'bag', ['state.inventory', 'state.gold', 'items', 'view.bag', 'forge.dust'], ['useItem', 'discard', 'equip', 'addItemToHotbar', 'removeItemFromHotbar', 'setNeverSell', 'setLootBlacklist']),
  equipment: live('Equipamento', 'equip', ['state.equipment', 'state.equipmentTier', 'view.combat', 'tierEffects', 'basic'], ['equip', 'unequip', 'setFightMode', 'setAutoEquip']),
  containers: live('Containers (loot da sessão)', 'loot', ['view.session', 'state.session'], ['resetSession']),
  skills: live('Skills', 'skills', ['view.skills', 'view.lowLevelBonus', 'view.stamina']),
  spells: live('Magias', 'spells', ['spells', 'state.hotbar'], ['hotkeySet']),
  actionbar: live('Barra de atalhos (Hotkeys)', 'hotkeys', ['hotbar'], ['useHotkey', 'hotkeySet', 'hotkeySwap', 'hotkeyClear', 'setHotkeyAuto', 'setHotkeyCond', 'resetHotbar']),
  forge: live('Forja', 'forge', ['forge', 'items', 'maxTier'], ['fuse', 'transfer', 'convergenceFuse', 'convergenceTransfer', 'convertDustToSlivers', 'convertSliversToCore', 'raiseDustLimit']),
  shop: live('Loja (NPC do lobby)', 'shop', ['items', 'state.gold', 'blessings'], ['buy', 'sell', 'sellBatch', 'buyBlessing']),
  hunts: live('Hunts', 'hunts', ['view.hunts', 'view.boosted', 'view.boostedBoss'], ['enterHunt', 'leaveHunt']),
  battle: live('Battle List', 'battle', ['state.creatures', 'view.monster'], ['attackCreature', 'setTargeting']),
  analyser: live('Hunt Analyser', 'analyser', ['view.session', 'prey'], ['resetSession']),
  bestiary: live('Bestiary', 'bestiary', ['bestiary']),
  cyclopedia: live('Cyclopedia (Bestiary, Charms, Bosstiary, Soulpit, Personagem, Arquivo Mágico)', 'cyclopedia', ['bestiary', 'charms', 'bosstiary', 'soulpit', 'spells'], ['charmUpgrade', 'charmAssign', 'charmRemove', 'hotkeySet']),
  prey: live('Prey', 'prey', ['prey', 'state.gold'], ['preySelect', 'preyReroll']),
  tasks: live('Task Board (Bounty, Semanais, Talismã)', 'tasks', ['tasks'], ['bountyTake', 'bountyReroll', 'deliverTask', 'talismanUpgrade']),
  soulpit: live('Soulpit', 'soulpit', ['soulpit'], ['soulpitStart', 'soulCoreExalt']),
  blessings: live('Bênçãos', 'blessings', ['blessings', 'state.deathLog'], ['buyBlessing']),
  settings: live('Ajustes (automação)', 'settings', ['state.settings', 'state.prefs'], ['setSetting', 'refillSet', 'refillRemove', 'refillMove', 'setTargeting']),
  options: live('Opções', 'game', ['state.prefs', 'account', 'caps', 'lastSave'], ['setPreference', 'exportSave', 'newCharacter', 'chooseAfterRun']),
  console: live('Console (log)', 'log', ['state.log']),
  gm: live('Ferramentas de GM', 'gm', ['audit', 'worldRates'], ['inspectCharacter', 'teleport', 'enterAnyHunt', 'broadcast', 'setWorldRate', 'giveItem', 'giveResource', 'auditLog']),
  dev: live('Ferramentas de Dev', 'tuning', ['tuning', 'speed'], ['setTuning', 'setSpeed', 'setState', 'importSave', 'debugInfo']),
  // --- mock: in the reference client, no rules in the Idle yet ------------------------
  crafting: mock('Crafting', ['crafting.recipes', 'crafting.materials'], { craft: { recipeId: 'string', count: 'int' } },
    { recipes: [{ id: 'demo.bandage', name: 'Bandagem (demo)', materials: [{ id: 'cloth', count: 2 }], result: { id: 'bandage', count: 1 } }], materials: [{ id: 'cloth', count: 5 }] }),
  market: mock('Market', ['market.offers', 'market.history'], { marketBuy: { offerId: 'string', count: 'int' }, marketSell: { itemId: 'string', count: 'int', price: 'int' }, marketCancel: { offerId: 'string' } },
    { offers: [{ id: 'demo.1', itemId: 'health_potion', count: 10, price: 45, kind: 'sell', seller: 'Demo' }], history: [] }),
  trade: mock('Trade (jogador a jogador)', ['trade.offer', 'trade.counter'], { tradeRequest: { playerId: 'string', items: 'array' }, tradeAccept: {}, tradeCancel: {} },
    { offer: null, counter: null, partner: null }),
  depot: mock('Depot', ['depot.items', 'depot.capacity'], { depotStore: { itemId: 'string', count: 'int' }, depotTake: { itemId: 'string', count: 'int' } },
    { items: [{ id: 'leather_armor', count: 1, tier: 0 }], capacity: 2000 }),
  bank: mock('Bank', ['bank.balance', 'bank.history'], { bankDeposit: { amount: 'int' }, bankWithdraw: { amount: 'int' }, bankTransfer: { to: 'string', amount: 'int' } },
    { balance: 0, history: [] }),
  party: mock('Party', ['party.members', 'party.leader', 'party.sharedXp'], { partyInvite: { playerId: 'string' }, partyLeave: {}, partyShareXp: { on: 'bool' } },
    { members: [], leader: null, sharedXp: false }),
  guilds: mock('Guilds', ['guild.name', 'guild.rank', 'guild.members'], { guildInvite: { playerId: 'string' }, guildLeave: {} },
    { name: null, rank: null, members: [] }),
  quests: mock('Quests (log de missões)', ['quests.list', 'quests.active'], { questTrack: { questId: 'string', on: 'bool' } },
    { list: [{ id: 'demo.rats', name: 'Ratos no esgoto (demo)', progress: 0, total: 10 }], active: null }),
  achievements: mock('Achievements', ['achievements.list', 'achievements.points'], {},
    { list: [{ id: 'demo.first_kill', name: 'Primeira presa (demo)', done: false, points: 1 }], points: 0 }),
  progression: mock('Progressão (Wheel of Destiny)', ['wheel.points', 'wheel.slices'], { wheelSet: { slice: 'string', points: 'int' }, wheelReset: {} },
    { points: 0, slices: [] }),
  outfits: mock('Outfits', ['outfits.list', 'outfits.current'], { outfitSet: { outfitId: 'string', colors: 'array', addons: 'int' } },
    { list: [{ id: 'citizen', name: 'Citizen', addons: 0 }], current: { id: 'citizen', addons: 0 } }),
  mounts: mock('Mounts', ['mounts.list', 'mounts.current'], { mountSet: { mountId: 'string' } },
    { list: [], current: null }),
  atlas: mock('Atlas (Cyclopedia Map)', ['atlas.areas', 'atlas.marks'], { atlasMark: { x: 'int', y: 'int', text: 'string' } },
    { areas: [{ id: 'rats', name: 'Rats', explored: 0 }], marks: [] }),
  minimap: mock('Minimapa', ['minimap.tiles', 'minimap.center'], { minimapGo: { x: 'int', y: 'int' } },
    { tiles: [], center: { x: 0, y: 0 } }),
  npc: mock('Diálogo com NPC', ['npc.name', 'npc.lines', 'npc.options'], { npcSay: { text: 'string' }, npcClose: {} },
    { name: 'Comerciante (demo)', lines: ['Olá. O que deseja?'], options: ['trade', 'bye'] }),
  store: mock('Store (loja premium)', ['store.categories', 'store.coins'], { storeBuy: { offerId: 'string' } },
    { categories: [{ id: 'demo', name: 'Demonstração', offers: [] }], coins: 0 }),
  // --- pending: named by the spec, no shape agreed -------------------------------------
  imbuing: pending('Imbuing', ['imbuing.slots'], { imbue: { slot: 'string', imbuementId: 'string' } }),
  stash: pending('Stash / Quick Loot', ['stash.items'], { stashStore: { itemId: 'string', count: 'int' } }),
};
export const SYSTEM_IDS = Object.keys(SYSTEMS);

// Validates `args` of a mock command against its schema: 'string' | 'int' | 'bool' | 'array';
// a key missing from the schema is refused. Returns the first problem or ''.
export function validateArgs(schema, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return 'args deve ser um objeto';
  for (const k of Object.keys(args)) if (!(k in schema)) return `campo inesperado: ${k}`;
  for (const [k, t] of Object.entries(schema)) {
    const v = args[k];
    if (v === undefined) return `falta ${k}`;
    const ok = t === 'string' ? typeof v === 'string' && v.length > 0 : t === 'int' ? Number.isInteger(v) && v >= 0 : t === 'bool' ? typeof v === 'boolean' : t === 'array' ? Array.isArray(v) : false;
    if (!ok) return `${k} deve ser ${t}`;
  }
  return '';
}
