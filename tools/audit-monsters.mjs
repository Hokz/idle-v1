// Compares every creature of the game (src/data/monsters.js) with the TibiaWiki
// (docs/ref/tibia_creatures.json, M22.4): hp, xp, armor, mitigation, speed,
// elements, melee and loot. tests/monsters-audit.test.js runs the same check.
//
// Usage: node tools/audit-monsters.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MONSTERS, WIKI_NAME } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REF_FILE = join(root, 'docs/ref/tibia_creatures.json');
export const loadRef = () => Object.fromEntries(JSON.parse(readFileSync(REF_FILE, 'utf8')).creatures.map((c) => [c.name, c]));

// Differences accepted on purpose: `${id}.${field}` -> reason.
export const ALLOWED = {
  'wolf.loot Meat (Anniversary Calendar Bonus)': 'drop de evento anual, não é o loot normal da criatura',
  'tarantula.loot Gold Coins (Anniversary Calendar Bonus)': 'drop de evento anual, não é o loot normal da criatura',
  'tarantula.loot Tarantula Egg (Anniversary Calendar Bonus)': 'drop de evento anual, não é o loot normal da criatura',
};

const ELEMENTS = ['physical', 'earth', 'fire', 'energy', 'ice', 'holy', 'death', 'lifedrain', 'drown'];
const RARITY = { always: 1, common: 0.6, uncommon: 0.15, 'semi-rare': 0.03, rare: 0.0075, 'very rare': 0.0025 };
const range = (t) => { const m = String(t ?? '').match(/(\d+)\s*-\s*(\d+)/); if (m) return [+m[1], +m[2]]; const n = +(String(t ?? '').match(/\d+/)?.[0] ?? 0); return n ? [n, n] : [1, 1]; };
const close = (a, b) => Math.abs(a - b) < 1e-6;

export function auditMonsters(ref = loadRef()) {
  const out = [];
  const diff = (m, field, game, tibia) => out.push({ id: m.id, name: m.name, field, game, tibia });
  for (const m of Object.values(MONSTERS)) {
    const c = ref[WIKI_NAME[m.id] ?? m.name];
    if (!c) { diff(m, 'nome', m.name, '(não existe no arquivo)'); continue; }
    for (const [f, g, t] of [['hp', m.hp, c.hp], ['xp', m.xp, c.exp], ['armor', m.armor, c.armor], ['mitigation', m.mitigation, c.mitigation], ['speed', m.speed, c.speed]]) if (g !== t) diff(m, f, g, t);
    for (const e of ELEMENTS) { const want = 100 - (c.mods?.[e] ?? 100); if ((m.elements?.[e] ?? 0) !== want) diff(m, `elements.${e}`, m.elements?.[e], want); }
    const mel = (c.abilities ?? []).find((a) => a.type === 'Melee');
    const [lo, hi] = mel ? range(mel.damage) : [0, 0];
    if (m.minHit !== lo || m.maxHit !== hi) diff(m, 'melee', `${m.minHit}-${m.maxHit}`, `${lo}-${hi}`);
    // loot: every wiki entry once, with its chance and amount; nothing else
    const stats = c.loot_stats?.items?.length ? c.loot_stats.items : null;
    const want = (stats ?? c.loot_table ?? []).map((x) => ({ name: x.item, chance: stats ? x.chance_pct / 100 : RARITY[(x.rarity || 'common').toLowerCase()] ?? 0.6, amount: range(x.amount) }));
    const have = [...(m.loot ?? [])];
    for (const w of want) {
      const i = have.findIndex((l) => ITEMS[l.id]?.name.toLowerCase() === w.name.toLowerCase());
      if (i < 0) { diff(m, `loot ${w.name}`, '(falta)', w.chance); continue; }
      const l = have.splice(i, 1)[0];
      const [a, b] = w.amount;
      const min = stats ? a : Math.max(1, a);
      if (!close(l.chance, Number(w.chance.toPrecision(6))) || l.min !== min || l.max !== b) diff(m, `loot ${w.name}`, `${l.chance} ${l.min}-${l.max}`, `${w.chance} ${min}-${b}`);
    }
    for (const l of have) diff(m, `loot ${ITEMS[l.id]?.name ?? l.id}`, l.chance, '(não está no wiki)');
  }
  return out;
}

export const unexplained = (diffs) => diffs.filter((d) => !ALLOWED[`${d.id}.${d.field}`]);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const diffs = auditMonsters();
  if (!diffs.length) console.log('Nenhuma diferença: todas as criaturas batem com o TibiaWiki.');
  else console.table(diffs.map((d) => ({ ...d, aceito: ALLOWED[`${d.id}.${d.field}`] ?? '' })));
  process.exitCode = unexplained(diffs).length ? 1 : 0;
}
