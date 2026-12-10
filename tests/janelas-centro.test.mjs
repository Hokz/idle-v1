// Windows open in the middle of the screen the first time and reopen where the
// player left them (floating box or bar), per scene, kept in the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultLayout, normalizeScene, openWindow, closeWindow, toggleWindow, setWindow, moveWindow, findWindow, middleBox } from '../src/data/layout.js';

test('first open: the middle of the screen; the next one a bit lower right', () => {
  let l = defaultLayout('lobby');
  const box = middleBox(l, 1280, 720);
  assert.deepEqual([box.x, box.y], [(1280 - box.w) / 2, (720 - box.h) / 2]);
  l = openWindow(l, 'skills', box);
  assert.deepEqual(findWindow(l, 'skills'), { side: 'floating', index: 0 });
  assert.equal(middleBox(l, 1280, 720).x, box.x + 24);
  assert.equal(openWindow(defaultLayout('lobby'), 'shop', box).center, 'shop', 'big windows still open as the panel');
});

test('a moved floating window reopens where it was left, also after the save', () => {
  let l = openWindow(defaultLayout('hunt'), 'game', { x: 500, y: 300 });
  l = setWindow(l, 'game', { x: 33, y: 44, w: 300, h: 200 });
  l = normalizeScene(closeWindow(l, 'game'), 'hunt');
  assert.deepEqual(l.places.game, { x: 33, y: 44, w: 300, h: 200 });
  l = toggleWindow(l, 'game', { x: 500, y: 300 });
  assert.deepEqual(l.floating[0], { id: 'game', x: 33, y: 44, w: 300, h: 200, min: false });
  assert.deepEqual(l.places, {});
});

test('a window docked in a bar reopens in that bar', () => {
  let l = moveWindow(openWindow(defaultLayout('lobby'), 'skills', { x: 1, y: 1 }), 'skills', 'left', 0, 0);
  l = closeWindow(setWindow(l, 'skills', { h: 120 }), 'skills');
  assert.deepEqual(l.places.skills, { side: 'left', col: 0, h: 120 });
  l = openWindow(l, 'skills', { x: 1, y: 1 });
  assert.deepEqual(l.left[0].at(-1), { id: 'skills', h: 120, min: false });
});

test('normalize drops bad or open places; the default has none', () => {
  const n = normalizeScene({ ...defaultLayout('lobby'), places: { bag: { x: 1, y: 1 }, nope: { x: 1 }, skills: { side: 'up' }, shop: { side: 'left', col: 0 } } }, 'lobby');
  assert.deepEqual(n.places, {});
  assert.deepEqual(normalizeScene(null, 'hunt').places, {});
});
