// M10.2: influenced and fiendish creatures. PENDENTE values are null in
// src/data/forge.js; the tests set test values with configure() to check the
// rules around them (the numbers themselves are the user's to give).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../src/data/forge.js';
import * as B from '../src/data/balance.js';
import { MONSTERS } from '../src/data/monsters.js';
import { HUNTS } from '../src/data/hunts.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { countOf } from '../src/engine/items.js';
import { configure, eligibleSpecies, eligibleCreature, worldTick, onKill, onRoomPopulated, worldPlaces, hpFactor, dmgFactor, xpFactor, canGetDust } from '../src/engine/influence.js';

const uniform = (r) => r * F.FIENDISH_RESPAWN_MAX_MS;
const char = (hunt = null, vocation = 'knight', level = 200) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed: 7 });
  return hunt ? selectHunt(s, hunt, { ignoreLevel: true }) : s;
};
const withConfig = (o, fn) => {
  const restore = configure(o);
  try { return fn(); } finally { restore(); }
};
// advances only the world timers (no combat), 100 ms at a time
const worldFor = (s, ms, each = () => {}) => {
  for (let t = 0; t < ms; t += B.TICK_MS) {
    s.timeMs += B.TICK_MS;
    worldTick(s);
    each(s);
  }
};

test('PENDENTE values stay null until the user gives them; influenced chance is 15%', () => {
  assert.equal(F.INFLUENCED_CHANCE, 0.15);
  for (const k of ['INFLUENCED_STACK_WEIGHTS', 'FIENDISH_RESPAWN', 'SLIVER_DROP', 'SLIVER_LOOT_BONUS']) {
    assert.equal(F[k], null, `${k} is PENDENTE`);
  }
});

test('stack table: HP, damage and XP match the spec; dust 3 to 20, more and more often with the level', () => {
  const want = {
    1: [0.5, 0.35, 0.1], 2: [0.65, 0.45, 0.2], 3: [0.8, 0.55, 0.3],
    4: [0.95, 0.65, 0.4], 5: [1.1, 0.75, 0.5], fiendish: [2.6, 1.75, 1.5],
  };
  for (const [k, [hp, dmg, xp]] of Object.entries(want)) assert.deepEqual(F.STACKS[k], { hp, dmg, xp }, k);
  const levels = [1, 2, 3, 4, 5, 'fiendish'].map((k) => F.DUST_DROP[k]);
  assert.ok(levels.every((d) => d.min >= 3 && d.max <= 20 && d.min <= d.max && d.chance > 0 && d.chance <= 1));
  for (let i = 1; i < levels.length; i++) {
    assert.ok(levels[i].chance > levels[i - 1].chance && levels[i].max > levels[i - 1].max && levels[i].min >= levels[i - 1].min);
  }
  assert.equal(F.DUST_DROP.fiendish.max, 20);
  assert.equal(F.FIENDISH_STACKS, 15);
  for (let n = 1; n <= 5; n++) {
    const c = { stacks: n };
    assert.equal(hpFactor(c), 1 + want[n][0]);
    assert.equal(dmgFactor(c), 1 + want[n][1]);
    assert.equal(xpFactor(c), 1 + want[n][2]);
  }
  assert.equal(hpFactor({ fiendish: true }), 3.6);
  assert.equal(dmgFactor({ fiendish: true }), 2.75);
  assert.equal(xpFactor({ fiendish: true }), 2.5);
  assert.equal(hpFactor({}), 1);
});

test('eligibility: common hunt creatures with loot; never starting area, bosses or mini bosses', () => {
  for (const h of HUNTS) for (const { id } of h.monsters) assert.equal(eligibleSpecies(id, h.id), h.id !== 'rats', `${id} in ${h.id}`);
  for (const m of Object.values(MONSTERS)) assert.equal(eligibleSpecies(m.id, 'rats'), false);
  assert.equal(eligibleSpecies('rat_king', 'rats'), false);
  assert.equal(eligibleSpecies('elder_wyrm', 'dragons'), false);
  assert.equal(eligibleSpecies('dragon', 'cyclops'), false, 'only creatures of that hunt');
  assert.equal(eligibleCreature({ id: 'dragon', elite: true }, 'dragons'), false);
  assert.equal(eligibleCreature({ id: 'dragon' }, 'dragons'), true);
  assert.ok(worldPlaces().every((p) => p.huntId !== 'rats'));
  assert.equal(worldPlaces().length, 50);
});

test('while the stack weights are PENDENTE nothing is born influenced', () => {
  const s = char('dragons');
  assert.ok(s.creatures.length > 0);
  assert.ok(s.creatures.every((c) => !c.stacks && !c.fiendish));
});

test('influenced: born with 1-5 stacks and the HP bonus; ineligible creatures never are', () => {
  withConfig({ INFLUENCED_CHANCE: 1, INFLUENCED_STACK_WEIGHTS: [1, 1, 1, 1, 1] }, () => {
    const s = char('dragons');
    assert.ok(s.creatures.length > 0);
    for (const c of s.creatures) {
      if (c.elite) { assert.ok(!c.stacks); continue; }
      assert.ok(c.stacks >= 1 && c.stacks <= 5);
      const base = Math.round(MONSTERS[c.id].hp * B.roomHp(c.lvl));
      assert.equal(c.maxHp, Math.round(base * (1 + F.STACKS[c.stacks].hp)), c.id);
    }
    const r = char('rats');
    assert.ok(r.creatures.every((c) => !c.stacks && !c.fiendish), 'starting area');
  });
  withConfig({ INFLUENCED_CHANCE: 1, INFLUENCED_STACK_WEIGHTS: [0, 0, 1, 0, 0] }, () => {
    assert.ok(char('cyclops').creatures.every((c) => c.stacks === 3 || c.elite));
  });
});

test('mini boss is never influenced or fiendish', () => {
  withConfig({ INFLUENCED_CHANCE: 1, INFLUENCED_STACK_WEIGHTS: [1, 1, 1, 1, 1] }, () => {
    let s = createCharacter({ name: 'Teste', vocation: 'knight', level: 200, seed: 3 });
    s.settings.minibossChance = 1;
    s = selectHunt(s, 'dragons', { ignoreLevel: true });
    const elite = s.creatures.find((c) => c.elite);
    assert.ok(elite);
    assert.ok(!elite.stacks && !elite.fiendish);
  });
});

test('fiendish: never more than 4 in the world; the first ones appear within 4:30', () => {
  withConfig({ FIENDISH_RESPAWN: uniform }, () => {
    const s = char();
    worldFor(s, F.FIENDISH_RESPAWN_MAX_MS, (x) => assert.ok(x.forge.fiends.length <= F.FIENDISH_MAX));
    assert.equal(s.forge.fiends.length, 4);
    const places = new Set(s.forge.fiends.map((f) => `${f.huntId}|${f.room}`));
    assert.equal(places.size, 4, 'each in a different place');
    assert.ok(s.forge.fiends.every((f) => f.huntId !== 'rats'));
  });
});

test('fiendish expires after 1 h and another one appears elsewhere at once', () => {
  withConfig({ FIENDISH_RESPAWN: () => 0 }, () => {
    const s = char();
    worldFor(s, 2 * B.TICK_MS); // scheduled on the first tick, in on the next
    const first = s.forge.fiends.map((f) => ({ ...f }));
    assert.equal(first.length, 4);
    worldFor(s, first[0].since + F.FIENDISH_LIFETIME_MS - B.TICK_MS - s.timeMs);
    assert.deepEqual(s.forge.fiends.map((f) => f.since), first.map((f) => f.since), 'still alive just before 1 h');
    worldFor(s, B.TICK_MS);
    assert.equal(s.forge.fiends.length, 4);
    for (const old of first) {
      const now = s.forge.fiends.find((f) => f.since === old.since && f.huntId === old.huntId && f.room === old.room);
      assert.equal(now, undefined, 'the old one is gone');
    }
    assert.ok(s.forge.fiends.every((f) => f.since === s.timeMs));
  });
});

test('after a fiendish dies another one appears within 4:30 (many kills, never above 4)', () => {
  withConfig({ FIENDISH_RESPAWN: uniform }, () => {
    const s = char();
    worldFor(s, F.FIENDISH_RESPAWN_MAX_MS);
    let maxWait = 0;
    for (let k = 0; k < 200; k++) {
      const f = s.forge.fiends[k % s.forge.fiends.length];
      s.huntId = f.huntId;
      f.uid = 999;
      const killedAt = s.timeMs;
      onKill(s, { uid: 999, id: 'dragon', fiendish: true }, MONSTERS.dragon);
      assert.equal(s.forge.fiends.length, 3);
      let waited = 0;
      while (s.forge.fiends.length < 4) {
        worldFor(s, B.TICK_MS);
        waited = s.timeMs - killedAt;
        assert.ok(waited <= F.FIENDISH_RESPAWN_MAX_MS, `waited ${waited}`);
      }
      maxWait = Math.max(maxWait, waited);
    }
    assert.ok(maxWait > F.FIENDISH_RESPAWN_MAX_MS / 2, 'the wait is spread over the 4:30');
  });
});

test('in the character\'s room a normal creature becomes the fiendish (HP +260%)', () => {
  withConfig({ FIENDISH_RESPAWN: () => 0 }, () => {
    const s = char('dragons');
    s.forge.fiends = [{ huntId: 'dragons', room: s.room.n, since: 0, uid: null }];
    s.forge.respawns = [];
    onRoomPopulated(s);
    const c = s.creatures.find((x) => x.fiendish);
    assert.ok(c);
    assert.equal(s.forge.fiends[0].uid, c.uid);
    const base = Math.round(MONSTERS[c.id].hp * B.roomHp(c.lvl));
    assert.equal(c.maxHp, Math.round(base * 3.6));
    // after 1 h it turns back to normal, with its old HP
    s.timeMs = F.FIENDISH_LIFETIME_MS;
    worldTick(s);
    const again = s.creatures.find((x) => x.uid === c.uid);
    assert.ok(!again.fiendish);
    assert.equal(again.maxHp, base);
  });
});

test('dust: chance and range by level, never above the limit; slivers only from fiendish', () => {
  withConfig({ SLIVER_DROP: () => 5 }, () => {
    const s = char('dragons');
    s.forge.dustLimit = 100000;
    for (const k of [1, 2, 3, 4, 5, 'fiendish']) {
      const { min, max, chance } = F.DUST_DROP[k];
      const seen = new Set();
      let drops = 0;
      const N = 4000;
      for (let i = 0; i < N; i++) {
        const mon = k === 'fiendish' ? { uid: -1, fiendish: true } : { stacks: k };
        s.forge.dust = 0;
        const slivers = countOf(s, F.SLIVER_ID);
        const got = onKill(s, mon, MONSTERS.dragon);
        if (got.dust) {
          drops++;
          assert.ok(got.dust >= min && got.dust <= max, `${k}: ${got.dust}`);
          seen.add(got.dust);
        }
        assert.equal(countOf(s, F.SLIVER_ID) - slivers, k === 'fiendish' ? 5 : 0);
      }
      assert.ok(seen.has(min) && seen.has(max), `${k} covers ${min}-${max}`);
      assert.ok(Math.abs(drops / N - chance) < 0.03, `${k}: dropped ${drops / N}, chance ${chance}`);
    }
    assert.deepEqual(onKill(s, {}, MONSTERS.dragon), { dust: 0, slivers: 0 }, 'a normal creature drops nothing');
    s.forge.dust = 0;
    s.forge.dustLimit = 100;
    for (let i = 0; i < 100; i++) onKill(s, { stacks: 5 }, MONSTERS.dragon);
    assert.equal(s.forge.dust, 100, 'never above the limit');
  });
});

test('dust needs Premium; the free-account test switch lets it drop', () => {
  const s = char();
  assert.equal(s.premium, false);
  assert.equal(canGetDust(s), true, 'FREE_DUST_TEST is on');
  withConfig({ FREE_DUST_TEST: false }, () => {
    assert.equal(canGetDust(s), false);
    assert.equal(onKill(s, { stacks: 3 }, MONSTERS.dragon).dust, 0);
    s.premium = true;
    assert.equal(canGetDust(s), true);
  });
});

test('in a real hunt: fiendish fights harder, gives +150% XP, dust and slivers', () => {
  withConfig({ FIENDISH_RESPAWN: () => 0, SLIVER_DROP: () => 3, INFLUENCED_CHANCE: 0.3, INFLUENCED_STACK_WEIGHTS: [1, 1, 1, 1, 1] }, () => {
    let s = char('cyclops', 'knight', 300);
    s.forge.fiends = [1, 2, 3, 4].map((room) => ({ huntId: 'cyclops', room, since: 0, uid: null }));
    s.forge.respawns = [];
    onRoomPopulated(s);
    assert.ok(s.creatures.some((c) => c.fiendish));
    s = step(s, 10 * 60 * 1000);
    assert.ok(s.session.kills > 10);
    assert.ok(s.forge.dust > 0);
    assert.ok(countOf(s, F.SLIVER_ID) >= 3);
    assert.ok(s.forge.fiends.length <= 4);
  });
});
