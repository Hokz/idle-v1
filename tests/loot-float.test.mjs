// Loot rising from the corpse: the gold coin with the gold gained, then the
// icons of the items picked up; the loot list's leftovers never show.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lootFloat, lootReel, lootMs, addLoot, stackPattern, LOOT_STAGGER, LOOT_MS, RARE_VALUE } from '../src/ui/fx.js';
import { ITEMS } from '../src/data/items.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { loadCatalog } from './helpers.mjs';

test('gold first with its coin, then each item with its count when more than one', () => {
  const ids = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'loot').slice(0, 2);
  const fl = lootFloat({ on: 'loot', amount: 4, items: [{ id: ids[0], count: 1 }, { id: ids[1], count: 3, sold: true }] });
  assert.deepEqual(fl.entries.map((e) => [e.key, e.count]), [[ITEMS.gold_coin.assetKey, 4], [ITEMS[ids[0]].assetKey, 1], [ITEMS[ids[1]].assetKey, 3]]);
  assert.equal(lootFloat({ on: 'loot', amount: 0, items: [] }), null);
  assert.deepEqual(lootFloat({ on: 'loot', amount: 0, items: [{ id: ids[0], count: 2 }] }).entries.length, 1, 'no coin without gold');
  const rare = Object.keys(ITEMS).find((id) => ITEMS[id].value > RARE_VALUE), cheap = Object.keys(ITEMS).find((id) => ITEMS[id].value === RARE_VALUE || (ITEMS[id].value > 0 && ITEMS[id].value < RARE_VALUE));
  assert.deepEqual(lootFloat({ on: 'loot', amount: 0, items: [{ id: rare, count: 1 }, { id: cheap, count: 1 }] }).entries.map((x) => Boolean(x.rare)), [true, false]);
});

test('reel: one entry comes up every stagger and pushes the column up; two corpses on one SQM at once join', () => {
  assert.equal(lootReel(0, 1, 3), null, 'the second is not up yet');
  assert.deepEqual(lootReel(0, 0, 3), { rows: 0, alpha: 0 });
  assert.deepEqual(lootReel(LOOT_STAGGER, 0, 3), { rows: 1, alpha: 1 });
  assert.deepEqual(lootReel(LOOT_STAGGER * 10, 0, 3), { rows: 2, alpha: 1 }, 'stops once all are up');
  assert.equal(lootMs(3), LOOT_MS + 2 * LOOT_STAGGER);
  const list = [];
  const gold = (n) => ({ key: 'g', count: n, gold: true });
  addLoot(list, { kind: 'loot', entries: [gold(4), { key: 'a', count: 1 }] }, { x: 3, y: 3 }, 0);
  addLoot(list, { kind: 'loot', entries: [gold(6), { key: 'a', count: 2 }, { key: 'b', count: 1 }] }, { x: 3, y: 3 }, 100);
  addLoot(list, { kind: 'loot', entries: [gold(1)] }, { x: 4, y: 3 }, 100);
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].entries.map((x) => [x.key, x.count]), [['g', 10], ['a', 3], ['b', 1]]);
});

test('coin pile picture follows the amount, as the Tibia client', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9, 10, 24, 25, 49, 50, 999].map((n) => stackPattern(n)), [0, 1, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7]);
  assert.equal(stackPattern(30, 1), 0, 'one picture only: always it');
});

test('every loot effect of a real hunt names items the game knows, and left-in-corpse never shows', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 }), 'rats');
  let seen = 0, piles = 0;
  for (let i = 0; i < 400; i++) {
    s = step(s, 1000);
    for (const f of s.fx.filter((x) => x.id > seen && x.on === 'loot')) {
      const fl = lootFloat(f);
      assert.ok(fl, JSON.stringify(f));
      assert.ok(fl.entries.every((e) => e.key && e.count > 0), JSON.stringify(fl));
      piles++;
    }
    seen = s.fxSeq;
  }
  assert.ok(piles > 0, 'some creature dropped something');
});

test('map: the pile draws the coin and item icons in a straight column, no text; stacked coin art picks the frame', async () => {
  const texts = [], images = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : k === 'fillText' ? (t) => texts.push(String(t)) : k === 'measureText' ? (t) => ({ width: String(t).length * 6 }) : k === 'drawImage' ? (...a) => images.push(a) : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const { createMapView } = await import('../src/ui/map-view.js');
  const cat = await loadCatalog();
  // a local pack whose gold coin has 8 pile pictures
  const coin = cat.assets[ITEMS.gold_coin.assetKey];
  const pack = coin.visual.pack;
  const man = cat.packManifests[pack];
  man.sprites.__pile = { file: 'pile.png', width: 32, height: 32, frames: 8 };
  man.sprites[coin.visual.sprite] = { ...man.sprites[coin.visual.sprite], stacks: '__pile' };
  const view = createMapView(cat);
  const m = { player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [], walking: false, openThrough: 0 };
  const player = { name: 'T', hpFrac: 1, assetKey: 'vocation.knight' };
  const loot = Object.keys(ITEMS).find((id) => ITEMS[id].kind === 'loot');
  const fl = lootFloat({ on: 'loot', amount: 30, items: [{ id: loot, count: 2 }] });
  view.loot(fl, { x: 8, y: 5 }, 0);
  view.draw(m, player, 0, 400); // both entries up, so both images load
  await new Promise((r) => setTimeout(r, 20));
  texts.length = 0; images.length = 0;
  view.draw(m, player, 0, 410);
  assert.ok(!texts.some((t) => /^(30|2)$|gold/.test(t)), `icons only, no amounts: ${texts.join('|')}`);
  const icons = images.filter((a) => a.length === 9 && a[7] === 16 && a[8] === 16);
  assert.equal(icons.length, 2, 'coin + item, 16 px each');
  assert.equal(icons[0][1], 6 * 32, '30 coins = pile picture 6');
  assert.equal(icons[0][5], icons[1][5], 'one exactly above the other (same x)');
  view.draw(m, player, 0, 2200);
  images.length = 0;
  view.draw(m, player, 0, 2300);
  assert.equal(images.filter((a) => a.length === 9 && a[7] === 16).length, 0, 'gone after LOOT_MS');
});

test('the loot rises from the corpse of the creature that died, not from the current target', () => {
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 8 }), 'rats');
  let seen = 0, checked = 0;
  for (let i = 0; i < 400; i++) {
    s = step(s, 1000);
    for (const f of s.fx.filter((x) => x.id > seen && x.on === 'loot')) {
      assert.ok(Number.isFinite(f.x) && Number.isFinite(f.y), JSON.stringify(f));
      assert.ok(s.corpses.some((c) => c.x === f.x && c.y === f.y) || s.timeMs - f.t > 30000, 'a corpse lies where the loot rose');
      checked++;
    }
    seen = s.fxSeq;
  }
  assert.ok(checked > 0);
});
