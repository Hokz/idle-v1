// What the character picks up from a corpse (M23.3). One function decides it,
// so capacity (weight) can be checked here later without touching the engine.
//
// Mode "Pegar tudo, menos a lista negra" (the only mode for now):
// settings.lootBlacklist = [ids]. Gold and platinum (kind 'coin') are always
// picked up and cannot go on the list.
import { ITEMS } from '../data/items.js';
import { canBlacklist, isBlacklisted } from '../data/loot-list.js';

export { canBlacklist, isBlacklisted };

// eslint-disable-next-line no-unused-vars
export function shouldLoot(s, id, count) {
  if (!ITEMS[id]) return false;
  if (!canBlacklist(id)) return true;
  return !isBlacklisted(s, id);
}
