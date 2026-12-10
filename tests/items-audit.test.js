// M22.3: every equipment item is a real Tibia item with Tibia's attributes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditItems, unexplained, loadRefs, tibiaOf, ALLOWED } from '../tools/audit-items.mjs';
import { ITEMS } from '../src/data/items.js';
import { ITEM_RENAMES } from '../src/data/item-renames.js';
import { migrate } from '../src/save/save.js';
import { createCharacter, STATE_VERSION } from '../src/engine/engine.js';

const refs = loadRefs();

test('every equipment item matches the wiki or items.xml (differences only in ALLOWED)', () => {
  const bad = unexplained(auditItems(refs));
  assert.deepEqual(bad, [], bad.map((d) => `${d.name} ${d.field}: jogo ${d.game}, Tibia ${d.tibia}`).join('\n'));
  for (const [k, why] of Object.entries(ALLOWED)) assert.ok(why.length > 10, `${k} needs a reason`);
});

test('every equipment name exists in Tibia', () => {
  for (const it of Object.values(ITEMS).filter((i) => i.kind === 'equipment' && i.slot !== 'extra')) assert.ok(tibiaOf(it.name, refs), it.name); // Bounty Talisman: 15.20, see Bounty_Talisman.txt
});

test('no invented bonus is left', () => {
  for (const it of Object.values(ITEMS)) {
    assert.equal(it.bonus, undefined, it.id);
    for (const k of Object.keys(it.skills ?? {})) assert.ok(['sword', 'axe', 'club', 'fist', 'distance', 'shielding', 'magic'].includes(k), `${it.id}: ${k}`);
  }
});

test('the old ids are gone and each points to an item that exists', () => {
  for (const [from, to] of Object.entries(ITEM_RENAMES)) {
    assert.equal(ITEMS[from], undefined, from);
    assert.ok(ITEMS[to], `${from} -> ${to}`);
    assert.equal(ITEMS[to].kind, ['worm', 'green_dragon_scale'].includes(to) ? 'loot' : 'equipment', to);
  }
});

test('save v21 with old ids migrates: bag, tiers, equipment, loot, hotkeys and refill list', () => {
  const s = createCharacter({ name: 'T', vocation: 'knight', level: 130, seed: 1 });
  s.version = 21;
  s.inventory = [{ id: 'dark_blade', count: 1, tier: 3 }, { id: 'worm_bait', count: 7, tier: 0 }, { id: 'health_potion', count: 5, tier: 0 }];
  s.equipment.head = 'knight_helmet';
  s.equipmentTier.head = 2;
  s.equipment.ring = 'copper_ring';
  s.session.loot = [{ id: 'dragon_scale', count: 2, value: 240, t: 0 }];
  s.hotbar.slots[3] = { kind: 'item', id: 'dragon_scale' };
  s.settings.refillList = [{ id: 'health_potion', qty: 20 }];
  const m = migrate(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.inventory.map((e) => [e.id, e.count, e.tier]), [['umbral_blade', 1, 3], ['worm', 7, 0], ['health_potion', 5, 0]]);
  assert.deepEqual([m.equipment.head, m.equipmentTier.head, m.equipment.ring], ['royal_helmet', 2, 'sword_ring']);
  assert.equal(m.session.loot[0].id, 'green_dragon_scale');
  assert.equal(m.hotbar.slots[3].id, 'green_dragon_scale');
  assert.deepEqual(m.settings.refillList, [{ id: 'health_potion', qty: 20 }]);
  const all = JSON.stringify(m);
  for (const old of Object.keys(ITEM_RENAMES)) assert.ok(!all.includes(`"${old}"`), old);
});
