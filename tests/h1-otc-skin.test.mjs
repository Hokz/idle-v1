// H1: the skin of the client (OTClient, MIT) on the desktop windows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { importOtui, parseOtui } from '../tools/import-otui.mjs';
import { buildSkin, LAYOUT, OUT } from '../tools/build-otc-skin.mjs';
import { BAR_WIDTH, MIN_HEIGHT } from '../src/data/layout.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const FIXTURE = join(root, 'tests/fixtures/otui');
const ASSETS = join(root, 'assets/ui-otc');
const find = (node, id) => {
  for (const c of node.children ?? []) {
    if (c.id === id) return c;
    const f = find(c, id);
    if (f) return f;
  }
  return null;
};
// a selector list split at its top-level commas (not inside :is(...) / :not(...))
const splitTop = (sel) => {
  const out = [''];
  let depth = 0;
  for (const ch of sel) {
    depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    if (ch === ',' && !depth) out.push(''); else out[out.length - 1] += ch;
  }
  return out;
};
const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)).map((x) => `${f}/${x}`) : [f]));

// the values checked by hand in the OTClient sources (spec of H1, step 2)
function checkMeasures(w) {
  assert.equal(w.GameSidePanel.props.width, 176);
  assert.equal(w.GameSidePanel.props.layout.type, 'verticalBox');
  for (const id of ['gameLeftActionPanel', 'gameRightActionPanel']) {
    assert.equal(w[id].props.width, 36, id);
    assert.equal(w[id].props.layout.spacing, 2, id);
    assert.equal(w[id].props['margin-bottom'], 16, id);
  }
  assert.equal(find(w.GameBottomPanel, 'bottomResizeBorder').props.minimum, 170);
  assert.equal(find(w.GameBottomPanel, 'rightResizeBorder').props.minimum, 300);
  assert.equal(w.GameMapPanel.props.padding, 4);
  assert.equal(w.GameMapPanel.props['image-border'], 4);
  const mini = w.MiniWindow;
  assert.equal(mini.props.width, 192);
  assert.equal(mini.props.height, 200);
  assert.equal(mini.props['image-border'], 4);
  assert.equal(mini.props.minimizedHeight, 20);
  assert.equal(mini.props.font, 'verdana-11px-antialised');
  const head = find(mini, 'miniwindowHeader');
  assert.equal(head.props.height, 15);
  assert.equal(head.props['image-source'], '/images/ui/miniwindow_header');
  const bevel = find(mini, 'miniwindowHeaderBevel');
  assert.equal(find(bevel, 'bevelHighlight').props['background-color'], '#66666640');
  assert.equal(find(bevel, 'bevelShadow').props['background-color'], '#31313160');
  const line = find(mini, 'miniwindowHeaderBorder');
  assert.equal(line.props['background-color'], '#2a2a2a');
  for (const n of [bevel, line]) { assert.equal(n.props['margin-left'], 3); assert.equal(n.props['margin-right'], 3); }
  const close = find(mini, 'closeButton');
  const minim = find(mini, 'minimizeButton');
  for (const b of [close, minim]) { assert.deepEqual(b.props.size, [12, 12]); assert.deepEqual(b.props['image-size'], [14, 14]); }
  assert.equal(close.props['margin-top'], 2);
  assert.equal(close.props['margin-right'], 3);
  assert.equal(minim.props['margin-right'], 1);
  assert.deepEqual(close.props['image-clip'], [28, 0, 14, 14]);
  assert.deepEqual(close.states.hover['image-clip'], [28, 14, 14, 14]);
  assert.deepEqual(close.states.pressed['image-clip'], [28, 28, 14, 14]);
  assert.deepEqual(minim.props['image-clip'], [0, 0, 14, 14]);
  assert.deepEqual(minim.states.on['image-clip'], [14, 0, 14, 14]);
  assert.deepEqual(find(mini, 'toggleFilterButton').props['image-clip'], [56, 0, 14, 14]);
  const btn = w.Button;
  assert.deepEqual(btn.props.size, [43, 20]);
  assert.equal(btn.props['image-border'], 1);
  assert.deepEqual(btn.props['text-offset'], [0, 2]);
  assert.deepEqual(btn.states.pressed['text-offset'], [1, 1]);
  assert.deepEqual(btn.props['image-clip'], [0, 0, 43, 20]);
  assert.deepEqual(btn.states.pressed['image-clip'], [0, 20, 43, 20]);
  assert.equal(w.topMenu.props.height, 32);
}

test('the importer reads the fixture .otui with the values checked in the client', () => {
  const doc = importOtui(FIXTURE);
  checkMeasures(doc.widgets);
  // the files H2 and H3 will need come along
  for (const k of ['VerticalScrollBar', 'TabBarButton', 'StatsBarDarkBackground']) assert.ok(doc.widgets[k], k);
});

test('the parser keeps states and layout blocks and skips Lua and comments', () => {
  const [w] = parseOtui('// note\nFoo < UIWidget\n  width: 10\n  @onClick: |\n    x = 1\n  $hover:\n    image-clip: 1 2 3 4\n  layout:\n    type: verticalBox\n  Bar\n    id: inner\n    height: 3\n');
  assert.equal(w.type, 'Foo');
  assert.equal(w.extends, 'UIWidget');
  assert.equal(w.props.width, 10);
  assert.deepEqual(w.states.hover['image-clip'], [1, 2, 3, 4]);
  assert.equal(w.props.layout.type, 'verticalBox');
  assert.equal(w.children[0].id, 'inner');
  assert.equal(w.children[0].props.height, 3);
});

test('docs/ref/otui_layout.json holds the same measures and names its commit', () => {
  const doc = JSON.parse(readFileSync(LAYOUT, 'utf8'));
  assert.match(doc.commit, /^[0-9a-f]{40}$/);
  for (const k of ['source', 'collected', 'widgets']) assert.ok(doc[k], k);
  checkMeasures(doc.widgets);
  // the side bars of the game are the client's 176, the resize minimum its 48
  assert.equal(doc.widgets.GameSidePanel.props.width, BAR_WIDTH);
  assert.equal(find(doc.widgets.MiniWindow, 'bottomResizeBorder').props.minimum, MIN_HEIGHT);
});

test('src/ui/otc-skin.css is exactly what the generator writes', () => {
  const css = buildSkin(JSON.parse(readFileSync(LAYOUT, 'utf8')));
  assert.equal(readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'), css, 'run node tools/build-otc-skin.mjs'); // a Windows checkout may have CRLF
  assert.match(css, /--win-header-h: 15px;/);
  assert.match(css, new RegExp(`--bar-w: ${BAR_WIDTH}px;`));
  assert.match(css, /--win-btn-size: 12px;/);
  assert.match(css, /--btn-w: 43px;/);
  assert.match(css, /--action-w: 36px;/);
});

test('the skin in game.css types no layout number: only variables of otc-skin.css', () => {
  const css = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  const block = css.slice(css.indexOf('/* H1:'));
  assert.ok(block.length > 100, 'H1 block in game.css');
  const rules = block.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(min-width: 1024px\)/, '');
  // 0 and 100% are not measures (no offset, just below the header)
  assert.deepEqual((rules.match(/\b\d+(\.\d+)?(px|em|rem|%)/g) ?? []).filter((n) => !['0px', '100%'].includes(n)), []);
  assert.ok(!/border-radius:\s*[1-9]/.test(rules), 'square corners');
  // the desktop only: every rule of the block is inside #app.frame
  for (const sel of rules.match(/[^{}]+(?=\{)/g).map((s) => s.trim()).filter((s) => s && !s.startsWith('@'))) {
    for (const part of splitTop(sel)) assert.match(part.trim(), /^#app\.frame/, part);
  }
  // the old flat theme of bag/loot/shop is now every window's
  assert.ok(!/\.win\[data-win="bag"\][^{]*\{[^}]*background:/.test(css));
  assert.match(block, /#app\.frame \.win \{[^}]*background: var\(--win-body\)/);
});

test('every image of assets/ui-otc is in the OTClient license notice, none is in local-sprites', () => {
  const license = readFileSync(join(ASSETS, 'LICENSE-otclient.txt'), 'utf8');
  assert.match(license, /MIT License/);
  assert.match(license, /github\.com\/opentibiabr\/otclient/);
  assert.match(license, /Commit:\s+[0-9a-f]{40}/);
  const imgs = files(ASSETS).filter((f) => f.endsWith('.png'));
  assert.ok(imgs.length >= 9);
  for (const f of imgs) assert.ok(license.includes(`- ${f} <-`), `${f} not in the license notice`);
  const local = join(root, 'local-sprites');
  if (!existsSync(local)) return; // only on the player's own machine
  const hash = (p) => createHash('sha1').update(readFileSync(p)).digest('hex');
  const ours = new Set(imgs.map((f) => hash(join(ASSETS, f))));
  // local-sprites/ui/files is the whole client (H4): the three flat textures it shares
  // byte for byte with OTClient are listed in LICENSE-otclient.txt
  for (const f of files(local).filter((f) => !f.startsWith('ui/files/'))) assert.ok(!ours.has(hash(join(local, f))), `local-sprites/${f} is a copy of an assets/ui-otc image`);
});

test('the page loads the skin before game.css', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const a = html.indexOf('src/ui/otc-skin.css');
  assert.ok(a > 0 && a < html.indexOf('src/ui/game.css'));
});
