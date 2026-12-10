// M12: spells by vocation, cooldowns per spell and per group, automatic use,
// Momentum on the cooldowns and the save migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPELLS, AREAS, spellsOf, PRIMARY_GROUPS } from '../src/data/spells.js';
import * as Sp from '../src/engine/spells.js';
import { createCharacter, selectHunt, step, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';
import { applyTuning, tuningGroups } from '../src/data/tuning.js';

const char = (vocation, level = 100, seed = 3) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed });
  s.settings.autoEquip = false;
  return s;
};

test('every spell has its vocations, numbers and the Canary script it came from', () => {
  const count = { knight: 11, paladin: 12, sorcerer: 26, druid: 23 };
  for (const [voc, n] of Object.entries(count)) assert.equal(spellsOf(voc).length, n, voc);
  for (const sp of Object.values(SPELLS)) {
    assert.ok(['attack', 'healing'].includes(sp.group), sp.id);
    for (const k of ['level', 'mana', 'cooldownMs', 'groupMs']) assert.equal(typeof sp[k], 'number', `${sp.id}.${k}`);
    assert.ok(sp.level < 300, sp.id);
    assert.match(sp.src, /^(attack|healing)\/.+\.lua$/);
    if (sp.secondary) assert.equal(typeof sp.secondaryMs, 'number', sp.id);
    if (sp.area) assert.ok(AREAS[sp.area], `${sp.id} area`);
  }
});

test('formulas give the Canary main values (level 300, magic level 100), truncated to int32 (M23.1)', () => {
  const x = { level: 300, ml: 100, skill: 110, attack: 50 };
  const s = char('sorcerer');
  const r = (id) => Sp.spellRange(s, SPELLS[id], x);
  assert.deepEqual(r('strong_flame_strike'), [356, 528]); // main 666a60f6: 2.8/4.4 + 16/28 (was 3.9/6.1 + 22/39)
  assert.deepEqual(r('ultimate_healing'), [782, 1440]);
  assert.deepEqual(r('fire_wave'), [189, 272]);
  assert.deepEqual(r('rage_of_the_skies'), [760, 1460]);
  assert.deepEqual(r('divine_caldera'), [460, 660]); // main: 4/6 (was 4.3/6.4)
  assert.deepEqual(r('lesser_front_sweep'), [194, 323]);
  assert.deepEqual(r('brutal_strike'), [222, 369]);
  assert.deepEqual(r('whirlwind_throw'), [145, 281]);
  assert.deepEqual(r('berserk'), [154, 330]);
  assert.deepEqual(r('ethereal_spear'), [104, 195]);
});

test('areas turn with the direction the character faces', () => {
  const n = Sp.areaOffsets('BEAM5', 'north').filter((o) => !o.centre);
  assert.deepEqual(n.map((o) => [o.dx, o.dy]), [[0, -4], [0, -3], [0, -2], [0, -1]]);
  const e = Sp.areaOffsets('BEAM5', 'east').filter((o) => !o.centre).map((o) => [o.dx, o.dy]);
  assert.deepEqual(e.sort(), [[1, 0], [2, 0], [3, 0], [4, 0]]);
  assert.equal(Sp.areaOffsets('SQUARE1X1').filter((o) => !o.centre).length, 8);
  assert.equal(Sp.areaOffsets('CIRCLE3X3').filter((o) => !o.centre).length, 36);
});

test('area spells hit every creature in the area, the character SQM is not part of it', () => {
  const s = char('knight');
  s.pos = { x: 10, y: 5 };
  const foes = [{ x: 11, y: 5, hp: 999 }, { x: 9, y: 4, hp: 999 }, { x: 8, y: 5, hp: 999 }];
  const { hits, cells } = Sp.spellTargets(s, SPELLS.berserk, foes);
  assert.equal(hits.length, 2);
  assert.ok(!cells.some((c) => c.x === 10 && c.y === 5));
  const chain = Sp.spellTargets(s, { ...SPELLS.forked_thorns }, foes);
  assert.equal(chain.hits.length, 3);
});

test('cooldown per spell and per group; Momentum cuts spells and secondary groups only', () => {
  const s = char('sorcerer');
  s.timeMs = 10000;
  const sp = SPELLS.strong_flame_strike;
  assert.equal(Sp.readyAt(s, sp), 0);
  Sp.startCooldowns(s, sp);
  assert.equal(s.spells.cd.strong_flame_strike, 18000);
  assert.equal(s.spells.groups.attack, 12000);
  assert.equal(s.spells.groups.special, 18000);
  // the group blocks every other attack spell for 2 s, not the healing ones
  assert.equal(Sp.readyAt(s, SPELLS.flame_strike), 12000);
  assert.equal(Sp.readyAt(s, SPELLS.ultimate_healing), 0);
  // strong energy strike shares the secondary group
  assert.equal(Sp.readyAt(s, SPELLS.strong_energy_strike), 18000);
  assert.ok(Sp.momentum(s, 2000));
  assert.equal(s.spells.cd.strong_flame_strike, 16000);
  assert.equal(s.spells.groups.special, 16000);
  assert.equal(s.spells.groups.attack, 12000, 'primary group untouched');
  assert.ok(PRIMARY_GROUPS.includes('attack'));
  // never below now
  Sp.momentum(s, 60000);
  assert.equal(s.spells.cd.strong_flame_strike, 10000);
});

test('automatic use: heals below the threshold with the biggest heal, attacks only above the mana reserve', () => {
  const s = char('druid', 100);
  s.player.skills.magic.value = 40;
  s.player.hp = s.player.hp * 0.9;
  assert.equal(Sp.pickHeal(s), null);
  s.player.hp = 100;
  assert.equal(Sp.pickHeal(s).id, 'ultimate_healing');
  s.pos = { x: 10, y: 5 };
  s.facing = 'east';
  const foes = [{ x: 11, y: 5, hp: 5000 }, { x: 11, y: 4, hp: 5000 }, { x: 11, y: 6, hp: 5000 }, { x: 12, y: 5, hp: 5000 }];
  const pick = Sp.pickAttack(s, foes);
  assert.ok(pick.hits.length >= 1);
  s.player.mana = 10; // nothing above the reserve
  assert.equal(Sp.pickAttack(s, foes), null);
  const restore = Sp.configure({ SPELLS_ACTIVE: 0 });
  try { s.player.mana = 99999; assert.equal(Sp.pickAttack(s, foes), null); } finally { restore(); }
});

test('spells need level, weapon (knight) and respect the on/off flag', () => {
  const s = char('knight', 40);
  s.equipment.weapon = null;
  assert.equal(Sp.spellProblem(s, SPELLS.berserk), 'precisa de arma');
  assert.match(Sp.spellProblem(s, SPELLS.front_sweep), /level 70/);
  assert.equal(Sp.spellProblem(s, SPELLS.wound_cleansing), null);
});

test('in a hunt every vocation casts spells, trains magic level and stays deterministic', () => {
  for (const voc of ['knight', 'paladin', 'sorcerer', 'druid']) {
    const start = () => {
      const s = char(voc, 40, 9);
      if (voc === 'knight') s.equipment.weapon = 'battle_axe'; // knight attack spells need a weapon
      if (voc === 'paladin') Object.assign(s, { equipment: { ...s.equipment, weapon: 'bow', shield: null, ammo: 'quiver' }, quiver: [{ id: 'arrow', count: 600 }] }); // a bow with a full quiver (Q1)
      return selectHunt(s, 'cyclops');
    };
    const run = () => step(start(), 10 * 60000);
    const a = run();
    assert.ok((a.session.spells ?? 0) > 0, `${voc} cast attack spells`);
    assert.ok((a.session.heals ?? 0) > 0, `${voc} cast healing spells`);
    assert.ok(a.player.skills.magic.tries > 0 || a.player.skills.magic.value > start().player.skills.magic.value, `${voc} trained magic`);
    assert.ok(a.log.length > 0);
    assert.deepEqual(a, run(), `${voc} deterministic`);
  }
});

test('old saves get a magic level and spell cooldowns', () => {
  const s = char('knight', 20);
  delete s.player.skills.magic;
  delete s.spells;
  s.version = 12;
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.player.skills.magic, { value: 0, tries: 0 });
  assert.deepEqual(m.spells, { cd: {}, groups: {} });
});

test('spell numbers are on the Ajustes screen and editable', () => {
  const ids = tuningGroups().map((g) => g.id);
  for (const id of ['magias-uso', 'magias-knight', 'magias-paladin', 'magias-sorcerer', 'magias-druid']) assert.ok(ids.includes(id), id);
  applyTuning({ 'magias-sorcerer': { 'strong_flame_strike.mana': 99, 'strong_flame_strike.min.ml': 1 } });
  try {
    assert.equal(SPELLS.strong_flame_strike.mana, 99);
    assert.equal(SPELLS.strong_flame_strike.min.ml, 1);
  } finally { applyTuning({}); }
  assert.equal(SPELLS.strong_flame_strike.mana, 60);
  assert.equal(SPELLS.strong_flame_strike.min.ml, 2.8); // Canary main (M23.1)
});
