// M20.3: windows in the side bars, one layout per scene, kept in the save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCharacter, STATE_VERSION } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { serialize, deserialize, SAVE_KEY } from '../src/save/save.js';
import { createLocalServer } from '../src/server/local.js';
import {
  DEFAULT_LAYOUT, WINDOWS, normalizeLayout, normalizeScene, openWindow, closeWindow, moveWindow, setWindow, setBars, findWindow, isOpen, windowAllowed,
} from '../src/data/layout.js';

const ids = (scene) => ['left', 'right'].map((s) => scene[s].map((col) => col.map((w) => w.id)));

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('default layouts of the spec', () => {
  assert.deepEqual(ids(DEFAULT_LAYOUT.lobby), [[['character', 'equip']], [['bag']]], 'M22.6: Hunts opens in the middle');
  assert.deepEqual(ids(DEFAULT_LAYOUT.hunt), [[['character', 'skills']], [['loot', 'battle', 'analyser']]]);
});

test('every window of the spec exists', () => {
  for (const id of ['character', 'skills', 'equip', 'bag', 'shop', 'forge', 'spells', 'hunts', 'loot', 'analyser', 'battle', 'game', 'tuning']) assert.ok(WINDOWS[id], id);
  assert.equal(WINDOWS.game.name, 'Opções');
  assert.equal(WINDOWS.tuning.name, 'Ferramentas de Dev');
});

test('normalize: junk, duplicates, unknown windows, too many bars, heights', () => {
  assert.deepEqual(normalizeScene(null, 'lobby'), DEFAULT_LAYOUT.lobby);
  const l = normalizeScene({ left: [['bag', 'bag', 'nope'], [{ id: 'skills', h: 5 }], [['equip']]], right: 'x' }, 'lobby');
  assert.deepEqual(ids(l), [[['bag'], ['skills']], []]);
  assert.equal(l.left[1][0].h, 48);
  assert.deepEqual(ids(normalizeScene({ left: [['loot', 'battle']], right: [] }, 'lobby')), [[[]], []], 'hunt-only windows leave the lobby');
});

test('open, close, move between bars, minimize, height, bars per side', () => {
  let l = structuredClone(DEFAULT_LAYOUT.lobby);
  l = openWindow(l, 'skills');
  assert.deepEqual(findWindow(l, 'skills'), { side: 'right', col: 0, index: 1 });
  assert.equal(openWindow(l, 'skills'), l, 'already open');
  l = moveWindow(l, 'skills', 'left', 0, 0);
  assert.deepEqual(ids(l)[0], [['skills', 'character', 'equip']]);
  l = moveWindow(l, 'skills', 'left', 1); // a new bar
  assert.deepEqual(ids(l)[0], [['character', 'equip'], ['skills']]);
  l = moveWindow(l, 'character', 'left', 0, 2); // reorder down in the same bar
  assert.deepEqual(ids(l)[0][0], ['equip', 'character']);
  l = setWindow(l, 'equip', { min: true, h: 120 });
  assert.deepEqual(l.left[0][0], { id: 'equip', h: 120, min: true });
  l = setBars(l, 'left', 1);
  assert.deepEqual(ids(l)[0], [['equip', 'character', 'skills']], 'windows of a removed bar move over');
  l = setBars(l, 'right', 0);
  assert.ok(!isOpen(l, 'bag'));
  l = closeWindow(l, 'skills');
  assert.ok(!isOpen(l, 'skills'));
  assert.deepEqual(ids(DEFAULT_LAYOUT.lobby), [[['character', 'equip']], [['bag']]], 'the default is never changed');
});

test('windows without permission are not allowed; hunt windows only in the hunt', () => {
  const player = () => false;
  const dev = () => true;
  assert.equal(windowAllowed('tuning', 'lobby', player), false);
  assert.equal(windowAllowed('gm', 'hunt', player), false);
  assert.equal(windowAllowed('tuning', 'lobby', dev), true);
  assert.equal(windowAllowed('loot', 'lobby', dev), false);
  assert.equal(windowAllowed('loot', 'hunt', player), true);
});

const char = () => createCharacter({ name: 'Teste', vocation: 'knight', seed: 1, level: 8, characterId: 'c1', accountId: 'a1' });
const setLayout = (s, value) => execute({ state: s, account: { id: 'a1', accountType: 0 }, env: {} }, { id: 1, type: 'setPreference', accountId: 'a1', args: { key: 'layout', value } });

test('layouts are independent per scene', () => {
  const s = char();
  const hunt = moveWindow(openWindow(s.prefs.layout.hunt, 'equip'), 'equip', 'left', 1);
  const r = setLayout(s, { ...s.prefs.layout, hunt });
  assert.equal(r.result.ok, true);
  assert.deepEqual(r.state.prefs.layout.lobby, DEFAULT_LAYOUT.lobby);
  assert.deepEqual(ids(r.state.prefs.layout.hunt)[0], [['character', 'skills'], ['equip']]);
});

test('the engine checks the layout a client sends', () => {
  const r = setLayout(char(), { lobby: { left: [['tuning', 'tuning', 'x']], right: [[], [], []] }, hunt: 7 });
  assert.equal(r.result.ok, true);
  assert.deepEqual(ids(r.state.prefs.layout.lobby), [[['tuning']], [[], []]]);
  assert.deepEqual(r.state.prefs.layout.hunt, DEFAULT_LAYOUT.hunt);
  assert.equal(setLayout(char(), 'x').result.ok, false);
  assert.deepEqual(setLayout(char(), null).state.prefs.layout, DEFAULT_LAYOUT, 'null = Restaurar padrão');
});

test('the layout survives a reload', () => {
  const now = () => 1000;
  const storage = memoryStorage({ [SAVE_KEY]: serialize(char(), 1000) });
  const a = createLocalServer({ storage, now, newId: () => 'x' });
  a.boot();
  const lobby = setWindow(moveWindow(a.state.prefs.layout.lobby, 'hunts', 'left', 0, 0), 'bag', { h: 222, min: true });
  const r = a.receive({ id: 1, type: 'setPreference', accountId: a.account().id, args: { key: 'layout', value: { ...a.state.prefs.layout, lobby } } });
  assert.equal(r.ok, true);
  a.save();
  const b = createLocalServer({ storage, now, newId: () => 'y' });
  b.boot();
  assert.deepEqual(b.state.prefs.layout.lobby, lobby);
  assert.deepEqual(b.snapshot().state.prefs.layout.lobby, lobby);
});

test('an old save (v18) gets the default layout of each scene', () => {
  const s = char();
  s.version = 18;
  s.prefs = { scale: 'integer', sound: true, language: 'pt-BR', layout: null };
  const r = deserialize(serialize(s, 1));
  assert.equal(r.state.version, STATE_VERSION);
  assert.deepEqual(r.state.prefs.layout, normalizeLayout(null));
  assert.deepEqual(r.state.prefs.layout, DEFAULT_LAYOUT);
  assert.equal(r.state.prefs.sound, true, 'other preferences kept');
  assert.equal(r.state.prefs.zoom, 'auto', 'M22.6: the old scale mode becomes zoom auto');
  assert.ok(!('scale' in r.state.prefs));
});

test('Loot da sessão: one line per item, newest first, with its value', async () => {
  const { selectHunt, step } = await import('../src/engine/engine.js');
  const { ITEMS } = await import('../src/data/items.js');
  let s = selectHunt(createCharacter({ name: 'T', vocation: 'knight', seed: 3, level: 20 }), 'rotworms');
  for (let i = 0; i < 6000; i++) s = step(s, 100);
  const loot = s.session.loot;
  assert.ok(loot.length >= 2);
  assert.equal(new Set(loot.map((e) => e.id)).size, loot.length);
  for (let i = 1; i < loot.length; i++) assert.ok(loot[i - 1].t >= loot[i].t, 'newest first');
  for (const e of loot) assert.equal(e.value, (ITEMS[e.id].value ?? 0) * e.count);
});
