// G2: runes (SYS-01.08) as items with charges, used like the spell they carry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RUNES } from '../src/data/runes.js';
import { ITEMS } from '../src/data/items.js';
import { SHOP_SELLS } from '../src/data/shop.js';
import * as Items from '../src/engine/items.js';
import * as Spells from '../src/engine/spells.js';
import { createCharacter, selectHunt, step, setHotkey, setHotkeyAuto, useHotkey, refillSet, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';

const REF = JSON.parse(readFileSync(new URL('../docs/ref/tibia_runes_canary.json', import.meta.url), 'utf8'));

// A sorcerer of level `level`, magic level `ml`, with `n` runes of `id` in the bag.
function mage({ level = 60, ml = 40, id = 'sudden_death', n = 1 } = {}) {
  const s = createCharacter({ name: 'Rune', vocation: 'sorcerer', level, seed: 3 });
  s.player.skills.magic.value = ml;
  s.settings.refillList = []; // only what each test asks for
  if (n) Items.addItem(s, id, n);
  return s;
}

// Hunts with only `id` on slot 0 (auto); returns the state after `ms`.
function hunt(s, id, ms, slot = 0) {
  let t = selectHunt(s, 'cyclops');
  t.hotbar.slots = t.hotbar.slots.map(() => null);
  t = setHotkey(t, slot, { kind: 'item', id });
  t = setHotkeyAuto(t, slot, true);
  return run(t, ms);
}

// Steps 1 s at a time, keeping every log line (the state keeps only the last ones) in s.allLog.
function run(s, ms) {
  const all = [...(s.allLog ?? [])];
  for (let k = 0; k < ms; k += 1000) {
    const seen = new Set(s.log.map((l) => JSON.stringify(l)));
    s = step(s, Math.min(1000, ms - k));
    all.push(...s.log.filter((l) => !seen.has(JSON.stringify(l))));
  }
  s.allLog = all;
  return s;
}

const uses = (s, name) => (s.allLog ?? s.log).filter((l) => l.text?.startsWith(`Você usa ${name}`));

test('G2: runes.js comes from docs/ref (no rune number written by hand), with the 15.25 rules', () => {
  const rules = REF.rules1525;
  for (const r of Object.values(RUNES)) {
    const src = REF.runes[r.id];
    assert.ok(src, r.id);
    for (const k of ['level', 'magicLevel', 'charges', 'element', 'tibiaId', 'words']) assert.deepEqual(r[k], src[k], `${r.id}.${k}`);
    assert.equal(r.price, src.npcPrice, `${r.id}.price`);
    const f = rules.basePower50.includes(r.id) ? REF.runes[rules.basePower50Formula] : src;
    assert.deepEqual([r.min ?? null, r.max ?? null], [f.min, f.max], `${r.id} formula`);
    assert.equal(r.cooldownMs, rules.cooldownMs, 'no cooldown of its own');
    if (r.group === 'attack') assert.equal(r.groupMs, rules.attackGroupMs);
    if (r.group === 'healing') assert.equal(r.target, 'self', 'UH/IH only on oneself');
  }
  assert.equal(RUNES.explosion.area, rules.explosionArea);
  assert.equal(Spells.areaOffsets(RUNES.explosion.area).length, 9, 'Explosion hits 9 SQM');
  for (const id of rules.basePower50) assert.equal(RUNES[id].basePower, 50);
  // items and the shop
  for (const r of Object.values(RUNES)) {
    assert.equal(ITEMS[r.id].kind, 'rune');
    assert.equal(ITEMS[r.id].charges, r.charges);
    assert.equal(SHOP_SELLS.find((x) => x.id === r.id)?.price, r.price, `${r.id} sold at the NPC price`);
  }
  assert.ok(!RUNES.antidote && !RUNES.lightest_missile, 'no NPC price: out of the game (BACKLOG)');
});

test('G2: a charge goes per use; at 0 the rune leaves the bag', () => {
  const s = mage({ id: 'great_fireball', n: 2 });
  const max = ITEMS.great_fireball.charges;
  assert.equal(Items.runeCharges(s, 'great_fireball'), max);
  for (let i = 1; i < max; i++) Items.spendRuneCharge(s, 'great_fireball');
  assert.equal(Items.runeCharges(s, 'great_fireball'), 1);
  assert.equal(Items.countOf(s, 'great_fireball'), 2);
  Items.spendRuneCharge(s, 'great_fireball');
  assert.equal(Items.countOf(s, 'great_fireball'), 1, 'that rune is gone');
  assert.equal(Items.runeCharges(s, 'great_fireball'), max, 'the next one is full');
  for (let i = 0; i < max; i++) Items.spendRuneCharge(s, 'great_fireball');
  assert.equal(Items.countOf(s, 'great_fireball'), 0, 'the last one leaves the bag');
  // in a hunt: SD has 3 charges, one rune = 3 uses
  const t = hunt(mage({ n: 1 }), 'sudden_death', 120000);
  assert.equal(uses(t, 'Sudden Death Rune').length, ITEMS.sudden_death.charges);
  assert.equal(Items.countOf(t, 'sudden_death'), 0);
});

test('G2: the attack group locks 2 s, there is no cooldown of its own', () => {
  let s = hunt(mage({ n: 10 }), 'sudden_death', 0);
  while (s.phase !== 'fighting') s = run(s, 100);
  s = run(s, 10000);
  const times = uses(s, 'Sudden Death Rune').map((l) => l.t);
  assert.ok(times.length >= 3);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= RUNES.sudden_death.groupMs);
  assert.equal(s.spells.cd.sudden_death, undefined, 'no cooldown of the rune itself');
  assert.ok(s.spells.groups.attack > 0);
  // another attack rune waits for the same group
  s.spells.groups.attack = s.timeMs + 2000;
  assert.ok(Spells.readyAt(s, RUNES.great_fireball) >= s.timeMs + 2000);
});

test('G2: damage of Sudden Death matches the Canary formula at a fixed magic level', () => {
  const s = mage({ level: 100, ml: 80 });
  // sudden_death.lua: min = level/5 + ml*4.605 + 28, max = level/5 + ml*7.395 + 46
  assert.deepEqual(Spells.spellRange(s, RUNES.sudden_death), [416, 657]);
  // Great Fireball (base power 50, the Avalanche formula): level/5 + ml*1.2 + 7 .. level/5 + ml*2.8 + 17
  assert.deepEqual(Spells.spellRange(s, RUNES.great_fireball), [123, 261]);
  assert.deepEqual(Spells.spellRange(s, RUNES.avalanche), Spells.spellRange(s, RUNES.thunderstorm));
  // every hit in a hunt is inside the range
  const t = hunt(mage({ level: 100, ml: 80, n: 3 }), 'sudden_death', 60000);
  const dmgs = uses(t, 'Sudden Death Rune').flatMap((l) => [...l.text.matchAll(/ (\d+)(?:,|\.| \()/g)].map((m) => +m[1]));
  assert.ok(dmgs.length > 0);
  for (const d of dmgs) assert.ok(d <= 657, `${d} <= 657`);
});

test('G2: a rune above the level or the magic level is not used (hotbar, key, refill)', () => {
  const low = mage({ level: 40, ml: 40, n: 5 }); // SD needs level 45
  assert.match(Items.runeProblem(low, 'sudden_death'), /level 45/);
  const t = hunt(low, 'sudden_death', 30000);
  assert.equal(uses(t, 'Sudden Death Rune').length, 0);
  assert.equal(Items.countOf(t, 'sudden_death'), 5);
  const weak = mage({ level: 60, ml: 10, n: 5 }); // SD needs magic level 15
  assert.match(Items.runeProblem(weak, 'sudden_death'), /magic level 15/);
  let u = setHotkey(weak, 0, { kind: 'item', id: 'sudden_death' });
  u = useHotkey(u, 0);
  assert.equal(Items.countOf(u, 'sudden_death'), 5);
  // refill does not buy a rune the character cannot use
  let r = mage({ level: 40, ml: 40, n: 0 });
  r.gold = 100000;
  r = refillSet(r, 'sudden_death', 10);
  assert.equal(Items.countOf(r, 'sudden_death'), 0);
});

test('G2: automatic refill buys runes from the list at the NPC price', () => {
  let s = mage({ n: 0 });
  s.gold = 10000;
  s = refillSet(s, 'great_fireball', 20);
  assert.equal(Items.countOf(s, 'great_fireball'), 20);
  assert.equal(s.gold, 10000 - 20 * RUNES.great_fireball.price);
  assert.equal(Items.runeCharges(s, 'great_fireball'), RUNES.great_fireball.charges);
});

test('G2: Ultimate Healing heals oneself and spends its only charge', () => {
  const s = mage({ level: 100, ml: 80, id: 'ultimate_healing', n: 1 });
  s.player.hp = 10;
  let t = setHotkey(s, 0, { kind: 'item', id: 'ultimate_healing' });
  t = useHotkey(t, 0);
  const [a] = Spells.spellRange(t, RUNES.ultimate_healing);
  assert.ok(t.player.hp >= Math.min(10 + a, Items.maxHpOf(t)));
  assert.equal(Items.countOf(t, 'ultimate_healing'), 0);
});

test('G2: Soulfire sets the creature on fire, credited to the player', () => {
  let t = hunt(mage({ id: 'soul_fire', n: 2 }), 'soul_fire', 0);
  for (let i = 0; i < 60 && !t.monster?.conditions?.length; i++) t = run(t, 500);
  assert.ok(uses(t, 'Soulfire Rune').length > 0);
  const c = t.monster.conditions.find((x) => x.type === 'burning');
  assert.ok(c, 'burning');
  assert.equal(c.source.kind, 'player');
  assert.equal(c.list.length, RUNES.soul_fire.condition.ticks);
  assert.ok(c.list.every((d) => d === RUNES.soul_fire.condition.damage));
});

test('G2: save version unchanged by runes; old saves still open', () => {
  const s = mage({ n: 0 });
  const old = structuredClone(s);
  old.version = STATE_VERSION - 1;
  assert.equal(migrate(old).version, STATE_VERSION);
});
