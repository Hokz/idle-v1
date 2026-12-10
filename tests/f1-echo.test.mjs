// F1: Echo Raids and Echo Warden [WIKI Echo_Raid, Echo_Warden].
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, selectHunt, STATE_VERSION, _rewardForTests as reward } from '../src/engine/engine.js';
import { serverSave } from '../src/engine/world.js';
import * as Echo from '../src/engine/echo.js';
import { serialize, deserialize, migrate } from '../src/save/save.js';
import { applyTuning } from '../src/data/tuning.js';
import * as B from '../src/data/balance.js';
import { MONSTERS } from '../src/data/monsters.js';
import { VOCATIONS } from '../src/data/vocations.js';
import { ITEMS } from '../src/data/items.js';
import { WARDEN_CHARM_POINTS, SCROLL_ID, CATALYST_IDS } from '../src/data/echo.js';
import { countOf } from '../src/engine/items.js';

const MIN = 60000;
const base = (id) => Math.round(MONSTERS[id].hp * (MONSTERS[id].hpFactor ?? 1)); // HP of a room creature
const hunt = (id = 'rats', seed = 7) => selectHunt(createCharacter({ name: 'T', vocation: 'knight', level: 8, seed }), id);
// a hunt with no echo creature and no day raid pending
const clean = (id = 'rats', seed = 7) => {
  const s = hunt(id, seed);
  s.creatures = s.creatures.filter((c) => !c.echoUntil);
  return s;
};
const foe = (s, id, extra = {}) => {
  const c = { uid: 900 + s.creatures.length, id, hp: 0, maxHp: MONSTERS[id].hp, x: 20, y: 2, ...extra };
  s.creatures.push(c);
  return c;
};
// every free spot is taken in order, around pos
const place = (pos, n) => Array.from({ length: n }, (_, i) => [pos.x + 1 + i, pos.y]);
const echoes = (s) => s.creatures.filter((c) => c.echoUntil);
const withTuning = (values, fn) => { applyTuning({ echo: values }); try { return fn(); } finally { applyTuning({}); } };

test('F1 rule 1: the server save draws the area of the day with seed echo:<day>; same day, same area', () => {
  const a = Echo.areaOfDay(20800);
  assert.equal(Echo.areaOfDay(20800), a);
  assert.ok(Echo.areas().includes(a));
  const s = serverSave(hunt(), 20800);
  assert.equal(s.echo.dayArea, a);
  assert.equal(s.echo.dayDone, false);
  assert.equal(serverSave(s, 20800), s, 'same day changes nothing');
  const days = new Set(Array.from({ length: 30 }, (_, i) => Echo.areaOfDay(20800 + i)));
  assert.ok(days.size > 1, 'different days draw different areas');
});

test('F1 rule 1: the raid of the day fires once, when a room of that hunt fills up', () => {
  const s0 = createCharacter({ name: 'T', vocation: 'knight', level: 8, seed: 7 });
  s0.echo.dayArea = 'rats';
  s0.echo.dayDone = false;
  const s = selectHunt(s0, 'rats');
  assert.ok(echoes(s).length > 0, 'the day raid is on the map');
  assert.equal(s.echo.dayDone, true);
  assert.ok(s.echo.areaReadyAt.rats > s.timeMs);
  assert.equal(s.session.echoRaids, 1);
  assert.ok(s.log.some((l) => /presença|eco/i.test(l.text)), 'console warns');
  const other = selectHunt({ ...s0, echo: { ...s0.echo, dayArea: 'trolls' } }, 'rats');
  assert.equal(echoes(other).length, 0, 'another hunt: no day raid here');
});

test('F1 rules 2 and 4: with ECHO_TRIGGER_CHANCE = 1 a kill fires a raid on the corpse; the area waits 20-30 min', () => withTuning({ ECHO_TRIGGER_CHANCE: 1 }, () => {
  const s = clean();
  const dead = s.creatures.find((c) => c.id === 'rat' && !c.elite) ?? foe(s, 'rat');
  const at = { x: dead.x, y: dead.y };
  reward(s, VOCATIONS.knight, dead, MONSTERS.rat, false);
  const pack = echoes(s);
  assert.ok(pack.length > 0, 'raid fired');
  assert.ok(pack.every((c) => c.id === 'rat'), 'same species as the trigger');
  assert.ok(pack.some((c) => c.x === at.x && c.y === at.y), 'one stands on the corpse');
  const wait = s.echo.areaReadyAt.rats - s.timeMs;
  assert.ok(wait >= 20 * MIN && wait <= 30 * MIN, `cooldown ${wait}`);
  const n = pack.length;
  reward(s, VOCATIONS.knight, foe(s, 'rat', { x: 25, y: 4 }), MONSTERS.rat, false);
  assert.equal(echoes(s).length, n, 'no second raid before the cooldown');
  assert.equal(s.session.echoRaids, 1);
  s.timeMs = s.echo.areaReadyAt.rats;
  reward(s, VOCATIONS.knight, foe(s, 'rat', { x: 26, y: 4 }), MONSTERS.rat, false);
  assert.equal(s.session.echoRaids, 2, 'after the cooldown it can fire again');
}));

test('F1 rule 4: a boss death never fires a raid; neither do kills in the lobby', () => withTuning({ ECHO_TRIGGER_CHANCE: 1 }, () => {
  const s = clean();
  assert.equal(Echo.rollOnKill(s, { id: 'rat_king', boss: true }), null);
  assert.equal(Echo.rollOnKill({ ...s, huntId: null }, MONSTERS.rat), null);
}));

test('F1 rule 5: a raid is 8 normal, or 4 influenced, or one Warden; never a mix', () => {
  const seen = new Set();
  for (let seed = 1; seed <= 200; seed++) {
    const s = clean('rats', seed);
    const before = s.creatures.length;
    const r = Echo.trigger(s, 'rat', { x: 10, y: 2 }, place);
    const pack = s.creatures.slice(before);
    seen.add(r.kind);
    if (r.kind === 'normal') {
      assert.equal(pack.length, B.ECHO_PACK_NORMAL);
      assert.ok(pack.every((c) => !c.stacks && !c.warden));
    } else if (r.kind === 'influenced') {
      assert.equal(pack.length, B.ECHO_PACK_INFLUENCED);
      assert.ok(pack.every((c) => c.stacks > 0 && !c.warden));
    } else {
      assert.equal(r.kind, 'warden');
      assert.equal(pack.length, 1);
      assert.ok(pack[0].warden && !pack[0].stacks);
    }
  }
  assert.deepEqual([...seen].sort(), ['influenced', 'normal', 'warden']);
});

test('F1 rule 6: Warden chance 10%, 20% with the bestiary entry complete (Monte Carlo, 100,000 rolls, ±1 pp)', () => {
  const rate = (completed) => {
    const s = { rng: 12345, bestiary: { completed: completed ? { rat: true } : {} } };
    let w = 0;
    for (let i = 0; i < 100000; i++) if (Echo.rollKind(s, 'rat') === 'warden') w++;
    return w / 100000;
  };
  assert.ok(Math.abs(rate(false) - 0.10) <= 0.01, `sem bestiary ${rate(false)}`);
  assert.ok(Math.abs(rate(true) - 0.20) <= 0.01, `com bestiary ${rate(true)}`);
});

test('F1 rules 3 and 7: the pack and the Warden vanish exactly at 10 minutes, with no XP', () => {
  const s = clean();
  const r = Echo.trigger(s, 'rat', { x: 10, y: 2 }, place);
  const until = s.timeMs + B.ECHO_LIFETIME_MS;
  assert.equal(B.ECHO_LIFETIME_MS, 10 * MIN);
  assert.ok(r.creatures.every((c) => c.echoUntil === until));
  const xp = s.player.xp, kills = s.session.kills;
  s.timeMs = until - 1;
  Echo.tick(s);
  assert.equal(echoes(s).length, r.creatures.length);
  s.timeMs = until;
  const out = Echo.tick(s);
  assert.equal(echoes(s).length, 0);
  assert.equal(out.vanished, r.creatures.length);
  assert.equal(s.player.xp, xp);
  assert.equal(s.session.kills, kills);
});

test('F1 rule 3: the Warden being fought also vanishes (target dropped)', () => {
  const s = clean();
  const w = Echo.makeEchoCreature(s, MONSTERS.rat, 10, 2, s.timeMs + 1000);
  w.warden = true;
  s.monster = w;
  s.timeMs += 1000;
  const out = Echo.tick(s);
  assert.equal(s.monster, null);
  assert.equal(out.lostTarget, true);
});

test('F1 rule 7: inside the Warden radius a creature gets more HP and damage; outside, no; gone when the Warden dies', () => {
  const s = clean();
  s.creatures = [];
  const w = Echo.makeEchoCreature(s, MONSTERS.rat, 10, 2, s.timeMs + B.ECHO_LIFETIME_MS);
  Echo.makeWarden(w);
  s.creatures.push(w);
  assert.equal(w.maxHp, Math.round(base('rat') * B.ECHO_WARDEN_HP_FACTOR));
  assert.equal(Echo.dmgFactor(w), B.ECHO_WARDEN_DMG_FACTOR);
  const near = foe(s, 'rat', { hp: base('rat'), maxHp: base('rat'), x: 10 + B.ECHO_EMPOWER_RADIUS, y: 2 });
  const far = foe(s, 'rat', { hp: base('rat'), maxHp: base('rat'), x: 11 + B.ECHO_EMPOWER_RADIUS, y: 2 });
  Echo.tick(s);
  assert.equal(near.maxHp, Math.round(base('rat') * (1 + B.ECHO_EMPOWER_FACTOR)));
  assert.equal(Echo.dmgFactor(near), 1 + B.ECHO_EMPOWER_FACTOR);
  assert.ok(near.empowered);
  assert.equal(far.maxHp, base('rat'));
  assert.equal(Echo.dmgFactor(far), 1);
  w.hp = 0;
  reward(s, VOCATIONS.knight, w, MONSTERS.rat, false);
  assert.ok(!near.empowered, 'bonus gone with the Warden');
  assert.equal(near.maxHp, base('rat'));
  assert.equal(Echo.dmgFactor(near), 1);
});

test('F1 rule 8: Warden of a Medium creature gives 10 charm points the first time, 0 the second', () => {
  assert.equal(B.ECHO_PACK_NORMAL, 8);
  assert.deepEqual(WARDEN_CHARM_POINTS, { Harmless: 1, Trivial: 2, Easy: 5, Medium: 10, Hard: 15, Challenging: 30 });
  const s = clean('dragons');
  const kill = () => {
    const w = Echo.makeEchoCreature(s, MONSTERS.dragon, 20, 2, s.timeMs + 1000);
    Echo.makeWarden(w);
    s.creatures.push(w);
    const before = s.bestiary.charmPoints;
    reward(s, VOCATIONS.knight, w, MONSTERS.dragon, false);
    return s.bestiary.charmPoints - before;
  };
  assert.equal(kill(), 10);
  assert.equal(s.echo.wardensKilled.dragon, true);
  assert.equal(kill(), 0);
  assert.equal(s.session.wardens, 2);
});

test('F1 rule 8: the Warden always drops 1 Basic Imbuement Scroll and 1 catalyst', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = clean('rats', seed);
    const w = Echo.makeEchoCreature(s, MONSTERS.rat, 20, 2, s.timeMs + 1000);
    Echo.makeWarden(w);
    s.creatures.push(w);
    const cat = (st) => CATALYST_IDS.reduce((a, id) => a + countOf(st, id), 0);
    const [sc, ca] = [countOf(s, SCROLL_ID), cat(s)];
    reward(s, VOCATIONS.knight, w, MONSTERS.rat, false);
    assert.equal(countOf(s, SCROLL_ID) - sc, 1);
    assert.equal(cat(s) - ca, 1);
  }
  for (const id of [SCROLL_ID, ...CATALYST_IDS]) assert.ok(ITEMS[id], id);
});

test('F1: echo creatures do not count to open the door of the room', () => {
  const s = clean();
  const killed = s.room.killed;
  const e = Echo.makeEchoCreature(s, MONSTERS.rat, 20, 2, s.timeMs + 1000);
  s.creatures.push(e);
  reward(s, VOCATIONS.knight, e, MONSTERS.rat, false);
  assert.equal(s.room.killed, killed);
});

test('F1: every echo number lives in balance.js with a tuning field (Ajustes)', async () => {
  const { tuningGroups } = await import('../src/data/tuning.js');
  const g = tuningGroups().find((x) => x.id === 'echo');
  for (const k of ['ECHO_TRIGGER_CHANCE', 'ECHO_AREA_COOLDOWN_MIN_MS', 'ECHO_AREA_COOLDOWN_MAX_MS', 'ECHO_LIFETIME_MS', 'ECHO_NORMAL_SHARE',
    'ECHO_WARDEN_CHANCE', 'ECHO_WARDEN_CHANCE_BESTIARY', 'ECHO_PACK_NORMAL', 'ECHO_PACK_INFLUENCED', 'ECHO_WARDEN_HP_FACTOR',
    'ECHO_WARDEN_DMG_FACTOR', 'ECHO_EMPOWER_RADIUS', 'ECHO_EMPOWER_FACTOR', 'ECHO_CATALYST_WEIGHTS.lesser', 'ECHO_CATALYST_WEIGHTS.normal', 'ECHO_CATALYST_WEIGHTS.greater']) {
    assert.ok(g.fields[k]?.label, k);
  }
});

test('F1: a v38 save gets an empty echo state and keeps it through serialize/parse', () => {
  const old = hunt();
  delete old.echo;
  old.version = 38;
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.echo, Echo.newEcho());
  m.echo.wardensKilled.rat = true;
  assert.equal(deserialize(serialize(m, 1)).state.echo.wardensKilled.rat, true);
});

test('F1 UI: Warden and empowered get their own 11x11 icon right of the bar (original art in the repo) and their own name glow', async () => {
  const { forgeMarker, WARDEN_COLOR, EMPOWERED_COLOR } = await import('../src/ui/map-view.js');
  const { resolve } = await import('../src/assets/catalog.mjs');
  const { loadCatalog } = await import('./helpers.mjs');
  assert.equal(forgeMarker({ warden: true }, 100, 50).key, 'ui.icon_echo_warden');
  assert.equal(forgeMarker({ empowered: true }, 100, 50).key, 'ui.icon_empowered');
  assert.equal(forgeMarker({ empowered: true, stacks: 2 }, 100, 50).key, 'ui.icon_influenced', 'the forge marker wins');
  assert.notEqual(WARDEN_COLOR, EMPOWERED_COLOR);
  const cat = await loadCatalog();
  for (const k of ['ui.icon_echo_warden', 'ui.icon_empowered']) {
    const r = resolve(cat, k);
    assert.equal(r.status, 'ok', k);
    assert.equal(r.visual.pack, 'gi-original', k);
    assert.deepEqual([r.sprite.width, r.sprite.height], [11, 11], k);
  }
});

test('F1 UI: the Bestiary tells whether the Warden of each creature fell; the map view flags Warden and empowered', async () => {
  const { bestiaryView } = await import('../src/engine/bestiary.js');
  const { mapView } = await import('../src/engine/engine.js');
  const s = clean();
  s.bestiary.kills.dragon = 1;
  assert.deepEqual(bestiaryView(s, 'dragon').warden, { defeated: false, charmPoints: 10 });
  s.echo.wardensKilled.dragon = true;
  assert.equal(bestiaryView(s, 'dragon').warden.defeated, true);
  const w = Echo.makeEchoCreature(s, MONSTERS.rat, 10, 2, s.timeMs + 1000);
  Echo.makeWarden(w);
  s.creatures = [w, foe(s, 'rat', { x: 11, y: 2 })];
  Echo.tick(s);
  const v = mapView(s).creatures;
  assert.equal(v.find((c) => c.uid === w.uid).warden, true);
  assert.equal(v.find((c) => c.uid !== w.uid).empowered, true);
});

test('F1 + C4: the charm points of a Warden can be spent on a charm', async () => {
  const Charms = await import('../src/engine/charms.js');
  const s = clean('dragons');
  s.bestiary.charmPoints = 0;
  for (const id of ['dragon', 'dragon_lord', 'dragon_hatchling', 'giant_spider', 'cyclops_drone', 'diabolic_imp', 'demon']) {
    const w = Echo.makeEchoCreature(s, MONSTERS[id], 20, 2, s.timeMs + 1000);
    Echo.makeWarden(w);
    s.creatures.push(w);
    reward(s, VOCATIONS.knight, w, MONSTERS[id], false);
  }
  assert.equal(s.bestiary.charmPoints, 6 * 10 + 15);
  s.bestiary.charmPoints += 240; // enough for the cheapest major (Wound 240)
  const before = s.bestiary.charmPoints;
  Charms.unlock(s, 'wound');
  assert.ok(s.bestiary.charmPoints < before);
});

test('F1 + E5: on the hand-made Rats map the raid lands on the corpse, inside the area, on walkable SQM', async () => {
  const { readFileSync } = await import('node:fs');
  const { parseMap } = await import('../src/map/mapfile.mjs');
  const { registerHuntMap, unregisterHuntMap, geometryOf } = await import('../src/map/hunt-map.mjs');
  registerHuntMap('rats', parseMap(readFileSync(new URL('../assets/maps/rats.json', import.meta.url), 'utf8')));
  try {
    withTuning({ ECHO_TRIGGER_CHANCE: 1 }, () => {
      const s = clean();
      const G = geometryOf('rats');
      const dead = s.creatures.find((c) => !c.elite);
      const at = { x: dead.x, y: dead.y };
      reward(s, VOCATIONS.knight, dead, MONSTERS[dead.id], false);
      const pack = echoes(s);
      assert.ok(pack.length > 0);
      assert.ok(pack.some((c) => c.x === at.x && c.y === at.y), 'one stands on the corpse');
      for (const c of pack) {
        assert.ok(G.walkable(c.x, c.y), `walkable ${c.x},${c.y}`);
        assert.ok(c.x >= G.roomStart(s.room.n) && c.x < G.doorX(s.room.n), 'inside the area');
      }
    });
  } finally { unregisterHuntMap('rats'); }
});
