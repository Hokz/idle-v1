// C3: the world's day (server save at 10:00 Berlin) and the Boosted Creature.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { worldDay, serverSavesBetween } from '../src/server/clock.js';
import { serverSave } from '../src/engine/world.js';
import { boostedFor, eligible, BOOST_COOLDOWN_DAYS, BOOST_EPOCH_DAY } from '../src/engine/boosted.js';
import { experienceFor } from '../src/engine/experience.js';
import { createCharacter, selectHunt, STATE_VERSION, _rewardForTests as reward } from '../src/engine/engine.js';
import { offline } from '../src/engine/offline.js';
import { migrate } from '../src/save/save.js';
import { applyTuning } from '../src/data/tuning.js';
import { MONSTERS } from '../src/data/monsters.js';
import { BOSSES } from '../src/data/bosses.js';
import { VOCATIONS } from '../src/data/vocations.js';
import * as B from '../src/data/balance.js';

const char = (level = 8, voc = 'knight') => createCharacter({ name: 'T', vocation: voc, level, seed: 4 });

test('worldDay: 09:59:59 and 10:00:00 Berlin are different days, winter (CET) and summer (CEST)', () => {
  // winter: 10:00 Berlin = 09:00 UTC
  assert.equal(worldDay(Date.UTC(2026, 0, 15, 8, 59, 59)) + 1, worldDay(Date.UTC(2026, 0, 15, 9, 0, 0)));
  // summer: 10:00 Berlin = 08:00 UTC
  assert.equal(worldDay(Date.UTC(2026, 6, 15, 7, 59, 59)) + 1, worldDay(Date.UTC(2026, 6, 15, 8, 0, 0)));
  assert.equal(worldDay(Date.UTC(2026, 6, 15, 8, 0, 0)), Math.floor(Date.UTC(2026, 6, 15) / 86400000));
  // the server saves of a 48 h stretch from 13:00 Berlin: 10:00 (09:00 UTC) of the next two days
  const from = Date.UTC(2026, 11, 10, 12, 0, 0);
  const saves = serverSavesBetween(from, from + 48 * 3600000);
  assert.deepEqual(saves.map((x) => x.atMs / 3600000), [21, 44 + 1]);
});

test('serverSave is idempotent; a new day changes the boosted creature', () => {
  const s = serverSave(char(), BOOST_EPOCH_DAY);
  assert.equal(s.world.boosted, boostedFor(BOOST_EPOCH_DAY));
  assert.equal(serverSave(s, BOOST_EPOCH_DAY), s);
  const t = serverSave(s, BOOST_EPOCH_DAY + 1);
  assert.equal(t.world.day, BOOST_EPOCH_DAY + 1);
  assert.notEqual(t.world.boosted, s.world.boosted);
});

test('boostedFor is the same in two calls and in another process', () => {
  const days = Array.from({ length: 40 }, (_, i) => BOOST_EPOCH_DAY + i);
  const here = days.map(boostedFor);
  assert.deepEqual(days.map(boostedFor), here);
  const out = execFileSync(process.execPath, ['--input-type=module', '-e',
    `import { boostedFor } from ${JSON.stringify(new URL('../src/engine/boosted.js', import.meta.url).href)}; console.log(JSON.stringify(${JSON.stringify(days)}.map(boostedFor)))`]).toString();
  assert.deepEqual(JSON.parse(out), here);
});

test('no repeat within 30 days while there are free creatures; then the one boosted longest ago', () => {
  const list = eligible();
  const ids = Array.from({ length: 120 }, (_, i) => boostedFor(BOOST_EPOCH_DAY + i));
  for (let i = 0; i < ids.length; i++) {
    const prev = ids.slice(Math.max(0, i - BOOST_COOLDOWN_DAYS), i);
    if (list.length > BOOST_COOLDOWN_DAYS) assert.ok(!prev.includes(ids[i]), `day ${i}`);
    else if (i < list.length) assert.ok(!prev.includes(ids[i]), `day ${i}`);
    else {
      // fallback: the boosted longest ago among all
      const lastSeen = (id) => ids.slice(0, i).lastIndexOf(id);
      const oldest = Math.min(...list.map(lastSeen));
      assert.equal(lastSeen(ids[i]), oldest, `day ${i}`);
    }
  }
});

test('bosses, creatures without XP or without loot never come out', () => {
  const list = eligible();
  assert.ok(!list.includes('snake'), 'Snake has no loot');
  for (const id of list) assert.ok(MONSTERS[id].xp > 0 && MONSTERS[id].loot.length && !BOSSES[id]);
  const seen = new Set(Array.from({ length: 400 }, (_, i) => boostedFor(BOOST_EPOCH_DAY - 100 + i)));
  for (const id of seen) assert.ok(list.includes(id), id);
});

test('XP: boosted Demon gives 6000 x 2 at level 51 and x 2 x 1.5 at level 30', () => {
  const at = (level) => { const s = char(level); s.world = { day: 1, boosted: 'demon' }; return experienceFor(s, MONSTERS.demon); };
  assert.equal(at(51).final, 12000);
  assert.equal(at(51).parts.boosted, 2);
  assert.equal(at(30).final, 18000);
  const s = char(51);
  s.world = { day: 1, boosted: 'dragon' };
  assert.equal(experienceFor(s, MONSTERS.demon).final, 6000);
});

test('offline 48 h across 2 server saves: the boosted creature changes twice; kills add up', () => {
  const restore = applyTuning({ personagem: { OFFLINE_MAX_MS: 48 * 3600000 } });
  try {
    const start = serverSave(selectHunt(char(14), 'rats'), BOOST_EPOCH_DAY);
    const from = Date.UTC(2026, 11, 10, 12, 0, 0);
    const saves = serverSavesBetween(from, from + 48 * 3600000);
    const r = offline(start, 48 * 3600000, saves);
    assert.equal(r.state.world.day, BOOST_EPOCH_DAY + 2);
    assert.equal(r.state.world.boosted, boostedFor(BOOST_EPOCH_DAY + 2));
    assert.ok(boostedFor(BOOST_EPOCH_DAY) !== boostedFor(BOOST_EPOCH_DAY + 1) && boostedFor(BOOST_EPOCH_DAY + 1) !== boostedFor(BOOST_EPOCH_DAY + 2));
    const sum = Object.values(r.state.bestiary.kills).reduce((a, b) => a + b, 0);
    assert.equal(sum, r.summary.kills - r.summary.bosses);
    assert.equal(r.summary.simulatedMs, 48 * 3600000);
  } finally { applyTuning({}); void restore; }
});

test('Monte Carlo (20,000 kills, fixed seed): the boosted creature drops 2x the gold (±5%)', () => {
  const gold = (boosted) => {
    const s = selectHunt(char(8), 'rats');
    s.world = { day: 1, boosted: boosted ? 'rat' : 'wolf' };
    s.settings.autoSell = false;
    s.rng = 12345;
    let total = 0;
    for (let i = 0; i < 20000; i++) {
      const g0 = s.gold;
      const c = { uid: 10 + i, id: 'rat', hp: 0, maxHp: 20, x: 1, y: 1 };
      s.creatures.push(c);
      reward(s, VOCATIONS.knight, c, MONSTERS.rat, false);
      total += s.gold - g0;
      s.inventory = [];
      s.log = [];
    }
    return total;
  };
  const ratio = gold(true) / gold(false);
  assert.ok(Math.abs(ratio - 2) <= 0.1, `ratio ${ratio}`);
});

test('the boosted creature weighs 2x when a room is filled', () => {
  const count = (boosted) => {
    let rats = 0, all = 0;
    for (let seed = 1; seed <= 60; seed++) {
      let s = createCharacter({ name: 'T', vocation: 'knight', level: 8, seed });
      s.world = { day: 1, boosted };
      s = selectHunt(s, 'rats');
      for (const c of s.creatures) { all++; if (c.id === 'cave_rat') rats++; }
    }
    return rats / all;
  };
  const base = count(null), boosted = count('cave_rat');
  // cave rat weight 40 of 100 -> 80 of 140
  assert.ok(boosted > base + 0.1, `${base} -> ${boosted}`);
});

test('a save of the previous version gets an empty world', () => {
  const s = char();
  delete s.world;
  s.version = 29;
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.world, { day: null, boosted: null, boostedBoss: null });
});

test('the local server runs the server save on boot and when 10:00 Berlin passes', async () => {
  const { createLocalServer } = await import('../src/server/local.js');
  const { serialize, SAVE_KEY } = await import('../src/save/save.js');
  let t = Date.UTC(2026, 11, 11, 8, 59, 0); // 09:59 Berlin
  const store = new Map([[SAVE_KEY, serialize(char(), t)]]);
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const server = createLocalServer({ storage, now: () => t });
  server.boot();
  assert.equal(server.state.world.day, BOOST_EPOCH_DAY);
  t += 2 * 60000; // 10:01 Berlin
  server.tick(t);
  assert.equal(server.state.world.day, BOOST_EPOCH_DAY + 1);
  assert.equal(server.state.world.boosted, boostedFor(BOOST_EPOCH_DAY + 1));
});
