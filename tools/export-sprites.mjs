// Exports the sprites listed in tools/sprite-map.json from a DawnLike folder into assets/sprites/.
// Usage: node tools/export-sprites.mjs <path-to-DawnLike>
// The game itself only ever reads assets/sprites/.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng, crop, blank, paste } from './png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) {
  console.error('usage: node tools/export-sprites.mjs <path-to-DawnLike>');
  process.exit(1);
}
const map = JSON.parse(readFileSync(join(root, 'tools/sprite-map.json'), 'utf8'));
const T = map.tile;
const outDir = join(root, 'assets/sprites');
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) if (f.endsWith('.png')) rmSync(join(outDir, f));

const cache = new Map();
const sheet = (name) => {
  if (!cache.has(name)) cache.set(name, decodePng(readFileSync(join(src, name + '.png'))));
  return cache.get(name);
};

const sprites = {};
const problems = [];
for (const [group, entries] of Object.entries(map.groups)) {
  for (const [id, e] of Object.entries(entries)) {
    const frames = e.frames ?? 1;
    const strip = blank(T * frames, T);
    for (let f = 0; f < frames; f++) {
      const name = frames > 1 ? `${e.sheet}${f}` : e.sheet;
      paste(strip, crop(sheet(name), e.col * T, e.row * T, T, T), f * T, 0);
    }
    let opaque = 0;
    for (let i = 3; i < strip.data.length; i += 4) if (strip.data[i]) opaque++;
    if (!opaque) problems.push(`${id}: empty cell ${e.sheet} (${e.col},${e.row})`);
    const file = `${id}.png`;
    writeFileSync(join(outDir, file), encodePng(strip));
    sprites[id] = { file, width: T, height: T, frames, group };
  }
}
writeFileSync(join(outDir, 'sprites.json'), JSON.stringify({ tile: T, sprites }, null, 1) + '\n');
console.log(`exported ${Object.keys(sprites).length} sprites to assets/sprites/`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
