// M23.1: the damage and healing formulas of the spells, read again from the
// Canary datapack (Hokz/canary main 666a60f6, data/scripts/spells/<src>).
// Each script's onGetFormulaValues (level/magic level or skill/attack) is run
// as JavaScript at a few points and fitted to the shape spells.js uses:
//   (lv*level + ml*maglevel + sk*skill + at*attack + ska*skill*attack + c)
// so the numbers come from the script, not typed by hand. Prints the spells
// whose formula changed, or writes them with --write. Spells whose script is
// not in the main branch keep their formula (listed as "sem script na main").
// Usage: node tools/import-canary-spell-formulas.mjs --canary ../canary [--rev 666a60f6] [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { SPELLS } from '../src/data/spells.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const canary = opt('--canary', '../canary');
const rev = opt('--rev', '666a60f6');

function script(src) {
  try { return execFileSync('git', ['-C', canary, 'show', `${rev}:data/scripts/spells/${src}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
}

// onGetFormulaValues (and the local helper functions it calls) as JS:
// (level, a, b) -> [min, max] with the sign of the script turned positive.
function luaFn(name, params, body) {
  const js = body
    .replace(/--[^\n]*/g, '')
    .replace(/\blocal\b/g, 'let')
    .replace(/player:getLevel\(\)/g, '__level')
    .replace(/\breturn\s+([^\n]+)/g, (m, e) => (/,/.test(e.replace(/\([^()]*\)/g, '')) ? `return [${e}]` : `return ${e}`))
    .replace(/math\.(floor|ceil|max|min|abs)/g, 'Math.$1');
  if (/player:|creature:|\bthen\b|\bend\b|\.\./.test(js)) return null; // anything else is not a plain formula
  return `function ${name}(${params}) {${js}\n}`;
}
function formulaOf(lua) {
  const fns = [...lua.matchAll(/^(?:local )?function (\w+)\(([^)]*)\)([\s\S]*?)\n(?:end)/gm)];
  const main = fns.find((m) => m[1] === 'onGetFormulaValues');
  if (!main) return null;
  const src = fns.filter((m) => m[1] === 'onGetFormulaValues' || lua.indexOf(`local function ${m[1]}`) >= 0 && new RegExp(`\\b${m[1]}\\(`).test(main[3]))
    .map((m) => luaFn(m[1], m[2], m[3]));
  if (src.some((x) => !x)) return null;
  // eslint-disable-next-line no-new-func
  const fn = new Function('__level', 'p', 'a', 'b', `${src.join('\n')}\nreturn onGetFormulaValues(null, a, b);`);
  const kind = /skill|attack/.test(main[2].split(',')[1] ?? '') ? 'skill' : 'magic';
  return { kind, run: (x) => fn(x.level, null, kind === 'skill' ? x.skill : x.level, kind === 'skill' ? x.attack : x.ml).map((v) => Math.abs(v)) };
}

// Linear fit at the basis points: exact for the shapes of the datapack.
function fit(f) {
  const at = (level, ml, skill, attack) => f.run({ level, ml, skill, attack });
  const z = at(0, 0, 0, 0);
  const d = (p) => p.map((v, i) => v - z[i]);
  const lv = d(at(1, 0, 0, 0)), ml = f.kind === 'magic' ? d(at(0, 1, 0, 0)) : [0, 0];
  const sk = f.kind === 'skill' ? d(at(0, 0, 1, 0)) : [0, 0], atk = f.kind === 'skill' ? d(at(0, 0, 0, 1)) : [0, 0];
  const ska = f.kind === 'skill' ? at(0, 0, 1, 1).map((v, i) => v - z[i] - sk[i] - atk[i]) : [0, 0];
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  const one = (i) => Object.fromEntries(Object.entries({ lv: lv[i], ml: ml[i], sk: sk[i], at: atk[i], ska: ska[i], c: z[i] }).map(([k, v]) => [k, r6(v)]).filter(([, v]) => v !== 0));
  // check the fit at a random point
  const x = { level: 137, ml: 61, skill: 93, attack: 47 };
  const got = f.run(x);
  const lin = [0, 1].map((i) => (lv[i] * x.level + ml[i] * x.ml + sk[i] * x.skill + atk[i] * x.attack + ska[i] * x.skill * x.attack + z[i]));
  if (got.some((v, i) => Math.abs(v - lin[i]) > 1e-6)) return null;
  return { min: one(0), max: one(1) };
}

const close = (a, b) => ['lv', 'ml', 'sk', 'at', 'ska', 'c'].every((k) => Math.abs((a[k] ?? 0) - (b[k] ?? 0)) < 1e-5);
const same = (a, b) => close(a.min, b.min) && close(a.max, b.max);
const norm = (f) => { const o = {}; for (const k of ['lv', 'ml', 'sk', 'at', 'ska', 'c']) { const v = Math.round((f[k] ?? 0) * (f.x ?? 1) * 1e6) / 1e6; if (v) o[k] = v; } return o; };

export function importFormulas() {
  const out = {};
  for (const [id, sp] of Object.entries(SPELLS)) {
    const lua = script(sp.src);
    if (!lua) { out[id] = { status: 'sem script na main' }; continue; }
    const f = formulaOf(lua);
    const got = f && fit(f);
    if (!got) { out[id] = { status: 'fórmula não lida' }; continue; }
    const now = { min: norm(sp.min), max: norm(sp.max) };
    out[id] = same(now, got) ? { status: 'igual' } : { status: 'mudou', from: now, to: got };
  }
  return out;
}

if (process.argv[1]?.endsWith('import-canary-spell-formulas.mjs')) {
  const res = importFormulas();
  for (const [id, r] of Object.entries(res)) if (r.status !== 'igual') console.log(`${id}: ${r.status}${r.to ? ` ${JSON.stringify(r.from)} -> ${JSON.stringify(r.to)}` : ''}`);
  console.log(`${Object.values(res).filter((r) => r.status === 'igual').length} iguais`);
  if (args.includes('--write')) {
    const file = new URL('../src/data/spells.js', import.meta.url);
    let t = readFileSync(file, 'utf8');
    const js = (o) => `{ ${Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
    for (const [id, r] of Object.entries(res)) {
      if (r.status !== 'mudou') continue;
      const re = new RegExp(`(\\n  ${id}: \\{[^\\n]*?)min: \\{[^}]*\\}, max: \\{[^}]*\\}`);
      if (!re.test(t)) throw new Error(`não achei ${id}`);
      t = t.replace(re, `$1min: ${js(r.to.min)}, max: ${js(r.to.max)}`);
    }
    writeFileSync(file, t);
    console.log('spells.js atualizado');
  }
}
