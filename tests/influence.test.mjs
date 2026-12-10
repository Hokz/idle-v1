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
import { configure, eligibleSpecies, eligibleCreature, onKill, onRoomPopulated, hpFactor, dmgFactor, xpFactor, canGetDust } from '../src/engine/influence.js';

const char = (hunt = null, vocation = 'knight', level = 200) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed: 7 });
  return hunt ? selectHunt(s, hunt, { ignoreLevel: true }) : s;
};
const withConfig = (o, fn) => {
  const restore = configure(o);
  try { return fn(); } finally { restore(); }
};
test('chances given by the user; PENDENTE values stay null', () => {
  assert.equal(F.INFLUENCED_CHANCE, 0.15);
  assert.deepEqual(F.INFLUENCED_STACK_WEIGHTS, [1, 1, 1, 1, 1]);
  assert.equal(F.FIENDISH_ROOM_CHANCE, 0.05);
  assert.equal(F.FIENDISH_PER_ROOM, 1);
  for (const k of ['SLIVER_LOOT_BONUS']) {
    assert.equal(F[k], null, `${k} is PENDENTE`);
  }
});

test('stack table: HP, damage and XP match the spec', () => {
  const want = {
    1: [0.5, 0.35, 0.1], 2: [0.65, 0.45, 0.2], 3: [0.8, 0.55, 0.3],
    4: [0.95, 0.65, 0.4], 5: [1.1, 0.75, 0.5], fiendish: [2.6, 1.75, 1.5],
  };
  for (const [k, [hp, dmg, xp]] of Object.entries(want)) assert.deepEqual(F.STACKS[k], { hp, dmg, xp }, k);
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

test('eligibility: every creature of every hunt, Rats included; never bosses or mini bosses', () => {
  assert.deepEqual(F.STARTING_AREA_HUNTS, []);
  for (const h of HUNTS) for (const { id } of h.monsters) assert.equal(eligibleSpecies(id, h.id), true, `${id} in ${h.id}`);
  assert.equal(eligibleSpecies('rat_king', 'rats'), false);
  assert.equal(eligibleSpecies('elder_wyrm', 'dragons'), false);
  assert.equal(eligibleSpecies('dragon', 'cyclops'), false, 'only creatures of that hunt');
  assert.equal(eligibleCreature({ id: 'dragon', elite: true }, 'dragons'), false);
  assert.equal(eligibleCreature({ id: 'dragon' }, 'dragons'), true);
});

test('about 15% of eligible creatures are born influenced, each level 1-5 about 20%', () => {
  let s = char('dragons');
  const count = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let n = 0;
  for (let k = 0; k < 3000; k++) {
    s.creatures = Array.from({ length: 10 }, (_, i) => ({ uid: i, id: 'dragon', hp: 100, maxHp: 100 }));
    onRoomPopulated(s);
    for (const c of s.creatures) { count[c.stacks ?? 0]++; n++; }
  }
  const infl = n - count[0];
  assert.ok(Math.abs(infl / n - 0.15) < 0.01, `influenced ${infl / n}`);
  for (let l = 1; l <= 5; l++) assert.ok(Math.abs(count[l] / infl - 0.2) < 0.02, `level ${l}: ${count[l] / infl}`);
});

test('influenced: born with 1-5 stacks and the HP bonus; ineligible creatures never are', () => {
  withConfig({ INFLUENCED_CHANCE: 1, INFLUENCED_STACK_WEIGHTS: [1, 1, 1, 1, 1] }, () => {
    const s = char('dragons');
    assert.ok(s.creatures.length > 0);
    for (const c of s.creatures) {
      if (c.elite) { assert.ok(!c.stacks); continue; }
      assert.ok(c.stacks >= 1 && c.stacks <= 5);
      const base = Math.round(MONSTERS[c.id].hp * MONSTERS[c.id].hpFactor * B.roomHp(c.lvl));
      assert.equal(c.maxHp, Math.round(base * (1 + F.STACKS[c.stacks].hp)), c.id);
    }
    const r = char('rats');
    assert.ok(r.creatures.every((c) => c.stacks || c.elite), 'Rats too');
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

test('fiendish: rolled per room on a normal eligible creature (HP +260%), Rats too; never a mini boss', () => {
  withConfig({ FIENDISH_ROOM_CHANCE: 1, FIENDISH_PER_ROOM: 1, INFLUENCED_CHANCE: 0 }, () => {
    const s = char('dragons');
    const f = s.creatures.filter((c) => c.fiendish);
    assert.equal(f.length, 1);
    const c = f[0];
    assert.ok(!c.elite && !c.stacks);
    assert.equal(c.maxHp, Math.round(Math.round(MONSTERS[c.id].hp * MONSTERS[c.id].hpFactor * B.roomHp(c.lvl)) * 3.6));
    assert.equal(char('rats').creatures.filter((x) => x.fiendish).length, 1);
  });
  withConfig({ FIENDISH_ROOM_CHANCE: 1, FIENDISH_PER_ROOM: 3, INFLUENCED_CHANCE: 0 }, () => {
    assert.equal(char('cyclops').creatures.filter((x) => x.fiendish).length, 3);
  });
  withConfig({ FIENDISH_ROOM_CHANCE: 1, FIENDISH_PER_ROOM: 1, INFLUENCED_CHANCE: 1 }, () => {
    assert.equal(char('dragons').creatures.filter((x) => x.fiendish).length, 0, 'only a normal creature turns fiendish');
  });
  withConfig({ FIENDISH_ROOM_CHANCE: 0.25, FIENDISH_PER_ROOM: 1, INFLUENCED_CHANCE: 0 }, () => {
    let s = char('dragons');
    let rooms = 0, hits = 0;
    for (let k = 0; k < 4000; k++) {
      s.creatures = Array.from({ length: 5 }, (_, i) => ({ uid: i, id: 'dragon', hp: 100, maxHp: 100 }));
      onRoomPopulated(s);
      rooms++;
      hits += s.creatures.some((c) => c.fiendish) ? 1 : 0;
    }
    assert.ok(Math.abs(hits / rooms - 0.25) < 0.02);
  });
});

test('dust: always 3 to 20; higher level drops more often and high amounts likelier; never above the limit', () => {
  withConfig({ SLIVER_DROP: () => 5 }, () => {
    const s = char('dragons');
    s.forge.dustLimit = 100000;
    const p20 = [], mean = [];
    for (const k of [1, 2, 3, 4, 5, 'fiendish']) {
      const { chance } = F.DUST_DROP[k];
      let drops = 0, sum = 0, twenties = 0;
      const N = 20000;
      for (let i = 0; i < N; i++) {
        s.forge.dust = 0;
        const slivers = countOf(s, F.SLIVER_ID);
        const got = onKill(s, k === 'fiendish' ? { fiendish: true } : { stacks: k }, MONSTERS.dragon);
        assert.equal(countOf(s, F.SLIVER_ID) - slivers, k === 'fiendish' ? 5 : 0, 'slivers only from fiendish');
        if (!got.dust) continue;
        assert.ok(got.dust >= 3 && got.dust <= 20, `${k}: ${got.dust}`);
        drops++; sum += got.dust; twenties += got.dust === 20 ? 1 : 0;
      }
      assert.ok(Math.abs(drops / N - chance) < 0.02, `${k}: dropped ${drops / N}, chance ${chance}`);
      p20.push(twenties / drops);
      mean.push(sum / drops);
    }
    for (let i = 1; i < p20.length; i++) {
      assert.ok(p20[i] > p20[i - 1] && mean[i] > mean[i - 1], `level ${i + 1} gets more than level ${i}`);
    }
    assert.ok(p20[0] < 0.02, `level 1 almost never 20 (${p20[0]})`);
    assert.ok(p20[5] > 5 * p20[0]);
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
  withConfig({ FIENDISH_ROOM_CHANCE: 1, FIENDISH_PER_ROOM: 1, SLIVER_DROP: () => 3 }, () => {
    let s = char('cyclops', 'knight', 300);
    assert.ok(s.creatures.some((c) => c.fiendish));
    const seen = []; // the log keeps only the last lines: read it every 10 s
    for (let t = 0; t < 60; t++) { s = step(s, 10 * 1000); seen.push(...s.log.map((l) => l.text)); }
    assert.ok(s.session.kills > 10);
    assert.ok(s.forge.dust > 0);
    assert.ok(countOf(s, F.SLIVER_ID) >= 3);
    assert.ok(seen.some((t) => /\(fiendish\)/.test(t)));
  });
});

test('slivers by hunt: Rats 3, Rotworms 3, Cyclops 3-4, Dragons 3-5, Spiders 4-6, Demons 5-7', () => {
  const want = { rats: [3, 3], rotworms: [3, 3], cyclops: [3, 4], dragons: [3, 5], spiders: [4, 6], demons: [5, 7] };
  for (const [hunt, [min, max]] of Object.entries(want)) {
    const s = char(hunt);
    const seen = new Set();
    for (let i = 0; i < 500; i++) {
      const before = countOf(s, F.SLIVER_ID);
      onKill(s, { fiendish: true }, MONSTERS.dragon);
      seen.add(countOf(s, F.SLIVER_ID) - before);
    }
    assert.deepEqual([...seen].sort(), Array.from({ length: max - min + 1 }, (_, i) => min + i), hunt);
  }
});
