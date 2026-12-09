// M4: bosses, save + migrations, offline progress.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/data/balance.js';
import { BOSSES, bossOfHunt, CHALLENGE_COOLDOWN_MS } from '../src/data/bosses.js';
import { HUNTS } from '../src/data/hunts.js';
import { ITEMS, tierGear } from '../src/data/items.js';
import { createCharacter, selectHunt, step, challengeBoss, offline, setSetting, view, STATE_VERSION } from '../src/engine/engine.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';
import { resolve } from '../src/assets/catalog.mjs';
import { loadCatalog } from './helpers.mjs';

const MIN = 60000;
const hunting = (vocation = 'knight', huntId = 'rats', level = 8, seed = 1) => {
  const s = createCharacter({ name: 'Teste', vocation, level, seed });
  s.gold = 100000;
  return selectHunt(s, huntId, { ignoreLevel: true });
};

test('every hunt has a boss whose assetKey resolves', async () => {
  const cat = await loadCatalog();
  for (const h of HUNTS) {
    const b = bossOfHunt(h.id);
    assert.ok(b, h.id);
    assert.equal(resolve(cat, b.assetKey).status, 'ok', b.assetKey);
    for (const l of b.loot) for (const id of l.oneOf ?? [l.id]) assert.ok(ITEMS[id], `${b.id}: ${id}`);
  }
});

test('challenge calls the boss now, then waits for the cooldown', () => {
  let s = step(hunting(), 3000);
  s = challengeBoss(s);
  assert.ok(s.creatures.some((c) => c.id === 'rat_king'), 'boss on the map');
  assert.equal(view(s).boss.fighting, true);
  const again = challengeBoss(s);
  assert.ok(again.log.at(-1).text.includes('ainda não'));
  assert.ok(view(s).boss.readyInMs > CHALLENGE_COOLDOWN_MS - 1000);
});

test('a boss kill counts, gives XP and one item of the hunt tier', () => {
  let s = setSetting(challengeBoss(hunting('knight', 'rats', 12, 5)), 'autoEquip', false);
  const xp0 = s.player.xp;
  for (let i = 0; i < 300 && !s.bossKills.rat_king && !s.session.deaths; i++) s = step(s, 1000);
  assert.equal(s.bossKills.rat_king, 1);
  assert.equal(s.session.bosses, 1);
  assert.ok(s.player.xp - xp0 >= BOSSES.rat_king.xp * B.XP_RATE);
  assert.ok(s.inventory.some((e) => tierGear(0).includes(e.id)), 'tier item in the bag');
});

test('bosses also show up on their own while hunting', () => {
  const s = step(hunting('knight', 'rats', 20, 9), 3 * 3600000);
  assert.ok(s.session.bosses > 0 || s.log.some((l) => l.kind === 'boss'));
});

test('save round trip keeps the state and the game continues the same', () => {
  const s = step(hunting('druid', 'rotworms', 15, 3), 5 * MIN);
  const text = serialize(s, 1700000000000);
  const back = deserialize(text);
  assert.equal(back.savedAt, 1700000000000);
  assert.deepEqual(back.state, s);
  assert.deepEqual(step(back.state, MIN), step(s, MIN));
});

test('old saves (M1, M2, M3) migrate to the current version', () => {
  const fresh = createCharacter({ name: 'x', vocation: 'paladin' });
  // M1 state: no bag, equipment, shop or boss fields
  const v1 = structuredClone(fresh);
  for (const k of ['gold', 'inventory', 'equipment', 'settings', 'potionMs', 'lastDeath', 'bossReadyAt', 'bossKills']) delete v1[k];
  for (const k of ['gold', 'items', 'spent', 'potions', 'bosses']) delete v1.session[k];
  v1.version = 1;
  const m = migrate(v1);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(Object.keys(m).sort(), Object.keys(fresh).sort());
  assert.deepEqual(Object.keys(m.session).sort(), Object.keys(fresh.session).sort());
  assert.deepEqual(m.settings, fresh.settings);
  const played = step(selectHunt(m, 'rats'), 2 * MIN);
  assert.ok(played.session.kills > 0);
});

test('broken or foreign saves are refused with a message', () => {
  assert.throws(() => deserialize('{nope'), /ilegível/);
  assert.throws(() => deserialize('{"format":"other"}'), /não é um save/);
  const s = createCharacter({ name: 'x', vocation: 'knight' });
  s.version = STATE_VERSION + 1;
  assert.throws(() => deserialize(serialize(s, 0)), /mais nova/);
});

test('offline time runs the same rules, capped at 12 h, with a summary', () => {
  const s = hunting('paladin', 'rats', 8, 4);
  const two = offline(s, 2 * 3600000);
  assert.deepEqual(two.state, step(s, 2 * 3600000));
  assert.equal(two.summary.simulatedMs, 2 * 3600000);
  assert.equal(two.summary.xp, two.state.player.xp - s.player.xp);
  assert.ok(two.summary.levelTo >= two.summary.levelFrom); // XP 1x (global): may not level in 2 h
  assert.ok(two.summary.kills > 0);
  const long = offline(s, 20 * 3600000);
  assert.equal(long.summary.simulatedMs, B.OFFLINE_MAX_MS);
  assert.equal(long.summary.capped, true);
  assert.equal(long.state.timeMs, B.OFFLINE_MAX_MS);
});
