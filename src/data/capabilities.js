// Account types and capabilities (M20.2). Rules ask "can this account do X?"
// with can(account, capability) (src/engine/access.js), never "is it type 3?".
// Each type has everything of the types below it.
//
// Offline the account type lives in the save and anyone can edit their own
// browser, so this organises the game but is NOT security. Online, the type
// comes from the server and the client can never set it; the server refuses a
// command the same way the local engine does now.
import { IMPORT_SAVE_MIN_TYPE } from './policy.js';

export const ACCOUNT_TYPES = { 0: 'Player', 1: 'GM', 2: 'CM', 3: 'Dev' };
export const PLAYER = 0, GM = 1, CM = 2, DEV = 3;

// capability -> lowest account type that has it
export const CAPABILITIES = {
  play: PLAYER, // move, hunt, equip, buy, sell, forge, hotkeys
  'play.automation': PLAYER, // auto equip, auto sell, potion limits, refill, hotkey strategy
  options: PLAYER, // personal preferences: layout, scale, sound, language
  'save.export': PLAYER,
  'character.create': PLAYER,
  'character.inspect': GM, // see another character's data
  'gm.teleport': GM,
  'gm.anyHunt': GM, // enter any hunt without its level
  'gm.broadcast': GM, // global warning message
  'gm.moderate': GM, // mute / kick: reserved for the online game
  'world.rates': CM, // XP, skill and loot rates, mini boss chance, forge event
  'staff.give': CM, // create items, give resources
  'audit.view': CM,
  'dev.balance': DEV, // Ferramentas de Dev: every number of the game (the old Ajustes tab)
  'dev.speed': DEV, // 5x / 20x (reset of the session is 'play' since M23.5)
  'save.import': IMPORT_SAVE_MIN_TYPE, // see src/data/policy.js
  'dev.state': DEV, // edit the state
  'dev.tools': DEV, // map, catalog and sprite editors; debug panels
};

export const CAPABILITY_NAMES = {
  play: 'jogar', 'play.automation': 'automação do personagem', options: 'opções pessoais', 'save.export': 'exportar o próprio save',
  'character.create': 'criar novo personagem', 'character.inspect': 'ver dados de outro personagem', 'gm.teleport': 'teleportar a si mesmo',
  'gm.anyHunt': 'entrar em qualquer hunt sem requisito', 'gm.broadcast': 'mensagem de aviso global', 'gm.moderate': 'silenciar/expulsar',
  'world.rates': 'taxas e eventos do mundo', 'staff.give': 'criar itens e dar recursos', 'audit.view': 'ver o log de auditoria',
  'dev.balance': 'editor de balanceamento', 'dev.speed': 'velocidade 5x/20x', 'save.import': 'importar save',
  'dev.state': 'editar estado', 'dev.tools': 'editores e painéis de depuração',
};
