// Sprite loading and rendering. Reads only assets/sprites/.
// A missing sprite becomes a colored placeholder that shows its name.

const BASE = new URL('../../assets/sprites/', import.meta.url);
let manifest = { tile: 16, sprites: {} };
const images = new Map();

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
          img.onload = () => { images.set(id, img); resolve(); };
          img.onerror = resolve;
          img.src = new URL(s.file, BASE).href;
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
