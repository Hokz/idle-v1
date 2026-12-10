// Loot list rules shared by the engine and the screens (M23.3).
// settings.lootBlacklist = [ids]: left in the corpse. Coins can't go on it.
import { ITEMS } from './items.js';

export const canBlacklist = (id) => Boolean(ITEMS[id]) && ITEMS[id].kind !== 'coin';
export const isBlacklisted = (s, id) => (s.settings?.lootBlacklist ?? []).includes(id);
