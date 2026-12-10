import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve, resolveOutfit, outfitSpriteName } from '../src/assets/catalog.mjs';
import { missilePattern, missileMs } from '../src/ui/map-view.js';
import { SPELLS, SPELL_FX } from '../src/data/spells.js';
import { WEAPONS, missileOf } from '../src/data/weapons.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { loadCatalog } from './helpers.mjs';

test('E4: every spell effect and missile names a catalog key', async () => {
  const cat = await loadCatalog();
  for (const [id, fx] of Object.entries(SPELL_FX)) {
    assert.ok(SPELLS[id], `${id}: not a spell`);
    if (fx.effect) assert.notEqual(resolve(cat, `effect.${fx.effect}`).status, 'unknown-key', `${id}: effect.${fx.effect}`);
    if (fx.missile) assert.notEqual(resolve(cat, `missile.${fx.missile}`).status, 'unknown-key', `${id}: missile.${fx.missile}`);
  }
});

test('E4: distance weapons shoot their missile, a bow its ammunition, melee nothing', async () => {
  const cat = await loadCatalog();
  for (const id of Object.keys(WEAPONS)) {
    const m = missileOf(id);
    if (WEAPONS[id].type === 'melee') assert.equal(m, null, id);
    else if (m) assert.notEqual(resolve(cat, `missile.${m}`).status, 'unknown-key', `${id}: missile.${m}`);
  }
  assert.equal(missileOf('spear'), 'spear');
  assert.equal(missileOf(undefined), null);
});

test('E4: a missile picks its direction picture (3x3, client order) and flies longer when farther', () => {
  assert.equal(missilePattern(0, -1), 1); // north
  assert.equal(missilePattern(1, 0), 5); // east
  assert.equal(missilePattern(-3, 2), 6); // south-west
  assert.equal(missilePattern(0, 0), 4);
  assert.ok(missileMs({ x: 0, y: 0 }, { x: 4, y: 0 }) > missileMs({ x: 0, y: 0 }, { x: 1, y: 0 }));
});

test('E4: an outfit colour combination is drawn from the local pack when built, else the vocation sprite', async () => {
  const cat = await loadCatalog();
  for (const v of Object.values(VOCATIONS)) {
    const o = v.outfit;
    const plain = resolveOutfit(cat, o);
    assert.deepEqual(plain, resolve(cat, `outfit.${o.id}`), `${o.id}: fallback is the old sprite`);
    if (plain.status !== 'ok') continue;
    const man = cat.packManifests[plain.visual.pack];
    const name = outfitSpriteName(o);
    man.sprites[name] = { ...plain.sprite, file: 'colored.png' };
    const r = resolveOutfit(cat, o);
    assert.equal(r.visual.sprite, name);
    assert.equal(r.sprite.file, 'colored.png');
    delete man.sprites[name];
  }
});
