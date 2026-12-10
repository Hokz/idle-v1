// C2: Bestiary stages, charm points, what each stage reveals, the importer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, selectHunt, _rewardForTests as reward } from '../src/engine/engine.js';
import { onCreatureKilled } from '../src/engine/hunting.js';
import { stageOf, bestiaryView, bestiaryOverview, rarityOf } from '../src/engine/bestiary.js';
import { serialize, deserialize } from '../src/save/save.js';
import { BESTIARY, BESTIARY_GLOBAL } from '../src/data/bestiary.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { buildBestiary } from '../tools/import-bestiary.mjs';

const char = () => createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 3 });
const killN = (s, id, n) => { for (let i = 0; i < n; i++) onCreatureKilled(s, MONSTERS[id], {}); return s; };

test('Dragon (Medium): stages at 50/500/1000 and 25 charm points at 1000', () => {
  const e = BESTIARY.dragon;
  assert.equal(e.difficulty, 'Medium');
  for (const [k, st] of [[49, 0], [50, 1], [500, 2], [999, 2], [1000, 3]]) assert.equal(stageOf(e, k), st, `${k} kills`);
  const s = killN(char(), 'dragon', 999);
  assert.equal(s.bestiary.charmPoints, 0);
  const ev = onCreatureKilled(s, MONSTERS.dragon, {});
  assert.deepEqual(ev, [{ kind: 'bestiaryStage', id: 'dragon', stage: 3, charmPoints: 25 }]);
  assert.equal(s.bestiary.charmPoints, 25);
  assert.equal(s.bestiary.completed.dragon, true);
});

test('1500 Dragon kills still give 25 charm points (once per creature)', () => {
  const s = killN(char(), 'dragon', 1500);
  assert.equal(s.bestiary.charmPoints, 25);
  assert.equal(s.bestiary.charmPointsEarned, 25);
});

test('Rat (Trivial): 250 kills -> +5 charm points; stage events at 10 and 100', () => {
  const s = char();
  const stages = [];
  for (let i = 0; i < 250; i++) stages.push(...onCreatureKilled(s, MONSTERS.rat, {}).filter((e) => e.kind === 'bestiaryStage').map((e) => e.stage));
  assert.deepEqual(stages, [1, 2, 3]);
  assert.equal(s.bestiary.charmPoints, 5);
});

test('the console tells when a stage opens', () => {
  const s = selectHunt(char(), 'rats');
  s.bestiary.kills.rat = 9;
  const c = { uid: 99, id: 'rat', hp: 0, maxHp: 20, x: 1, y: 1 };
  s.creatures.push(c);
  reward(s, VOCATIONS.knight, c, MONSTERS.rat, false);
  assert.ok(s.log.some((l) => l.text === 'Bestiary: você liberou novos detalhes de Rat (estágio 1/3).'), s.log.map((l) => l.text).join('\n'));
});

test('bestiaryView: stage 1 hides modifiers and uncommon loot; stage 3 shows rare, very rare only once looted', () => {
  const s = char();
  assert.deepEqual(bestiaryView(s, 'dragon'), { id: 'dragon', known: false, kills: 0, stage: 0, cls: 'Dragon', animus: false });
  killN(s, 'dragon', 50);
  let v = bestiaryView(s, 'dragon');
  assert.equal(v.stage, 1);
  assert.equal(v.stats.hp, MONSTERS.dragon.hp);
  assert.equal(v.elements, undefined);
  assert.equal(v.locations, undefined);
  assert.ok(v.loot.length && v.loot.every((l) => ['always', 'common'].includes(l.rarity)));
  killN(s, 'dragon', 450);
  v = bestiaryView(s, 'dragon');
  assert.ok(v.elements && v.locations.length);
  assert.ok(v.loot.some((l) => l.rarity === 'uncommon') && !v.loot.some((l) => l.rarity === 'rare'));
  killN(s, 'dragon', 500);
  v = bestiaryView(s, 'dragon');
  assert.ok(v.loot.some((l) => l.rarity === 'rare'));
  assert.ok(!v.loot.some((l) => l.rarity === 'very rare'));
  const vr = MONSTERS.dragon.loot.find((l) => rarityOf(l.chance) === 'very rare');
  s.bestiary.seenLoot.dragon = { [vr.id]: true };
  v = bestiaryView(s, 'dragon');
  assert.deepEqual(v.loot.filter((l) => l.rarity === 'very rare').map((l) => l.id), [vr.id]);
});

test('rarity bands of the wiki', () => {
  assert.deepEqual([1, 0.25, 0.2499, 0.05, 0.01, 0.005, 0.0049].map(rarityOf), ['always', 'common', 'uncommon', 'uncommon', 'semi-rare', 'rare', 'very rare']);
});

test('the loot that drops is remembered for the bestiary', () => {
  const s = selectHunt(char(), 'rats');
  for (let i = 0; i < 30; i++) {
    const c = { uid: 100 + i, id: 'rat', hp: 0, maxHp: 20, x: 1, y: 1 };
    s.creatures.push(c);
    reward(s, VOCATIONS.knight, c, MONSTERS.rat, false);
  }
  assert.ok(s.bestiary.seenLoot.rat.gold_coin);
});

test('overview: per class of the game, with the global totals', () => {
  const s = killN(char(), 'rat', 250);
  const o = bestiaryOverview(s);
  const mammal = o.classes.find((c) => c.cls === 'Mammal');
  assert.equal(mammal.totalGlobal, 79);
  assert.equal(mammal.unlocked, 1);
  assert.equal(mammal.completed, 1);
  assert.equal(o.totalGlobal, 845);
  assert.equal(o.charmPoints, 5);
});

test('importer: every non-boss creature with a bestiary level is in; the file is up to date', async () => {
  const { text, warnings } = await buildBestiary();
  assert.equal(readFileSync(new URL('../src/data/bestiary.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), text, // a Windows checkout may have CRLF
    'src/data/bestiary.js is stale: npm run import:bestiary');
  const wiki = new Map(JSON.parse(readFileSync(new URL('../docs/ref/tibia_creatures.json', import.meta.url), 'utf8')).creatures.map((c) => [c.name, c]));
  for (const m of Object.values(MONSTERS)) {
    const c = wiki.get(m.name);
    if (c?.bestiarylevel) assert.equal(BESTIARY[m.id]?.difficulty, c.bestiarylevel, m.id);
    else { assert.equal(BESTIARY[m.id], undefined, m.id); assert.ok(warnings.some((w) => w.startsWith(m.name)), m.id); }
  }
  assert.equal(BESTIARY_GLOBAL.total, 845);
});

test('completed and charm points survive serialize/parse', () => {
  const s = killN(char(), 'rat', 250);
  const back = deserialize(serialize(s, 1)).state;
  assert.equal(back.bestiary.charmPoints, 5);
  assert.equal(back.bestiary.completed.rat, true);
});

test('Bestiary window: classes, a silhouette for an unknown creature, details only of what is unlocked', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { bestiaryWindowView } = await import('../src/ui/bestiary-view.js');
  const { buildSnapshot } = await import('../src/server/readmodel.js');
  const s = killN(char(), 'rat', 12);
  const data = buildSnapshot({ state: s, account: { id: 'a', accountType: 0 }, tuning: {}, speed: 1, lastSave: 0 }).bestiary;
  const sprite = () => document.createElement('canvas');
  const view = {};
  const text = (nodes) => nodes.map((n) => n.textContent).join(' ');
  let nodes = bestiaryWindowView({ data, sprite, itemName: (id) => id, view, redraw: () => {} });
  assert.match(text(nodes), /Charm points: 0/);
  assert.match(text(nodes), /Mammal/);
  view.cls = 'Mammal';
  nodes = bestiaryWindowView({ data, sprite, itemName: (id) => id, view, redraw: () => {} });
  assert.ok(findAll(nodes[2], (n) => n.classList?.contains('silhouette')).length >= 1, 'unknown creatures are silhouettes');
  view.id = 'rat';
  nodes = bestiaryWindowView({ data, sprite, itemName: (id) => id, view, redraw: () => {} });
  assert.match(text(nodes), /Vida 20/);
  assert.doesNotMatch(text(nodes), /Resistências/);
});
