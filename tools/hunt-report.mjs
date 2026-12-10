// Hunt report (M19): a character of each vocation at the hunt's minimum level
// (and a few levels above) hunts there alone for a while, with the equipment
// the hunts below drop. Prints XP/h, kills/h and deaths per hour, to tune the
// balance factors of a hunt's creatures (monsters.js BALANCE).
// Usage: node tools/hunt-report.mjs [--min 30] [--hunts snakes,wolves] [--plus 0,3]
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';
import { expectedGear } from './expected-gear.mjs';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const MIN = Number(arg('--min', 30));
const ids = arg('--hunts', null)?.split(',') ?? HUNTS.filter((h) => h.recommendedLevel < 15).map((h) => h.id);
const plus = arg('--plus', '0,3').split(',').map(Number);
const rows = [];
for (const id of ids) {
  const h = HUNTS.find((x) => x.id === id);
  for (const d of plus) {
    const row = { hunt: id, level: h.recommendedLevel + d };
    for (const v of Object.keys(VOCATIONS)) {
      let s = expectedGear(createCharacter({ name: 'sim', vocation: v, seed: 7, level: h.recommendedLevel + d }));
      s = step(selectHunt(s, id), MIN * 60000);
      const per = 60 / MIN;
      row[v.slice(0, 3)] = `${Math.round(s.session.xp * per / 1000 * 10) / 10}k xp/h ${Math.round(s.session.kills * per)}k/h ${Math.round(s.session.deaths * per)}m/h`;
    }
    rows.push(row);
  }
}
console.table(rows);
