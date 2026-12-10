// Server save (C3) [WIKI Server_Save]: the daily routine of the world. The host
// gives the day (src/server/clock.js worldDay); the engine never reads a clock.
// Every daily rule goes here (boosted creature, area of the Echo Raid (F1); prey reroll, weekly tasks later).
import { boostedFor } from './boosted.js';
import { onServerSave as tasksSave } from './tasks.js';
import * as Echo from './echo.js';

export const newWorld = () => ({ day: null, boosted: null });

// Returns the new state; the same day changes nothing (idempotent).
export function serverSave(state, day) {
  if (state.world?.day === day) return state;
  const s = structuredClone(state);
  s.world = { ...(s.world ?? newWorld()), day, boosted: boostedFor(day) };
  tasksSave(s, day); // C7: weekly tasks turn on Monday
  Echo.onServerSave(s, day);
  return s;
}
