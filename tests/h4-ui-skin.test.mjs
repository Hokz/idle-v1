// H4: the client's interface art (graphics_resources.rcc) read, catalogued and
// turned into the local skin; the public skin defines every variable it uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { parseRcc, imageSize, classify, stateOf, buildCatalog, catalogCsv, buildLocalSkin, galleryHtml, provenanceMd, CATEGORIES } from '../tools/import-rcc-ui.mjs';
import { HUD_SKIN, HUD_KEYS, CONDITION_FLAG_INDEX, filesUsed, varsOfLocalSkin } from '../src/data/hud-skin.js';
import { CONDITION_TYPES } from '../src/data/conditions.js';
import { encodePng, blank } from '../tools/png.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const png = (w, h) => encodePng(blank(w, h));
// a JPEG with only its SOF0 segment: 8-bit, height then width
const jpeg = (w, h) => Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

// A Qt resource bundle (format 1) of a tree of {name: Buffer | {children}}.
// qCompress for `zip`: 4-byte big-endian size, then a zlib stream.
function rcc(tree, zip = new Set()) {
  const entries = []; // [nameOff, flags, a, b]
  const names = [];
  let nameLen = 0;
  const data = [];
  let dataLen = 0;
  const addName = (s) => { const off = nameLen; const b = Buffer.from(s, 'utf16le').swap16(); names.push(Buffer.concat([Buffer.from([s.length >> 8, s.length & 255, 0, 0, 0, 0]), b])); nameLen += 6 + b.length; return off; };
  // write directory `node` into slot idx (its children appended at the end)
  const walkAt = (idx, node, path, nameOff) => {
    const kids = Object.entries(node).sort(([a], [b]) => a.localeCompare(b));
    const first = entries.length;
    const slots = kids.map(([k, v]) => ({ k, v, idx: entries.push(null) - 1 }));
    entries[idx] = [nameOff, 2, kids.length, first];
    for (const { k, v, idx: ci } of slots) {
      const p = path ? `${path}/${k}` : k;
      if (Buffer.isBuffer(v)) {
        const z = zip.has(p);
        const blob = z ? Buffer.concat([Buffer.from([v.length >>> 24, (v.length >> 16) & 255, (v.length >> 8) & 255, v.length & 255]), deflateSync(v)]) : v;
        const sz = Buffer.alloc(4); sz.writeUInt32BE(blob.length);
        entries[ci] = [addName(k), z ? 1 : 0, 0, dataLen];
        data.push(sz, blob); dataLen += 4 + blob.length;
      } else walkAt(ci, v, p, addName(k));
    }
  };
  entries.push(null); // the root, slot 0
  walkAt(0, tree, '', 0);
  const treeBuf = Buffer.alloc(entries.length * 14);
  entries.forEach(([nameOff, flags, a, b], i) => {
    const p = i * 14;
    treeBuf.writeUInt32BE(nameOff, p); treeBuf.writeUInt16BE(flags, p + 4);
    if (flags & 2) { treeBuf.writeUInt32BE(a, p + 6); treeBuf.writeUInt32BE(b, p + 10); } else { treeBuf.writeUInt32BE(0, p + 6); treeBuf.writeUInt32BE(b, p + 10); }
  });
  const head = Buffer.alloc(20);
  head.write('qres', 0, 'latin1'); head.writeUInt32BE(1, 4);
  const treeOff = 20, dataOff = treeOff + treeBuf.length, namesOff = dataOff + dataLen;
  head.writeUInt32BE(treeOff, 8); head.writeUInt32BE(dataOff, 12); head.writeUInt32BE(namesOff, 16);
  return Buffer.concat([head, treeBuf, ...data, ...names]);
}

const FILES = {
  images: { skin: { classic: { 'button-9grid-idle.png': png(98, 40) } }, 'icon_3arrows.png': png(7, 9), 'title.jpg': jpeg(1024, 768), spells: { 'action-bar-cooldown.png': png(3232, 32) } },
  css: { 'news.css': Buffer.from('body { color: red }') },
};
const SAMPLE = rcc(FILES, new Set(['images/skin/classic/button-9grid-idle.png', 'css/news.css']));

test('parseRcc reads a Qt resource bundle: tree, UTF-16 names, zlib (qCompress) blobs', () => {
  const r = parseRcc(SAMPLE);
  assert.equal(r.version, 1);
  assert.deepEqual(r.files.map((f) => f.path).sort(), ['css/news.css', 'images/icon_3arrows.png', 'images/skin/classic/button-9grid-idle.png', 'images/spells/action-bar-cooldown.png', 'images/title.jpg']);
  const by = Object.fromEntries(r.files.map((f) => [f.path, f]));
  assert.ok(by['images/skin/classic/button-9grid-idle.png'].compressed);
  assert.ok(!by['images/icon_3arrows.png'].compressed);
  assert.ok(by['images/skin/classic/button-9grid-idle.png'].data.equals(FILES.images.skin.classic['button-9grid-idle.png']));
  assert.equal(by['css/news.css'].data.toString(), 'body { color: red }');
  assert.throws(() => parseRcc(Buffer.from('nope')), /qres/);
});

test('imageSize reads PNG and JPEG headers', () => {
  assert.deepEqual(imageSize(png(98, 40)), [98, 40]);
  assert.deepEqual(imageSize(jpeg(1024, 768)), [1024, 768]);
  assert.equal(imageSize(Buffer.from('body {}')), null);
});

test('classification: every file of the skin is identified, the odd one is UNIDENTIFIED', () => {
  for (const f of filesUsed().keys()) assert.notEqual(classify(f).category, 'UNIDENTIFIED', f);
  for (const f of filesUsed().keys()) assert.ok(CATEGORIES.includes(classify(f).category), f);
  assert.equal(classify('images/skin/classic/button-9grid-idle.png').category, 'Buttons');
  assert.equal(classify('images/icon_3arrows.png').category, 'UNIDENTIFIED');
  assert.equal(stateOf('images/skin/classic/button-9grid-idle.png'), 'normal');
  assert.equal(stateOf('images/skin/classic/button-9grid-hover.png'), 'hover');
  assert.equal(stateOf('images/icon_3arrows.png'), 'single');
});

test('the catalog has every field of the spec, sha-256 and the integration status; csv, gallery and provenance come from it', () => {
  const r = parseRcc(SAMPLE);
  const cat = buildCatalog(r, { source: 'graphics_resources.rcc', sourceSha: 'ab'.repeat(32), when: '2026-12-11T00:00:00.000Z' });
  assert.equal(cat.count, 5);
  assert.equal(Object.values(cat.byCategory).reduce((a, b) => a + b, 0), 5);
  const e = cat.entries.find((x) => x.originalName === 'button-9grid-idle.png');
  for (const k of ['assetId', 'originalName', 'category', 'subcategory', 'sourceFile', 'originalPath', 'extractedPath', 'width', 'height', 'state', 'component', 'sha256', 'identification', 'license', 'integration']) assert.ok(k in e, k);
  assert.match(e.assetId, /^rubinot\.ui\.\d{4}$/);
  assert.equal(e.originalPath, ':/images/skin/classic/button-9grid-idle.png');
  assert.equal(e.extractedPath, 'files/images/skin/classic/button-9grid-idle.png');
  assert.deepEqual([e.width, e.height], [98, 40]);
  assert.equal(e.sha256, createHash('sha256').update(FILES.images.skin.classic['button-9grid-idle.png']).digest('hex'));
  assert.equal(e.integration, 'local skin (skin.css)'); // ui.button uses it
  assert.match(e.component, /ui\.button/);
  assert.equal(cat.entries.find((x) => x.originalName === 'icon_3arrows.png').integration, 'not integrated: unidentified');
  assert.equal(cat.entries.find((x) => x.originalName === 'news.css').integration, 'reference only');
  assert.match(e.license, /RubinOT/);
  const csv = catalogCsv(cat).trim().split('\n');
  assert.equal(csv.length, 6);
  assert.match(csv[0], /^assetId,originalName,category/);
  const html = galleryHtml(cat);
  assert.match(html, /<input id="q"[^>]*placeholder="nome/);
  assert.ok(html.includes('button-9grid-idle.png'));
  assert.match(provenanceMd(cat, { sourcePath: 'C:/x/graphics_resources.rcc', sourceBytes: SAMPLE.length }), /sha256|SHA-256/i);
});

test('the local skin writes every variable of src/data/hud-skin.js, and only files the registry names', () => {
  const css = buildLocalSkin(() => png(48, 36));
  assert.match(css, /^\/\* Local skin/);
  assert.match(css, /:root \{/);
  for (const v of varsOfLocalSkin()) assert.ok(css.includes(`  ${v}:`), v);
  const used = filesUsed();
  for (const m of css.matchAll(/url\(files\/([^)]+)\)/g)) assert.ok(used.has(m[1]), m[1]);
  assert.match(css, /--hp-frame-img: url\(files\/images\//);
  assert.match(css, /--cond-count: 41/);
  assert.match(css, /--hk-cd-frames: 101/);
  assert.match(css, /--cursor-default: url\(files\/cursors\/[^)]+\) \d+ \d+, auto/);
});

test('the public skin (src/ui/otc-skin.css) gives a value to every variable the local skin may set', () => {
  const css = readFileSync(join(root, 'src/ui/otc-skin.css'), 'utf8');
  for (const v of varsOfLocalSkin()) assert.match(css, new RegExp(`${v.replace(/[-]/g, '\\-')}:\\s*[^;]+;`), v);
  assert.match(css, /--check-off-img: url\(/);
  assert.match(css, /--tab-img: url\(/);
  assert.match(css, /--hp-fill-img: none/);
});

test('the registry: keys named by component, condition flags inside the strip and of the game', () => {
  assert.ok(HUD_KEYS.length >= 25);
  for (const k of HUD_KEYS) { assert.match(k, /^(hud|ui)\.[a-z.]+$/, k); assert.ok(HUD_SKIN[k].name && HUD_SKIN[k].rubinot, k); }
  for (const [t, i] of Object.entries(CONDITION_FLAG_INDEX)) {
    assert.ok(CONDITION_TYPES.includes(t), t);
    assert.ok(Number.isInteger(i) && i >= 0 && i < 41, t);
  }
  assert.equal(new Set(Object.values(CONDITION_FLAG_INDEX)).size, Object.keys(CONDITION_FLAG_INDEX).length);
  assert.equal(HUD_SKIN['hud.icon.condition'].rubinot.set['--cond-count'], '41');
});

test('game.css: the skin switch (html.skin-local) and the slots, tabs, boxes and cursors inside #app.frame', () => {
  const css = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  for (const sel of ['html.skin-local .bar .track', 'html.skin-local .conditions .cond.flag', 'html.skin-local .hk .cd.busy', '.bar .sym', '.hk .cd.busy', '.create']) assert.ok(css.includes(sel), sel);
  for (const v of ['--cslot-img', '--hk-img', '--tab-img', '--tab-on-img', '--check-off-img', '--radio-on-img', '--dialog-img', '--menu-icon-size', '--fight-offensive-img', '--cursor-default', '--cursor-pointer', '--hp-fill-img', '--mana-fill-img', '--xp-fill-img', '--skill-fill-img', '--tip-img', '--login-bg-img', '--cond-sheet-img', '--hk-cd-img']) assert.ok(css.includes(`var(${v}`), v);
  assert.ok(!css.includes('conic-gradient(#000a ${'), 'the sweep is CSS, not inline');
});

test('the local extraction on this machine (if any) is complete and never under git', () => {
  const dir = join(root, 'local-sprites/ui');
  if (!existsSync(join(dir, 'skin.css'))) return; // only where tools/import-rcc-ui.mjs ran
  const css = readFileSync(join(dir, 'skin.css'), 'utf8');
  for (const v of varsOfLocalSkin()) assert.ok(css.includes(`  ${v}:`), v);
  for (const m of css.matchAll(/url\(files\/([^)]+)\)/g)) assert.ok(existsSync(join(dir, 'files', m[1])), m[1]);
  const cat = JSON.parse(readFileSync(join(dir, 'catalog.json'), 'utf8'));
  assert.equal(cat.format, 'gi.ui-catalog');
  assert.equal(cat.entries.length, cat.count);
  assert.match(readFileSync(join(root, '.gitignore'), 'utf8'), /^local-sprites\/?$/m);
});
