// M1 engine: XP curve, HP/mana per level, determinism, fixed tick, death, data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as B from '../src/data/balance.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { MONSTERS } from '../src/data/monsters.js';
import { HUNTS } from '../src/data/hunts.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { resolve } from '../src/assets/catalog.mjs';
import { loadCatalog } from './helpers.mjs';

const MIN = 60000;
const hunting = (vocation, huntId, seed = 7, level = 8) =>
  selectHunt(createCharacter({ name: 'Teste', vocation, seed, level }), huntId);

test('XP curve matches (50/3)(L^3 - 6L^2 + 17L - 12) at levels 8, 20, 50, 100', () => {
  const f = (L) => (50 / 3) * (L ** 3 - 6 * L ** 2 + 17 * L - 12);
  const expected = { 8: 4200, 20: 98800, 50: 1847300, 100: 15694800 };
  for (const [L, xp] of Object.entries(expected)) {
    assert.equal(B.xpForLevel(Number(L)), xp, `level ${L}`);
    assert.ok(Math.abs(B.xpForLevel(Number(L)) - f(Number(L))) < 1e-6);
    assert.equal(B.levelForXp(xp), Number(L));
    assert.equal(B.levelForXp(xp - 1), Number(L) - 1);
  }
});

test('HP and mana per level for the 4 vocations', () => {
  const gains = { knight: [15, 5], paladin: [10, 15], sorcerer: [5, 30], druid: [5, 30] };
  for (const [id, [hp, mana]] of Object.entries(gains)) {
    const v = VOCATIONS[id];
    assert.equal(B.maxHp(v, 8), 150 + 7 * hp, `${id} hp 8`);
    assert.equal(B.maxMana(v, 8), 7 * mana, `${id} mana 8`);
    for (const L of [9, 20, 100]) {
      assert.equal(B.maxHp(v, L), 150 + (L - 1) * hp, `${id} hp ${L}`);
      assert.equal(B.maxMana(v, L), (L - 1) * mana, `${id} mana ${L}`);
    }
    // levels 1-8 [CANARY]: 150 HP / 55 mana at level 1, +5 / +5 per level
    // user's rules: HP 150 and mana 0 at level 1, then the vocation's gains from level 2
    for (const L of [1, 2, 5, 8]) assert.deepEqual([B.maxHp(v, L), B.maxMana(v, L)], [150 + (L - 1) * hp, (L - 1) * mana], `${id} ${L}`);
    const s = createCharacter({ name: 'x', vocation: id });
    assert.deepEqual([s.player.level, s.player.hp, s.player.mana, s.player.xp], [1, 150, 0, 0]);
  }
});

test('level up adds the vocation HP and mana', () => {
  let s = hunting('knight', 'rats');
  s.player.xp = B.xpForLevel(9) - 1; // XP is 1x (global): one kill away
  for (let t = 0; t < 30 * MIN && s.player.level === 8; t += 1000) s = step(s, 1000);
  assert.equal(s.player.level, 9);
  assert.equal(view(s).maxHp, 150 + 8 * 15, 'knight: 150 + 15 per level');
  assert.equal(view(s).maxMana, 40, '0 at level 1 + 8 x 5 (knight)');
});

test('same seed + same time = same final state; another seed differs', () => {
  for (const voc of Object.keys(VOCATIONS)) {
    const a = step(hunting(voc, 'rats', 42), 10 * MIN);
    const b = step(hunting(voc, 'rats', 42), 10 * MIN);
    assert.deepEqual(a, b, voc);
    const c = step(hunting(voc, 'rats', 43), 10 * MIN);
    assert.notDeepEqual(a.player, c.player, voc);
  }
});

test('step(60 s) at once = 600 steps of 100 ms (and uneven steps too)', () => {
  const start = hunting('sorcerer', 'rotworms', 5, 15);
  const once = step(start, 60000);
  let many = start;
  for (let i = 0; i < 600; i++) many = step(many, 100);
  assert.deepEqual(once, many);
  assert.equal(once.timeMs, 60000);
  let uneven = start;
  for (const dt of [16.7, 33.3, 250, 999.9, 58700.1]) uneven = step(uneven, dt);
  assert.equal(uneven.timeMs, 60000);
  assert.deepEqual({ ...uneven, accMs: 0 }, { ...once, accMs: 0 });
});

test('state is plain JSON: a round trip continues identically', () => {
  const s = step(hunting('paladin', 'rats', 3), 3 * MIN);
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy, s);
  assert.deepEqual(step(copy, 2 * MIN), step(s, 2 * MIN));
});

function untilDeath(s) {
  for (let i = 0; i < 600 && s.session.deaths === 0; i++) s = step(s, 1000);
  assert.equal(s.session.deaths, 1, 'expected a death');
  return s;
}

test('death takes 5% of the level XP and never drops the level', () => {
  const L = 20;
  const span = B.xpForLevel(L + 1) - B.xpForLevel(L);
  // mid-level: loses exactly 5% of the span
  let s = hunting('druid', 'demons', 1, L);
  s.player.xp = B.xpForLevel(L) + Math.floor(span / 2);
  const before = s.player.xp;
  s = untilDeath(s);
  assert.equal(before - s.player.xp, Math.floor(span * 0.05));
  assert.equal(s.player.level, L);
  // just above the level start: stops at the start of the level
  s = hunting('druid', 'demons', 2, L);
  s.player.xp = B.xpForLevel(L) + 10;
  s = untilDeath(s);
  assert.equal(s.player.xp, B.xpForLevel(L));
  assert.equal(s.player.level, L);
});

test('after dying: 10 s to choose, then the same hunt again with full HP', () => {
  let s = untilDeath(hunting('knight', 'dragons', 4, 15));
  assert.equal(s.phase, 'dead');
  // untilDeath advances in 1 s steps, so part of the 10 s may already be gone
  assert.ok(s.timerMs <= 10000 && s.timerMs > 9000, String(s.timerMs));
  assert.ok(s.log.at(-1).text.includes('morto'));
  s = step(s, s.timerMs - 100);
  assert.equal(s.phase, 'dead');
  s = step(s, 100);
  assert.equal(s.huntId, 'dragons');
  assert.equal(s.player.hp, view(s).maxHp);
  assert.notEqual(s.phase, 'dead');
});

test('any hunt opens at any level; the hunt list shows the recommended level (M22.1)', () => {
  const s = createCharacter({ name: 'x', vocation: 'knight' });
  assert.equal(selectHunt(s, 'rotworms').huntId, 'rotworms');
  const list = view(s).hunts;
  assert.deepEqual(list.map((h) => [h.id, h.recommendedLevel]), HUNTS.map((h) => [h.id, h.recommendedLevel]));
  assert.ok(list.every((h) => !('unlocked' in h)));
  assert.equal(list.find((h) => h.recommended).id, 'rats', 'level 1: Rats is the recommended one');
  const l20 = view(createCharacter({ name: 'x', vocation: 'knight', level: 20 })).hunts;
  assert.equal(l20.find((h) => h.recommended).id, 'rotworms');
});

test('skills train with use: attack skill on attacking, shielding on taking damage only with a shield', () => {
  for (const voc of Object.keys(VOCATIONS)) {
    const start = hunting(voc, 'rats', 9);
    const s = step(start, 30 * MIN);
    const sk = VOCATIONS[voc].skill;
    assert.ok(s.player.skills[sk].value > start.player.skills[sk].value, `${voc} ${sk}`);
    const shield = Boolean(start.equipment.shield) && !ITEMS[start.equipment.weapon]?.twoHanded;
    const trained = s.player.skills.shielding.value > start.player.skills.shielding.value || s.player.skills.shielding.tries > 0;
    assert.equal(trained, shield, `${voc} shielding (shield: ${shield})`);
  }
});

test('log keeps the last 50 lines', () => {
  const s = step(hunting('knight', 'rats'), 10 * MIN);
  assert.equal(s.log.length, B.LOG_LINES);
});

test('hunts point to existing monsters with positive weights', () => {
  for (const h of HUNTS) {
    assert.ok(h.monsters.length > 0, h.id);
    for (const m of h.monsters) {
      assert.ok(MONSTERS[m.id], `${h.id}: ${m.id}`);
      assert.ok(m.weight > 0, `${h.id}: ${m.id} weight`);
    }
  }
});

test('every assetKey used in src/data/ exists in the catalog and resolves', async () => {
  const cat = await loadCatalog();
  const keys = new Set();
  for (const f of readdirSync(new URL('../src/data/', import.meta.url))) {
    const src = readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/assetKey:\s*'([^']+)'/g)) keys.add(m[1]);
  }
  for (const v of Object.values(VOCATIONS)) assert.ok(keys.has(v.assetKey));
  for (const m of Object.values(MONSTERS)) assert.ok(keys.has(m.assetKey));
  for (const k of [...keys, 'ui.icon_hp', 'ui.icon_mana']) {
    assert.ok(cat.assets[k], `${k} missing from game-assets.json`);
    assert.equal(resolve(cat, k).status, 'ok', k);
  }
});

test('engine has no DOM, no clock, no Math.random; UI has no game rules imports', () => {
  for (const f of readdirSync(new URL('../src/engine/', import.meta.url))) {
    const src = readFileSync(new URL(`../src/engine/${f}`, import.meta.url), 'utf8');
    for (const bad of ['Date.now', 'Math.random', 'document.', 'window.', 'performance.now']) assert.ok(!src.includes(bad), `${f} uses ${bad}`);
  }
  for (const f of readdirSync(new URL('../src/ui/', import.meta.url))) {
    const src = readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
    assert.ok(!/data\/balance\.js/.test(src), `${f} imports balance.js: rules belong to the engine`);
  }
});

test('every vocation has a description for character creation', () => {
  for (const v of Object.values(VOCATIONS)) assert.ok(v.description?.length > 40, v.id);
});
