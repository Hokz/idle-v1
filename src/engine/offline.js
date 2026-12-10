// Offline progress (M20.2: its own module, so the online server can run it on
// its side). Time away from the game, simulated with the same rules (capped).
// Returns the new state and what changed.
import * as B from '../data/balance.js';
import { step } from './engine.js';

export function offline(state, elapsedMs) {
  const ms = Math.max(0, Math.min(elapsedMs, B.OFFLINE_MAX_MS));
  const before = state;
  const s = step(state, ms);
  const d = (k) => s.session[k] - before.session[k];
  return {
    state: s,
    summary: {
      elapsedMs, simulatedMs: ms, capped: elapsedMs > B.OFFLINE_MAX_MS,
      levelFrom: before.player.level, levelTo: s.player.level,
      xp: s.player.xp - before.player.xp, kills: d('kills'), deaths: d('deaths'), bosses: d('bosses'),
      gold: s.gold - before.gold, items: d('items'), potions: d('potions'),
    },
  };
}

