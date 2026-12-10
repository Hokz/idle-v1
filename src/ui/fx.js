// What the map shows for a combat effect (M22.2), kept apart from game.js so the
// rules can be tested in Node.

// A hit with no damage is never drawn as "0": armor = yellow spark, everything
// else (miss, defense, mitigation, immunity) = grey puff, as in Tibia.
// null = not a zero-damage hit.
export function zeroHitEffect(f) {
  if (f.amount || !['monster', 'spellhit', 'player'].includes(f.on)) return null;
  return f.block === 'armor' ? 'armor' : 'puff';
}

// Several kills in one tick: one XP number each, side by side (logical px).
export function xpSpread(f, all) {
  const same = all.filter((x) => x.on === 'xp' && x.t === f.t);
  const i = same.findIndex((x) => x.id === f.id);
  return Math.round((i - (same.length - 1) / 2) * 14);
}
