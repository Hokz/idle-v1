// G3: stamina (SYS-01.07), blessings (SYS-01.11), death (SYS-01.10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as D from '../src/engine/death.js';
import { STAMINA, BLESSINGS, BLESSING_PRICE, DEATH } from '../src/data/death.js';
import * as B from '../src/data/balance.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { createCharacter, selectHunt, step, buyBlessing, blessingsView, STATE_VERSION, _rewardForTests } from '../src/engine/engine.js';
import { experienceFor } from '../src/engine/experience.js';
import { offline } from '../src/engine/offline.js';
import { addItem, countOf } from '../src/engine/items.js';
import { migrate } from '../src/save/save.js';
import { MONSTERS } from '../src/data/monsters.js';

const REF = JSON.parse(readFileSync(new URL('../docs/ref/tibia_stamina_death.json', import.meta.url), 'utf8'));
const ORACLES = JSON.parse(readFileSync(new URL('../docs/ref/tibia/oraculos_testes.json', import.meta.url), 'utf8'));
const oracle = (id) => (Array.isArray(ORACLES) ? ORACLES : Object.values(ORACLES).find(Array.isArray)).find((o) => o.id === id);
const REGULAR5 = ['wisdom_of_solitude', 'spark_of_the_phoenix', 'fire_of_the_suns', 'spiritual_shielding', 'embrace_of_tibia'];

const char = (vocation = 'knight', level = 50, seed = 4) => {
  const s = createCharacter({ name: 'Morte', vocation, level, seed });
  s.settings.refillList = [];
  return s;
};

test('G3: data comes from docs/ref (no number written by hand in src/data)', () => {
  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (['evidence', 'inferred', 'note', 'melFormula'].includes(k) ? undefined : v)));
  assert.deepEqual(STAMINA, strip(REF.stamina));
  assert.deepEqual(BLESSINGS, strip(REF.blessings.list));
  assert.deepEqual(BLESSING_PRICE, strip(REF.blessings.price));
  assert.deepEqual(DEATH, strip(REF.death));
  assert.equal(BLESSINGS.length, 8);
  assert.equal(BLESSINGS.filter((b) => b.countsForLoss).length, 7);
});

test('G3: stamina multiplier and offline regen match OR-049..OR-055', () => {
  for (const id of ['OR-049', 'OR-050', 'OR-051', 'OR-052', 'OR-053']) {
    const o = oracle(id);
    assert.equal(D.staminaMult(o.entrada.minutos, o.entrada.premium), o.esperado, id);
  }
  for (const id of ['OR-054', 'OR-055']) {
    const o = oracle(id);
    assert.equal(D.staminaRegen(o.entrada.atual, o.entrada.offline), o.esperado, id);
  }
  assert.equal(D.staminaMult(2400, false), 1, 'happy hours only for premium');
  assert.equal(D.staminaMult(841, true), 1);
  assert.equal(D.staminaRegen(1000, 12), 1000, 'nothing in the first 10 min (and less than 3 min after)');
  assert.equal(D.staminaRegen(2500, 100000), 2520, 'never above 42 h');
  assert.equal(D.staminaText(2520), '42:00');
});

test('G3: stamina spends 2 min at the first kill, then 1 per minute of kills', () => {
  const s = char();
  s.player.staminaMin = 2000;
  s.timeMs = 1000;
  D.useStamina(s);
  assert.equal(s.player.staminaMin, 1998, 'a new fight: 2 min');
  s.timeMs = 100000;
  D.useStamina(s);
  assert.equal(s.player.staminaMin, 1998, 'still inside the two minutes paid');
  s.timeMs = 121001;
  D.useStamina(s);
  assert.equal(s.player.staminaMin, 1997, 'right after: 1 min');
  s.timeMs = 121001 + 60000 + 60001;
  D.useStamina(s);
  assert.equal(s.player.staminaMin, 1995, 'more than a minute without XP: 2 min again');
  s.player.staminaMin = 1;
  s.timeMs += 200000;
  D.useStamina(s);
  assert.equal(s.player.staminaMin, 0, 'never below 0');
  // in a hunt: an hour of kills spends about an hour
  let h = selectHunt(char('knight', 60), 'rotworms');
  const before = h.player.staminaMin;
  h = step(h, 3600000);
  const used = before - h.player.staminaMin;
  assert.ok(h.session.kills > 20);
  assert.ok(used > 30 && used <= 62, String(used));
});

test('G3: XP x1.5 (premium happy hours), x0.5 and no loot at 14 h or less, nothing at 0', () => {
  const s = char('knight', 60);
  const m = MONSTERS.rotworm;
  s.premium = true;
  s.player.staminaMin = 2400;
  assert.equal(experienceFor(s, m).parts.stamina, 1.5);
  s.player.staminaMin = 840;
  assert.equal(experienceFor(s, m).parts.stamina, 0.5);
  s.player.staminaMin = 0;
  assert.equal(experienceFor(s, m).final, 0);
  assert.ok(!D.staminaLoots(840) && D.staminaLoots(841));
  // a kill with 14 h or less: XP halved and no loot
  const t = selectHunt(char('knight', 60), 'rotworms');
  t.player.staminaMin = 800;
  t.player.staminaNextMs = 1e12; // already paid
  const items = t.session.items, gold = t.gold, xp = t.player.xp;
  for (let i = 0; i < 30; i++) _rewardForTests(t, VOCATIONS.knight, null, m, false);
  assert.equal(t.session.items, items);
  assert.equal(t.gold, gold);
  assert.equal(t.player.xp - xp, 30 * experienceFor(t, m).final);
});

test('G3: blessing prices at levels 30, 31, 119, 120, 300 (and Twist of Fate capped)', () => {
  const at = (id) => [30, 31, 119, 120, 300].map((L) => D.blessingPrice(id, L));
  assert.deepEqual(at('spiritual_shielding'), [2000, 2200, 19800, 20000, 33500]);
  assert.deepEqual(at('heart_of_the_mountain'), [2600, 2860, 25740, 26000, 44000]);
  assert.deepEqual(at('twist_of_fate'), [2000, 2200, 19800, 20000, 50000]);
  assert.equal(D.blessingPrice('twist_of_fate', 270), 50000);
  assert.equal(D.blessingPrice('twist_of_fate', 269), 49800);
  assert.equal(D.blessingPrice('spiritual_shielding', 8), 2000);
  // the wiki's shortcut: 5 regular = (L - 20) thousand between 30 and 120
  assert.equal(REGULAR5.reduce((g, id) => g + D.blessingPrice(id, 75), 0), 55000);
});

test('G3: blessings are bought in the lobby, one or all, and Twist of Fate does not count', () => {
  let s = char('knight', 75);
  s.gold = 200000;
  s = buyBlessing(s, 'spiritual_shielding');
  assert.deepEqual(s.player.blessings, ['spiritual_shielding']);
  assert.equal(s.gold, 200000 - 11000);
  s = buyBlessing(s, 'spiritual_shielding');
  assert.equal(s.gold, 200000 - 11000, 'not twice');
  s = buyBlessing(s, 'all');
  assert.equal(s.player.blessings.length, 8);
  assert.equal(s.gold, 200000 - 94600, 'wiki: all 7 + Twist at level 75 = 94 600');
  assert.equal(blessingsView(s).counting, 7);
  assert.equal(D.countingBlessings(['twist_of_fate']), 0);
  const poor = buyBlessing({ ...char('knight', 75), gold: 10 }, 'all');
  assert.deepEqual(poor.player.blessings, []);
  const hunting = buyBlessing({ ...selectHunt(char(), 'rotworms'), gold: 1e6 }, 'all');
  assert.deepEqual(hunting.player.blessings, [], 'only in the lobby');
});

test('G3: death loss matches OR-031..OR-033', () => {
  for (const id of ['OR-031', 'OR-032', 'OR-033']) {
    const o = oracle(id);
    assert.equal(D.deathLoss({ level: o.entrada.level, blessings: o.entrada.blessings, promoted: o.entrada.promovido }), o.esperado, id);
  }
  // level 1-23: 10% of the XP; 5 blessings (40%) become 50% below 24 [CANARY]
  assert.equal(D.deathLoss({ level: 20, xp: 100000 }), 10000);
  assert.equal(D.deathLoss({ level: 20, xp: 100000, blessings: 2 }), 8400);
  assert.equal(D.deathLoss({ level: 20, xp: 100000, blessings: 5 }), 5000);
  assert.equal(D.deathLoss({ level: 100, xp: 1e9, charm: 0.1 }), Math.round(713100 * 0.9), 'charm Bless');
});

test('G3: death up to 23 takes 10% of XP, skill points and mana spent; back at the temple full', () => {
  let s = selectHunt(char('sorcerer', 20, 9), 'demons');
  const voc = VOCATIONS.sorcerer;
  const total = (sk, id) => { let t = sk.tries; for (let v = B.START_SKILL[id]; v < sk.value; v++) t += B.skillTriesFor(voc, id, v); return t; };
  s.player.skills.magic = { value: 12, tries: 500 };
  const xp = s.player.xp, magic = total(s.player.skills.magic, 'magic');
  for (let i = 0; i < 300 && !s.session.deaths; i++) s = step(s, 1000);
  assert.equal(s.session.deaths, 1);
  assert.equal(s.lastDeath.xpLost, Math.round(xp * 0.1));
  const lost = magic - total(s.player.skills.magic, 'magic');
  assert.ok(Math.abs(lost - Math.floor(magic * s.lastDeath.xpLost / xp)) <= 1, `${lost}`);
  assert.equal(s.player.level, B.levelForXp(s.player.xp));
  s = step(s, s.timerMs);
  assert.notEqual(s.phase, 'dead');
  assert.equal(s.player.hp > 0, true);
});

test('G3: skills lose the share of the XP lost, levels going down when the loss is bigger', () => {
  const voc = VOCATIONS.knight;
  const need = (v) => B.skillTriesFor(voc, 'sword', v);
  const sk = { value: 80, tries: 10 };
  let total = sk.tries;
  for (let v = 10; v < 80; v++) total += need(v);
  D.loseSkill(sk, 0.05, need, 10);
  let after = sk.tries;
  for (let v = 10; v < sk.value; v++) after += need(v);
  assert.ok(sk.value < 80);
  assert.ok(Math.abs(total - after - Math.floor(total * 0.05)) <= 1);
  const low = { value: 10, tries: 5 };
  D.loseSkill(low, 1, need, 10);
  assert.deepEqual(low, { value: 10, tries: 0 }, 'never below the start');
});

test('G3: item loss by blessings with the seeded RNG (bag one roll, each piece one roll)', () => {
  const runs = (blessings, n = 4000) => {
    const s = { rng: 12345 };
    let bag = 0, pieces = 0;
    for (let i = 0; i < n; i++) {
      const r = D.rollItemLoss(s, blessings, ['head', 'armor', 'legs', 'boots', 'weapon']);
      bag += r.bag ? 1 : 0;
      pieces += r.slots.length;
    }
    return { bag: bag / n, piece: pieces / (5 * n) };
  };
  for (const row of DEATH.itemLoss) {
    const r = runs(row.blessings);
    assert.ok(Math.abs(r.bag - row.container) < 0.03, `${row.blessings}: bag ${r.bag}`);
    assert.ok(Math.abs(r.piece - row.equipment) < 0.015, `${row.blessings}: piece ${r.piece}`);
  }
  assert.deepEqual(runs(7, 200), { bag: 0, piece: 0 }, '5 or more: safe');
  // same seed, same loss
  assert.deepEqual(D.rollItemLoss({ rng: 7 }, 1, ['head', 'armor']), D.rollItemLoss({ rng: 7 }, 1, ['head', 'armor']));
  // in the engine: no blessings, the bag goes; the blessings go too
  let s = char('knight', 15, 2);
  addItem(s, 'green_dragon_scale', 3);
  s.player.blessings = ['twist_of_fate'];
  s = selectHunt(s, 'demons');
  for (let i = 0; i < 300 && !s.session.deaths; i++) s = step(s, 1000);
  assert.equal(countOf(s, 'green_dragon_scale'), 0);
  assert.ok(s.lastDeath.itemsLost.some((e) => e.id === 'green_dragon_scale' && e.count === 3));
  assert.deepEqual(s.player.blessings, []);
  assert.equal(s.lastDeath.blessingsLost, 1);
});

test('G3: offline in the lobby regains stamina; in a hunt it spends it like hunting', () => {
  const s = char('knight', 60);
  s.player.staminaMin = 1800;
  const r = offline(s, 310 * 60000);
  assert.equal(r.state.player.staminaMin, 1900);
  assert.equal(r.summary.staminaTo, 1900);
  const h = selectHunt(char('knight', 60), 'rotworms');
  const r2 = offline(h, 30 * 60000);
  assert.ok(r2.state.player.staminaMin < h.player.staminaMin);
});

test('G3: an old save (v42) opens with full stamina and no blessings', () => {
  const s = char();
  delete s.player.staminaMin;
  delete s.player.staminaNextMs;
  delete s.player.blessings;
  s.version = 42;
  s.lastDeath = { t: 1, by: 'Rat', xpLost: 5, goldLost: 3 };
  const m = migrate(s);
  assert.equal(m.version, STATE_VERSION);
  assert.equal(m.player.staminaMin, STAMINA.maxMin);
  assert.deepEqual(m.player.blessings, []);
  assert.equal(m.lastDeath.goldLost, 3);
});

test('G3: 10 000 ticks with deaths, stamina and blessings stay deterministic', () => {
  const run = () => {
    let s = char('knight', 25, 77);
    s.gold = 1e6;
    s = buyBlessing(s, 'fire_of_the_suns');
    s = selectHunt(s, 'demons');
    for (let i = 0; i < 10000; i++) s = step(s, 100);
    return s;
  };
  const a = run(), b = run();
  assert.ok(a.session.deaths > 0);
  assert.deepEqual(a, b);
});

test('G3: the shop shows the Bênçãos section with prices and buys one or all', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  const { shopView } = await import('../src/ui/shop-view.js');
  const { ITEMS } = await import('../src/data/items.js');
  installFakeDom();
  const state = char('knight', 75);
  state.gold = 60000;
  state.player.blessings = ['spiritual_shielding'];
  const sent = [];
  const nodes = shopView({ state, act: (t, a) => sent.push([t, a]), cmd: () => {}, sprite: () => document.createElement('canvas'), fact: () => ({}), statText: () => '', itemName: (id) => ITEMS[id].name, redraw: () => {}, view: {}, blessings: blessingsView(state) });
  const sec = findAll(nodes, (n) => n.attributes?.name === 'blessings')[0];
  assert.ok(sec);
  assert.match(sec.textContent, /1 de 7 bênçãos/);
  assert.match(sec.textContent, /mochila 70%, cada equipamento 7%/);
  assert.equal(findAll(nodes, (n) => n.attributes?.name === 'bless-spiritual_shielding').length, 0, 'already held');
  const fire = findAll(nodes, (n) => n.attributes?.name === 'bless-fire_of_the_suns')[0];
  assert.equal(fire.textContent, '11.000 gold');
  fire.dispatch('click');
  assert.deepEqual(sent.at(-1), ['buyBlessing', { id: 'fire_of_the_suns' }]);
  const all = findAll(nodes, (n) => n.attributes?.name === 'bless-all')[0];
  assert.ok(all.disabled || all.attributes?.disabled, '83 600 gold > 60 000');
});
