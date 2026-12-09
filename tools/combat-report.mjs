// Combat report (M14): for each vocation in each hunt at the hunt's minimum level,
// with the expected gear and potions, XP/h, deaths/h and the average damage of a
// basic attack and of a spell. Usage: node tools/combat-report.mjs [--minutes 10]
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { expectedGear } from './expected-gear.mjs';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';

const args = process.argv.slice(2);
const i = args.indexOf('--minutes');
const MINUTES = i >= 0 ? Number(args[i + 1]) : 10;
const HOURS = MINUTES / 60;
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

const rows = [];
for (const h of HUNTS) {
  for (const v of Object.keys(VOCATIONS)) {
    let s = expectedGear(createCharacter({ name: 'sim', vocation: v, seed: 1, level: h.minLevel }));
    s.gold = 1e7;
    s = selectHunt(s, h.id, { ignoreLevel: true });
    let last = s.fxSeq, basic = [0, 0], spell = [0, 0], taken = [0, 0];
    for (let t = 0; t < MINUTES * 60000; t += 100) {
      s = step(s, 100);
      const fresh = s.fx.filter((f) => f.id > last);
      last = s.fxSeq;
      const isSpell = fresh.some((f) => f.on === 'spell');
      for (const f of fresh) {
        if (f.on === 'monster' || f.on === 'spellhit') { const a = isSpell ? spell : basic; a[0] += f.amount ?? 0; a[1]++; }
        if (f.on === 'player') { taken[0] += f.amount ?? 0; taken[1]++; }
      }
    }
    const avg = ([sum, n]) => (n ? (sum / n).toFixed(1) : '-');
    rows.push({
      hunt: `${h.name} (${h.minLevel})`, voc: VOCATIONS[v].name,
      'XP/h': fmt(s.session.xp / HOURS), 'mortes/h': (s.session.deaths / HOURS).toFixed(1),
      'dano/golpe': avg(basic), 'dano/magia': avg(spell), 'dano recebido/golpe': avg(taken),
    });
  }
}
console.log(`Primeiros ${MINUTES} min de cada hunt no level mínimo, equipamento esperado e poções, seed 1`);
console.table(rows);
