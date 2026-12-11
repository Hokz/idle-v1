// Draws the original Global Idle art pack (assets/packs/gi-original/) from code.
// Deterministic: same code -> same PNG bytes. No third-party or client art is used.
// Usage: node tools/make-original-art.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blank, encodePng } from './png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'assets/packs/gi-original');
mkdirSync(outDir, { recursive: true });

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const PAL = {
  outline: hex('#1d1b26'),
  shadow: hex('#3b3747'),
  dark: hex('#565068'),
  mid: hex('#7a7590'),
  light: hex('#a29db4'),
  shine: hex('#d0cbe0'),
  moss: hex('#4f7a34'),
  mossLight: hex('#7fae4c'),
};

function set(img, x, y, c) {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  img.data.set(c, (y * img.width + x) * 4);
}
const opaque = (img, x, y) => x >= 0 && y >= 0 && x < img.width && y < img.height && img.data[(y * img.width + x) * 4 + 3] > 0;

// Boulder: 32x32 (2x2 cells), deliberately asymmetric (big mass on the left,
// moss on the right, light from the top-left) so direction and anchoring can be checked.
function boulder() {
  const W = 32, H = 32;
  const img = blank(W, H);
  const blobs = [
    { cx: 13, cy: 20, r: 11.5 },
    { cx: 21, cy: 15, r: 8.5 },
    { cx: 24, cy: 23, r: 7 },
  ];
  const inside = (x, y) => y <= 30 && blobs.some((b) => (x - b.cx) ** 2 + ((y - b.cy) * 1.1) ** 2 <= b.r * b.r);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!inside(x + 0.5, y + 0.5)) continue;
      // light from top-left: brighter toward (6, 6)
      const d = Math.hypot(x - 8, y - 8) / 30;
      const n = ((x * 7 + y * 13) % 5) / 40; // fixed dithering, no randomness
      const v = d + n;
      const c = v < 0.32 ? PAL.shine : v < 0.5 ? PAL.light : v < 0.68 ? PAL.mid : v < 0.86 ? PAL.dark : PAL.shadow;
      set(img, x, y, c);
    }
  }
  // cracks
  for (const [x, y] of [[12, 14], [13, 15], [13, 16], [14, 17], [15, 17], [20, 20], [21, 21], [21, 22]]) set(img, x, y, PAL.shadow);
  // moss on the right shoulder only
  for (let y = 8; y < 16; y++) {
    for (let x = 22; x < 30; x++) {
      if (opaque(img, x, y) && (x + y * 3) % 4 !== 0) set(img, x, y, (x + y) % 3 ? PAL.moss : PAL.mossLight);
    }
  }
  // 1px outline around the silhouette
  const sil = Uint8Array.from({ length: W * H }, (_, i) => img.data[i * 4 + 3] > 0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (!sil[y * W + x]) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx, ny = y + dy;
        return nx < 0 || ny < 0 || nx >= W || ny >= H || !sil[ny * W + nx];
      });
      if (edge) set(img, x, y, PAL.outline);
    }
  }
  return img;
}


// Stone wall block between the rooms of a hunt: 16x24, one cell plus a lip
// that rises over the cell above, light from the top-left.
const WOOD = { dark: hex('#4a2f1c'), mid: hex('#7a4b2a'), light: hex('#a86f3d'), iron: hex('#2b2b33') };
function wallBlock() {
  const W = 16, H = 24;
  const img = blank(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const row = Math.floor(y / 6);
      const off = row % 2 ? 4 : 0;
      const mortar = y % 6 === 5 || (x + off) % 8 === 7;
      const top = y < 8;
      let c = top ? PAL.light : PAL.mid;
      if (!top && (x < 2 || y > 20)) c = PAL.dark;
      if (top && x < 3) c = PAL.shine;
      if (mortar) c = PAL.shadow;
      set(img, x, y, c);
    }
  }
  for (let x = 0; x < W; x++) { set(img, x, 0, PAL.outline); set(img, x, H - 1, PAL.outline); }
  for (let y = 0; y < H; y++) { set(img, 0, y, PAL.outline); set(img, W - 1, y, PAL.outline); }
  return img;
}

// Door in the wall: the same block with a wooden gate (closed) or a dark
// opening (open).
function door(open) {
  const img = wallBlock();
  for (let y = 6; y < 23; y++) {
    for (let x = 3; x < 13; x++) {
      if (y < 9 && (x < 4 + (9 - y) || x > 11 - (9 - y))) continue; // arch
      let c;
      if (open) c = y > 20 ? PAL.shadow : PAL.outline;
      else c = x === 3 || x === 12 || y === 6 ? WOOD.dark : (x - 3) % 3 === 0 ? WOOD.dark : x < 6 ? WOOD.light : WOOD.mid;
      set(img, x, y, c);
    }
  }
  if (!open) { set(img, 10, 15, WOOD.light); set(img, 10, 14, hex('#e0c05a')); for (const y of [9, 18]) for (let x = 4; x < 12; x++) set(img, x, y, WOOD.iron); }
  return img;
}


// Lobby (M20.5): stations and people, 16x16, light from the top-left.
// Drawn from small character maps: each letter is a colour of the key.
function fromRows(rows, key) {
  const img = blank(16, 16);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (key[ch]) set(img, x, y, key[ch]); }));
  return img;
}
const GOLD = { dark: hex('#8a5a12'), mid: hex('#d39b2a'), light: hex('#f4d36b') };
function chest() {
  return fromRows([
    '................',
    '................',
    '................',
    '..oooooooooooo..',
    '.oLLLLLLLLLLLLo.',
    '.oLMMMMMMMMMMDo.',
    '.oMMMMMMMMMMMDo.',
    '.ooooooyyoooooo.',
    '.oIMMMMyYMMMMIo.',
    '.oIMMMMyyMMMMIo.',
    '.oIMMMMMMMMMMIo.',
    '.oIMMMMMMMMMMIo.',
    '.oIDDDDDDDDDDIo.',
    '.oooooooooooooo.',
    '................',
    '................',
  ], { o: PAL.outline, L: WOOD.light, M: WOOD.mid, D: WOOD.dark, I: WOOD.iron, y: GOLD.mid, Y: GOLD.light });
}
// Ammunition (M21.4): the equipment panel shows what the bow or crossbow shoots.
const FEATHER = { light: hex('#e8e4d4'), dark: hex('#a8a290') };
function arrow() {
  return fromRows([
    '................',
    '............oo..',
    '...........oSSo.',
    '..........oSLSo.',
    '.........oMSSo..',
    '........oMMoo...',
    '.......oMMo.....',
    '......oMMo......',
    '.....oMMo.......',
    '..o.oMMo........',
    '.oFooMo.........',
    '.oFFMo..........',
    '..oFFFo.........',
    '..oFoFFo........',
    '...o..oo........',
    '................',
  ], { o: PAL.outline, M: WOOD.mid, S: PAL.light, L: PAL.shine, F: FEATHER.light });
}
function bolt() {
  return fromRows([
    '................',
    '................',
    '...........ooo..',
    '..........oSSSo.',
    '.........oSLSo..',
    '........oDMSo...',
    '.......oDMoo....',
    '......oDMo......',
    '.....oDMo.......',
    '..o.oDMo........',
    '.oIoDMo.........',
    '..oIMo..........',
    '..oIIIo.........',
    '...oo.o.........',
    '................',
    '................',
  ], { o: PAL.outline, M: WOOD.mid, D: WOOD.dark, S: PAL.light, L: PAL.shine, I: WOOD.iron });
}
function anvil() {
  return fromRows([
    '................',
    '................',
    '................',
    '................',
    '.oooooooooooo...',
    'oSLLLLLLLLLLLoo.',
    '.oLMMMMMMMMMMMSo',
    '..ooMMMMMMMMoo..',
    '....oDMMMMDo....',
    '....oDMMMMDo....',
    '...oDMMMMMMDo...',
    '..oDDDDDDDDDDo..',
    '..oWWWWWWWWWWo..',
    '..oWwwwwwwwwWo..',
    '..oooooooooooo..',
    '................',
  ], { o: PAL.outline, S: PAL.shine, L: PAL.light, M: PAL.mid, D: PAL.dark, W: WOOD.mid, w: WOOD.dark });
}
const MAGIC = { dark: hex('#3a1f6e'), mid: hex('#6b3fc4'), light: hex('#a98bff'), glow: hex('#e2d6ff') };
function portal() {
  return fromRows([
    '.....oooooo.....',
    '...ooSSLLSSoo...',
    '..oSLdddddLSSo..',
    '.oSLdmmmmmdLSo..',
    '.oLdmlllllmdLo..',
    'oSLdmlggglmdLSo.',
    'oSLdmlgGglmdLSo.',
    'oSLdmlggglmdLSo.',
    'oSLdmlllllmdLSo.',
    'oSLddmmmmmddLSo.',
    'oSLdddddddddLSo.',
    'oSLdddddddddLSo.',
    'oSLdddddddddLSo.',
    'oDDDDDDDDDDDDDo.',
    'oDDDDDDDDDDDDDo.',
    'ooooooooooooooo.',
  ], { o: PAL.outline, S: PAL.light, L: PAL.mid, D: PAL.dark, d: MAGIC.dark, m: MAGIC.mid, l: MAGIC.light, g: MAGIC.glow, G: hex('#ffffff') });
}
const SKIN = hex('#e0a878'), SKIN_D = hex('#b77b52'), HAIR = hex('#5a3a22');
function person(coat, coatDark, hat, hatDark, { pointy = false, apron = null } = {}) {
  const rows = [
    pointy ? '.......o........' : '................',
    pointy ? '......oHo.......' : '.....oooooo.....',
    pointy ? '.....oHHho......' : '....oHHHHHHo....',
    pointy ? '....oHHHHho.....' : '..ooHHHHHHHHoo..',
    '...ooooooooo....',
    '....oSSSSSso....',
    '....oSoSSoso....',
    '....oSSSSSso....',
    '.....osssso.....',
    '...oCCCCCCCCo...',
    '..oCCCCaaCCCcCo.',
    '..oSoCCaaCCcoSo.',
    '....oCCaaCCco...',
    '....oCCaaCCco...',
    '....oCCCoCCco...',
    '....oooo.oooo...',
  ];
  return fromRows(rows, { o: PAL.outline, H: hat, h: hatDark, S: SKIN, s: SKIN_D, C: coat, c: coatDark, a: apron ?? coat });
}

// Corpses (corpos): what a dead creature leaves on the floor. Provisional art,
// one for every creature: stage 1 fresh (body over a pool of blood), stage 2
// decayed (bones). The local sprites map each object.corpse_<id>_<stage> to the real one.
const BLOOD = { dark: hex('#5a0f12'), mid: hex('#8e1b1f') };
const FLESH = { dark: hex('#5e4632'), mid: hex('#86664a'), light: hex('#a98763') };
const BONE = { dark: hex('#9c9278'), light: hex('#ddd4b8') };
function corpseFresh() {
  return fromRows([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......oooo.....',
    '....oooLLMMoo...',
    '...oLLMMMMMMDo..',
    '..oLMMoMMMMMDDo.',
    '.bboMMMMMMMDDob.',
    'bBBboooDDDDoobBb',
    '.bBBBBbooooBBBb.',
    '..bbBBBBBBBBbb..',
    '....bbbbbbbb....',
    '................',
  ], { o: PAL.outline, L: FLESH.light, M: FLESH.mid, D: FLESH.dark, b: BLOOD.dark, B: BLOOD.mid });
}
function corpseDecayed() {
  return fromRows([
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '..........oo....',
    '.....oo..oLLo...',
    '....oLLooLDDo...',
    '..ooLLLLLLLo..o.',
    '.oLDooLooLo..oLo',
    '..oo..o..oLLLLDo',
    '...........oooo.',
    '................',
  ], { o: PAL.outline, L: BONE.light, D: BONE.dark });
}
// Blue sparkles (a potion drunk, a healing spell), 16x16 x 6 frames side by
// side: little four-point stars that appear, grow and fade while rising a bit.
const SPARK = [hex('#1d3f9e'), hex('#3d7bff'), hex('#8fc0ff'), hex('#e8f4ff')];
function magicBlue() {
  const F = 6, W = 16, H = 16;
  const img = blank(W * F, H);
  const stars = [[4, 11, 0], [11, 12, 1], [8, 7, 0], [3, 5, 2], [12, 5, 1], [7, 13, 2]]; // x, y, delay in frames
  const put = (f, x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) set(img, f * W + x, y, c); };
  for (let f = 0; f < F; f++) {
    for (const [x, y0, d] of stars) {
      const a = f - d; // age of this star
      if (a < 0 || a > 3) continue;
      const y = y0 - a; // rises one pixel a frame
      const r = [1, 2, 2, 1][a];
      const tone = [2, 3, 2, 1][a];
      for (let k = 1; k <= r; k++) for (const [dx, dy] of [[k, 0], [-k, 0], [0, k], [0, -k]]) put(f, x + dx, y + dy, SPARK[k === r ? Math.max(0, tone - 1) : tone]);
      put(f, x, y, SPARK[Math.min(3, tone + 1)]);
    }
  }
  return img;
}

// Forge markers (D2), 11x11, drawn here (the client's modifications.png never
// enters the repository; the player's PC swaps them through local-sprites/).
// Palette taken from the client icon for reference [OTCLIENT data/images/game/creatureicons/modifications.png].
const CRYSTAL = {
  o: hex('#000000'), // 1 px outline
  H: hex('#ADE6F3'), L: hex('#70D9EF'), M: hex('#40BACA'), D: hex('#1D8DA2'), // shine, light, mid, dark
  S: hex('#145460'), s: hex('#133B40'), // shadow
  R: hex('#E63226'), r: hex('#AC2F2C'), // exclamation light, dark
  V: hex('#C98BFF'), v: hex('#7A35C2'), W: hex('#F4E9FF'), // Echo Warden (F1): violet echo
  C: hex('#7FF2E6'), c: hex('#1E9C90'), // empowered creature (F1): cyan arrow
};
function rows11(rows) {
  const img = blank(11, 11);
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (CRYSTAL[ch]) set(img, x, y, CRYSTAL[ch]); }));
  return img;
}
// Influenced: the whole dust crystal.
const iconInfluenced = () => rows11([
  '....ooo....',
  '...oHLMo...',
  '..oHLLMDo..',
  '.oHLLMMDSo.',
  'oHLLLMMDDSo',
  'oLLLMMDDSso',
  '.oLMMMDDSo.',
  '..oMMDDSo..',
  '...oDDSo...',
  '....oso....',
  '.....o.....',
]);
// Fiendish: the same crystal cut in half, a red exclamation on its right.
const iconFiendish = () => rows11([
  '....oo.oooo',
  '...oHo.oRro',
  '..oHLo.oRro',
  '.oHLLo.oRro',
  'oHLLMo.oRro',
  'oLLMMo.oRro',
  '.oLMDo.oooo',
  '..oMDo.oRro',
  '...oDo.oRro',
  '....oo.oooo',
  '...........',
]);
// Echo Warden (F1): an eye inside two echo rings, own art (no client icon exists
// for it in the repository).
const iconEchoWarden = () => rows11([
  '...ooooo...',
  '..ovvvvvo..',
  '.ov.....vo.',
  'ov.ooooo.vo',
  'ov.oVWVo.vo',
  'ov.oWvWo.vo',
  'ov.oVWVo.vo',
  'ov.ooooo.vo',
  '.ov.....vo.',
  '..ovvvvvo..',
  '...ooooo...',
]);
// Empowered creature (F1): a cyan arrow pointing up.
const iconEmpowered = () => rows11([
  '.....o.....',
  '....oCo....',
  '...oCCco...',
  '..oCCCcco..',
  '.oCCCCccco.',
  'oooCCcccooo',
  '..oCCcco...',
  '..oCCcco...',
  '..oCCcco...',
  '..oCCcco...',
  '..ooooooo..',
]);

// E2: ground with variation and borders. Three terrains, four 16x16 variants
// each (same palette, different fixed speckles), and for the two that draw a
// border over a lower one (grass over dirt, stone over grass) eight pieces:
// four sides and four outer corners, the rule of the 8 neighbours
// (src/map/borders.mjs). The local pack swaps all of them for the client's.
const TERRAINS = {
  dirt: [hex('#6b4a2b'), hex('#7d5733'), hex('#8f673d'), hex('#5a3d23')],
  grass: [hex('#3f6b2a'), hex('#4c7d31'), hex('#5f9439'), hex('#33581f')],
  stone: [hex('#55535e'), hex('#64626e'), hex('#77757f'), hex('#45434d')],
};
// Pixel (x, y) of terrain t, variant v: a base colour with fixed speckles.
function terrainPixel(t, v, x, y) {
  const [base, mid, light, dark] = TERRAINS[t];
  const h = ((x * 73856093) ^ (y * 19349663) ^ (v * 83492791)) >>> 0;
  if (t === 'stone') { // cobbles: a dark seam every 8 px, offset by row
    const sx = (x + (y >> 3) * 4 + v) % 8, sy = (y + v) % 8;
    if (sx === 0 || sy === 0) return dark;
    return h % 7 === 0 ? light : h % 3 === 0 ? mid : base;
  }
  const r = h % 11;
  return r === 0 ? light : r < 3 ? dark : r < 6 ? mid : base;
}
function terrainTile(t, v) {
  const img = blank(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) set(img, x, y, terrainPixel(t, v, x, y));
  return img;
}
// A border piece of terrain t entering the SQM from side/corner `dir`: the
// terrain's own pixels with a ragged edge 3 to 5 px deep (corners: a quarter disc).
function borderTile(t, dir) {
  const img = blank(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const along = dir === 'n' || dir === 's' ? x : y;
    const depth = 3 + ((along * 5 + 3) % 7 === 0 ? 2 : (along * 3) % 4 === 0 ? 1 : 0);
    const d = { n: y, s: 15 - y, w: x, e: 15 - x }[dir];
    let on;
    if (d !== undefined) on = d < depth;
    else {
      const cx = dir.includes('w') ? 0 : 15, cy = dir.includes('n') ? 0 : 15;
      on = Math.hypot(x - cx, y - cy) < 5 + ((x + y) % 3 === 0 ? 1 : 0);
    }
    if (on) set(img, x, y, terrainPixel(t, 0, x, y));
  }
  return img;
}

const sprites = {};
const b = boulder();
writeFileSync(join(outDir, 'boulder.png'), encodePng(b));
// origin = pixel of the image that sits on the top-left corner of the anchor tile.
// Bottom-right anchoring: the boulder covers its tile and the tiles up/left of it.
sprites.boulder = { file: 'boulder.png', width: 32, height: 32, frames: 1, origin: { x: 16, y: 16 }, facing: 'west' };

for (const [name, img] of [['wall', wallBlock()], ['door_closed', door(false)], ['door_open', door(true)]]) {
  writeFileSync(join(outDir, `${name}.png`), encodePng(img));
  sprites[name] = { file: `${name}.png`, width: 16, height: 24, frames: 1, origin: { x: 0, y: 8 } };
}

for (const [name, img] of [
  ['chest', chest()], ['corpse_fresh', corpseFresh()], ['corpse_decayed', corpseDecayed()], ['anvil', anvil()], ['portal', portal()], ['arrow', arrow()], ['bolt', bolt()],
  ['merchant', person(hex('#3f7a3a'), hex('#2a5527'), hex('#7a4b2a'), hex('#4a2f1c'), { apron: hex('#d8c8a0') })],
  ['spell_teacher', person(hex('#2f4fa8'), hex('#1f3373'), hex('#2f4fa8'), hex('#1f3373'), { pointy: true })],
]) {
  writeFileSync(join(outDir, `${name}.png`), encodePng(img));
  sprites[name] = { file: `${name}.png`, width: 16, height: 16, frames: 1, origin: { x: 0, y: 0 } };
}

writeFileSync(join(outDir, 'magic_blue.png'), encodePng(magicBlue()));
sprites.magic_blue = { file: 'magic_blue.png', width: 16, height: 16, frames: 6, origin: { x: 0, y: 0 } };

// Soul Core (C9): a violet orb with a pale soul curling inside, own art 16x16
// (the client sprite comes only through local-sprites/, by its tibiaId).
function soulCore() {
  const img = blank(16, 16);
  const P = { o: hex('#000000'), V: hex('#C98BFF'), v: hex('#7A35C2'), d: hex('#4A1F7A'), W: hex('#F4E9FF') };
  [
    '................',
    '.....oooooo.....',
    '....ovVVVVvo....',
    '...ovVVWWVVvo...',
    '..ovVVWvvWVVvo..',
    '..oVVWvVVvWVvo..',
    '..oVVWvVWvVVvo..',
    '..oVVVWWvVVvdo..',
    '..ovVVVVWVVvdo..',
    '..ovvVVVVVvvdo..',
    '...ovvvvvvvddo..',
    '....oddddddoo...',
    '.....oooooo.....',
    '......o..o......',
    '.....oo..oo.....',
    '................',
  ].forEach((row, y) => [...row].forEach((ch, x) => { if (P[ch]) set(img, x, y, P[ch]); }));
  return img;
}
writeFileSync(join(outDir, 'soul_core.png'), encodePng(soulCore()));
sprites.soul_core = { file: 'soul_core.png', width: 16, height: 16, frames: 1, origin: { x: 0, y: 0 } };

// Runes (G2): a grey stone slab with a glyph in the colour of its element, own
// art 16x16 (the client sprite of each rune comes only through local-sprites/).
const RUNE_GLYPH = { fire: '#FF6A2B', energy: '#C77DFF', earth: '#5FC24A', ice: '#7FDCFF', holy: '#FFE45C', death: '#9A3FB8', physical: '#E8E2D0', heal: '#4FE0C8' };
function rune(color) {
  const img = blank(16, 16);
  const P = { o: hex('#1d1b26'), s: hex('#565068'), m: hex('#7a7590'), l: hex('#a29db4'), g: hex(color) };
  [
    '................',
    '................',
    '...oooooooooo...',
    '..olllllllllmo..',
    '..olmmmmmmmmso..',
    '..olmmmggmmmso..',
    '..olmmgmmgmmso..',
    '..olmgmggmgmso..',
    '..olmgmggmgmso..',
    '..olmmgmmgmmso..',
    '..olmmmggmmmso..',
    '..olmmmmmmmmso..',
    '..omssssssssso..',
    '...oooooooooo...',
    '................',
    '................',
  ].forEach((row, y) => [...row].forEach((ch, x) => { if (P[ch]) set(img, x, y, P[ch]); }));
  return img;
}
for (const [el, color] of Object.entries(RUNE_GLYPH)) {
  const name = `rune_${el}`;
  writeFileSync(join(outDir, `${name}.png`), encodePng(rune(color)));
  sprites[name] = { file: `${name}.png`, width: 16, height: 16, frames: 1, origin: { x: 0, y: 0 } };
}

for (const [name, img] of [['icon_influenced', iconInfluenced()], ['icon_fiendish', iconFiendish()], ['icon_echo_warden', iconEchoWarden()], ['icon_empowered', iconEmpowered()]]) {
  writeFileSync(join(outDir, `${name}.png`), encodePng(img));
  sprites[name] = { file: `${name}.png`, width: 11, height: 11, frames: 1, origin: { x: 0, y: 0 } };
}

for (const t of Object.keys(TERRAINS)) for (let v = 1; v <= 4; v++) {
  const name = `${t}_${v}`;
  writeFileSync(join(outDir, `${name}.png`), encodePng(terrainTile(t, v)));
  sprites[name] = { file: `${name}.png`, width: 16, height: 16, frames: 1, origin: { x: 0, y: 0 } };
}
for (const t of ['grass', 'stone']) for (const dir of ['n', 'e', 's', 'w', 'nw', 'ne', 'sw', 'se']) {
  const name = `${t}_border_${dir}`;
  writeFileSync(join(outDir, `${name}.png`), encodePng(borderTile(t, dir)));
  sprites[name] = { file: `${name}.png`, width: 16, height: 16, frames: 1, origin: { x: 0, y: 0 } };
}

const pack = {
  format: 'gi.pack',
  version: '1.0',
  id: 'gi-original',
  tile: 16,
  provenance: {
    origin: 'Original Global Idle art drawn from code by tools/make-original-art.mjs',
    author: 'Global Idle project',
    license: 'Project-owned original art; same terms as this repository',
    permission: 'free to use in the game and the editors',
  },
  sprites,
};
writeFileSync(join(outDir, 'pack.json'), JSON.stringify(pack, null, 1) + '\n');
console.log(`wrote ${Object.keys(sprites).length} sprite(s) to assets/packs/gi-original/`);
