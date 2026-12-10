// M22.5 / M24.2: floating numbers without signs, in the colours the Canary
// server sends (physical by the target's blood); the mini boss is normal size
// with a pink outline and only its name (M24.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { floatFor } from '../src/ui/fx.js';
import { DAMAGE_COLORS, RACE_COLORS } from '../src/data/colors.js';
import { WEAPONS } from '../src/data/weapons.js';
import { MONSTERS } from '../src/data/monsters.js';
import { loadCatalog } from './helpers.mjs';

const ELEMENTS = ['physical', 'fire', 'earth', 'energy', 'ice', 'holy', 'death', 'lifedrain', 'manadrain', 'drown'];

test('every element of a damage fx gets its colour; physical by the blood of the target', () => {
  for (const on of ['monster', 'spellhit', 'player']) for (const element of ELEMENTS) {
    const fl = floatFor({ on, amount: 12, element, race: 'venom' });
    const want = element === 'physical' ? (on === 'player' ? RACE_COLORS.blood : RACE_COLORS.venom) : DAMAGE_COLORS[element];
    assert.equal(fl.color, want, `${on} ${element}`);
    assert.equal(fl.text, '12');
  }
  assert.equal(floatFor({ on: 'heal', amount: 30 }).color, DAMAGE_COLORS.heal);
  assert.equal(floatFor({ on: 'mana', amount: 30 }).color, DAMAGE_COLORS.mana);
  assert.equal(floatFor({ on: 'xp', amount: 30 }).color, DAMAGE_COLORS.xp);
  assert.deepEqual([floatFor({ on: 'loot', amount: 7 }).text, floatFor({ on: 'loot', amount: 7 }).color], ['7 gold', DAMAGE_COLORS.gold]);
  assert.equal(floatFor({ on: 'monster', amount: 5 }).color, RACE_COLORS.blood, 'no element, no race: physical on blood');
});

test('a critical hit keeps colour and size (marked by an effect), no "!"; never a "0"', () => {
  const crit = floatFor({ on: 'monster', amount: 40, element: 'fire', crit: true });
  const hit = floatFor({ on: 'monster', amount: 40, element: 'fire' });
  assert.deepEqual([crit.text, crit.color, crit.crit], ['40', DAMAGE_COLORS.fire, true]);
  assert.equal(hit.crit, false);
  assert.equal(crit.big, undefined);
  for (const on of ['monster', 'player', 'heal', 'mana', 'xp', 'loot']) assert.equal(floatFor({ on, amount: 0, element: 'physical' }), null);
});

test('in real fights every damage fx carries its element and no floating text starts with + or -', () => {
  const runs = [['knight', 'rotworms', 8, null], ['paladin', 'cyclops', 20, null], ['sorcerer', 'demons', 30, null], ['druid', 'wasps', 8, null], ['knight', 'cyclops', 30, 'fire_sword']];
  for (const [voc, hunt, level, weapon] of runs) {
    let s = selectHunt(createCharacter({ name: 'T', vocation: voc, seed: 5, level }), hunt);
    if (weapon) { assert.ok(WEAPONS[weapon]?.element, weapon); s.equipment.weapon = weapon; }
    let seen = 0;
    const elems = new Set();
    for (let i = 0; i < 300; i++) {
      s = step(s, 1000);
      for (const f of s.fx.filter((x) => x.id > seen)) {
        if (['monster', 'spellhit', 'player'].includes(f.on)) {
          assert.ok(ELEMENTS.includes(f.element), `${voc}: ${JSON.stringify(f)}`);
          if (f.amount) elems.add(f.element);
        }
        const fl = floatFor(f);
        if (fl) assert.ok(!/^[+-]/.test(fl.text) && !fl.text.includes('!'), fl.text);
      }
      seen = s.fxSeq;
    }
    if (weapon) assert.ok(elems.has('physical') && elems.has(WEAPONS[weapon].element), `${weapon}: two numbers, one per colour (${[...elems]})`);
  }
});

// A recording canvas: enough of the 2D context for map-view.
function fakeCanvasDom() {
  const texts = [], images = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k]
      : k === 'fillText' ? (t) => texts.push(String(t))
      : k === 'measureText' ? (t) => ({ width: String(t).length * 6 })
      : k === 'drawImage' ? (...a) => images.push(a)
      : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; this.width = 32; this.height = 32; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  return { texts, images };
}

test('smoke: a map with a mini boss draws it 32x32 with the outline, and its label has no "mini boss" (M24.3)', async () => {
  const { texts, images } = fakeCanvasDom();
  const { createMapView, creatureLabel } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  const view = createMapView(cat);
  const rot = MONSTERS.rotworm;
  const m = {
    player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false },
    creatures: [{ uid: 1, id: 'rotworm', name: rot.name, assetKey: rot.assetKey, hp: 50, maxHp: 65, elite: true, stacks: 0, fiendish: false, x: 9, y: 5, sqm: { x: 9, y: 5 }, facing: 'west', moving: false }],
    walking: false, openThrough: 0,
  };
  const player = { name: 'T', hpFrac: 1, assetKey: 'vocation.knight' };
  view.draw(m, player, 0, 0);
  await new Promise((r) => setTimeout(r, 20)); // images "load"
  texts.length = 0; images.length = 0;
  view.float(floatFor({ on: 'monster', amount: 12, element: 'fire', crit: true }), { x: 9, y: 5 }, 0);
  view.draw(m, player, 0, 100);
  assert.ok(texts.includes(rot.name), texts.join('|'));
  assert.ok(!texts.some((t) => /mini boss/i.test(t)), texts.join('|'));
  assert.ok(texts.includes('12'));
  assert.ok(images.some((a) => a.length === 9 && a[7] === 32 && a[8] === 32), 'the mini boss sprite is drawn 32x32');
  const outline = images.filter((a) => a.length === 5);
  assert.equal(outline.length, 8, 'pink outline: the silhouette in 8 directions');
  assert.ok(outline.every((a) => a[3] === 32 && a[4] === 32), 'outline at the normal size');
  assert.equal(creatureLabel({ name: 'Rotworm', elite: true }), 'Rotworm');
  assert.equal(creatureLabel({ name: 'Rat King', boss: true }), 'Chefe Rat King');
});
