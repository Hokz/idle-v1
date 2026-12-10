import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { SPELLS } from '../src/data/spells.js';
import { resolve, applyLocalPack } from '../src/assets/catalog.mjs';
import { spellIconUrl, useSpellCatalog } from '../src/ui/spell-icons.js';
import { loadCatalog } from './helpers.mjs';

test('D1: every spell has a catalog key spell.<id> with the original SVG as provisional art', async () => {
  const cat = await loadCatalog();
  for (const [id, sp] of Object.entries(SPELLS)) {
    const r = resolve(cat, `spell.${id}`);
    assert.equal(r.status, 'ok', id);
    assert.equal(r.visual.pack, 'gi-spells', id);
    assert.equal(r.entry.name, sp.name, id);
  }
  const files = readdirSync(new URL('../assets/packs/gi-spells/', import.meta.url));
  assert.ok(files.every((f) => f.endsWith('.svg') || f === 'pack.json'), 'only original SVGs in the repo pack');
});

test('D1: spellIconUrl gives the local client icon when the pack has it, the SVG when not', async () => {
  const cat = await loadCatalog();
  const id = Object.keys(SPELLS)[0];
  useSpellCatalog(cat);
  assert.match(spellIconUrl(id), /^data:image\/svg\+xml/);
  const local = { tile: 32, fit: true, sprites: { [`spell_${id}`]: { file: `spell_${id}.png`, width: 32, height: 32, frames: 1 } }, assets: { [`spell.${id}`]: `spell_${id}` } };
  useSpellCatalog(applyLocalPack(cat, local, new URL('http://x/local-sprites/pack.json')));
  assert.equal(spellIconUrl(id), `http://x/local-sprites/spell_${id}.png`);
  assert.match(spellIconUrl(Object.keys(SPELLS)[1]), /^data:image\/svg\+xml/, 'a spell without local art keeps the SVG');
  useSpellCatalog(null);
  assert.match(spellIconUrl(id), /^data:image\/svg\+xml/);
});
