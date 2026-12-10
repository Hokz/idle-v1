// Per hunt and vocation, at the hunt's recommended level, with the expected gear
// and potions: XP/h, gold/h, items/h and how many of the dropped items are
// equipment that vocation can wear (M22.4). Usage: node tools/sim-hunts.mjs [--minutes 20] [--md]
import { listFromHotbar, defaultRefillList } from '../src/data/supplies.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { expectedGear } from './expected-gear.mjs';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';
import { ITEMS } from '../src/data/items.js';

const args = process.argv.slice(2);
const MINUTES = Number(args[args.indexOf('--minutes') + 1]) || 20;
const HOURS = MINUTES / 60;
const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

export function runHunt(voc, hunt, seed = 1) {
  const s0 = expectedGear(createCharacter({ name: 'sim', vocation: voc, seed, level: hunt.recommendedLevel }));
  s0.gold = 1e7;
  s0.settings.refillList = listFromHotbar(s0, 20).length ? listFromHotbar(s0, 20) : defaultRefillList();
  const s = step(selectHunt(s0, hunt.id), MINUTES * 60000);
  const loot = s.session.loot ?? [];
  const count = (f) => loot.filter((e) => f(ITEMS[e.id])).reduce((a, e) => a + e.count, 0);
  const wearable = (it) => it?.kind === 'equipment' && (!it.vocations || it.vocations.includes(voc));
  return {
    hunt: `${hunt.name} (${hunt.recommendedLevel})`, voc: VOCATIONS[voc].name,
    'XP/h': fmt(s.session.xp / HOURS), 'gold/h': fmt(s.session.gold / HOURS), 'itens/h': fmt(count((it) => it && it.kind !== 'coin') / HOURS),
    'equip. da vocação/h': fmt(count(wearable) / HOURS), 'dano recebido/h': fmt((s.session.damageTaken ?? 0) / HOURS), 'mortes/h': (s.session.deaths / HOURS).toFixed(1),
  };
}

if (process.argv[1]?.endsWith('sim-hunts.mjs')) {
  const rows = [];
  for (const h of HUNTS) for (const v of Object.keys(VOCATIONS)) rows.push(runHunt(v, h));
  if (args.includes('--md')) {
    const keys = Object.keys(rows[0]);
    console.log(`| ${keys.join(' | ')} |\n|${keys.map(() => '---').join('|')}|\n${rows.map((r) => `| ${keys.map((k) => r[k]).join(' | ')} |`).join('\n')}`);
  } else console.table(rows);
}
