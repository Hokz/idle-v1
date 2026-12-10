// Hunt Analyser: loot/h, damage dealt and taken by element and by source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step, view } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';

const hunt = (vocation, huntId, minutes) => {
  const s0 = createCharacter({ name: 'T', vocation, level: 30, seed: 7 });
  s0.settings.refillList = [];
  let s = selectHunt(s0, huntId);
  for (let t = 0; t < minutes * 60000; t += 100) s = step(s, 100);
  return s;
};

test('damage by source and element adds up; taken matches the HP lost to creatures', () => {
  const s = hunt('knight', 'rats', 10);
  const { dealt, taken } = view(s).session.damage;
  assert.ok(dealt.total > 0 && taken.total > 0);
  assert.ok(dealt.perHour > 0);
  const sum = (l) => l.reduce((a, [, n]) => a + n, 0);
  for (const d of [dealt, taken]) assert.equal(sum(d.byElement), d.total), assert.equal(sum(d.bySource), d.total);
  assert.ok(dealt.bySource.some(([k]) => k === 'Ataque básico'));
  assert.ok(taken.bySource.every(([k]) => typeof k === 'string' && k !== 'Ataque básico'), 'taken comes from creatures');
  const nonMana = taken.byElement.filter(([e]) => e !== 'manadrain');
  assert.equal(sum(nonMana), s.session.damageTaken);
  assert.ok(dealt.byElement.every((a, i, l) => i === 0 || l[i - 1][1] >= a[1]), 'biggest first');
});

test('spells count under their own name and element; loot/h counts gold and items', () => {
  const s = hunt('sorcerer', 'rats', 10);
  const v = view(s).session;
  assert.ok(v.damage.dealt.bySource.some(([k]) => k !== 'Ataque básico'), 'a spell shows by name');
  assert.ok(s.session.lootValue > 0 && v.lootPerHour > 0);
});

test('the Analyser ⟲ clears the damage and the loot value', () => {
  const s = hunt('knight', 'rats', 5);
  const t = execute({ state: s, account: s.account, env: {} }, { type: 'resetSession', accountId: s.account.id, args: { scope: 'analyser' } }).state;
  const v = view(t).session;
  assert.equal(v.damage.dealt.total, 0);
  assert.equal(v.damage.taken.total, 0);
  assert.equal(v.lootPerHour, 0);
});
