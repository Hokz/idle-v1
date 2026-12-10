// M20.1: the viewport scale. The browser part (no page scrolling, real sizes)
// is checked by tools/layout-check.mjs in headless Chrome.
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewportScale, LOGICAL_W, LOGICAL_H } from '../src/ui/viewport.js';
import { VIEW_COLS, VIEW_ROWS, SQM_PX } from '../src/data/map.js';

test('logical resolution is 15 x 11 SQM of 32 px', () => {
  assert.equal(LOGICAL_W, VIEW_COLS * SQM_PX);
  assert.equal(LOGICAL_H, VIEW_ROWS * SQM_PX);
  assert.deepEqual([LOGICAL_W, LOGICAL_H], [480, 352]);
});

test('fill uses the limiting side and keeps 15:11', () => {
  for (const [w, h] of [[1568, 864], [752, 520], [3000, 400], [500, 2000], [1238, 908]]) {
    const s = viewportScale(w, h);
    assert.equal(s, Math.min(w / 480, h / 352));
    assert.ok(480 * s <= w + 1e-9 && 352 * s <= h + 1e-9, `${w}x${h} fits`);
    assert.ok(Math.abs((480 * s) / (352 * s) - 15 / 11) < 1e-12);
  }
});

test('integer scale rounds down, never below 1 when there is room for 1', () => {
  assert.equal(viewportScale(1568, 864, 'integer'), 2);
  assert.equal(viewportScale(2208, 1324, 'integer'), 3);
  assert.equal(viewportScale(600, 400, 'integer'), 1);
  assert.equal(viewportScale(300, 200, 'integer'), 200 / 352); // smaller than 1: still fits
});

test('1920x1080 with one 176 px bar per side gives at least 1100 px', () => {
  const w = 1920 - 2 * 176;
  const h = 1080 - 28 - 48 - 140; // top bar, hotkeys, console of the plan
  assert.ok(480 * viewportScale(w, h) >= 1100);
});

test('the ui source only sizes the canvas through the viewport scale', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/ui/game.css', import.meta.url), 'utf8');
  const frame = src.slice(src.indexOf('M20.1'));
  assert.match(frame, /overflow: hidden/);
  assert.match(frame, /image-rendering: pixelated/);
  assert.doesNotMatch(frame, /max-width: 960px/);
});
