// M11: the numbers of every system can be edited without touching the source:
// data files declare them with defineTuning(), applyTuning() changes them live
// and anything not given goes back to its default.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { BOSSES } from '../src/data/bosses.js';
import { applyTuning, cleanTuning, tuningGroups } from '../src/data/tuning.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';

afterEach(() => applyTuning({}));

test('every group lists numbers with a label and a default', () => {
  const groups = tuningGroups();
  for (const id of ['combate', 'defesa', 'mapa', 'salas', 'miniboss', 'personagem', 'chefes']) assert.ok(groups.some((g) => g.id === id), id);
  for (const g of groups) for (const [k, f] of Object.entries(g.fields)) {
    assert.ok(f.label, `${g.id}.${k} label`);
    assert.equal(typeof g.defaults[k], 'number');
    assert.deepEqual(g.values[k], g.defaults[k]);
  }
});

test('a change is live in the data and in the engine, and goes back to the default', () => {
  applyTuning({ salas: { ROOM_CREATURES_BASE: 5 }, combate: { XP_RATE: 2 } });
  assert.equal(B.XP_RATE, 2);
  assert.equal(B.roomCreatures(1), 7);
  const s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 1, level: 60 }), 'cyclops', { ignoreLevel: true });
  assert.equal(s.creatures.length, 7);
  applyTuning({});
  assert.equal(B.XP_RATE, 1);
  assert.equal(B.roomCreatures(1), 3);
});

test('boss factors rebuild the bosses', () => {
  const hp = BOSSES.rat_king.hp;
  applyTuning({ chefes: { BOSS_HP: 16 } });
  assert.equal(BOSSES.rat_king.hp, hp * 2);
  applyTuning({});
  assert.equal(BOSSES.rat_king.hp, hp);
});

test('cleanTuning drops unknown keys, non-numbers and defaults, and keeps values within limits', () => {
  const c = cleanTuning({ combate: { XP_RATE: 1, SKILL_RATE: 700, NOPE: 1, ATTACK_INTERVAL_MS: 'x' }, other: { A: 1 }, salas: { ROOM_HP_STEP: 0.1 } });
  assert.deepEqual(c, { combate: { SKILL_RATE: 100 }, salas: { ROOM_HP_STEP: 0.1 } });
});

test('the same tuning gives the same game (deterministic)', () => {
  const run = () => step(selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 20 }), 'rats', { ignoreLevel: true }), 120000);
  applyTuning({ mapa: { PLAYER_STEP_MS: 150 } });
  assert.deepEqual(run(), run());
});

test('the forge numbers are on the same screen, tables included', async () => {
  const F = await import('../src/data/forge.js');
  const ids = tuningGroups().map((g) => g.id);
  for (const id of ['forja-criaturas', 'forja-recursos', 'forja-fusao']) assert.ok(ids.includes(id), id);
  applyTuning({ 'forja-fusao': { FUSION_SUCCESS: 0.9 }, 'forja-criaturas': { 'STACKS.1.hp': 2 } });
  assert.equal(F.FUSION_SUCCESS, 0.9);
  assert.equal(F.STACKS[1].hp, 2);
  applyTuning({});
  assert.equal(F.FUSION_SUCCESS, 0.5);
  assert.equal(F.STACKS[1].hp, 0.5);
});
