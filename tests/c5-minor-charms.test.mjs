// C5: Minor Charms — echoes from buying majors, minor costs, the stage 2 rule,
// one major + one minor per creature, the save and the tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, STATE_VERSION } from '../src/engine/engine.js';
import * as Charms from '../src/engine/charms.js';
import { migrate } from '../src/save/save.js';
import { BESTIARY } from '../src/data/bestiary.js';

const char = () => createCharacter({ name: 'T', vocation: 'knight', level: 50, seed: 3 });
const kills = (s, id, n) => { s.bestiary.kills[id] = n; return s; };

test('buying a major up to stage 3 gives 50 + 100 + 200 = 350 echoes', () => {
  const s = char();
  s.bestiary.charmPoints = 1800;
  Charms.unlock(s, 'wound');
  assert.equal(s.charms.echoes, 50);
  Charms.upgrade(s, 'wound');
  assert.equal(s.charms.echoes, 150);
  Charms.upgrade(s, 'wound');
  assert.equal(s.charms.echoes, 350);
  assert.deepEqual([0, 1, 2].map(Charms.echoesFor), [50, 100, 200]);
});

test('a minor costs 100 / 150 / 225 echoes (475); not charm points', () => {
  const s = char();
  s.bestiary.charmPoints = 1e6;
  s.charms.echoes = 99;
  assert.throws(() => Charms.unlock(s, 'cripple'), /Faltam Minor Charm Echoes: Cripple custa 100 e você tem 99/);
  s.charms.echoes = 475;
  Charms.unlock(s, 'cripple');
  assert.equal(s.charms.echoes, 375);
  Charms.upgrade(s, 'cripple');
  Charms.upgrade(s, 'cripple');
  assert.equal(s.charms.echoes, 0);
  assert.equal(s.bestiary.charmPoints, 1e6, 'charm points untouched');
});

test('a minor goes on a creature from stage 2 of its Bestiary; stage 1 is refused', () => {
  const s = char();
  s.charms.echoes = 100;
  Charms.unlock(s, 'cripple');
  const [s1, s2] = BESTIARY.rat.stages;
  kills(s, 'rat', s1);
  assert.throws(() => Charms.assign(s, 'rat', 'cripple'), /estágio 2 do Bestiary de Rat/);
  kills(s, 'rat', s2);
  Charms.assign(s, 'rat', 'cripple');
  assert.equal(s.charms.minor.rat, 'cripple');
});

test('one major and one minor on the same creature; never two of the same kind', () => {
  const s = char();
  s.bestiary.charmPoints = 1e4;
  s.charms.echoes = 1e4;
  s.bestiary.completed.rat = true;
  kills(s, 'rat', BESTIARY.rat.stages[2]);
  for (const id of ['wound', 'dodge', 'cripple', 'numb']) Charms.unlock(s, id);
  Charms.assign(s, 'rat', 'wound');
  Charms.assign(s, 'rat', 'cripple');
  assert.throws(() => Charms.assign(s, 'rat', 'numb'), /Rat já tem o minor charm Cripple/);
  assert.throws(() => Charms.assign(s, 'rat', 'dodge'), /Rat já tem o charm Wound/);
  s.gold = 1e6;
  Charms.remove(s, 'rat', 'minor');
  assert.equal(s.charms.minor.rat, undefined);
  assert.equal(s.charms.assigned.rat, 'wound', 'the major stays');
});

test('save: C4 saves get the echoes of the majors they bought', () => {
  assert.equal(STATE_VERSION, 36);
  const s = char();
  s.version = 35;
  s.charms = { unlocked: { wound: 3, dodge: 1 }, assigned: {} };
  assert.deepEqual(migrate(s).charms, { unlocked: { wound: 3, dodge: 1 }, assigned: {}, minor: {}, echoes: 400 });
});

test('Charms tab: both balances and a section for the minors', async () => {
  const { installFakeDom } = await import('./fake-dom.mjs');
  installFakeDom();
  const { charmsTabView } = await import('../src/ui/charms-view.js');
  const s = char();
  s.charms.echoes = 120;
  const nodes = charmsTabView({ data: Charms.charmsView(s), names: {}, act: () => {}, view: { id: 'cripple' }, redraw: () => {} });
  const text = nodes.map((n) => n.textContent).join(' ');
  assert.match(text, /Minor Charm Echoes: 120/);
  assert.match(text, /Minor charms/);
  assert.match(text, /Desbloquear · 100/);
});
