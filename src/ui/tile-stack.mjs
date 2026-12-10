// The client's drawing order inside one SQM (E2), from bottom to top
// [OTCLIENT src/client/tile.cpp Tile::draw]:
//   1 ground  2 borders (clip)  3 bottom items  4 common items  5 creatures
//   6 top items  7 effects  8 floating text
// The layer of a thing comes from the client flags in local-sprites/meta.json
// (E1); without them, tile.* is ground (tile.*_border_* is clip) and every
// other object is a common item: the order the map was drawn in before E2.
// Pure: no DOM, tested in Node.

export const LAYERS = ['ground', 'clip', 'bottom', 'common', 'creature', 'top'];
export const MAX_ELEVATION = 24; // px [OTCLIENT src/client/const.h MAX_ELEVATION]

export function layerOf(meta, key) {
  const m = meta?.[key];
  if (m) {
    if (m.ground) return 'ground';
    if (m.clip) return 'clip';
    if (m.bottom) return 'bottom';
    if (m.top) return 'top';
    if (!key.startsWith('tile.')) return 'common';
  }
  if (key.startsWith('creature.') || key.startsWith('boss.') || key.startsWith('outfit.')) return 'creature';
  if (key.startsWith('tile.')) return key.includes('_border_') ? 'clip' : 'ground';
  return 'common';
}

// One SQM: things [{ key, ... }] in the order they were stacked. Returns them
// in drawing order with `lift`, the px everything drawn before it on the SQM
// raised it [OTCLIENT Tile::draw m_drawElevation]: an item with elevation E
// lifts what comes after it, up to MAX_ELEVATION. `top` (the lift creatures
// stand on) is kept for whatever is drawn later in the SQM's name.
export function stackOrder(things, meta) {
  const by = Object.fromEntries(LAYERS.map((l) => [l, []]));
  for (const t of things) by[layerOf(meta, t.key)].push(t);
  const out = [];
  let lift = 0;
  for (const l of LAYERS) {
    for (const t of by[l]) {
      out.push({ ...t, layer: l, lift });
      if (l !== 'creature') lift = Math.min(MAX_ELEVATION, lift + (meta?.[t.key]?.elevation ?? 0));
    }
  }
  return { order: out, lift };
}

// Animation by phase (E2): each frame lasts its own time from meta.json
// (phases: [ms] or [[min, max]]), not a fixed 0.5 s. A [min, max] phase draws
// its time from `rand` (the UI's Math.random: visual only, never the engine's
// RNG nor the save). state = { frame, until } per assetKey, kept by the caller.
// Returns the frame to draw at `now`.
export function phaseFrame(state, phases, now, rand = Math.random) {
  const dur = (i) => {
    const p = phases[i];
    return Array.isArray(p) ? p[0] + Math.floor(rand() * (p[1] - p[0] + 1)) : p;
  };
  if (state.until === undefined) { state.frame = 0; state.until = now + dur(0); }
  let guard = phases.length * 4; // a long pause skips a few cycles, never loops forever
  while (now >= state.until && guard--) {
    state.frame = (state.frame + 1) % phases.length;
    state.until += Math.max(1, dur(state.frame));
  }
  if (now >= state.until) state.until = now + dur(state.frame);
  return state.frame;
}

// Which picture of a sprite strip to draw for a thing at map SQM (x, y).
// Client patterns [DAT SpriteInfo 1, 2] vary the picture by position (a 4x4
// ground repeats every 4 SQM): the strip holds phases x patterns, phase-major.
// Without meta, or a strip that does not hold them all, the old rule: the
// animation counter of the map.
export function stripFrame(m, frames, { x = 0, y = 0, phase = 0, anim = 0 } = {}) {
  const pw = m?.patternW ?? 1, ph = m?.patternH ?? 1, np = Math.max(1, m?.phases?.length ?? 1);
  if (m && frames === np * pw * ph && frames > 1) {
    const px = ((x % pw) + pw) % pw, py = ((y % ph) + ph) % ph;
    return (phase % np) * pw * ph + py * pw + px;
  }
  if (m && np > 1 && frames === np) return phase % np; // animated, one picture per phase
  return anim % frames;
}
