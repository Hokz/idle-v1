// M23.1: combat rewritten from Canary main 666a60f6 (Hokz/canary): the two bugs
// (mini boss immune to physical damage, only 2 creatures ever blocked), block
// charges, creature attacks (interval, chance, 1.5 s melee gap), keeping distance,
// fleeing, fight modes, the save migration and the generated data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/engine/combat.js';
import * as B from '../src/data/balance.js';
import { MONSTERS, behaviourOf } from '../src/data/monsters.js';
import { MONSTER_ATTACKS } from '../src/data/monster-attacks.js';
import { SPELLS } from '../src/data/spells.js';
import { createCharacter, selectHunt, step, basicAttackRange, setFightMode, STATE_VERSION } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { migrate } from '../src/save/save.js';

const knight = (level = 8, seed = 7) => {
  const s = createCharacter({ name: 'T', vocation: 'knight', level, seed });
  s.settings.autoEquip = false;
  return s;
};
// A fight in room 1 of the rats map (x 0..14) with creatures placed by hand: the
// character stands at (6, 5) fighting `target` (never dies: huge HP); `others` hunt it.
function arena(s, target, others = []) {
  s = selectHunt(s, 'rats');
  s.creatures = [];
  s.pos = { x: 6, y: 5 };
  s.move = null;
  s.player.hp = 1e9;
  s.settings.refillList = [];
  let uid = 1000;
  const mk = (c) => ({ uid: ++uid, hp: 1e9, maxHp: 1e9, lvl: 1, move: null, facing: 'west', wanderMs: 0, chase: true, ...c });
  s.monster = { ...mk(target), facing: 'west' };
  delete s.monster.move; delete s.monster.chase; delete s.monster.wanderMs;
  s.creatures = others.map(mk);
  s.phase = 'fighting';
  return s;
}
// Changes creature data for one test and puts it back.
function withMonster(id, patch, fn) {
  const m = MONSTERS[id], old = {};
  for (const k of Object.keys(patch)) old[k] = m[k];
  Object.assign(m, patch);
  try { return fn(); } finally { Object.assign(m, old); }
}
const hurtBy = (s, name) => s.log.filter((l) => l.kind === 'hurt' && l.text.startsWith(`${name} causa`)).length;

test('bug 1: a mini boss Dragon Lord takes damage from a level 100 knight with an attack 40 weapon', () => {
  const dl = MONSTERS.dragon_lord;
  const normal = C.creatureDefense(dl, {});
  const elite = C.creatureDefense(dl, { elite: true });
  assert.deepEqual(elite, normal, 'the mini boss factor is not in defense, armor or mitigation');
  const s = knight(100);
  const r = C.meleeRange(100, 80, { attack: 40 }, C.attackFactor('balanced')); // sword 80, balanced
  const who = { block: undefined };
  let total = 0;
  for (let i = 0; i < 2000; i++) {
    s.timeMs += 2000;
    total += C.blockHit(s, C.normal(s, r.min, r.max), elite, { defense: true, armor: true, element: 'physical', who }).dmg;
  }
  assert.ok(total / 2000 > 0, `average ${total / 2000}`);
  // and in a real fight: the elite loses HP
  let f = arena(knight(100), { id: 'dragon_lord', elite: true, x: 7, y: 5 });
  f.equipment.weapon = 'ice_rapier'; // attack 42 (18 ice)
  f = step(f, 60000);
  assert.ok(f.monster.hp < 1e9, 'mini boss hurt');
});

test('bug 2: three creatures attacking for 10 s all hurt; defense blocks at most 2 + 1 per second', () => {
  const ids = ['cyclops', 'orc_warrior', 'minotaur_guard'];
  withMonster('cyclops', { dmgFactor: 1 }, () => withMonster('orc_warrior', { dmgFactor: 1 }, () => withMonster('minotaur_guard', { dmgFactor: 1 }, () => {
    let s = arena(knight(8, 3), { id: 'cyclops', x: 7, y: 5 }, [{ id: 'orc_warrior', x: 5, y: 5 }, { id: 'minotaur_guard', x: 6, y: 4 }]);
    s = step(s, 10000);
    for (const id of ids) assert.ok(hurtBy(s, MONSTERS[id].name) > 0, `${id} hurt the character`);
    const blocked = s.log.filter((l) => l.text.startsWith('Você bloqueia')).length;
    assert.ok(blocked <= 2 + 10, `blocked ${blocked}`);
  })));
});

test('normalRandom stays in [a, b] with its mean near the middle; uniformRandom covers [a, b]', () => {
  const s = knight();
  let sum = 0;
  for (let i = 0; i < 5000; i++) { const v = C.normalRandom(s, 10, 30); assert.ok(v >= 10 && v <= 30); sum += v; }
  assert.ok(Math.abs(sum / 5000 - 20) < 0.5, `mean ${sum / 5000}`);
  const seen = new Set();
  for (let i = 0; i < 500; i++) seen.add(C.uniformRandom(s, 3, 6));
  assert.deepEqual([...seen].sort(), [3, 4, 5, 6]);
});

test('fixed-seed numbers: melee, fist, distance with the formulas of weapons.cpp', () => {
  assert.deepEqual(C.meleeRange(50, 60, { attack: 30 }, 1), { min: 10, max: Math.round(0.085 * 30 * 60 + 10), physicalShare: 1 });
  assert.deepEqual(C.fistRange(20, 30, 0.5), { min: 0, max: Math.round(0.085 * 0.5 * 7 * 30 + 4), physicalShare: 1 });
  assert.deepEqual(C.distanceRange(40, 50, { attack: 40 }, 0.75), { min: 8, max: Math.round(0.09 * 0.75 * 50 * 40 + 8), physicalShare: 1 });
  const s = knight(8, 42);
  const rolls = Array.from({ length: 5 }, () => C.normal(s, 10, 163));
  const again = knight(8, 42);
  assert.deepEqual(Array.from({ length: 5 }, () => C.normal(again, 10, 163)), rolls, 'same seed, same rolls');
});

// times (ms) of the attacks on the character, stepping 100 ms (the fx list is short)
function hitTimes(s, ms) {
  let seen = s.fxSeq;
  const t = [];
  for (let i = 0; i < ms / 100; i++) {
    s = step(s, 100);
    for (const f of s.fx) if (f.id > seen) { seen = f.id; if (f.on === 'player') t.push(f.t); }
  }
  return t;
}
const gaps = (t) => t.slice(1).map((x, i) => x - t[i]);

test('creature melee: once per interval, on its chance; after a melee that waited for reach, 1.5 s', () => {
  const melee = (interval, chance) => [{ name: 'melee', interval, chance, min: 5, max: 5, element: 'physical', range: 1 }];
  withMonster('rat', { attacks: melee(2000, 100), dmgFactor: 1 }, () => {
    const t = hitTimes(arena(knight(), { id: 'rat', x: 7, y: 5 }), 20000);
    assert.equal(t.length, 10);
    assert.deepEqual([...new Set(gaps(t))], [2000], 'every 2 s');
  });
  withMonster('rat', { attacks: melee(1000, 100), dmgFactor: 1 }, () => {
    const t = hitTimes(arena(knight(), { id: 'rat', x: 7, y: 5 }), 10000);
    assert.deepEqual([...new Set(gaps(t))], [1000], 'interval 1000: every second');
  });
  // a rat that starts 4 SQM away: its melee waits for reach, goes off when it
  // arrives, and the next one comes at least 1.5 s later [CANARY canUseSpell]
  withMonster('rat', { attacks: melee(1000, 100), dmgFactor: 1 }, () => withMonster('cave_rat', { attacks: [] }, () => {
    const t = hitTimes(arena(knight(), { id: 'cave_rat', x: 5, y: 5 }, [{ id: 'rat', x: 10, y: 5 }]), 20000);
    assert.ok(t.length > 5);
    assert.ok(t[1] - t[0] >= 1500, `gap after the waiting melee ${t[1] - t[0]}`);
    for (const g of gaps(t)) assert.ok(g >= 1000);
  }));
  withMonster('rat', { attacks: melee(2000, 30), dmgFactor: 1 }, () => {
    const t = hitTimes(arena(knight(), { id: 'rat', x: 7, y: 5 }), 400000);
    assert.ok(Math.abs(t.length / 200 - 0.3) < 0.08, `rate ${t.length / 200}`);
  });
});

test('a creature with targetDistance 4 keeps its distance; one at runHealth or less runs and does not melee', () => {
  const dist = (s, c) => Math.max(Math.abs(c.x - s.pos.x), Math.abs(c.y - s.pos.y));
  withMonster('rat', { targetDistance: 4, staticAttackChance: 100 }, () => {
    let s = arena(knight(), { id: 'cave_rat', x: 5, y: 5 }, [{ id: 'rat', x: 14, y: 5 }]);
    let min = Infinity;
    for (let i = 0; i < 300; i++) {
      s = step(s, 100);
      min = Math.min(min, dist(s, s.creatures.find((c) => c.id === 'rat')));
    }
    assert.ok(min >= 4, `came to ${min}`);
    assert.equal(dist(s, s.creatures.find((c) => c.id === 'rat')), 4);
  });
  // runHealth 5 of 20 HP: at 3 HP the rat runs away and never bites
  let s = arena(knight(), { id: 'cave_rat', x: 5, y: 5 }, [{ id: 'rat', x: 7, y: 5, hp: 3, maxHp: MONSTERS.rat.hp }]);
  s = step(s, 8000);
  assert.ok(dist(s, s.creatures.find((c) => c.id === 'rat')) > 2, 'it ran');
  assert.equal(hurtBy(s, 'Rat'), 0);
});

test('fight modes: setFightMode command (cap play), attack factor in the damage, save v24 -> v25 is balanced', () => {
  const s = knight(30);
  assert.equal(s.player.fightMode, 'balanced');
  const r = execute({ state: s, account: s.account, env: {} }, { type: 'setFightMode', accountId: s.account.id, args: { mode: 'offensive' } });
  assert.ok(r.result.ok);
  assert.equal(r.state.player.fightMode, 'offensive');
  const bad = execute({ state: s, account: s.account, env: {} }, { type: 'setFightMode', accountId: s.account.id, args: { mode: 'berserk' } });
  assert.equal(bad.result.ok, false);
  const off = basicAttackRange(setFightMode(s, 'offensive')).max, def = basicAttackRange(setFightMode(s, 'defensive')).max;
  assert.ok(off > basicAttackRange(s).max && basicAttackRange(s).max > def);
  const old = structuredClone(s);
  old.version = 24;
  delete old.player.fightMode;
  old.creatures = [{ uid: 1, id: 'rat', attackMs: 300, contact: true }];
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.player.fightMode, 'balanced');
  assert.equal(m.creatures[0].attackMs, undefined);
});

test('generated data: every creature has Canary attacks and flags; a creature without a script melees from its wiki range', () => {
  for (const [id, m] of Object.entries(MONSTERS)) {
    assert.ok(MONSTER_ATTACKS[id], id);
    assert.ok(m.attacks.some((a) => a.name === 'melee'), `${id} melee`);
    for (const a of m.attacks) assert.ok(a.interval > 0 && a.chance > 0 && a.max >= a.min, id);
  }
  assert.deepEqual(MONSTERS.dragon.attacks.map((a) => [a.element, a.min, a.max]), [['physical', 0, 120], ['fire', 60, 140], ['fire', 100, 170]]);
  assert.equal(MONSTERS.rat.runHealth, 5);
  assert.equal(MONSTERS.minotaur_archer.targetDistance > 1, true);
  assert.deepEqual(behaviourOf({ minHit: 0, maxHit: 40 }).attacks, [{ name: 'melee', interval: 2000, chance: 100, min: 0, max: 40, element: 'physical', range: 1 }]);
  // spells: the formulas of Canary main; those without a script there keep theirs
  assert.deepEqual([SPELLS.lightning.min.ml, SPELLS.lightning.max.ml], [2.2, 3.4]);
  assert.deepEqual([SPELLS.great_energy_beam.min.ml, SPELLS.great_energy_beam.max.ml], [4, 7]);
});

test('creature step time from its speed [CANARY getStepDuration]', () => {
  assert.equal(C.stepDuration(67), 900); // rat
  assert.ok(C.stepDuration(200) < C.stepDuration(67));
});

// A hunting creature looks where it steps while walking (dancing around the
// character included) and turns to the character once it stands still.
test('creatures face their step while walking, the character when standing', () => withMonster('rat', { staticAttackChance: 0 }, () => {
  let s = arena(knight(), { id: 'cave_rat', x: 7, y: 5 }, [{ id: 'rat', x: 5, y: 5 }]);
  const towards = (c) => (Math.abs(s.pos.x - c.x) >= Math.abs(s.pos.y - c.y) && s.pos.x !== c.x ? (s.pos.x > c.x ? 'east' : 'west') : s.pos.y > c.y ? 'south' : 'north');
  let walked = 0, stood = 0;
  for (let i = 0; i < 300; i++) {
    s = step(s, 100);
    const c = s.creatures[0];
    if (c.move) {
      walked++;
      const { dx, dy } = c.move;
      assert.equal(c.facing, Math.abs(dx) >= Math.abs(dy) && dx ? (dx > 0 ? 'east' : 'west') : dy > 0 ? 'south' : 'north', `walking ${dx},${dy}`);
    } else if (!s.move) { stood++; assert.equal(c.facing, towards(c), 'standing'); }
  }
  assert.ok(walked > 10 && stood > 10, `walked ${walked}, stood ${stood}`);
}));
