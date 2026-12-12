// K2: what the cooldown bar shows (modules/game_cooldown of the client). Pure
// functions: game.js draws them, tools/build-otc-skin.mjs reads COOLDOWN_GROUPS.
import { SPELLS, PRIMARY_GROUPS, SECONDARY_GROUPS } from '../data/spells.js';

// The groups some spell of the game uses (primary or secondary), in the order of
// the client. A group without a spell gets no icon: it would never light up.
export const COOLDOWN_GROUPS = [...PRIMARY_GROUPS, ...SECONDARY_GROUPS]
  .filter((g) => Object.values(SPELLS).some((sp) => sp.group === g || sp.secondary === g));

// The client names its icons groupIcon<Name>; the game's id is that name in lower case.
export const clientGroupName = (clips, group) => Object.keys(clips).find((n) => n.toLowerCase() === group);

// One entry per group of COOLDOWN_GROUPS, from the engine's list (blocked groups only).
export function cooldownGroups(blocked = []) {
  const by = Object.fromEntries(blocked.map((g) => [g.group, g]));
  return COOLDOWN_GROUPS.map((group) => ({ group, leftMs: by[group]?.leftMs ?? 0, totalMs: by[group]?.totalMs ?? 0 }));
}

// The spells whose own cooldown runs now (the 20x20 icons right of the groups).
export function spellsCooling(state) {
  const cd = state?.spells?.cd ?? {};
  const now = state?.timeMs ?? 0;
  return Object.entries(cd).filter(([id, t]) => t > now && SPELLS[id])
    .map(([id, t]) => ({ id, leftMs: t - now, totalMs: Math.max(t - now, SPELLS[id].cooldownMs) }))
    .sort((a, b) => a.leftMs - b.leftMs);
}
