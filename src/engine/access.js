// can(account, capability): the only permission check of the game (M20.2).
// Used by the engine before every command and by the interface to decide what
// to show. The table is data: src/data/capabilities.js.
import { CAPABILITIES } from '../data/capabilities.js';

export function accountType(account) {
  const t = Number(account?.accountType);
  return Number.isInteger(t) && t >= 0 && t <= 3 ? t : 0;
}

export function can(account, capability) {
  const min = CAPABILITIES[capability];
  if (min === undefined) return false; // unknown capability: nobody
  return accountType(account) >= min;
}

// Every capability the account has, for the interface.
export function capabilitiesOf(account) {
  return Object.keys(CAPABILITIES).filter((c) => can(account, c));
}
