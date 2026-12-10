// C7: Task Board — bounty tasks, weekly tasks, the Bounty Talisman.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, STATE_VERSION, deliverTask, equip, _rewardForTests as reward } from '../src/engine/engine.js';
import * as Tasks from '../src/engine/tasks.js';
import { onCreatureKilled } from '../src/engine/hunting.js';
import { serverSave } from '../src/engine/world.js';
import { execute } from '../src/engine/commands.js';
import { addItem } from '../src/engine/items.js';
import { migrate, serialize, deserialize } from '../src/save/save.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { SLOTS } from '../src/data/items.js';

const char = (o = {}) => createCharacter({ name: 'T', vocation: 'knight', level: 60, seed: 9, ...o });
const cmd = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });
const bountyOn = (s, monsterId, o = {}) => { s.tasks.bounty = { monsterId, difficulty: 'beginner', tier: 'normal', need: 50, killed: 0, ...o }; return s; };

test('Master gold: 27 x 4 = 108 bounty points; Silver doubles', () => {
  assert.equal(Tasks.bountyPoints({ difficulty: 'master', tier: 'gold' }), 108);
  assert.equal(Tasks.bountyPoints({ difficulty: 'adept', tier: 'silver' }), 14);
  assert.deepEqual(Object.values(Tasks.DIFFICULTIES).map((d) => [d.kills.join('-'), d.points, d.tokens]),
    [['50-100', 3, 1], ['100-200', 7, 1], ['200-400', 16, 1], ['300-600', 27, 1]]);
});

test('taking a task: a creature of the difficulty, kills within the range, by seed', () => {
  const s = char();
  Tasks.takeBounty(s, 'adept');
  const b = s.tasks.bounty;
  assert.ok(Tasks.TASK_CREATURES.adept.length && b.need >= 100 && b.need <= 200);
  assert.throws(() => Tasks.takeBounty(s, 'beginner'), /Termine ou troque/);
  const t = char();
  Tasks.takeBounty(t, 'adept');
  assert.deepEqual(t.tasks.bounty, b, 'same day, same draw');
});

test('killing the task creature counts 1; another creature does not; the end pays points and a token', () => {
  const s = bountyOn(char(), 'rat', { need: 2 });
  onCreatureKilled(s, MONSTERS.cave_rat, {});
  assert.equal(s.tasks.bounty.killed, 0);
  onCreatureKilled(s, MONSTERS.rat, {});
  assert.equal(s.tasks.bounty.killed, 1);
  const ev = onCreatureKilled(s, MONSTERS.rat, {});
  assert.equal(s.tasks.bounty, null);
  assert.deepEqual([s.tasks.points, s.tasks.tokens], [3, 1]);
  assert.ok(ev.some((e) => e.kind === 'bountyDone' && e.points === 3));
});

test('a completed task gives its XP through reward()', () => {
  const s = bountyOn(selectHunt(char(), 'rats'), 'rat', { need: 1 });
  const before = s.player.xp;
  const c = { uid: 7, id: 'rat', hp: 0, maxHp: 20, x: 1, y: 1 };
  s.creatures.push(c);
  reward(s, VOCATIONS.knight, c, MONSTERS.rat, false);
  assert.ok(s.player.xp - before >= Tasks.taskXp(60, 'beginner'));
  assert.ok(s.log.some((l) => /Bounty task de Rat completa/.test(l.text)));
});

test('reroll: a token first, then bounty points', () => {
  const s = bountyOn(char(), 'rat');
  s.tasks.tokens = 1;
  Tasks.rerollBounty(s);
  assert.equal(s.tasks.tokens, 0);
  assert.throws(() => Tasks.rerollBounty(s), /1 reroll token ou 5 bounty points/);
  s.tasks.points = 5;
  Tasks.rerollBounty(s);
  assert.equal(s.tasks.points, 0);
});

test('talisman: with double bestiary at the top, a kill counts 2 in the bestiary (only the task creature, only worn)', () => {
  const s = bountyOn(char(), 'rat', { need: 1000 });
  s.tasks.talisman.bestiary = 10;
  onCreatureKilled(s, MONSTERS.rat, {});
  assert.equal(s.bestiary.kills.rat, 1, 'not worn');
  addItem(s, Tasks.TALISMAN_ID, 1);
  const w = equip(s, Tasks.TALISMAN_ID);
  assert.equal(w.equipment.extra, Tasks.TALISMAN_ID);
  onCreatureKilled(w, MONSTERS.rat, {});
  assert.equal(w.bestiary.kills.rat, 3);
  onCreatureKilled(w, MONSTERS.cave_rat, {});
  assert.equal(w.bestiary.kills.cave_rat, 1);
  assert.equal(Tasks.talismanPercent(w, 'bestiary'), 100);
  // a stage crossed by the double count still opens (9 -> 11 passes 10)
  w.bestiary.kills.rat = 9;
  assert.ok(onCreatureKilled(w, MONSTERS.rat, {}).some((e) => e.kind === 'bestiaryStage' && e.stage === 1));
});

test('talisman upgrades: linear cost in bounty points, up to the wiki ceilings', () => {
  const s = char();
  s.tasks.points = 30;
  Tasks.upgradeTalisman(s, 'damage');
  Tasks.upgradeTalisman(s, 'damage');
  assert.equal(s.tasks.points, 0, '10 + 20');
  assert.equal(Tasks.talismanPercent(s, 'damage'), 10);
  assert.throws(() => Tasks.upgradeTalisman(s, 'damage'), /custa 30 e você tem 0/);
  s.tasks.talisman.damage = 10;
  assert.equal(Tasks.talismanPercent(s, 'damage'), 50);
  assert.throws(() => Tasks.upgradeTalisman(s, 'damage'), /no máximo/);
  addItem(s, Tasks.TALISMAN_ID, 1);
  const w = bountyOn(equip(s, Tasks.TALISMAN_ID), 'rat');
  assert.equal(Tasks.damageUp(w, 'rat', 100), 150);
  assert.equal(Tasks.damageUp(w, 'troll', 100), 100);
});

test('weekly: 6 kill + 6 delivery, new on Monday by worldDay; two turns in 14 days', () => {
  const monday = 20797 + ((1 - ((20797 + 4) % 7) + 7) % 7); // the first Monday from 2026-12-10
  assert.equal((monday + 4) % 7, 1);
  let s = serverSave(char(), monday - 1);
  const weeks = new Set([s.tasks.weekly.week]);
  let turns = 0;
  for (let d = monday; d < monday + 14; d++) {
    const before = s.tasks.weekly.week;
    s = serverSave(s, d);
    if (s.tasks.weekly.week !== before) turns++;
    weeks.add(s.tasks.weekly.week);
    assert.ok(s.tasks.weekly.kill.length <= 6 && s.tasks.weekly.delivery.length <= 6);
  }
  assert.equal(turns, 2);
  assert.equal(s.tasks.weekly.kill.length, 6);
  assert.equal(s.tasks.weekly.delivery.length, 6);
});

test('weekly kill task completes once; delivery takes the items in the lobby and gives XP', () => {
  let s = char();
  const k = s.tasks.weekly.kill[0];
  k.need = 2;
  onCreatureKilled(s, MONSTERS[k.monsterId], {});
  const ev = onCreatureKilled(s, MONSTERS[k.monsterId], {});
  assert.ok(k.done && ev.some((e) => e.kind === 'weeklyKillDone'));
  assert.ok(!onCreatureKilled(s, MONSTERS[k.monsterId], {}).some((e) => e.kind === 'weeklyKillDone'));
  const d = s.tasks.weekly.delivery[0];
  assert.match(cmd(s, 'deliverTask', { i: 0 }).result.error, /Faltam/);
  addItem(s, d.itemId, d.need);
  const xp = s.player.xp;
  s = deliverTask(s, 0);
  assert.equal(s.player.xp - xp, Tasks.taskXp(60));
  assert.ok(s.tasks.weekly.delivery[0].done);
  assert.throws(() => deliverTask(s, 0), /já foi feita/);
});

test('task XP by the wiki formula, with the caps of each difficulty', () => {
  assert.equal(Tasks.taskXp(82), 25 * 82 * 82 - 75 * 82 + 100);
  assert.equal(Tasks.taskXp(200), Math.round(1994.008 * 200));
  assert.equal(Tasks.taskXp(500, 'beginner'), 200000);
});

test('save: old saves get the Task Board and the extra slot; tasks survive serialize/parse', () => {
  assert.ok(STATE_VERSION >= 38); // F1 bumped it to 39
  assert.ok(SLOTS.includes('extra'));
  const s = char();
  const old = structuredClone(s);
  delete old.tasks;
  delete old.equipment.extra;
  old.version = 37;
  const m = migrate(old);
  assert.equal(m.tasks.weekly.kill.length, 6);
  assert.equal(m.equipment.extra, null);
  bountyOn(s, 'rat');
  assert.deepEqual(deserialize(serialize(s, 1)).state.tasks, s.tasks);
});

test('Task Board window: three tabs; buttons send the commands', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { taskBoardView } = await import('../src/ui/tasks-view.js');
  const s = char();
  const sent = [];
  const view = {};
  let nodes = taskBoardView({ data: Tasks.tasksView(s), act: (t, a) => sent.push([t, a]), view, redraw: () => {} });
  assert.match(nodes.map((n) => n.textContent).join(' '), /Bounty points: 0/);
  findAll(nodes[2], (n) => n.classList?.contains('task-take'))[0].listeners.click[0]();
  assert.deepEqual(sent[0], ['bountyTake', { difficulty: 'beginner' }]);
  view.tab = 'weekly';
  nodes = taskBoardView({ data: Tasks.tasksView(s), act: () => {}, view, redraw: () => {} });
  assert.match(nodes[2].textContent, /Kill \(0\/6\).*Entrega no lobby \(0\/6\)/);
  view.tab = 'talisman';
  nodes = taskBoardView({ data: Tasks.tasksView(s), act: () => {}, view, redraw: () => {} });
  assert.match(nodes[2].textContent, /Progresso dobrado no Bestiary: 0%/);
});
