// M24.1: experience like Tibia global (Canary Player:onGainExperience):
// base (wiki) x forge x mini boss x (1 + low level bonus) x stamina x rate;
// no per-room bonus on XP, HP or hit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { MONSTERS } from '../src/data/monsters.js';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { experienceFor, lowLevelBonus } from '../src/engine/experience.js';

const at = (level) => createCharacter({ name: 'T', vocation: 'knight', level, seed: 1 });

test('Demon: 9000 for a level 30 (low level bonus +50%), 6000 for a level 51', () => {
  assert.equal(MONSTERS.demon.xp, 6000);
  assert.deepEqual(experienceFor(at(30), MONSTERS.demon), { raw: 6000, final: 9000, parts: { animus: 0, forge: 1, miniBoss: 1, boosted: 1, lowLevel: 0.5, boost: 0, prey: 0, stamina: 1, rate: 1 } });
  assert.equal(experienceFor(at(50), MONSTERS.demon).final, 9000);
  assert.equal(experienceFor(at(51), MONSTERS.demon).final, 6000);
  assert.equal(lowLevelBonus(1), 0.5);
  assert.equal(lowLevelBonus(51), 0);
});

test('Dragon in room 10 = 700 (no room bonus); forge and mini boss apply', () => {
  const s = at(100);
  assert.equal(experienceFor(s, MONSTERS.dragon, { lvl: 10 }).final, 700);
  assert.equal(experienceFor(s, MONSTERS.dragon, { lvl: 10, stacks: 3 }).final, Math.round(700 * 1.3));
  assert.equal(experienceFor(s, MONSTERS.dragon, { lvl: 1, fiendish: true }).final, Math.round(700 * 2.5));
  assert.equal(experienceFor(s, MONSTERS.dragon, { lvl: 1, elite: true }).final, 700 * B.MINIBOSS_FACTOR);
  assert.equal(experienceFor(at(20), MONSTERS.dragon, { elite: true }).final, Math.round(700 * B.MINIBOSS_FACTOR * 1.5));
});

test('a kill gives the final XP; the Analyser also keeps the raw XP; the view shows the bonus', () => {
  let s = selectHunt(at(20), 'rats');
  s.settings.refillList = [];
  for (let t = 0; t < 5 * 60000 && s.session.kills < 5; t += 100) s = step(s, 100);
  assert.ok(s.session.kills >= 5);
  assert.ok(s.session.rawXp > 0);
  assert.ok(Math.abs(s.session.xp - s.session.rawXp * 1.5) <= s.session.kills, 'final = raw x 1.5 (rounded per kill)');
  const v = view(s);
  assert.equal(v.lowLevelBonus, 0.5);
  assert.ok(v.session.rawXpPerHour > 0);
  assert.equal(view(at(60)).lowLevelBonus, 0);
});

test('creatures have the same HP in every room', () => {
  let s = selectHunt(at(60), 'rotworms');
  const seen = new Map();
  for (let t = 0; t < 20 * 60000 && s.room.n < 6; t += 100) {
    s = step(s, 100);
    for (const c of s.creatures) if (!c.elite && !c.stacks && !c.fiendish) seen.set(`${c.id}|${c.lvl}`, c.maxHp);
  }
  assert.ok(s.room.n >= 3, `reached room ${s.room.n}`);
  for (const [k, hp] of seen) {
    const id = k.split('|')[0];
    assert.equal(hp, Math.round(MONSTERS[id].hp * (MONSTERS[id].hpFactor ?? 1)), k);
  }
});
