// C8: Bosstiary (categories, stages, boss points, loot bonus) and the boosted boss.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, selectHunt, STATE_VERSION, _rewardForTests as reward } from '../src/engine/engine.js';
import { serverSave } from '../src/engine/world.js';
import * as Bosstiary from '../src/engine/bosstiary.js';
import { BOSSTIARY_CATEGORIES } from '../src/data/bosstiary.js';
import { BOSSES, bossCategory } from '../src/data/bosses.js';
import { MONSTERS } from '../src/data/monsters.js';
import { HUNTS } from '../src/data/hunts.js';
import { ITEMS } from '../src/data/items.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { rollLoot } from '../src/engine/items.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';
import { tuningGroups } from '../src/data/tuning.js';
import { buildSnapshot } from '../src/server/readmodel.js';
import * as B from '../src/data/balance.js';

const DAY = 20800;
const char = () => createCharacter({ name: 'T', vocation: 'knight', level: 300, seed: 7 });
const hunt = (id = 'rats') => serverSave(selectHunt(char(), id), DAY);
const oracles = JSON.parse(readFileSync(new URL('../docs/ref/tibia/oraculos_testes.json', import.meta.url), 'utf8'));
const ORACLES = (Array.isArray(oracles) ? oracles : Object.values(oracles).find(Array.isArray));
const bossOf = (cat) => Object.values(BOSSES).find((b) => bossCategory(b.id) === cat && b.id !== 'unused');

// --- data -------------------------------------------------------------------

test('C8: stages and points per category [WIKI Bosstiary_Categories]', () => {
  assert.deepEqual(BOSSTIARY_CATEGORIES.bane, { stages: [25, 100, 300], points: [5, 15, 30] });
  assert.deepEqual(BOSSTIARY_CATEGORIES.archfoe, { stages: [5, 20, 60], points: [10, 30, 60] });
  assert.deepEqual(BOSSTIARY_CATEGORIES.nemesis, { stages: [1, 3, 5], points: [10, 30, 60] });
});

test('C8: category by hunt tier [PROPOSTA]: 0-1 Bane, 2-3 Archfoe, 4-5 Nemesis', () => {
  for (const b of Object.values(BOSSES)) {
    const tier = HUNTS.find((h) => h.id === b.hunt).tier;
    assert.equal(bossCategory(b.id), tier <= 1 ? 'bane' : tier <= 3 ? 'archfoe' : 'nemesis', b.id);
  }
  assert.equal(bossCategory('rat_king'), 'bane');
  assert.equal(bossCategory('archdemon'), 'nemesis');
});

// --- stages and points ------------------------------------------------------

test('C8: stageOf by category', () => {
  assert.equal(Bosstiary.stageOf('bane', 24), 0);
  assert.equal(Bosstiary.stageOf('bane', 25), 1);
  assert.equal(Bosstiary.stageOf('bane', 300), 3);
  assert.equal(Bosstiary.stageOf('nemesis', 1), 1);
  assert.equal(Bosstiary.stageOf('archfoe', 19), 1);
});

function killBoss(s, id, n = 1) {
  const m = BOSSES[id];
  for (let i = 0; i < n; i++) reward(s, VOCATIONS[s.player.vocation], null, m, false);
  return s;
}

test('C8: Bane with 24 kills gives nothing, with 25 gives 5 points; 300 gives 50 in total and no more', () => {
  const s = hunt();
  killBoss(s, 'rat_king', 24);
  assert.equal(s.bossKills.rat_king, 24);
  assert.equal(s.bosstiary.points, 0);
  killBoss(s, 'rat_king', 1);
  assert.equal(s.bosstiary.points, 5);
  assert.equal(s.bosstiary.unlocked.rat_king, 1);
  killBoss(s, 'rat_king', 275);
  assert.equal(s.bosstiary.points, 50);
  assert.equal(s.bosstiary.earned, 50);
  killBoss(s, 'rat_king', 50);
  assert.equal(s.bosstiary.points, 50);
  assert.equal(s.bosstiary.unlocked.rat_king, 3);
});

test('C8: Nemesis with 1 kill already gives 10', () => {
  const s = hunt('demons');
  killBoss(s, 'archdemon', 1);
  assert.equal(s.bosstiary.points, 10);
  killBoss(s, 'archdemon', 4);
  assert.equal(s.bosstiary.points, 100);
});

test('C8: a creature does not enter the bosstiary; a boss does not enter the bestiary', () => {
  const s = hunt();
  reward(s, VOCATIONS.knight, null, MONSTERS.rat, false);
  assert.deepEqual(s.bosstiary.unlocked, {});
  assert.equal(s.bossKills.rat, undefined);
  killBoss(s, 'rat_king', 1);
  assert.equal(s.bestiary.kills.rat_king, undefined);
  assert.equal(s.bossKills.rat_king, 1);
});

// --- loot bonus -------------------------------------------------------------

test('C8: oracles OR-043 to OR-047, loot bonus of boss points [WIKI Formulae#Bosstiary]', () => {
  const list = ORACLES.filter((o) => o.funcao?.startsWith('bosstiary_bonus'));
  assert.deepEqual(list.map((o) => o.id), ['OR-043', 'OR-044', 'OR-045', 'OR-046', 'OR-047']);
  for (const o of list) assert.equal(Bosstiary.lootBonus(o.entrada.pontos), o.esperado, o.id);
  assert.equal(Bosstiary.lootBonus(249), 49);
  assert.equal(Bosstiary.lootBonus(250), 50);
  assert.equal(Bosstiary.lootBonus(1249), 99);
});

test('C8: the bonus is extra equipment-only rolls of the boss table, never gold [CANARY reward_chest.lua]', () => {
  const s = hunt();
  const eq = rollLoot(s, BOSSES.rat_king, { equipmentOnly: true });
  assert.ok(eq.length >= 1);
  for (const g of eq) assert.equal(ITEMS[g.id].kind, 'equipment');
  // bonus 25% -> 1.25 rolls: the extra equipment roll comes about one boss in four
  const t = hunt();
  let extra = 0;
  for (let i = 0; i < 4000; i++) extra += Bosstiary.extraEquipmentRolls(t, BOSSES.rat_king);
  assert.ok(extra > 850 && extra < 1150, String(extra));
  // a creature never gets it
  assert.equal(Bosstiary.extraEquipmentRolls(t, MONSTERS.rat), 0);
});

test('C8: points raise the bonus: 1250 points -> 100% -> exactly one extra roll', () => {
  const s = hunt();
  s.bosstiary.points = 1250;
  assert.equal(Bosstiary.bonusFor(s, BOSSES.rat_king), 100);
  for (let i = 0; i < 20; i++) assert.equal(Bosstiary.extraEquipmentRolls(s, BOSSES.rat_king), 1);
});

// --- boosted boss -----------------------------------------------------------

test('C8: boosted boss of the day, same for any save on the same date, seed boostedboss:day', () => {
  const a = serverSave(char(), DAY);
  const b = serverSave(createCharacter({ name: 'Other', vocation: 'druid', level: 8, seed: 99 }), DAY);
  assert.ok(BOSSES[a.world.boostedBoss]);
  assert.equal(a.world.boostedBoss, b.world.boostedBoss);
  assert.equal(a.world.boostedBoss, Bosstiary.boostedBossFor(DAY));
  const days = Array.from({ length: 30 }, (_, i) => Bosstiary.boostedBossFor(DAY + i));
  assert.ok(new Set(days).size > 3, 'changes over the days');
});

test('C8: boosted boss counts 3 kills and gets +250% loot (2.5 extra equipment rolls); another boss does not', () => {
  const s = hunt();
  s.world.boostedBoss = 'rat_king';
  killBoss(s, 'rat_king', 1);
  assert.equal(s.bossKills.rat_king, 3);
  killBoss(s, 'snake_king', 1);
  assert.equal(s.bossKills.snake_king, 1);
  assert.equal(Bosstiary.bonusFor(s, BOSSES.rat_king), 250);
  assert.equal(Bosstiary.bonusFor(s, BOSSES.snake_king), 25);
  let rolls = 0;
  for (let i = 0; i < 2000; i++) rolls += Bosstiary.extraEquipmentRolls(s, BOSSES.rat_king);
  assert.ok(rolls / 2000 > 2.4 && rolls / 2000 < 2.6, String(rolls / 2000));
});

test('C8: a boosted boss kill drops more equipment than a normal one', () => {
  const count = (boosted) => {
    const s = hunt();
    s.settings.autoSell = false;
    s.settings.autoEquip = false;
    s.world.boostedBoss = boosted ? 'rat_king' : 'snake_king';
    const before = s.inventory.filter((e) => ITEMS[e.id].kind === 'equipment').length;
    killBoss(s, 'rat_king', 40);
    return s.inventory.filter((e) => ITEMS[e.id].kind === 'equipment').reduce((a, e) => a + (e.count ?? 1), 0) - before;
  };
  assert.ok(count(true) > count(false) * 2);
});

test('C8: view: balance, bonus, boss with category, kills, next stage and points per stage', () => {
  const s = hunt();
  killBoss(s, 'rat_king', 30);
  const v = Bosstiary.bosstiaryView(s);
  assert.equal(v.points, 5);
  assert.equal(v.lootBonus, 25);
  assert.equal(v.boostedBoss, s.world.boostedBoss);
  const r = v.bosses.find((x) => x.id === 'rat_king');
  assert.equal(r.category, 'bane');
  assert.equal(r.kills, 30);
  assert.equal(r.stage, 1);
  assert.equal(r.next, 100);
  assert.deepEqual(r.stagePoints, [5, 15, 30]);
  assert.equal(v.bosses.length, Object.keys(BOSSES).length);
  const snap = buildSnapshot({ state: s, account: { id: 'a', accountType: 1 }, tuning: {}, speed: 1, lastSave: 0 });
  assert.equal(snap.bosstiary.points, 5);
});

test('C8: Ajustes has the category tiers and the boosted boss cooldown', () => {
  const g = tuningGroups().find((x) => x.id === 'bosstiary');
  for (const k of ['BOSSTIARY_ARCHFOE_TIER', 'BOSSTIARY_NEMESIS_TIER', 'BOOSTED_BOSS_COOLDOWN_DAYS']) assert.ok(g?.fields[k]?.label, k);
  assert.equal(B.BOOSTED_BOSS_COOLDOWN_DAYS, 0);
});

// --- save -------------------------------------------------------------------

test('C8: a v39 save gets an empty bosstiary and keeps it through serialize/parse', () => {
  const old = hunt();
  delete old.bosstiary;
  delete old.world.boostedBoss;
  old.version = 39;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.bosstiary, { points: 0, earned: 0, unlocked: {} });
  assert.equal(m.world.boostedBoss, Bosstiary.boostedBossFor(DAY));
  m.bosstiary.points = 15;
  m.bosstiary.unlocked.rat_king = 2;
  const back = deserialize(serialize(m, 1)).state;
  assert.equal(back.bosstiary.points, 15);
  assert.equal(back.bosstiary.unlocked.rat_king, 2);
});

test('C8 UI: Bosstiary is a Cyclopedia tab; it shows the balance, the bonus and each boss with its stages', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { cyclopediaTabs } = await import('../src/ui/cyclopedia-view.js');
  assert.ok(cyclopediaTabs().some((t) => t.id === 'bosstiary'));
  const { bosstiaryTabView } = await import('../src/ui/bosstiary-view.js');
  const s = hunt();
  s.world.boostedBoss = 'archdemon';
  killBoss(s, 'rat_king', 25);
  const nodes = bosstiaryTabView({ data: Bosstiary.bosstiaryView(s), sprite: () => document.createElement('canvas') });
  const text = nodes.map((n) => n.textContent).join(' ');
  assert.match(text, /Boss points: 5/);
  assert.match(text, /\+25%/);
  const rows = findAll(nodes[1], (n) => n.classList?.contains('bss-row'));
  assert.equal(rows.length, Object.keys(BOSSES).length);
  const rat = rows.find((r) => r.attributes['data-boss'] === 'rat_king');
  assert.match(rat.textContent, /Bane/);
  assert.match(rat.textContent, /25 \/ 100/);
  assert.equal(findAll(rat, (n) => n.classList?.contains('bss-stage') && n.classList.contains('on')).length, 1);
  assert.match(rows.find((r) => r.attributes['data-boss'] === 'archdemon').textContent, /boss do dia/);
});
