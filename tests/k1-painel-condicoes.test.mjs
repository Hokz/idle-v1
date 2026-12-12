// K1: the client's health/mana panel and the conditions (table, tooltips, time left, over the creature).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importOtui, parseConditionIcons, importConditions, conditionHudModule, CONDITIONS_LUA } from '../tools/import-otui.mjs';
import { buildSkin, LAYOUT, OUT } from '../tools/build-otc-skin.mjs';
import { CONDITION_TYPES } from '../src/data/conditions.js';
import { CONDITION_HUD } from '../src/data/condition-hud.js';
import { CONDITION_TEXTS } from '../src/data/condition-texts.js';
import { CONDITION_FLAG_INDEX } from '../src/data/hud-skin.js';
import { applyCondition, conditionsTick } from '../src/engine/conditions.js';
import { loadCatalog } from './helpers.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const FIXTURE = join(root, 'tests/fixtures/otui');
const lua = readFileSync(join(FIXTURE, CONDITIONS_LUA), 'utf8');
const VERIFIED = { poisoned: 1, burning: 2, electrified: 3, bleeding: 16, rooted: 20, feared: 21, powerless: 33 };

test('K1 step 1: the importer reads ConditionIcons of the .lua: clips, visibleHud / visibleBar, texts', () => {
  const rows = Object.values(parseConditionIcons(lua));
  assert.equal(rows.length, 42);
  const byName = Object.fromEntries(rows.map((r) => [r.name ?? r.id, r]));
  for (const [name, clip] of Object.entries(VERIFIED)) assert.equal(byName[name].clip, clip, name);
  // read from the table, not guessed
  assert.equal(byName.freezing.clip, 10);
  assert.equal(byName.dazzled.clip, 11);
  assert.equal(byName.cursed.clip, 12);
  assert.equal(byName.drunk.clip, 4);
  assert.equal(byName.slowed.clip, 6);
  assert.equal(byName.slowed.state, 'Paralyze');
  assert.equal(byName.poisoned.visibleHud, true);
  assert.equal(byName.poisoned.visibleBar, true);
  assert.equal(byName['logout block'].visibleHud, false);
  assert.equal(byName.poisoned.tooltipBar, 'You are poisoned');
  assert.match(byName.poisoned.tooltip, /^This condition of the earth damage type[\s\S]*"Cure Poison Rune"\.$/);
  assert.equal(byName.poisoned.stateBit, 1);
  assert.equal(byName.bleeding.stateBit, 32768);
  for (const r of rows.filter((x) => x.clip != null)) assert.ok(r.clip >= 1 && r.clip <= 41, `${r.id}: clip ${r.clip} inside the 369x9 strip`);
});

test('K1 step 1: every game condition has its row; client-only ones are ignored, none is created', () => {
  const doc = importConditions(lua, CONDITION_TYPES);
  assert.deepEqual(Object.keys(doc.game).sort(), [...CONDITION_TYPES].sort());
  assert.ok(!('powerless' in doc.game), 'powerless is not a condition of the game');
  for (const id of ['condition_powerless', 'condition_magic_shield', 'condition_NewManaShield', 'condition_strengthened', 'condition_restingarea', 'condition_GoshnarTaint1', 'condition_taints']) assert.ok(doc.ignored.includes(id), id);
  assert.throws(() => importConditions(lua, ['inventada']), /no ConditionIcons row/);
  // the committed JSON and module are what the importer gives (only the commit/date differ)
  const committed = JSON.parse(readFileSync(join(root, 'docs/ref/otui_conditions.json'), 'utf8'));
  assert.deepEqual({ ...committed, commit: null, collected: null }, doc);
  assert.match(committed.commit, /^[0-9a-f]{40}$/);
  assert.equal(readFileSync(join(root, 'src/data/condition-hud.js'), 'utf8').replace(/\r\n/g, '\n'), conditionHudModule(committed));
  // the H4 hand-made index now reads from the table (rooted/feared were one off)
  for (const t of CONDITION_TYPES) assert.equal(CONDITION_FLAG_INDEX[t], CONDITION_HUD[t].clip - 1, t);
  assert.equal(CONDITION_FLAG_INDEX.rooted, 19);
  assert.equal(CONDITION_FLAG_INDEX.feared, 20);
});

test('K1: every condition of src/data/conditions.js has an icon and a tooltip', async () => {
  const { installFakeDom } = await import('./fake-dom.mjs');
  installFakeDom();
  const { conditionIcons } = await import('../src/ui/condition-icons.js');
  for (const t of CONDITION_TYPES) {
    assert.ok(Number.isInteger(CONDITION_HUD[t]?.clip), `${t}: clip in the client's strip`);
    assert.ok(CONDITION_TEXTS[t]?.short && CONDITION_TEXTS[t]?.long, `${t}: Portuguese tooltip`);
    assert.ok(!/^You /.test(CONDITION_TEXTS[t].short), `${t}: translated`);
    const box = conditionIcons(null, [{ type: t, element: null, name: t }]);
    assert.equal(box.children.length, 1, t);
    assert.ok(box.children[0].getAttribute('title').startsWith(CONDITION_TEXTS[t].short), t);
  }
});

test('K1 step 2: the panel measures come from healthinfo.otui via otui_layout.json; game.css types no number', () => {
  const hm = importOtui(FIXTURE).widgets.mainhealthmanapanel;
  assert.equal(hm.file, 'modules/game_healthinfo/healthinfo.otui');
  assert.equal(hm.props.height, 32);
  const doc = JSON.parse(readFileSync(LAYOUT, 'utf8'));
  assert.deepEqual(doc.widgets.mainhealthmanapanel, hm);
  const css = buildSkin(doc);
  assert.equal(readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'), css, 'otc-skin.css is what the generator writes');
  for (const [v, val] of [['--hm-h', '32px'], ['--hm-left', '8px'], ['--hm-right', '8px'], ['--hm-top', '8px'], ['--hm-mana-top', '4px'], ['--hm-icon-w', '12px'], ['--hm-icon-h', '11px'], ['--hm-text-w', '44px'], ['--hm-bar-h', '11px'], ['--hm-bar-ml', '4px'], ['--hm-bar-mr', '10px'], ['--hm-frame-slice', '0 6 0 6'], ['--hm-fill-slice', '0 7 0 5']]) {
    assert.ok(css.includes(`${v}: ${val};`), `${v}: ${val}`);
  }
  const game = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  const block = game.slice(game.indexOf('/* K1:'), game.indexOf('/* H3: the Bênçãos'));
  assert.ok(block.length > 100, 'K1 block in game.css');
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(min-width: 1024px\)/, '');
  assert.deepEqual(rules.match(/\b\d+(\.\d+)?(px|em|rem|%)/g) ?? [], []);
  for (const v of ['--hm-h', '--hm-top', '--hm-mana-top', '--hm-icon-w', '--hm-icon-h', '--hm-text-w', '--hm-bar-h', '--hm-bar-ml', '--hm-bar-mr', '--hm-frame-px', '--hm-fill-px']) assert.ok(rules.includes(`var(${v})`), v);
});

test('K1 triage: the panel pictures and the flag strip are client copies, never in the repo', () => {
  const walk = (d) => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (['.git', 'node_modules', 'local-sprites'].includes(f) || p.endsWith(join('tests', 'out'))) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const f of walk(root)) assert.ok(!/(player-state-flags[^/\\]*\.png|hitpoints_(symbol|bar_filled|manapoints_bar_border)\.png|mana_(symbol|bar_filled)\.png)$/.test(f), `client file in repo: ${f}`);
  const css = readFileSync(OUT, 'utf8');
  for (const v of ['--hp-frame-img', '--hp-fill-img', '--mana-fill-img', '--hp-icon-img', '--mana-icon-img', '--cond-sheet-img']) assert.ok(css.includes(`${v}: none;`), v);
});

test('K1 step 3: time left of the two shapes of condition (damage and duration)', async () => {
  const { remainingMs, conditionTitle, conditionTimes, conditionIcons } = await import('../src/ui/condition-icons.js');
  assert.equal(remainingMs({ type: 'poisoned', list: [5, 4, 3], interval: 4000, left: 1500 }), 1500 + 2 * 4000);
  assert.equal(remainingMs({ type: 'burning', list: [10], interval: 9000, left: 9000 }), 9000);
  assert.equal(remainingMs({ type: 'burning', list: [], interval: 9000, left: 0 }), 0);
  assert.equal(remainingMs({ type: 'rooted', leftMs: 1234 }), 1234);
  // against the engine: applied, then one second later
  const target = { hp: 100, maxHp: 100 };
  const s = { timeMs: 0, rng: 1 };
  applyCondition(target, { type: 'burning', ticks: 3 }, { kind: 'creature', id: 'x', name: 'X' }, s);
  applyCondition(target, { type: 'rooted' }, { kind: 'creature', id: 'x', name: 'X' }, s);
  const [burn, rooted] = target.conditions;
  assert.equal(remainingMs(burn), 3 * 9000); // delayed: the first turn one interval after
  assert.equal(remainingMs(rooted), 2000);
  conditionsTick(s, target, 1000);
  assert.equal(remainingMs(burn), 3 * 9000 - 1000);
  assert.equal(remainingMs(rooted), 1000);
  assert.match(conditionTitle('burning', 26001), /^Você está queimando \(faltam 27 s\)\n\nEfeito nocivo/);
  // the time is written on the same nodes, no new icon
  const { installFakeDom } = await import('./fake-dom.mjs');
  installFakeDom();
  const box = conditionIcons(null, [{ type: 'burning', element: 'fire' }, { type: 'rooted', element: null }]);
  const [a, b] = box.children;
  conditionTimes(box, target.conditions);
  assert.equal(box.children[0], a);
  assert.equal(box.children[1], b);
  assert.match(a.getAttribute('title'), /faltam 26 s/);
  assert.match(b.getAttribute('title'), /faltam 1 s/);
  // game.js: the icons are rebuilt only when the list of types changes, the time every frame
  const js = readFileSync(join(root, 'src/ui/game.js'), 'utf8');
  assert.match(js, /if \(condsKey !== ui\.condsKey\) \{[^\n]*conditionIcons\(/);
  assert.match(js, /\n {2}conditionTimes\(ui\.conds, p\.conditions/);
});

function fakeCanvas() {
  const calls = [];
  const ctx = new Proxy({}, {
    get: (o, k) => k in o ? o[k] : k === 'fillText' ? (t, x, y) => calls.push({ text: String(t), x, y })
      : k === 'measureText' ? (t) => ({ width: String(t).length * 6 })
      : k === 'drawImage' ? (...a) => calls.push({ img: a })
      : k === 'fillRect' ? (x, y, w, h) => calls.push({ rect: [x, y, w, h], fill: o.fillStyle }) : () => {},
    set: (o, k, v) => { o[k] = v; return true; },
  });
  return { ctx, calls };
}

test('K1 step 4: a creature with a visibleHud condition shows its icon right of the bar; visibleHud false does not', async () => {
  const { ctx, calls } = fakeCanvas();
  globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
  globalThis.Image = class { set src(v) { this._src = v; queueMicrotask(() => this.onload?.()); } get src() { return this._src; } };
  const { createMapView, COND_HUD_PX, HUD_ROW, conditionSlots, ELEMENT_COLORS } = await import('../src/ui/map-view.js');
  const { onCreature } = await import('../src/ui/condition-icons.js');
  assert.deepEqual(HUD_ROW, ['forge', 'conditions', 'charm']);
  // the filter on the table's visibleHud (every game condition has it true today)
  const saved = CONDITION_HUD.poisoned.visibleHud;
  assert.deepEqual(onCreature(['poisoned', 'rooted']), ['poisoned', 'rooted']);
  CONDITION_HUD.poisoned.visibleHud = false;
  assert.deepEqual(onCreature(['poisoned', 'rooted']), ['rooted']);
  CONDITION_HUD.poisoned.visibleHud = saved;
  assert.deepEqual(conditionSlots(['a', 'b'], 100).map((s) => s.x), [100, 100 + COND_HUD_PX + 1]);

  const view = createMapView(await loadCatalog());
  const crit = (o) => ({ uid: 1, name: 'Rat', assetKey: 'creature.rat', x: 8, y: 5, sqm: { x: 8, y: 5 }, hp: 10, maxHp: 10, facing: 'west', ...o });
  const m = (c) => ({ player: { x: 7, y: 5, sqm: { x: 7, y: 5 }, facing: 'east', moving: false }, creatures: [c], walking: false, openThrough: 0 });
  const player = { name: 'T', hpFrac: 1 };
  const condSquares = () => calls.filter((c) => c.rect && c.rect[2] === COND_HUD_PX - 2 && c.fill === ELEMENT_COLORS.earth);
  view.draw(m(crit({ conditions: onCreature(['poisoned']) })), player, 0, 0);
  assert.equal(condSquares().length, 1, 'poisoned creature: the icon (public fallback: earth square)');
  const bar = calls.find((c) => c.rect && c.rect[2] === 28);
  assert.ok(condSquares()[0].rect[0] > bar.rect[0] + 28, 'right of the health bar');
  calls.length = 0;
  CONDITION_HUD.poisoned.visibleHud = false;
  view.draw(m(crit({ conditions: onCreature(['poisoned']) })), player, 0, 10);
  CONDITION_HUD.poisoned.visibleHud = saved;
  assert.equal(condSquares().length, 0, 'visibleHud false: only in the panel');
  // with a forge marker the conditions come after it in the same row
  view.draw(m(crit({ stacks: 3, conditions: ['poisoned'] })), player, 0, 20);
  await new Promise((r) => setTimeout(r, 20));
  calls.length = 0;
  view.draw(m(crit({ stacks: 3, conditions: ['poisoned'] })), player, 0, 30);
  const icon = calls.find((c) => c.img && c.img[7] === 11);
  const three = calls.find((c) => c.text === '3');
  assert.ok(icon && three);
  assert.ok(condSquares()[0].rect[0] > three.x, 'after the forge count');
});

test('K1: the phone keeps its bars (order hp, conditions, mana, xp; value over the bar)', () => {
  const js = readFileSync(join(root, 'src/ui/game.js'), 'utf8');
  assert.match(js, /el\('div', \{ class: 'bars' \}, ui\.hp\.root, ui\.conds, ui\.mana\.root, ui\.xp\.root\)/);
  const game = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  const block = game.slice(game.indexOf('/* K1:'), game.indexOf('/* H3: the Bênçãos')).replace(/\/\*[\s\S]*?\*\//g, '');
  const [outside, inside] = block.split('@media (min-width: 1024px)');
  assert.equal(outside.trim(), '.bar .val { display: none; }', 'outside the desktop: only the hidden value');
  for (const sel of inside.match(/[^{}]+(?=\{)/g).map((s) => s.trim()).filter(Boolean)) assert.match(sel, /^(html\.skin-local )?#app\.frame /, sel);
});
