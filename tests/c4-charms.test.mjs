// C4: Major Charms — data from the Canary, unlock/upgrade, assignment, the
// combat effects (offensive, Low Blow, Savage Blow, Dodge, Parry, Carnage), save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, selectHunt, step, STATE_VERSION, _castForTests as castAttack, _rewardForTests as reward } from '../src/engine/engine.js';
import * as Charms from '../src/engine/charms.js';
import { execute } from '../src/engine/commands.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';
import { CHARMS } from '../src/data/charms.js';
import { MONSTERS } from '../src/data/monsters.js';
import { SPELLS } from '../src/data/spells.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { buildCharms } from '../tools/import-charms.mjs';
import * as B from '../src/data/balance.js';

const char = (o = {}) => createCharacter({ name: 'T', vocation: 'knight', level: 300, seed: 11, ...o });
const withPoints = (s, n) => { s.bestiary.charmPoints = n; return s; };
const complete = (s, ...ids) => { for (const id of ids) s.bestiary.completed[id] = true; return s; };
// forces a charm's chance in a test (CHARMS is the generated table)
function forced(id, chance, fn) {
  const old = CHARMS[id].chance;
  CHARMS[id].chance = [chance, chance, chance];
  try { return fn(); } finally { CHARMS[id].chance = old; }
}
const cmd = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });

test('importer: the generated file is up to date; majors by cost; decimal chances fixed', () => {
  assert.equal(readFileSync(new URL('../src/data/charms.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), buildCharms().text,
    'src/data/charms.js is stale: npm run import:charms');
  const majors = Object.fromEntries(Object.values(CHARMS).filter((c) => c.tier === 'major').map((c) => [c.name, c.cost.join('/')]));
  assert.deepEqual(majors, {
    Wound: '240/360/1200', Enflame: '400/600/2000', Poison: '240/360/1200', Freeze: '320/480/1600', Zap: '320/480/1600',
    Curse: '360/540/1800', Parry: '400/600/2000', Dodge: '240/360/1200', 'Low Blow': '800/1200/4000', 'Divine Wrath': '600/900/3000',
    'Savage Blow': '800/1200/4000', Carnage: '600/900/3000', Overpower: '600/900/3000', Overflux: '600/900/3000',
  });
  assert.deepEqual(CHARMS.vampiric_embrace.chance, [1.6, 2.4, 3.2]);
  assert.deepEqual(CHARMS.voids_call.chance, [0.8, 1.2, 1.6]);
  assert.ok(Object.values(CHARMS).filter((c) => c.tier === 'minor').every((c) => c.cost.join() === '100,150,225'));
});

test('Wound stage 3 against Demon: 11% chance, 410 damage (5% of 8200), physical', () => {
  const s = complete(withPoints(char(), 1800), 'demon');
  Charms.unlock(s, 'wound');
  Charms.upgrade(s, 'wound');
  Charms.upgrade(s, 'wound');
  assert.equal(Charms.chanceOf(s, 'wound'), 11);
  assert.equal(CHARMS.wound.element, 'physical');
  assert.equal(Charms.offensiveRaw(CHARMS.wound, 300, MONSTERS.demon.hp), 410);
  // [CANARY iobestiary.cpp] limited to 2x the level: level 100 -> 200
  assert.equal(Charms.offensiveRaw(CHARMS.wound, 100, MONSTERS.demon.hp), 200);
  // Demon resists physical 25%: the number shown is 308
  Charms.assign(s, 'demon', 'wound');
  const h = forced('wound', 100, () => Charms.onPlayerHit(s, { id: 'demon', maxHp: 8200 }));
  assert.deepEqual([h.raw, h.dmg, h.element], [410, 308, 'physical']);
});

test('Monte Carlo, fixed seed, 100,000 hits: the frequency is within ±0.5 pp of the chance', () => {
  const s = complete(withPoints(char(), 1800), 'demon');
  for (let i = 0; i < 3; i++) Charms.upgrade(s, 'wound');
  Charms.assign(s, 'demon', 'wound');
  let n = 0;
  for (let i = 0; i < 100000; i++) if (Charms.onPlayerHit(s, { id: 'demon', maxHp: 8200 })) n++;
  assert.ok(Math.abs(n / 1000 - 11) <= 0.5, `${n / 1000}%`);
});

test('elemental resistance: Enflame on a creature immune to fire deals 0; neutral ignores it', () => {
  assert.equal(MONSTERS.demon.elements.fire, 100);
  const s = complete(withPoints(char(), 2000), 'demon');
  Charms.unlock(s, 'enflame');
  Charms.assign(s, 'demon', 'enflame');
  const h = forced('enflame', 100, () => Charms.onPlayerHit(s, { id: 'demon', maxHp: 8200 }));
  assert.equal(h.dmg, 0);
  assert.equal(Charms.resisted(100, 'neutral', { neutral: 100 }), 100);
  // Overpower: min(8% of the creature, 5% of the character's max HP), resistances ignored
  assert.equal(Charms.offensiveRaw(CHARMS.overpower, 300, 8200, { hp: 4000 }), 200);
  assert.equal(Charms.offensiveRaw(CHARMS.overflux, 300, 1000, { mana: 9000 }), 80);
});

test('assignment: refused with the bestiary incomplete, two charms on one creature, one charm on two', () => {
  const s = withPoints(char(), 5000);
  Charms.unlock(s, 'wound');
  Charms.unlock(s, 'dodge');
  assert.throws(() => Charms.assign(s, 'rat', 'wound'), /Complete o Bestiary de Rat/);
  complete(s, 'rat', 'troll');
  Charms.assign(s, 'rat', 'wound');
  assert.throws(() => Charms.assign(s, 'rat', 'dodge'), /Rat já tem o charm Wound/);
  assert.throws(() => Charms.assign(s, 'troll', 'wound'), /Wound já está em Rat/);
  assert.throws(() => Charms.assign(s, 'troll', 'parry'), /Desbloqueie Parry/);
  Charms.assign(s, 'troll', 'dodge');
  // taking it off costs level x 100 gold, x 0.75 with the Charm Expansion
  s.gold = 0;
  assert.throws(() => Charms.remove(s, 'rat'), /Remover custa 22500 gold/);
  s.gold = 30000;
  assert.equal(Charms.remove(s, 'rat'), 22500);
  assert.equal(s.gold, 7500);
  assert.equal(s.charms.assigned.rat, undefined);
});

test('unlock without points is refused; the cost leaves the balance; stage 3 is the last', () => {
  const s = withPoints(char(), 239);
  assert.throws(() => Charms.unlock(s, 'wound'), /custa 240 e você tem 239/);
  s.bestiary.charmPoints = 1800;
  assert.equal(Charms.unlock(s, 'wound'), 1);
  assert.equal(s.bestiary.charmPoints, 1560);
  assert.throws(() => Charms.unlock(s, 'wound'), /já está desbloqueado/);
  Charms.upgrade(s, 'wound');
  Charms.upgrade(s, 'wound');
  assert.equal(s.bestiary.charmPoints, 0);
  assert.throws(() => Charms.upgrade(s, 'wound'), /estágio máximo/);
  assert.throws(() => Charms.upgrade(s, 'nope'), /charm desconhecido/);
});

test('commands: unlock, assign and remove through the command layer, errors as text', () => {
  let s = complete(withPoints(char(), 240), 'rat');
  s = cmd(s, 'charmUpgrade', { id: 'wound' }).state;
  assert.equal(s.charms.unlocked.wound, 1);
  assert.match(cmd(s, 'charmUpgrade', { id: 'wound' }).result.error, /Faltam charm points/);
  s = cmd(s, 'charmAssign', { monsterId: 'rat', id: 'wound' }).state;
  assert.equal(s.charms.assigned.rat, 'wound');
  s.gold = 1e6;
  s = cmd(s, 'charmRemove', { monsterId: 'rat' }).state;
  assert.equal(s.charms.assigned.rat, undefined);
});

test('Low Blow changes the critical chance and nothing else; Savage Blow the critical damage', () => {
  const s = complete(withPoints(char(), 1e5), 'demon');
  Charms.unlock(s, 'low_blow');
  Charms.upgrade(s, 'low_blow'); // stage 2: +8%
  const rate = (st) => { let c = 0; for (let i = 0; i < 100000; i++) if (Charms.critical(st, 'demon').crit) c++; return c / 1000; };
  const before = rate(s);
  Charms.assign(s, 'demon', 'low_blow');
  const after = rate(s);
  // 5% then, if it failed, 5% + 8% [CANARY combat.cpp]: 5 + 95 x 0.13 = 17.35%
  assert.ok(Math.abs(before - 5) < 0.5, `${before}`);
  assert.ok(Math.abs(after - 17.35) < 0.5, `${after}`);
  assert.equal(Charms.critical(s, 'demon', { crit: true }).mult, 1 + B.CRIT_BONUS / 10000, 'same critical damage');
  assert.equal(forced('low_blow', 100, () => Charms.onPlayerHit(s, { id: 'demon', maxHp: 8200 })), null, 'no damage of its own');
  assert.equal(Charms.onCreatureAttack(s, 'demon'), null);
  Charms.remove(Object.assign(s, { gold: 1e9 }), 'demon');
  Charms.unlock(s, 'savage_blow');
  Charms.assign(s, 'demon', 'savage_blow');
  assert.equal(Charms.critical(s, 'demon', { crit: true }).mult, 1 + (B.CRIT_BONUS + 2000) / 10000, '+20% critical damage at stage 1');
});

// a knight in the Rats hunt with creatures around; every rat with the charm
function ratsFight(charm) {
  let s = char({ level: 100 });
  s.settings.refillList = [];
  s = complete(withPoints(s, 1e5), 'rat', 'cave_rat');
  Charms.unlock(s, charm);
  Charms.assign(s, 'rat', charm);
  return selectHunt(s, 'rats');
}

test('area: only the main target triggers the offensive charm, once per cast', () => {
  const s = ratsFight('wound');
  const foes = [0, 1, 2, 3].map((i) => ({ uid: 900 + i, id: 'rat', hp: 1e6, maxHp: 1e6, x: s.pos.x + 1, y: s.pos.y + i - 1 }));
  s.monster = foes[0];
  s.creatures.push(...foes.slice(1));
  s.player.mana = 1e5;
  forced('wound', 100, () => castAttack(s, VOCATIONS.knight, { id: 'berserk', ...SPELLS.berserk }, { hits: foes, cells: [] }));
  const wound = s.log.filter((l) => /Wound \(charm\)/.test(l.text));
  assert.equal(wound.length, 1, wound.map((l) => l.text).join(' | '));
  assert.match(wound[0].text, /200 de dano físico em Rat/, '2 x level 100');
  assert.equal(s.session.dealt['Charm Wound'].physical, 200);
});

test('Dodge: the attacks of that creature do nothing; Parry reflects what the character takes', () => {
  let s = ratsFight('dodge');
  forced('dodge', 100, () => { for (let t = 0; t < 5 * 60000; t += 100) s = step(s, 100); });
  assert.equal(Object.values(s.session.taken?.Rat ?? {}).reduce((a, n) => a + n, 0), 0, 'no damage from rats');
  assert.ok(s.log.some((l) => /esquiva do ataque de Rat \(Dodge\)/.test(l.text)));
  s = ratsFight('parry');
  s.player.skills.shielding.value = 10; // let rats hit
  forced('parry', 100, () => { for (let t = 0; t < 5 * 60000; t += 100) s = step(s, 100); });
  const taken = Object.values(s.session.taken?.Rat ?? {}).reduce((a, n) => a + n, 0);
  assert.ok(taken > 0, 'the character still takes the damage');
  assert.equal(s.session.dealt['Charm Parry'].neutral, taken, 'all of it goes back to the rats');
});

test('Carnage: a kill hurts the creatures on the 4 squares around (no diagonal), once', () => {
  const s = ratsFight('carnage');
  s.creatures = [];
  const dead = { uid: 1, id: 'rat', hp: 0, maxHp: 1000, x: 10, y: 10 };
  const side = { uid: 2, id: 'rat', hp: 150, maxHp: 1000, x: 11, y: 10 };
  const diag = { uid: 3, id: 'rat', hp: 150, maxHp: 1000, x: 11, y: 11 };
  const next = { uid: 4, id: 'rat', hp: 100, maxHp: 1000, x: 12, y: 10 };
  s.creatures.push(dead, side, diag, next);
  forced('carnage', 100, () => reward(s, VOCATIONS.knight, dead, MONSTERS.rat, false));
  assert.equal(side.hp, 0, '15% of 1000 = 150 (cap 6 x 100)');
  assert.equal(diag.hp, 150);
  assert.equal(next.hp, 100, 'a creature killed by Carnage does not trigger another');
  assert.equal(s.log.filter((l) => /Carnage/.test(l.text)).length, 1);
});

test('save: an old save migrates with no charms; charms survive serialize/parse', () => {
  assert.ok(STATE_VERSION >= 35);
  const s = char();
  const old = structuredClone(s);
  delete old.charms;
  old.version = 34;
  assert.deepEqual(migrate(old).charms, { unlocked: {}, assigned: {}, minor: {}, echoes: 0 });
  complete(withPoints(s, 240), 'rat');
  Charms.unlock(s, 'wound');
  Charms.assign(s, 'rat', 'wound');
  const back = deserialize(serialize(s, 1)).state;
  assert.deepEqual(back.charms, { unlocked: { wound: 1 }, assigned: { rat: 'wound' }, minor: {}, echoes: 50 });
});

test('the Charms tab view: balance, the majors with the next cost, completed creatures', () => {
  const s = complete(withPoints(char(), 300), 'rat');
  Charms.unlock(s, 'wound');
  const v = Charms.charmsView(s);
  assert.equal(v.charmPoints, 60);
  assert.equal(v.majors.length, 14);
  const w = v.majors.find((c) => c.id === 'wound');
  assert.deepEqual([w.stage, w.next], [1, 360]);
  assert.deepEqual(v.completed, ['rat']);
});

test('Charms tab: balance on top, buy and assign buttons send the commands', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { charmsTabView } = await import('../src/ui/charms-view.js');
  const s = complete(withPoints(char(), 300), 'rat');
  Charms.unlock(s, 'wound');
  const sent = [];
  const view = { id: 'wound' };
  const nodes = charmsTabView({ data: Charms.charmsView(s), names: { rat: 'Rat' }, act: (type, args) => sent.push([type, args]), view, redraw: () => {} });
  const text = nodes.map((n) => n.textContent).join(' ');
  assert.match(text, /Charm points: 60/);
  assert.match(text, /Evoluir · 360/);
  const btn = (cls) => findAll(nodes[1], (n) => n.classList?.contains(cls))[0];
  assert.ok(btn('charm-buy').attributes.disabled !== undefined, 'not enough points: disabled');
  btn('charm-assign').listeners.click[0]();
  assert.deepEqual(sent, [['charmAssign', { monsterId: 'rat', id: 'wound' }]]);
});
