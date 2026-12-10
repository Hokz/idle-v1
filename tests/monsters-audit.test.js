// M22.4: creatures and loot equal to Tibia global (TibiaWiki).
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditMonsters, unexplained, ALLOWED } from '../tools/audit-monsters.mjs';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { migrate } from '../src/save/save.js';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';

test('every creature matches docs/ref/tibia_creatures.json (differences only in ALLOWED)', () => {
  const bad = unexplained(auditMonsters());
  assert.deepEqual(bad, [], bad.map((d) => `${d.name} ${d.field}: jogo ${d.game}, wiki ${d.tibia}`).join('\n'));
  for (const why of Object.values(ALLOWED)) assert.ok(why.length > 10);
});

test('mitigation keeps the unit of the field (% of the wiki), two examples', () => {
  assert.equal(MONSTERS.rotworm.mitigation, 0.44); // TibiaWiki Rotworm: Mitigation 0.44%
  assert.equal(MONSTERS.dragon.mitigation, 1.56); // TibiaWiki Dragon: Mitigation 1.56%
});

test('elements are 100 - the damage taken; abilities and max damage are kept', () => {
  assert.deepEqual([MONSTERS.dragon.elements.fire, MONSTERS.dragon.elements.ice, MONSTERS.dragon.elements.earth, MONSTERS.dragon.elements.physical], [100, -10, 80, 0]);
  assert.equal(MONSTERS.demon.elements.lifedrain, 100);
  assert.ok(MONSTERS.dragon.abilities.some((a) => a.name === 'Fire Wave'));
  assert.equal(MONSTERS.dragon.maxDamage, 430);
});

test('no generic gear loot is left; every loot item exists; no invented price', () => {
  for (const m of Object.values(MONSTERS)) {
    for (const l of m.loot) {
      const it = ITEMS[l.id];
      assert.ok(it, `${m.id}: ${l.id}`);
      assert.ok(!it.valuePending, `${it.name} still without price`);
    }
  }
  assert.ok(ITEMS.dragon_scale_mail?.kind === 'equipment', 'real equipment of the loot exists');
  assert.equal(ITEMS.dragon_scale_mail.value, 40000, 'price from precos_loot.json');
  assert.equal(ITEMS.lump_of_dirt.kind, 'loot');
});

test('Fire Imp is the Diabolic Imp; an old save in Demons migrates', () => {
  assert.equal(MONSTERS.diabolic_imp.name, 'Diabolic Imp');
  assert.equal(MONSTERS.fire_imp, undefined);
  let s = step(selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 130, seed: 1 }), 'demons'), 20_000);
  s = JSON.parse(JSON.stringify(s));
  s.version = 22;
  for (const c of s.creatures) c.id = c.id === 'diabolic_imp' ? 'fire_imp' : c.id;
  s.creatures.push({ ...s.creatures[0], id: 'fire_imp' });
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.ok(m.creatures.every((c) => c.id !== 'fire_imp'));
});
