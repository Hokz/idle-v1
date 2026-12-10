// Progress report (M16): a new character (level 1, the starting kit) hunts on
// its own for some hours, always in the highest hunt its level opens; the gear
// it loots is equipped automatically and it buys potions with its own gold.
// Prints level, deaths and skills over time. Usage: node tools/progress-report.mjs [--hours 4] [--voc knight]
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';

const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const HOURS = Number(arg('--hours', 4));
const vocs = arg('--voc', null) ? [arg('--voc')] : Object.keys(VOCATIONS);
const MARKS = [0.25, 0.5, 1, 2, 4, 8, 12, 24].filter((h) => h <= HOURS);
const STEP = 250;

const best = (lvl) => HUNTS.filter((h) => h.recommendedLevel <= lvl).at(-1).id;
const rows = [];
for (const v of vocs) {
  let s = createCharacter({ name: 'sim', vocation: v, seed: 1 });
  s = selectHunt(s, best(1));
  let deaths = 0, mark = 0;
  for (let t = 0; t <= HOURS * 3600000; t += STEP) {
    if (s.huntId !== best(s.player.level) && s.phase !== 'dead') { deaths += s.session.deaths; s = selectHunt(s, best(s.player.level)); }
    if (t >= MARKS[mark] * 3600000) {
      const sk = s.player.skills;
      const main = v === 'knight' ? Math.max(sk.sword.value, sk.axe.value, sk.club.value) : v === 'paladin' ? sk.distance.value : sk.magic.value;
      rows.push({ voc: VOCATIONS[v].name, horas: MARKS[mark], level: s.player.level, hunt: s.huntId, mortes: deaths + s.session.deaths, skill: main, shielding: sk.shielding.value, gold: s.gold });
      mark++;
      if (mark >= MARKS.length) break;
    }
    s = step(s, STEP);
  }
}
console.table(rows);
