// Switches to lock, later, what is open on purpose today (user, 2026-12-10).
// One place, so locking is a one-line change.
import { defineTuningLeaves } from './tuning.js';

// Hosts where ?dev=1 turns the session into a Dev account (type 3). The public
// link (GitHub Pages) is in the list while the game is offline only, so the
// numbers can still be tuned on the phone. To lock: remove 'hokz.github.io'.
// Code only on purpose: if it were editable in the game, a Dev could unlock it.
export const DEV_FLAG_HOSTS = ['localhost', '127.0.0.1', 'hokz.github.io'];

// Lowest account type that may import a save (3 = Dev). 0 opens it to everyone.
// Code only, for the same reason.
export const IMPORT_SAVE_MIN_TYPE = 3;

// Automatic refill of hotbar potions and automatic sale of creature loot keep
// working during a hunt (1). With 0 they only happen back in the lobby.
// Also on Ferramentas de Dev > Política.
export let AUTO_REFILL_IN_HUNT = 1;
export let AUTO_SELL_IN_HUNT = 1;

defineTuningLeaves({
  id: 'politica',
  title: 'Política: o que pode acontecer durante a hunt',
  items: [
    { key: 'AUTO_REFILL_IN_HUNT', field: { label: 'Reabastecer sozinho (lista de Ajustes) durante a hunt (1 = sim, 0 = só no lobby)', unit: '', min: 0, max: 1, step: 1 }, get: () => AUTO_REFILL_IN_HUNT, set: (x) => { AUTO_REFILL_IN_HUNT = x; } },
    { key: 'AUTO_SELL_IN_HUNT', field: { label: 'Vender loot sozinho durante a hunt (1 = sim, 0 = só no lobby)', unit: '', min: 0, max: 1, step: 1 }, get: () => AUTO_SELL_IN_HUNT, set: (x) => { AUTO_SELL_IN_HUNT = x; } },
  ],
});
