// The shop: what it sells and for how much. It buys any item with value > 0
// for its value (items.js). Usable at any moment (idle game).
import { ITEMS, tierGear } from './items.js';
import { RUNES } from './runes.js';

export const GEAR_PRICE_FACTOR = 3; // the shop sells equipment for 3x what it pays

export const SHOP_SELLS = [
  { id: 'health_potion', price: 50 },
  { id: 'strong_health_potion', price: 100 },
  { id: 'great_health_potion', price: 190 },
  { id: 'mana_potion', price: 56 },
  { id: 'strong_mana_potion', price: 108 },
  { id: 'great_mana_potion', price: 144 },
  // ammunition and the quiver (Q1) [CANARY data/scripts/lib/shops.lua]
  { id: 'arrow', price: 3 },
  { id: 'bolt', price: 4 },
  { id: 'quiver', price: 400 },
  // throwing weapons break, so they are bought as supplies (Q2) [CANARY shops.lua]
  { id: 'spear', price: 5 },
  { id: 'assassin_star', price: 100 },
  { id: 'bounty_talisman', price: 5000 }, // [WIKI Bounty_Talisman npcprice 5000] (C7)
  // runes (G2): the price most NPCs ask [CANARY data-otservbr-global/npc/*.lua, via docs/ref/tibia_runes_canary.json]
  ...Object.values(RUNES).map((r) => ({ id: r.id, price: r.price })),
  // basic equipment only (Rats and Rotworms tiers); the rest comes from loot
  ...[...tierGear(0), ...tierGear(1)].filter((id) => id !== 'spear').map((id) => ({ id, price: ITEMS[id].value * GEAR_PRICE_FACTOR })),
];

export function shopPrice(id) {
  return SHOP_SELLS.find((x) => x.id === id)?.price ?? null;
}
