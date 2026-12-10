// Plays every vocation in every hunt with the real engine and reports any number
// that should be whole but is not (fx amounts, log text, player/session values).
// Usage: node tools/scan-floats.mjs [--minutes 5] [--dt 1000]
import { listFromHotbar, defaultRefillList } from '../src/data/supplies.js';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { expectedGear } from './expected-gear.mjs';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? Number(args[i + 1]) : d; };
const MINUTES = opt('--minutes', 5), DT = opt('--dt', 1000);
const bad = new Map();
const note = (where, v) => { if (!bad.has(where)) bad.set(where, v); };
const isBroken = (n) => typeof n === 'number' && Number.isFinite(n) && !Number.isInteger(n);
const LONG = /\d\.\d{4,}/;
function walk(o, path, depth = 0) {
  if (depth > 4 || o == null) return;
  for (const [k, v] of Object.entries(o)) {
    if (/^(x|y|t|timeMs|.*Ms|.*At|.*ms|cd.*|.*Cooldown.*|progress|pct|.*Pct|.*Rate|mult|factor|.*Frac.*)$/.test(k)) continue;
    if (isBroken(v)) note(`${path}.${k}`, v);
    else if (typeof v === 'object') walk(v, `${path}.${k}`, depth + 1);
  }
}
let fxSeen = 0;
for (const h of HUNTS) for (const voc of Object.keys(VOCATIONS)) {
  let s = expectedGear(createCharacter({ name: 'scan', vocation: voc, seed: 7, level: h.recommendedLevel }));
  s.gold = 1e7;
  s.settings.refillList = listFromHotbar(s, 20).length ? listFromHotbar(s, 20) : defaultRefillList();
  s = selectHunt(s, h.id);
  let last = 0;
  for (let t = 0; t < MINUTES * 60000; t += DT) {
    s = step(s, DT);
    for (const f of s.fx) if (f.id > last) { fxSeen++; if (isBroken(f.amount)) note(`fx.${f.on} (${h.id}/${voc})`, f.amount); }
    last = s.fxSeq;
    for (const l of s.log) if (LONG.test(l.text)) note(`log (${h.id}/${voc})`, l.text);
    walk(s.player, 'player'); walk(s.session, 'session');
    for (const c of [s.monster, ...(s.creatures ?? [])]) if (c) for (const k of ['hp', 'maxHp']) if (isBroken(c[k])) note(`creature.${k} ${c.id}`, c[k]);
    if (isBroken(s.gold)) note('gold', s.gold);
    const v = view(s); // rates per hour and fractions are fine: the screen formats them
    for (const k of ['maxHp', 'maxMana']) if (isBroken(v[k])) note(`view.${k}`, v[k]);
  }
}
console.log(`fx vistos: ${fxSeen}`);
for (const [k, v] of bad) console.log(k, v);
if (!bad.size) console.log('nenhum número quebrado');
