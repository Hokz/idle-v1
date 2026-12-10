// Compares the spells of the game (src/data/spells.js) with the TibiaWiki
// reference (docs/ref/tibia_spells_wiki.json, M21.5) and prints every difference.
// Also writes the damage vs. base power report (docs/ref/dano_vs_basepower.md)
// with --report. tests/spells-audit.test.js runs the same comparison.
//
// Usage: node tools/audit-spells.mjs [--report]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SPELLS } from '../src/data/spells.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const REF_FILE = join(root, 'docs/ref/tibia_spells_wiki.json');
export const loadRef = () => JSON.parse(readFileSync(REF_FILE, 'utf8'));

// Names are matched lower case, letters and digits only ("Apprentice's Strike" -> "apprenticesstrike").
export const norm = (name) => String(name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const groupId = (g) => (g ? norm(g) : null);
// The game has no Monk yet (BACKLOG): it is left out of the vocation lists.
const vocs = (list) => [...new Set((list ?? []).map((v) => v.toLowerCase()).filter((v) => v !== 'monk'))].sort().join(',');
const sec = (ms) => (ms === null || ms === undefined ? null : ms / 1000);

// The fields compared: [field, game value, wiki value]
export function fieldsOf(sp, ref) {
  return [
    ['level', sp.level, ref.level],
    ['mana', sp.mana, ref.mana],
    ['cooldown (s)', sec(sp.cooldownMs), ref.cooldownS],
    ['cooldown do grupo (s)', sec(sp.groupMs), ref.groupCooldownS],
    ['grupo primário', sp.group, groupId(ref.primaryGroup)],
    ['grupo secundário', sp.secondary ?? null, groupId(ref.secondaryGroup)],
    ['duração do secundário (s)', sp.secondary ? sec(sp.secondaryMs) : null, ref.secondaryGroup ? ref.secondaryCooldownS ?? null : null],
    ['palavras', sp.words, ref.words],
    ['premium', Boolean(sp.premium), Boolean(ref.premium)],
    ['vocações', vocs(sp.vocations), vocs(ref.vocations)],
    ['base power', sp.basePower ?? null, ref.basePower ?? null],
  ];
}

// Every difference: [{ id, name, field, game, wiki }]; a spell missing from the wiki is one difference too.
export function auditSpells(ref = loadRef()) {
  const byName = new Map(ref.spells.map((x) => [norm(x.name), x]));
  const out = [];
  for (const [id, sp] of Object.entries(SPELLS)) {
    const r = byName.get(norm(sp.name));
    if (!r) { out.push({ id, name: sp.name, field: 'existe no wiki', game: 'sim', wiki: 'não' }); continue; }
    for (const [field, game, wiki] of fieldsOf(sp, r)) if (JSON.stringify(game) !== JSON.stringify(wiki)) out.push({ id, name: sp.name, field, game, wiki });
  }
  return out;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const diffs = auditSpells();
  if (!diffs.length) console.log('Nenhuma diferença entre src/data/spells.js e o TibiaWiki.');
  else console.table(diffs.map((d) => ({ magia: d.name, campo: d.field, jogo: d.game, wiki: d.wiki })));
  if (process.argv.includes('--report')) {
    const { damageReport } = await import('./spell-damage-report.mjs');
    const text = damageReport();
    writeFileSync(join(root, 'docs/ref/dano_vs_basepower.md'), text);
    console.log('docs/ref/dano_vs_basepower.md escrito.');
  }
}
