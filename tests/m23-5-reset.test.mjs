// M23.5: reset of Hunt Analyser and Loot da sessão: only the session counters.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { resetControl } from '../src/ui/reset-control.js';
import { installFakeDom, findAll } from './fake-dom.mjs';

const hunted = () => {
  const s0 = createCharacter({ name: 'T', vocation: 'knight', level: 30, seed: 4 });
  s0.settings.refillList = [];
  s0.settings.autoSell = false;
  s0.settings.lootBlacklist = ['worm'];
  let s = selectHunt(s0, 'rats');
  for (let t = 0; t < 10 * 60000; t += 100) s = step(s, 100);
  return s;
};
const run = (s, args) => execute({ state: s, account: s.account, env: {} }, { type: 'resetSession', accountId: s.account.id, args });
const character = (s) => JSON.stringify([s.player, s.gold, s.inventory, s.equipment, s.huntId]);

test('analyser reset: XP/h, kills, time and gold of the session go to 0; the character does not change', () => {
  const s = hunted();
  assert.ok(s.session.kills > 0 && s.session.xp > 0);
  const r = run(s, { scope: 'analyser' });
  assert.equal(r.result.ok, true);
  const t = r.state;
  const v = view(t).session;
  assert.equal(v.xpPerHour, 0);
  assert.equal(t.session.kills, 0);
  assert.equal(t.session.timeMs, 0);
  assert.equal(t.session.gold, 0);
  assert.equal(t.session.damageTaken, 0);
  assert.equal(character(t), character(s));
  assert.deepEqual(t.session.loot, s.session.loot, 'Loot da sessão has its own button');
  // the hunt goes on and counts again
  let u = t;
  for (let i = 0; i < 600; i++) u = step(u, 100);
  assert.ok(u.session.timeMs > 0);
});

test('loot reset: the session list and ignorado go to 0; analyser and character stay', () => {
  const s = hunted();
  assert.ok(s.session.loot.length > 0 || s.session.ignored.items > 0);
  const t = run(s, { scope: 'loot' }).state;
  assert.deepEqual(t.session.loot, []);
  assert.deepEqual(t.session.ignored, { items: 0, value: 0 });
  assert.equal(t.session.kills, s.session.kills);
  assert.equal(character(t), character(s));
});

test('a bad scope is refused', () => {
  const s = hunted();
  assert.equal(run(s, { scope: 'tudo' }).result.ok, false);
});

test('⟲ asks inline (Sim / Não) before sending the command', () => {
  installFakeDom();
  const calls = [];
  const box = resetControl({ scope: 'loot', act: (t, a) => calls.push([t, a]) });
  const btn = (name) => findAll(box, (n) => n.name === name)[0];
  const ev = { stopPropagation() {} };
  btn('reset-ask').dispatch('click', ev);
  assert.match(box.textContent, /Zerar contadores\?/);
  btn('reset-no').dispatch('click', ev);
  assert.deepEqual(calls, []);
  assert.ok(btn('reset-ask'));
  btn('reset-ask').dispatch('click', ev);
  btn('reset-yes').dispatch('click', ev);
  assert.deepEqual(calls, [['resetSession', { scope: 'loot' }]]);
  assert.ok(btn('reset-ask'), 'back to ⟲');
});
