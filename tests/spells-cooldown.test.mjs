// M21.5: Front Sweep area, the facing of 'direction' spells and the Tibia
// cooldown model (individual + primary group + secondary group, Momentum, potions).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS, AREAS, PRIMARY_GROUPS, SECONDARY_GROUPS, GROUP_NAMES } from '../src/data/spells.js';
import * as Sp from '../src/engine/spells.js';
import * as B from '../src/data/balance.js';
import { createCharacter, setHotkey, useHotkey, step } from '../src/engine/engine.js';
import { countOf } from '../src/engine/items.js';
import { HOTBAR_SIZE } from '../src/data/hotbar.js';

const char = (vocation, level = 100) => createCharacter({ name: 'T', vocation, level, seed: 3 });
const cells = (name, facing) => Sp.areaOffsets(name, facing).filter((o) => !o.centre).map((o) => `${o.dx},${o.dy}`).sort();

test('FRONT3: the 3 SQM in front for each facing; WAVE6 is gone', () => {
  assert.deepEqual(AREAS.FRONT3, ['111', '030']);
  assert.equal(AREAS.WAVE6, undefined);
  assert.equal(SPELLS.front_sweep.area, 'FRONT3');
  assert.equal(SPELLS.lesser_front_sweep.area, 'FRONT3');
  assert.deepEqual(cells('FRONT3', 'north'), ['-1,-1', '0,-1', '1,-1'].sort());
  assert.deepEqual(cells('FRONT3', 'east'), ['1,-1', '1,0', '1,1'].sort());
  assert.deepEqual(cells('FRONT3', 'south'), ['-1,1', '0,1', '1,1'].sort());
  assert.deepEqual(cells('FRONT3', 'west'), ['-1,-1', '-1,0', '-1,1'].sort());
});

test("rule for every 'direction' spell: looking north, every cell hit is in front (dy < 0)", () => {
  const dir = Object.values(SPELLS).filter((sp) => sp.target === 'direction');
  assert.ok(dir.length >= 10);
  for (const sp of dir) for (const o of Sp.areaOffsets(sp.area, 'north')) if (!o.centre) assert.ok(o.dy < 0, `${sp.name} hits ${o.dx},${o.dy}`);
});

test('direction spells turn to the side with the most damage; a tie points at the target', () => {
  const s = char('knight', 80);
  s.pos = { x: 10, y: 5 };
  s.facing = 'east';
  const at = (x, y, hp = 1e6) => ({ x, y, hp, id: 'rat' });
  // the target to the north, two more to the south: south wins
  let a = Sp.aim(s, SPELLS.front_sweep, [at(10, 4), at(9, 6), at(11, 6)]);
  assert.equal(a.facing, 'south');
  assert.equal(a.hits.length, 2);
  // one to the north (the target) and one to the west: tie -> north (towards the target)
  a = Sp.aim(s, SPELLS.front_sweep, [at(10, 4), at(9, 5)]);
  assert.equal(a.facing, 'north');
  // pickAttack returns the facing too
  s.player.mana = 10000;
  const p = Sp.pickAttack(s, [at(10, 6)]);
  assert.ok(p);
  if (SPELLS[p.spell.id].target === 'direction') assert.equal(p.facing, 'south');
});

test('groups: 3 primary + 8 secondary, every spell has its own times', () => {
  assert.deepEqual(PRIMARY_GROUPS, ['attack', 'healing', 'support']);
  assert.deepEqual(SECONDARY_GROUPS, ['special', 'crippling', 'focus', 'ultimatestrikes', 'greatbeams', 'burstsofnature', 'virtue', 'stance']);
  for (const g of [...PRIMARY_GROUPS, ...SECONDARY_GROUPS]) assert.ok(GROUP_NAMES[g], g);
  for (const sp of Object.values(SPELLS)) {
    assert.ok(PRIMARY_GROUPS.includes(sp.group), sp.id);
    assert.ok(Number.isFinite(sp.cooldownMs) && sp.cooldownMs >= 0, `${sp.id} cooldownMs`);
    assert.ok(Number.isFinite(sp.groupMs) && sp.groupMs > 0, `${sp.id} groupMs`);
    if (sp.secondary) { assert.ok(SECONDARY_GROUPS.includes(sp.secondary), sp.id); assert.ok(sp.secondaryMs > 0, sp.id); }
  }
});

test('Strong Ice Strike: 8 s own + 8 s Special + 2 s Attack (wiki example)', () => {
  const s = char('druid', 100);
  s.timeMs = 10000;
  Sp.startCooldowns(s, SPELLS.strong_ice_strike);
  const ready = (id) => Sp.readyAt(s, SPELLS[id]) <= s.timeMs;
  s.timeMs += 1999;
  assert.ok(!ready('ice_strike'), 'attack group blocked for 2 s');
  s.timeMs += 1;
  assert.ok(ready('ice_strike'), 'after 2 s a common attack can go');
  assert.ok(!ready('strong_terra_strike'), 'Strong Terra Strike (Special) waits');
  s.timeMs = 10000 + 7999;
  assert.ok(!ready('strong_terra_strike'));
  s.timeMs = 18000;
  assert.ok(ready('strong_terra_strike'), 'after 8 s');
  assert.ok(ready('strong_ice_strike'));
});

test("knight's heal blocks Healing for 2 s and not Attack", () => {
  const s = char('knight', 100);
  s.timeMs = 5000;
  Sp.startCooldowns(s, SPELLS.wound_cleansing);
  assert.equal(SPELLS.wound_cleansing.groupMs, 2000);
  s.timeMs += 1;
  assert.ok(Sp.readyAt(s, SPELLS.bruise_bane) > s.timeMs, 'healing blocked');
  assert.ok(Sp.readyAt(s, SPELLS.brutal_strike) <= s.timeMs, 'attack free');
  s.timeMs = 7000;
  assert.ok(Sp.readyAt(s, SPELLS.bruise_bane) <= s.timeMs);
});

function barWith(s, entries) {
  for (let i = 0; i < HOTBAR_SIZE; i++) s = setHotkey(s, i, null);
  entries.forEach((e, i) => { s = setHotkey(s, i, e); });
  return s;
}

test('a potion and a healing spell in the same tick; potions 1 s apart', () => {
  assert.equal(B.POTION_COOLDOWN_MS, 1000);
  let s = char('knight', 100);
  s = barWith(s, [{ kind: 'spell', id: 'wound_cleansing' }, { kind: 'item', id: 'health_potion' }]);
  s.inventory.push({ id: 'health_potion', count: 5 });
  s.player.hp = 100;
  s.player.mana = 1000;
  const t = s.timeMs;
  s = useHotkey(s, 0);
  s = useHotkey(s, 1);
  assert.equal(s.timeMs, t, 'same tick');
  assert.equal(countOf(s, 'health_potion'), 4, 'the potion went');
  assert.ok(s.spells.cd.wound_cleansing > t, 'the spell went');
  s.player.hp = 100;
  s = useHotkey(s, 1);
  assert.equal(countOf(s, 'health_potion'), 4, 'second potion waits');
  s = step(s, 900);
  s = useHotkey(s, 1);
  assert.equal(countOf(s, 'health_potion'), 4, 'still waiting at 0.9 s');
  s = step(s, 100);
  s = useHotkey(s, 1);
  assert.equal(countOf(s, 'health_potion'), 3, 'after 1 s');
});

test('Momentum takes 2 s off the individual and the secondary cooldowns, never the primary', () => {
  const s = char('druid', 100);
  s.timeMs = 1000;
  Sp.startCooldowns(s, SPELLS.strong_ice_strike);
  const before = structuredClone(s.spells);
  assert.equal(Sp.momentum(s, 2000), true);
  assert.equal(s.spells.cd.strong_ice_strike, before.cd.strong_ice_strike - 2000);
  assert.equal(s.spells.groups.special, before.groups.special - 2000);
  assert.equal(s.spells.groups.attack, before.groups.attack, 'primary untouched');
});

test('runes later: a cooldownMs of 0 only blocks the group', () => {
  const s = char('sorcerer', 100);
  s.timeMs = 1000;
  const rune = { id: 'test_rune', group: 'attack', cooldownMs: 0, groupMs: 2000 };
  Sp.startCooldowns(s, rune);
  assert.equal(s.spells.cd.test_rune, undefined);
  assert.equal(s.spells.groups.attack, 3000);
});

test('the cooldown bar: primary groups always, a secondary one while blocked, with the time left', () => {
  const s = char('druid', 100);
  s.timeMs = 1000;
  Sp.startCooldowns(s, SPELLS.strong_ice_strike);
  s.timeMs = 2000;
  const g = Sp.groupCooldowns(s);
  assert.deepEqual(g.map((x) => x.group), ['attack', 'healing', 'support', 'special']);
  assert.deepEqual(g.find((x) => x.group === 'attack'), { group: 'attack', leftMs: 1000, totalMs: 2000, primary: true });
  assert.deepEqual(g.find((x) => x.group === 'special'), { group: 'special', leftMs: 7000, totalMs: 8000, primary: false });
});
