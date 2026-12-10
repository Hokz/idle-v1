// Bestiary data (C2): which creatures of the game are in the Tibia global
// bestiary, their class, difficulty, occurrence, kills per stage and charm points.
//   docs/ref/tibia_creatures.json   TibiaWiki, the same bytes as the research
//                                   package's docs/ref/tibia/dados/tibia_creatures.json
//   docs/ref/tibia/dados/bestiary_dificuldades.json   kills per stage and charm points
// Writes src/data/bestiary.js (generated). The game's creature links to the wiki by
// its exact name; a creature without bestiarylevel (or a boss) stays out, with a warning.
//
// Very Rare creatures do not follow the table [WIKI Bestiary/Difficulties]. Their
// numbers come from the Canary script (monster.Bestiary FirstUnlock, SecondUnlock,
// toKill, CharmsPoints) when CANARY_DIR points to a Canary checkout; else the
// provisional 2/3/5 kills with the difficulty's charm points [INFERIDO] (BACKLOG).
// No creature of the game is Very Rare today.
//
// Usage: node tools/import-bestiary.mjs   (CANARY_DIR=/path/to/canary optional)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const OUT_FILE = join(root, 'src/data/bestiary.js');
const read = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'));
export const VERY_RARE_PROVISIONAL = [2, 3, 5]; // [INFERIDO] the wiki has no table for Very Rare (BACKLOG)

function canaryBestiary(src) {
  const dir = process.env.CANARY_DIR;
  const f = dir && src && join(dir, 'data-otservbr-global/monster', src);
  if (!f || !existsSync(f)) return null;
  const b = readFileSync(f, 'utf8').match(/monster\.Bestiary\s*=\s*\{([\s\S]*?)\}/)?.[1];
  const g = (k) => Number(b?.match(new RegExp(`${k}\\s*=\\s*(\\d+)`))?.[1]);
  const v = [g('FirstUnlock'), g('SecondUnlock'), g('toKill'), g('CharmsPoints')];
  return v.every(Number.isFinite) ? v : null;
}

// Returns { text, warnings }.
export async function buildBestiary() {
  const { MONSTERS } = await import('../src/data/monsters.js');
  const wiki = read('docs/ref/tibia_creatures.json').creatures;
  const table = Object.fromEntries(read('docs/ref/tibia/dados/bestiary_dificuldades.json').dificuldades.map((d) => [d.nome, d]));
  const byName = new Map(wiki.map((c) => [c.name, c]));
  const inGlobal = wiki.filter((c) => c.bestiarylevel && !c.isboss);
  const classes = {};
  for (const c of inGlobal) classes[c.bestiaryclass] = (classes[c.bestiaryclass] ?? 0) + 1;
  const entries = {};
  const warnings = [];
  for (const m of Object.values(MONSTERS)) {
    const c = byName.get(m.name);
    if (m.boss || !c?.bestiarylevel || c.isboss) { warnings.push(`${m.name}: fora do bestiary (sem bestiarylevel na wiki)`); continue; }
    const d = table[c.bestiarylevel];
    if (!d) throw new Error(`${m.name}: dificuldade desconhecida ${c.bestiarylevel}`);
    let stages = d.kills, charmPoints = d.charm_points, source = 'WIKI Bestiary/Difficulties';
    if (c.occurrence === 'Very Rare') {
      const v = canaryBestiary(m.src);
      if (v) { stages = v.slice(0, 3); charmPoints = v[3]; source = `CANARY ${m.src}`; }
      else { stages = VERY_RARE_PROVISIONAL; source = 'INFERIDO very rare provisório'; warnings.push(`${m.name}: very rare com contagem provisória`); }
    }
    entries[m.id] = { id: m.id, name: m.name, raceId: c.race_id, cls: c.bestiaryclass, difficulty: c.bestiarylevel, occurrence: c.occurrence, stages, charmPoints, source };
  }
  // C9: one Soul Core per species of the bestiary [WIKI Soul_Core]; its client id from
  // Canary's items.xml (docs/ref/canary_soul_cores.json), null when Canary has none.
  const coreIds = read('docs/ref/canary_soul_cores.json').soulCores;
  const cores = Object.values(entries).map((e) => ({ id: `soul_core_${e.id}`, name: `${e.name} Soul Core`, species: e.id, tibiaId: coreIds[`${e.name.toLowerCase()} soul core`] ?? null }));
  for (const c of cores) if (!c.tibiaId) warnings.push(`${c.name}: sem id no items.xml do Canary`);
  const global = { total: inGlobal.length, classes: Object.fromEntries(Object.entries(classes).sort(([a], [b]) => a.localeCompare(b))) };
  const text = `// GERADO por tools/import-bestiary.mjs — não editar
// Fonte: [WIKI Bestiary/Difficulties] docs/ref/tibia/dados/bestiary_dificuldades.json e
// docs/ref/tibia_creatures.json (bestiaryclass, bestiarylevel, occurrence, race_id).
export const BESTIARY = {
${Object.values(entries).map((e) => ` ${e.id}: ${JSON.stringify(e)},`).join('\n')}
};

// Soul Cores (C9) [WIKI Soul_Core]: one per species; tibiaId [CANARY data/items/items.xml]
export const SOUL_CORES = {
${cores.map((c) => ` ${c.species}: ${JSON.stringify(c)},`).join('\n')}
};

// Tibia global (15.40): creatures in the bestiary and how many per class [WIKI]
export const BESTIARY_GLOBAL = ${JSON.stringify(global)};
`;
  return { text, warnings };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { text, warnings } = await buildBestiary();
  for (const w of warnings) console.warn(`aviso: ${w}`);
  writeFileSync(OUT_FILE, text);
  console.log(`src/data/bestiary.js escrito`);
}
