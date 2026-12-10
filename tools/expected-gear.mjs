// Equipment a character is expected to wear when it reaches a level: everything
// its vocation can wear that the hunts below its own hunt drop (at rats: nothing).
// Used by tools/simulate.mjs to check the balance goals with equipment.
import { setAutoEquip, equipProblem } from '../src/engine/engine.js';
import { addItem } from '../src/engine/items.js';
import { ITEMS } from '../src/data/items.js';
import { HUNTS } from '../src/data/hunts.js';

export function expectedGear(state) {
  const s = structuredClone(state);
  const own = HUNTS.findLast((h) => h.recommendedLevel <= s.player.level).tier;
  for (const it of Object.values(ITEMS)) {
    if (it.kind === 'equipment' && it.tier < own && !equipProblem(s, it.id)) addItem(s, it.id);
  }
  return setAutoEquip(s, true);
}
