// Borders between terrains (E2), the rule the map editors of the Tibia client
// use: a SQM looks at its 8 neighbours; every neighbouring terrain that ranks
// higher than its own lays its border over it. A side neighbour gives a side
// piece; a diagonal one gives a corner piece only when neither side next to
// that corner is already of that terrain (the two sides cover it).
// Pure: the game, the editor (E5) and the tests share it.

export const SIDES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export const CORNERS = { nw: [-1, -1], ne: [1, -1], sw: [-1, 1], se: [1, 1] };

// terrainAt(x, y) -> terrain name or null; rank: [low ... high] (who draws over whom).
// Returns the border assetKeys for SQM (x, y), lowest terrain first.
export function bordersAt(terrainAt, x, y, rank) {
  const own = rank.indexOf(terrainAt(x, y));
  const higher = new Set();
  for (const [dx, dy] of [...Object.values(SIDES), ...Object.values(CORNERS)]) {
    const t = terrainAt(x + dx, y + dy);
    if (t && rank.indexOf(t) > own) higher.add(t);
  }
  const out = [];
  for (const t of [...higher].sort((a, b) => rank.indexOf(a) - rank.indexOf(b))) {
    const is = (dx, dy) => terrainAt(x + dx, y + dy) === t;
    for (const [dir, [dx, dy]] of Object.entries(SIDES)) if (is(dx, dy)) out.push(`tile.${t}_border_${dir}`);
    for (const [dir, [dx, dy]] of Object.entries(CORNERS)) if (is(dx, dy) && !is(dx, 0) && !is(0, dy)) out.push(`tile.${t}_border_${dir}`);
  }
  return out;
}
