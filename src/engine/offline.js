// Offline progress (M20.2: its own module, so the online server can run it on
// its side). Time away from the game, simulated with the same rules (capped).
// Returns the new state and what changed.
// C3: `saves` = the server saves inside the time away, [{ atMs, day }] from the
// host (src/server/clock.js serverSavesBetween), so the boosted creature changes
// in the middle, as in the global. Saves after the simulated part still happen.
import * as B from '../data/balance.js';
import { step } from './engine.js';
import { serverSave } from './world.js';
import { staminaRegen } from './death.js';

// G3 stamina [PROPOSTA SYS-01.07 item 10]: away in a hunt, the simulated hunt
// spends it as hunting does (engine reward); away in the lobby, it comes back as a
// character logged out [CANARY regenerate_stamina.lua], for the whole time away.
export function offline(state, elapsedMs, saves = []) {
  const ms = Math.max(0, Math.min(elapsedMs, B.OFFLINE_MAX_MS));
  const before = state;
  let s = state;
  const staminaFrom = state.player.staminaMin;
  if (!state.huntId && staminaFrom != null) {
    s = structuredClone(state);
    s.player.staminaMin = staminaRegen(staminaFrom, Math.floor(Math.max(0, elapsedMs) / 60000));
  }
  let done = 0;
  for (const sv of [...saves].sort((a, b) => a.atMs - b.atMs)) {
    const until = Math.min(sv.atMs, ms);
    if (until > done) { s = step(s, until - done); done = until; }
    s = serverSave(s, sv.day);
  }
  if (ms > done) s = step(s, ms - done);
  const d = (k) => s.session[k] - before.session[k];
  return {
    state: s,
    summary: {
      elapsedMs, simulatedMs: ms, capped: elapsedMs > B.OFFLINE_MAX_MS,
      levelFrom: before.player.level, levelTo: s.player.level,
      xp: s.player.xp - before.player.xp, kills: d('kills'), deaths: d('deaths'), bosses: d('bosses'),
      gold: s.gold - before.gold, items: d('items'), potions: d('potions'),
      staminaFrom, staminaTo: s.player.staminaMin,
    },
  };
}
