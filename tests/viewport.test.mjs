// M22.6: the scene viewport at a whole scale, filling its area (more map on a
// bigger screen, never a fractional zoom). The browser part (real sizes, no
// black bands, Esc and Ctrl+H) is checked by tools/layout-check.mjs --smoke.
import test from 'node:test';
import assert from 'node:assert/strict';
import { autoScale, integerScale, viewportFor, LOGICAL_W, LOGICAL_H, ZOOM_MODES } from '../src/ui/viewport.js';
import { VIEW_COLS, VIEW_ROWS, SQM_PX } from '../src/data/map.js';

test('the least the scene shows is 15 x 11 SQM of 32 px', () => {
  assert.equal(LOGICAL_W, VIEW_COLS * SQM_PX);
  assert.equal(LOGICAL_H, VIEW_ROWS * SQM_PX);
  assert.deepEqual([LOGICAL_W, LOGICAL_H], [480, 352]);
});

// the scene area of each screen: one 176 px bar per side, top bar 28, hotkeys + console ~227
const area = (w, h, bars = 1) => [w - 2 * 176 * bars, h - 28 - 227];

test('k is whole, fits 15 x 11 SQM and the canvas fills the area (3 screens x 3 dpr, with and without bars)', () => {
  for (const [sw, sh] of [[1366, 768], [1920, 1080], [2560, 1440]]) for (const dpr of [1, 1.25, 2]) for (const bars of [0, 1]) {
    const [w, h] = area(sw, sh, bars);
    const v = viewportFor(w, h, dpr);
    const tag = `${sw}x${sh} dpr ${dpr} bars ${bars}`;
    assert.ok(Number.isInteger(v.k) && v.k >= 1, `${tag}: k ${v.k}`);
    assert.equal(v.k, Math.max(1, Math.floor(Math.min((w * dpr) / 480, (h * dpr) / 352))), tag);
    assert.ok(v.devW / (32 * v.k) >= 15 && v.devH / (32 * v.k) >= 11, `${tag}: at least 15x11 SQM`);
    assert.deepEqual([v.devW, v.devH], [Math.round(w * dpr), Math.round(h * dpr)], `${tag}: the canvas is the whole area in device px`);
    assert.equal(v.cols, Math.ceil(v.devW / (32 * v.k)) + 1);
    assert.equal(v.rows, Math.ceil(v.devH / (32 * v.k)) + 1);
  }
});

test('more resolution = more map at the same scale, never a bigger fraction', () => {
  const a = viewportFor(1568, 825, 1), b = viewportFor(2208, 1185, 1);
  assert.deepEqual([a.k, b.k], [2, 3]);
  const c = viewportFor(1700, 825, 1);
  assert.equal(c.k, a.k, 'a little wider: same k');
  assert.ok(c.cols > a.cols, 'and more columns');
});

test('zoom: Automático, 1x, 2x, 3x, limited to what still shows 15 x 11', () => {
  assert.deepEqual(Object.keys(ZOOM_MODES), ['1', '2', '3', 'auto']);
  assert.equal(integerScale(1568, 825, 1, 'auto'), 2);
  assert.equal(integerScale(1568, 825, 1, '1'), 1);
  assert.equal(integerScale(1568, 825, 1, '3'), 2, '3x does not fit: capped at 2x');
  assert.equal(integerScale(2208, 1185, 1, 3), 3);
  assert.equal(autoScale(300, 200, 1), 1, 'never below 1');
});

test('no fractional "Preencher" mode is left', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/ui/viewport.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Preencher|SCALE_MODES/);
  const prefs = await import('../src/data/prefs.js');
  assert.equal(prefs.SCALE_MODES, undefined);
  assert.equal(prefs.DEFAULT_PREFS.zoom, 'auto');
});
