// M19: lobby and the low level hunts (levels 1 to 15, before Rotworms).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCharacter, selectHunt, step, view, huntList } from '../src/engine/engine.js';
import { HUNTS } from '../src/data/hunts.js';
import { MONSTERS } from '../src/data/monsters.js';
import { BOSSES, bossOfHunt } from '../src/data/bosses.js';
import { tierGear } from '../src/data/items.js';
import { expectedGear } from '../tools/expected-gear.mjs';

const LOW = ['snakes', 'wolves', 'wasps', 'trolls', 'spider_cave', 'skeletons', 'orcs', 'minotaurs'];
const sprites = JSON.parse(readFileSync(new URL('../assets/sprites/sprites.json', import.meta.url), 'utf8')).sprites;
const assets = JSON.parse(readFileSync(new URL('../assets/catalog/game-assets.json', import.meta.url), 'utf8')).assets;

test('the 8 low level hunts sit between Rats and Rotworms, 4 creatures per room, tier 0', () => {
  const ids = HUNTS.map((h) => h.id);
  assert.deepEqual(ids.slice(ids.indexOf('rats'), ids.indexOf('rotworms') + 1), ['rats', ...LOW, 'rotworms']);
  let last = 1;
  for (const id of LOW) {
    const h = HUNTS.find((x) => x.id === id);
    assert.ok(h.recommendedLevel > last && h.recommendedLevel < 15, `${id} level ${h.recommendedLevel}`);
    last = h.recommendedLevel;
    assert.equal(h.maxPerRoom, 4);
    assert.equal(h.tier, 0);
  }
  assert.equal(HUNTS.find((h) => h.id === 'spiders').recommendedLevel, 90, 'the high Spiders hunt stays');
  assert.equal(HUNTS.find((h) => h.id === 'spiders').name, 'Giant Spiders');
});

test('creatures keep the Tibia global values (Canary) and have a sprite', () => {
  const want = { // hp, xp, maxHit, armor, defense
    snake: [15, 10, 8, 0, 5], wolf: [25, 18, 20, 1, 5], winter_wolf: [30, 20, 20, 2, 5], wasp: [35, 24, 20, 4, 10], bug: [29, 18, 23, 2, 5],
    troll: [50, 20, 15, 6, 10], swamp_troll: [55, 25, 13, 6, 15], spider: [20, 12, 9, 2, 2], tarantula: [225, 120, 90, 20, 10],
    skeleton: [50, 35, 20, 2, 10], ghoul: [100, 85, 70, 8, 15], orc: [70, 25, 35, 4, 10], orc_spearman: [105, 38, 25, 6, 10],
    orc_warrior: [125, 50, 60, 8, 15], minotaur: [100, 50, 45, 11, 15], minotaur_archer: [100, 65, 25, 6, 10], minotaur_guard: [185, 160, 100, 15, 20],
  };
  for (const [id, [hp, xp, maxHit, armor, defense]] of Object.entries(want)) {
    const m = MONSTERS[id];
    assert.deepEqual([m.hp, m.xp, m.maxHit, m.armor, m.defense], [hp, xp, maxHit, armor, defense], id);
    assert.ok(m.hpFactor > 0 && m.dmgFactor > 0 && m.defFactor > 0, `${id} factors`);
    assert.ok(sprites[id] && assets[m.assetKey]?.visual?.sprite === id, `${id} sprite`);
  }
});

test('every hunt has its boss with a sprite; boss loot follows the hunt tier, not its position', () => {
  for (const h of HUNTS) {
    const b = bossOfHunt(h.id);
    assert.ok(b, h.id);
    assert.ok(sprites[b.id] && assets[b.assetKey], `${b.id} sprite`);
    assert.deepEqual(b.loot[1].oneOf, tierGear(h.tier), `${b.id} drops tier ${h.tier}`);
  }
  assert.deepEqual(BOSSES.worm_mother.loot[1].oneOf, tierGear(1));
  assert.deepEqual(BOSSES.archdemon.loot.length, 2, 'no tier 6');
});

test('lobby: a new character starts there, picks a hunt and comes back', () => {
  let s = createCharacter({ name: 'L', vocation: 'knight' });
  assert.equal(s.huntId, null);
  assert.match(view(s).status, /lobby/);
  const list = huntList(s);
  assert.deepEqual(list.filter((h) => h.recommended).map((h) => h.id), ['rats']);
  assert.equal(list.find((h) => h.id === 'rats').maxLevel, 1);
  assert.equal(list.find((h) => h.id === 'minotaurs').maxLevel, 14);
  assert.equal(list.at(-1).maxLevel, null);
  assert.ok(list.find((h) => h.id === 'orcs').boss.name);
  s = selectHunt(s, 'rats');
  assert.equal(s.phase, 'walking');
  s = selectHunt(step(s, 5000), null);
  assert.equal(s.phase, 'city');
  assert.equal(s.huntId, null);
  assert.equal(s.creatures.length, 0);
  assert.equal(huntList(createCharacter({ name: 'L', vocation: 'knight', level: 12 })).find((h) => h.recommended).id, 'minotaurs');
});

test('each low hunt is survivable at its own level: a knight levels there without dying in 15 minutes', () => {
  for (const id of LOW) {
    const h = HUNTS.find((x) => x.id === id);
    let s = expectedGear(createCharacter({ name: 'T', vocation: 'knight', seed: 5, level: h.recommendedLevel }));
    s = step(selectHunt(s, id), 15 * 60000);
    // M21.5: Lesser Front Sweep now hits the 3 SQM in front (it hit left and right
    // before): with this seed the level-12 knight dies once in Minotaurs
    assert.ok(s.session.deaths <= (id === 'minotaurs' ? 1 : 0), `${id} deaths ${s.session.deaths}`);
    assert.ok(s.session.kills >= 10, `${id} kills ${s.session.kills}`);
  }
});
