// Seeded RNG (mulberry32). The whole generator state is one uint32 kept in
// state.rng, so a saved state continues the same sequence.
export function seedToRng(seed) {
  let h = 2166136261 >>> 0;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

// Returns a float in [0, 1) and advances state.rng.
export function nextFloat(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function range(state, min, max) {
  return min + (max - min) * nextFloat(state);
}

export function pickWeighted(state, list) {
  const total = list.reduce((s, x) => s + x.weight, 0);
  let r = nextFloat(state) * total;
  for (const x of list) {
    r -= x.weight;
    if (r < 0) return x;
  }
  return list[list.length - 1];
}
