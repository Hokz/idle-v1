// C6: Prey — bonus values (oracles), lists, the 2-hour timer, rerolls, hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, selectHunt, step, STATE_VERSION, _rewardForTests as reward } from '../src/engine/engine.js';
import * as Prey from '../src/engine/prey.js';
import { experienceFor } from '../src/engine/experience.js';
import { serverSave } from '../src/engine/world.js';
import { execute } from '../src/engine/commands.js';
import { migrate, serialize, deserialize } from '../src/save/save.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';

const char = (o = {}) => createCharacter({ name: 'T', vocation: 'knight', level: 60, seed: 5, ...o });
const cmd = (s, type, args) => execute({ state: s, account: s.account, env: {} }, { type, accountId: s.account.id, args });
// slot 0 on `id` with a fixed bonus
function preyOn(s, id, bonus, value) {
  const slot = s.prey.slots[0];
  slot.list = [id, ...slot.list.filter((x) => x !== id)];
  for (const x of s.prey.slots.slice(1)) x.list = x.list.filter((y) => y !== id);
  Prey.select(s, 0, id);
  Object.assign(slot, { bonus, value });
  return s;
}

const ORACLES = JSON.parse(readFileSync(new URL('../docs/ref/tibia/oraculos_testes.json', import.meta.url), 'utf8'));
const list = Array.isArray(ORACLES) ? ORACLES : ORACLES.oraculos ?? Object.values(ORACLES)[0];
test('oracles OR-036 to OR-040: prey(type, value) in %', () => {
  const type = { dmg: 'damage', red: 'defense', xp: 'xp', loot: 'loot' };
  const ids = ['OR-036', 'OR-037', 'OR-038', 'OR-039', 'OR-040'];
  for (const o of list.filter((x) => ids.includes(x.id))) assert.equal(Prey.bonusPercent(type[o.entrada.tipo], o.entrada.valor), o.esperado, o.id);
  assert.equal(list.filter((x) => ids.includes(x.id)).length, 5);
  assert.equal(Prey.bonusPercent('damage', 1), 7);
  assert.equal(Prey.bonusPercent('defense', 1), 12);
  assert.equal(Prey.bonusPercent('loot', 1), 13);
});

test('lists: 9 creatures, 3 per XP band; never the same creature in two slots; same day, same list', () => {
  const a = char(), b = char({ seed: 99 });
  assert.deepEqual(a.prey.slots.map((x) => x.list), b.prey.slots.map((x) => x.list), 'the day decides, not the seed');
  const all = a.prey.slots.flatMap((x) => x.list);
  assert.equal(new Set(all).size, all.length);
  const bands = Prey.bands();
  for (const x of a.prey.slots) {
    assert.equal(x.list.length, 9);
    for (const band of bands) assert.equal(x.list.filter((id) => band.includes(id)).length, 3);
  }
  assert.throws(() => Prey.select(a, 1, a.prey.slots[0].list[0]), /não está na lista/);
});

test('bonus: damage v1 = 7%, v10 = 25%; XP v10 = +40% in the additive group', () => {
  const s = preyOn(char({ level: 100 }), 'dragon', 'xp', 10);
  const xp = experienceFor(s, MONSTERS.dragon);
  assert.equal(xp.parts.prey, 0.4);
  assert.equal(xp.final, Math.round(MONSTERS.dragon.xp * 1.4));
  const low = preyOn(char({ level: 20 }), 'dragon', 'xp', 10);
  assert.equal(experienceFor(low, MONSTERS.dragon).final, Math.round(MONSTERS.dragon.xp * (1 + 0.5 + 0.4)), 'summed with the low level bonus');
  const d = preyOn(char(), 'dragon', 'damage', 1);
  assert.equal(Prey.damageUp(d, 'dragon', 100), 107);
  d.prey.slots[0].value = 10;
  assert.equal(Prey.damageUp(d, 'dragon', 100), 125);
  assert.equal(Prey.damageUp(d, 'rat', 100), 100, 'only that creature');
  const r = preyOn(char(), 'dragon', 'defense', 10);
  assert.equal(Prey.damageDown(r, 'dragon', 100), 70);
});

test('loot v10 = 40% chance of a second loot table: 20,000 kills give ~1.4x the items (±5%)', () => {
  const kills = (s) => {
    const before = s.session.items;
    s.settings.autoSell = false;
    for (let i = 0; i < 20000; i++) {
      const c = { uid: 1e6 + i, id: 'rotworm', hp: 0, maxHp: 65, x: 1, y: 1 };
      s.creatures.push(c);
      reward(s, VOCATIONS.knight, c, MONSTERS.rotworm, false);
      s.inventory = [];
      s.corpses = [];
      s.log = [];
      s.fx = [];
    }
    return s.session.items - before + s.session.gold;
  };
  const plain = kills(selectHunt(char({ level: 600 }), 'rats'));
  const withPrey = kills(selectHunt(preyOn(char({ level: 600 }), 'rotworm', 'loot', 10), 'rats'));
  const ratio = withPrey / plain;
  assert.ok(Math.abs(ratio - 1.4) <= 0.07, `${ratio}`);
});

test('the 2 hours run killing another creature, not in the lobby; at the end the creature leaves', () => {
  let s = preyOn(char(), 'dragon', 'damage', 5);
  s.settings.refillList = [];
  for (let t = 0; t < 60000; t += 100) s = step(s, 100);
  assert.equal(s.prey.slots[0].msLeft, Prey.BONUS_MS, 'the lobby does not count');
  s = selectHunt(s, 'rats');
  for (let t = 0; t < 60000; t += 100) s = step(s, 100);
  assert.ok(Prey.BONUS_MS - s.prey.slots[0].msLeft >= 50000, 'hunting rats counts');
  s.prey.slots[0].msLeft = 200;
  for (let t = 0; t < 1000; t += 100) s = step(s, 100);
  assert.equal(s.prey.slots[0].monsterId, null);
  assert.ok(!s.prey.slots[0].list.includes('dragon'));
});

test('reroll: free once per server save day, else 150 gold per level', () => {
  let s = char({ level: 60 });
  const first = s.prey.slots[1].list.join();
  assert.equal(cmd(s, 'preyReroll', { slot: 1 }).result.error, 'A nova lista custa 9000 gold.');
  s.gold = 9000;
  s = cmd(s, 'preyReroll', { slot: 1 }).state;
  assert.equal(s.gold, 0);
  assert.notEqual(s.prey.slots[1].list.join(), first);
  s = serverSave(s, (s.world.day ?? 0) + 1);
  assert.ok(Prey.preyView(s).slots[1].freeReroll);
  s = cmd(s, 'preyReroll', { slot: 1 }).state;
  assert.equal(s.gold, 0, 'free');
  assert.ok(!Prey.preyView(s).slots[1].freeReroll);
  s = cmd(s, 'preySelect', { slot: 1, monsterId: s.prey.slots[1].list[0] }).state;
  assert.ok(s.prey.slots[1].monsterId);
});

test('save: an old save gets three slots; prey survives serialize/parse', () => {
  assert.ok(STATE_VERSION >= 37);
  const s = char();
  const old = structuredClone(s);
  delete old.prey;
  old.version = 36;
  assert.equal(migrate(old).prey.slots.length, 3);
  preyOn(s, 'dragon', 'loot', 7);
  assert.deepEqual(deserialize(serialize(s, 1)).state.prey, s.prey);
});

test('Prey window: three slots, a list to pick, the active one with its time', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { preyWindowView } = await import('../src/ui/prey-view.js');
  const s = preyOn(char(), 'dragon', 'xp', 10);
  const sent = [];
  const nodes = preyWindowView({ data: Prey.preyView(s), sprite: () => document.createElement('canvas'), act: (t, a) => sent.push([t, a]), gold: 0 });
  const text = nodes.map((n) => n.textContent).join(' ');
  assert.match(text, /Experiência \+40%/);
  assert.match(text, /Tempo: 2h00/);
  findAll(nodes[1], (n) => n.classList?.contains('prey-pick'))[0].listeners.click[0]();
  assert.equal(sent[0][0], 'preySelect');
  assert.equal(sent[0][1].slot, 1);
});
