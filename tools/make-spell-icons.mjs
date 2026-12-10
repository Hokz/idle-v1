// Writes the provisional spell icons (original SVG art from src/ui/spell-icons.js)
// as pack gi-spells and one catalog key spell.<id> per spell (D1). The player's
// PC swaps them for the client icons through local-sprites/ (docs/sprites-locais.md).
// Usage: node tools/make-spell-icons.mjs
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPELLS } from '../src/data/spells.js';
import { spellIconSvg } from '../src/ui/spell-icons.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/packs/gi-spells');
mkdirSync(dir, { recursive: true });
const sprites = {};
for (const id of Object.keys(SPELLS)) {
  writeFileSync(join(dir, `${id}.svg`), spellIconSvg(id));
  sprites[id] = { file: `${id}.svg`, width: 32, height: 32, frames: 1 };
}
const provenance = {
  origin: 'Original Global Idle spell icons drawn from code (src/ui/spell-icons.js, tools/make-spell-icons.mjs)',
  author: 'Global Idle project',
  license: 'project-owned',
  permission: 'free to use in the game and the editors',
};
writeFileSync(join(dir, 'pack.json'), JSON.stringify({ format: 'gi.pack', version: '1.0', id: 'gi-spells', tile: 32, fit: true, provenance, sprites }, null, 1) + '\n');

const file = join(root, 'assets/catalog/game-assets.json');
const doc = JSON.parse(readFileSync(file, 'utf8'));
doc.packs['gi-spells'] = { manifest: '../packs/gi-spells/pack.json', provenance };
for (const k of Object.keys(doc.assets)) if (k.startsWith('spell.')) delete doc.assets[k];
for (const [id, sp] of Object.entries(SPELLS)) {
  doc.assets[`spell.${id}`] = { kind: 'spell', name: sp.name, visual: { pack: 'gi-spells', sprite: id }, visualStatus: 'available' };
}
writeFileSync(file, JSON.stringify(doc, null, 1) + '\n');
console.log(`${Object.keys(SPELLS).length} spell icons -> assets/packs/gi-spells, keys spell.<id> in game-assets.json`);
