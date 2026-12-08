// Sprite loading and rendering. Reads only assets/sprites/.
// A missing sprite becomes a colored placeholder that shows its name.

const BASE = new URL('../../assets/sprites/', import.meta.url);
let manifest = { tile: 16, sprites: {} };
const images = new Map();
// What the browser actually did for each id: requested URL, loaded URL,
// natural size, and whether the placeholder fallback was used.
const loads = new Map();

export async function loadSprites() {
  try {
    const res = await fetch(new URL('sprites.json', BASE));
    manifest = await res.json();
  } catch {
    manifest = { tile: 16, sprites: {} };
  }
  await Promise.all(
    Object.entries(manifest.sprites).map(
      ([id, s]) =>
        new Promise((resolve) => {
          const img = new Image();
          const requested = new URL(s.file, BASE).href;
          img.onload = () => {
            images.set(id, img);
            loads.set(id, { requested, loaded: img.currentSrc || img.src, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight, fallback: false });
            resolve();
          };
          img.onerror = () => {
            loads.set(id, { requested, loaded: null, naturalWidth: 0, naturalHeight: 0, fallback: true });
            resolve();
          };
          img.src = requested;
        }),
    ),
  );
  return manifest;
}

export function spriteIds() {
  return Object.keys(manifest.sprites);
}

export function spriteInfo(id) {
  return manifest.sprites[id];
}

// Load result for `id`. A sprite missing from the manifest is a fallback too.
export function spriteLoadInfo(id) {
  return loads.get(id) ?? { requested: null, loaded: null, naturalWidth: 0, naturalHeight: 0, fallback: true };
}

export function artInfo() {
  return manifest.art ?? null;
}

// Finds a sprite id by its stable assetKey (the same key the game and editors use).
export function spriteIdForKey(assetKey) {
  return Object.keys(manifest.sprites).find((id) => manifest.sprites[id].assetKey === assetKey) ?? null;
}

function colorFor(id) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `hsl(${h % 360} 55% 40%)`;
}

// Returns an element showing sprite `id` at an integer `scale`.
export function spriteEl(id, scale = 3) {
  const s = manifest.sprites[id];
  const img = images.get(id);
  const size = (s?.width ?? manifest.tile) * scale;
  if (!s || !img) {
    const ph = document.createElement('div');
    ph.className = 'sprite placeholder';
    ph.style.width = ph.style.height = `${size}px`;
    ph.style.background = colorFor(id);
    ph.textContent = id;
    ph.title = `${id} (sprite faltando)`;
    ph.dataset.fallback = 'true';
    return ph;
  }
  const cv = document.createElement('canvas');
  cv.className = 'sprite';
  cv.width = s.width;
  cv.height = s.height;
  cv.style.width = `${s.width * scale}px`;
  cv.style.height = `${s.height * scale}px`;
  cv.dataset.sprite = id;
  cv.dataset.frames = s.frames;
  cv.title = id;
  cv.dataset.fallback = 'false';
  drawFrame(cv, 0);
  return cv;
}

export function drawFrame(cv, frame) {
  const id = cv.dataset.sprite;
  const s = manifest.sprites[id];
  const img = images.get(id);
  if (!s || !img) return;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, s.width, s.height);
  ctx.drawImage(img, (frame % s.frames) * s.width, 0, s.width, s.height, 0, 0, s.width, s.height);
}

// Advances every animated sprite on the page (2-frame idle animation).
export function startAnimation(intervalMs = 500) {
  let frame = 0;
  return setInterval(() => {
    frame++;
    for (const cv of document.querySelectorAll('canvas.sprite')) {
      if (Number(cv.dataset.frames) > 1) drawFrame(cv, frame);
    }
  }, intervalMs);
}
