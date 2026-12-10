// A* on a grid of walkable cells (M20.5), 4 directions, every step costs 1.
// Pure and deterministic: ties are broken by the order of DIRS, so the same
// map and the same request always give the same path.
export const DIRS = [
  { dx: 0, dy: -1, facing: 'north' },
  { dx: 1, dy: 0, facing: 'east' },
  { dx: 0, dy: 1, facing: 'south' },
  { dx: -1, dy: 0, facing: 'west' },
];

// walk(x, y) -> boolean. Returns the cells to step on, without `from`
// (empty if already there), or null when `to` cannot be reached.
export function findPath(walk, from, to, { maxNodes = 5000 } = {}) {
  if (from.x === to.x && from.y === to.y) return [];
  if (!walk(to.x, to.y)) return null;
  const key = (x, y) => `${x},${y}`;
  const h = (x, y) => Math.abs(x - to.x) + Math.abs(y - to.y);
  const open = [{ x: from.x, y: from.y, g: 0, f: h(from.x, from.y), n: 0 }];
  const came = new Map();
  const best = new Map([[key(from.x, from.y), 0]]);
  let order = 0;
  while (open.length && order < maxNodes) {
    // smallest f, then smallest h, then oldest: deterministic
    let bi = 0;
    for (let i = 1; i < open.length; i++) {
      const a = open[i], b = open[bi];
      if (a.f < b.f || (a.f === b.f && (a.f - a.g < b.f - b.g || (a.f - a.g === b.f - b.g && a.n < b.n)))) bi = i;
    }
    const cur = open.splice(bi, 1)[0];
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let k = key(cur.x, cur.y);
      let c = { x: cur.x, y: cur.y };
      while (c) { path.push(c); c = came.get(k); k = c ? key(c.x, c.y) : null; if (c && c.x === from.x && c.y === from.y) break; }
      return path.reverse();
    }
    for (const d of DIRS) {
      const x = cur.x + d.dx, y = cur.y + d.dy;
      if (!walk(x, y)) continue;
      const g = cur.g + 1;
      const k = key(x, y);
      if (best.has(k) && best.get(k) <= g) continue;
      best.set(k, g);
      came.set(k, { x: cur.x, y: cur.y });
      open.push({ x, y, g, f: g + h(x, y), n: ++order });
    }
  }
  return null;
}
