// H3: the Bênçãos window (OTClient modules/game_blessing, MIT) on top of G3.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importOtui, parseHtmlStyle } from '../tools/import-otui.mjs';
import { buildSkin, LAYOUT } from '../tools/build-otc-skin.mjs';
import * as D from '../src/engine/death.js';
import { createCharacter, selectHunt, step, buyBlessing, blessingsView, DEATH_LOG_MAX, STATE_VERSION } from '../src/engine/engine.js';
import { migrate } from '../src/save/save.js';
import { WINDOWS, windowAllowed, defaultLayout, openWindow, closeWindow, moveWindow, floatWindow, findWindow, middleBox, normalizeScene } from '../src/data/layout.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const FIXTURE = join(root, 'tests/fixtures/otui');
const BLESS = 'modules/game_blessing/blessing.html';
const find = (node, id) => (node.children ?? []).find((c) => c.id === id);
const char = (level = 50) => {
  const s = createCharacter({ name: 'Bento', vocation: 'knight', level, seed: 7 });
  s.settings.refillList = [];
  return s;
};

// the measures the spec of H3 checked by hand in the module
function checkMeasures(doc) {
  const html = doc.html[BLESS];
  assert.equal(html['.blessings-window'].width, 615);
  assert.equal(html['.blessings-window'].height, 410);
  const row = doc.widgets.historyData;
  assert.equal(row.props.height, 16);
  assert.equal(find(row, 'rank').props.width, 150);
  assert.equal(find(row, 'name').props.width, 216);
  const card = doc.widgets.blessingTEST;
  assert.equal(card.props.width, 70);
  assert.equal(card.props.height, 62);
  assert.equal(doc.widgets.MiniPanel.props['image-border-top'], 22);
}

test('H3: the importer reads blessing.html and style.otui of the fixture', () => {
  checkMeasures(importOtui(FIXTURE));
  const css = parseHtmlStyle('<style>\n/* c */ .a { width: 615px; --image-clip: 0 0 1 1; color: #fff }\n</style><html></html>');
  assert.deepEqual(css, { '.a': { width: 615, color: '#fff' } });
});

test('H3: docs/ref/otui_layout.json and otc-skin.css hold the window measures', () => {
  const doc = JSON.parse(readFileSync(LAYOUT, 'utf8'));
  checkMeasures(doc);
  const css = buildSkin(doc);
  const head = find(doc.widgets.MiniWindow, 'miniwindowHeader').props.height;
  assert.match(css, /--bless-w: 615px;/);
  assert.match(css, new RegExp(`--bless-body-h: ${410 - head}px;`), 'the 410 of the client includes the title');
  for (const v of ['--bless-card-w: 70px', '--bless-card-h: 62px', '--bless-rank-w: 150px', '--bless-name-w: 216px', '--table-row-h: 16px', '--panel-border: 22 3 3']) assert.ok(css.includes(v), v);
});

test('H3: the Bênçãos CSS types no layout number, only the skin variables', () => {
  const css = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  const block = css.slice(css.indexOf('/* H3: the Bênçãos'), css.indexOf('/* H1: the skin'));
  assert.ok(block.length > 100);
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual((rules.match(/\b\d+(\.\d+)?(px|em|rem|%)/g) ?? []).filter((n) => n !== '100%'), []);
});

test('H3 triage: only generic OTClient art in the repo, never the blessing pictures', () => {
  const license = readFileSync(join(root, 'assets/ui-otc/LICENSE-otclient.txt'), 'utf8');
  assert.match(license, /- outfits\/minipanel\.png <-/);
  assert.match(license, /- game_blessing\/images\/blessingContainer\.png <-/);
  const walk = (d) => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (['.git', 'node_modules', 'local-sprites'].includes(f)) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  const bad = walk(root).filter((f) => /game_blessing[\\/]images[\\/](?!blessingContainer\.png$)/.test(f) || /getpremium/.test(f));
  assert.deepEqual(bad, []);
});

test('H3: every death goes to the record (at most DEATH_LOG_MAX) and an old save keeps its last death', () => {
  let s = selectHunt(char(20), 'demons');
  for (let i = 0; i < 300 && !s.session.deaths; i++) s = step(s, 1000);
  assert.equal(s.deathLog.length, 1);
  assert.deepEqual(s.deathLog[0], s.lastDeath);
  s.deathLog = Array.from({ length: DEATH_LOG_MAX }, (_, i) => ({ t: i }));
  s = step(s, s.timerMs);
  for (let i = 0; i < 600 && s.session.deaths < 2; i++) s = step(s, 1000);
  assert.equal(s.deathLog.length, DEATH_LOG_MAX);
  assert.equal(s.deathLog[0].t, 1, 'the oldest is dropped');
  const old = char();
  delete old.deathLog;
  old.version = 43;
  old.lastDeath = { t: 5, by: 'Rat', xpLost: 9 };
  const m = migrate(old);
  assert.equal(m.version, STATE_VERSION);
  assert.deepEqual(m.deathLog, [old.lastDeath]);
  delete old.lastDeath;
  old.lastDeath = null;
  assert.deepEqual(migrate(old).deathLog, []);
});

test('H3: the window numbers are the G3 rules (with, without and with all blessings)', () => {
  let s = char(80);
  s.gold = 1e7;
  s = buyBlessing(s, 'wisdom_of_solitude');
  s = buyBlessing(s, 'twist_of_fate');
  const v = blessingsView(s);
  const at = (b) => D.deathLoss({ level: 80, xp: s.player.xp, blessings: b });
  assert.equal(v.death.now.blessings, 1, 'Twist of Fate does not count');
  assert.equal(v.death.now.xp, at(1));
  assert.equal(v.death.none.xp, at(0));
  assert.equal(v.death.all.blessings, 7);
  assert.equal(v.death.all.xp, at(7));
  assert.deepEqual(v.death.now.items, D.itemLossChances(1));
  assert.deepEqual(v.death.none.items, D.itemLossChances(0));
  assert.equal(v.list.find((b) => b.id === 'fire_of_the_suns').price, D.blessingPrice('fire_of_the_suns', 80));
});

test('H3: the window behaves like the others: menu, bar, floating, middle, phone tab', () => {
  assert.equal(WINDOWS.blessings.name, 'Bênçãos');
  assert.notEqual(WINDOWS.blessings.menu, false);
  assert.notEqual(WINDOWS.blessings.mode, 'center', 'a 615 px window that can still go to a bar');
  for (const scene of ['lobby', 'hunt']) assert.ok(windowAllowed('blessings', scene, () => true, true), scene);
  // opened from the menu: floats in the middle with the client size
  let l = defaultLayout('lobby');
  const box = middleBox(l, 1920, 1080, { w: 615, h: 395 });
  assert.deepEqual([box.w, box.h, box.x, box.y], [615, 395, Math.round((1920 - 615) / 2), Math.round((1080 - 395) / 2)]);
  l = openWindow(l, 'blessings', box);
  assert.equal(findWindow(l, 'blessings').side, 'floating');
  assert.equal(l.floating[0].w, 615);
  // to a side bar and back to floating; closed and opened where it was
  l = moveWindow(l, 'blessings', 'left', 0);
  assert.equal(findWindow(l, 'blessings').side, 'left');
  l = floatWindow(l, 'blessings', { x: 10, y: 20, w: 615, h: 395 });
  l = closeWindow(l, 'blessings');
  assert.equal(findWindow(l, 'blessings'), null);
  l = openWindow(l, 'blessings');
  assert.deepEqual(findWindow(l, 'blessings'), { side: 'floating', index: 0 });
  assert.deepEqual(normalizeScene(l, 'lobby'), l, 'a valid saved layout');
  // phone: a tab
  const game = readFileSync(join(root, 'src/ui/game.js'), 'utf8');
  assert.match(game.match(/const TABS = \[[^\]]*\]/)[0], /'blessings'/);
  assert.match(game, /blessings: 'Bênçãos'/);
});

test('H3: Bênçãos window: cards with price, death effect, history of deaths', async () => {
  const { installFakeDom, findAll } = await import('./fake-dom.mjs');
  installFakeDom();
  const { blessingsWindowView } = await import('../src/ui/blessings-view.js');
  let s = char(80);
  s.gold = 1e7;
  s = buyBlessing(s, 'spark_of_the_phoenix');
  const data = blessingsView(s);
  const view = {};
  let redraws = 0;
  const draw = () => blessingsWindowView({ data, deaths: [{ t: 3600000, by: 'Dragon', xpLost: 1234, levelFrom: 80, levelTo: 80, itemsLost: [], blessingsLost: 1 }], clock: (ms) => `${ms / 3600000}h`, view, redraw: () => redraws++ });
  let [w] = draw();
  const cards = findAll(w, (n) => n.classList?.contains('bless-card'));
  assert.equal(cards.length, 8);
  assert.ok(cards.find((c) => (c.dataset.id ?? c.getAttribute('data-id')) === 'spark_of_the_phoenix').classList.contains('on'));
  assert.match(w.textContent, /ativa/);
  assert.match(w.textContent, new RegExp(`${D.blessingPrice('fire_of_the_suns', 80).toLocaleString('pt-BR')} gp`));
  assert.match(w.textContent, /Efeito na penalidade de morte/);
  assert.match(w.textContent, /8% a menos/);
  assert.doesNotMatch(w.textContent, /Premium|PvP death|promov/i, 'no promotion/premium panel: the game has none');
  findAll(w, (n) => n.name === 'bless-history')[0].listeners.click[0]();
  assert.equal(redraws, 1);
  [w] = draw();
  assert.match(w.textContent, /Morto por Dragon no level 80: perdeu 1\.234 XP/);
  assert.match(w.textContent, /1h/);
  assert.match(w.textContent, /Voltar/);
});
