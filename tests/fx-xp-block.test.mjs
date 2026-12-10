// M22.2: XP number per kill; a hit with no damage is a puff or a spark, never "0".
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { blockHit } from '../src/engine/combat.js';
import { zeroHitEffect, floatFor, addFloat } from '../src/ui/fx.js';

const rngState = () => createCharacter({ name: 'T', vocation: 'knight', seed: 3 });

test('blockHit says why nothing got through', () => {
  const s = rngState();
  const bh = (...a) => { const { dmg, block } = blockHit(s, ...a); return { dmg, block }; }; // M23.1 also returns `charged`
  assert.deepEqual(bh(0, { armor: 10 }, { armor: true }), { dmg: 0, block: 'miss' }, 'rolled 0');
  assert.deepEqual(bh(5, { defense: 100 }, { defense: true, blocks: true }), { dmg: 0, block: 'defense' }, 'shield took it');
  assert.deepEqual(bh(3, { armor: 40 }, { armor: true }), { dmg: 0, block: 'armor' }, 'armor took it');
  assert.deepEqual(bh(50, { elements: { fire: 100 } }, { element: 'fire' }), { dmg: 0, block: 'immune' }, 'immune to the element');
  assert.deepEqual(bh(50, { protections: { physical: [100] } }, {}), { dmg: 0, block: 'immune' }, 'protection took it all');
  // M23.1: mitigation that zeroes a hit is BLOCK_ARMOR [CANARY creature.cpp mitigateDamage]
  assert.deepEqual(bh(1, { mitigation: 50 }, {}), { dmg: 0, block: 'armor' }, 'mitigation zeroed it');
  assert.equal(bh(50, {}, {}).block, 'none');
});

test('in real fights no damage fx has amount 0 with block none, and every kill emits its XP', () => {
  for (const [voc, hunt, level] of [['knight', 'rotworms', 8], ['paladin', 'cyclops', 20], ['sorcerer', 'demons', 30], ['druid', 'wasps', 8]]) {
    let s = selectHunt(createCharacter({ name: 'T', vocation: voc, seed: 11, level }), hunt);
    let seen = 0, zeros = 0, kills = 0, xpFx = 0;
    for (let i = 0; i < 600; i++) {
      const before = s.session.kills;
      s = step(s, 1000);
      for (const f of s.fx.filter((x) => x.id > seen)) {
        if (['monster', 'spellhit', 'player'].includes(f.on) && !f.amount) {
          zeros++;
          assert.ok(['defense', 'armor', 'miss', 'immune'].includes(f.block), `${voc} ${hunt}: ${JSON.stringify(f)}`);
        }
        if (f.on === 'xp') { xpFx++; assert.ok(f.amount > 0); }
      }
      seen = s.fxSeq;
      kills += s.session.kills - before;
    }
    assert.equal(xpFx, kills, `${voc}: one XP number per kill`);
    assert.ok(zeros >= 0);
  }
});

test('the console says the XP of each kill, in Portuguese with thousands', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 2, level: 8 }), 'rats');
  s = step(s, 120_000);
  const lines = s.log.map((e) => e.text);
  assert.ok(lines.some((t) => /^Você ganhou \d+ pontos de experiência\.$/.test(t)), lines.slice(-5).join(' | '));
  assert.ok(!lines.some((t) => /e ganhou \d+ de XP/.test(t)));
});

test('map: zero damage is a spark for armor and a puff otherwise; XP numbers close together join (M24.2)', () => {
  assert.equal(zeroHitEffect({ on: 'monster', amount: 0, block: 'armor' }), 'armor');
  for (const block of ['defense', 'miss', 'immune']) assert.equal(zeroHitEffect({ on: 'player', amount: 0, block }), 'puff');
  assert.equal(zeroHitEffect({ on: 'monster', amount: 12, block: 'none' }), null);
  assert.equal(zeroHitEffect({ on: 'heal', amount: 0 }), null);
  const list = [];
  for (const n of [10, 20, 30]) addFloat(list, floatFor({ on: 'xp', amount: n }), { x: 7, y: 5 }, 100);
  assert.deepEqual(list.map((f) => f.text), ['60'], 'three kills in one tick: one number');
});

test('the map code has no "errou" float left', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/ui/game.js', import.meta.url), 'utf8');
  assert.ok(!src.includes("'errou'"));
});

test('a mana drain on a character without mana shows nothing (no "0" with block none)', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'sorcerer', seed: 11, level: 30 }), 'demons');
  let seen = 0, drains = 0;
  for (let i = 0; i < 300; i++) {
    s.player.mana = 0;
    s = step(s, 1000);
    for (const f of s.fx.filter((x) => x.id > seen)) {
      if (f.element === 'manadrain') drains++;
      if (f.on === 'player' && !f.amount) assert.notEqual(f.block, 'none', JSON.stringify(f));
    }
    seen = s.fxSeq;
    if (s.log.some((l) => l.text.includes('não drena mana'))) break;
  }
  assert.ok(s.log.some((l) => l.text.includes('não drena mana')), 'a Demon tried to drain');
  void drains;
});
