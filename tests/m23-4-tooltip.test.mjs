// M23.4: item tooltip. describeItem is pure; placement keeps the box on screen
// and off the item; the opened balloon carries the loot list / Nunca vender buttons.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter } from '../src/engine/engine.js';
import { describeItem, placeTip, tipNode, tipActions } from '../src/ui/tooltip.js';
import { installFakeDom, findAll } from './fake-dom.mjs';

const char = () => createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 1 });

test('weapon: name with tier, type, Atk/Def, requirements, NPC price', () => {
  const d = describeItem('sword', 3);
  assert.equal(d.title, 'Sword (Tier 3)');
  assert.equal(d.lines[0], 'Arma (sword)');
  assert.ok(d.lines.includes('Atk 14 · Def 12 +1'));
  assert.ok(d.lines.includes('Requer Knight'));
  assert.ok(d.lines.includes('Vende ao NPC por 80 gold'));
  assert.equal(describeItem('sword').title, 'Sword');
});

test('two-handed bow, wand and armor pieces show only what they have', () => {
  const bow = describeItem('bow');
  assert.ok(bow.lines.some((l) => /^Atk 25 \(com flecha\)/.test(l)), bow.lines.join('|'));
  assert.ok(bow.lines.some((l) => /duas mãos/.test(l)));
  const wand = describeItem('wand_vortex');
  assert.ok(wand.lines.some((l) => /^Dano 8–18 \(energia\)/.test(l)));
  assert.ok(wand.lines.some((l) => /level 6/.test(l)));
  const armor = describeItem('leather_armor');
  assert.ok(armor.lines.some((l) => /^Arm \d+$/.test(l)));
  assert.ok(!armor.lines.some((l) => /Atk|Def /.test(l)));
  const rod = describeItem('jungle_rod');
  assert.ok(rod.lines.includes('magic level +1'));
  assert.ok(rod.lines.includes('Proteção terra +3%'));
});

test('loot, potion, food, coin, unsellable', () => {
  assert.deepEqual(describeItem('green_dragon_scale').lines, ['Loot de criatura', 'Vende ao NPC por 120 gold']);
  assert.ok(describeItem('health_potion').lines.includes('Recupera 125 a 175 de vida'));
  assert.ok(describeItem('cheese').lines.some((l) => /vida, .* mana a cada 2 s/.test(l)));
  assert.ok(describeItem('gold_coin').lines.includes('Vale 1 gold'));
  assert.ok(describeItem('bone').lines.includes('Não vendável a NPC'));
  assert.equal(describeItem('nope'), null);
});

test('marks: Nunca vender and Na lista negra', () => {
  const s = char();
  s.settings.neverSell = ['worm'];
  s.settings.lootBlacklist = ['worm'];
  assert.deepEqual(describeItem('worm', 0, s).marks, ['Nunca vender', 'Na lista negra']);
  assert.deepEqual(describeItem('worm').marks, []);
});

test('placement: right/below the mouse, flipped near the edges, never off screen', () => {
  assert.deepEqual(placeTip(100, 100, 200, 80, 1000, 700), { left: 114, top: 114 });
  assert.deepEqual(placeTip(900, 650, 200, 80, 1000, 700), { left: 686, top: 556 });
  const p = placeTip(5, 5, 2000, 2000, 1000, 700);
  assert.ok(p.left >= 2 && p.top >= 2);
});

test('opened balloon: buttons toggle the loot list and Nunca vender; coins get none', () => {
  installFakeDom();
  const s = char();
  const calls = [];
  let closed = 0;
  const acts = tipActions('worm', s, (t, a) => calls.push([t, a]), () => closed++);
  const node = tipNode(describeItem('worm', 0, s), acts);
  findAll(node, (n) => n.name === 'tip-loot')[0].dispatch('click');
  findAll(node, (n) => n.name === 'tip-never')[0].dispatch('click');
  assert.deepEqual(calls, [['setLootBlacklist', { id: 'worm', on: true }], ['setNeverSell', { id: 'worm', on: true }]]);
  assert.equal(closed, 2);
  assert.deepEqual(tipActions('gold_coin', s, () => {}, () => {}), []);
  assert.equal(tipNode(describeItem('worm')).className, 'tip');
});
