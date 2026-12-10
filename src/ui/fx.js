// What the map shows for a combat effect (M22.2, M24.2), kept apart from game.js
// so the rules can be tested in Node.
import { DAMAGE_COLORS, physicalColor } from '../data/colors.js';
import { ITEMS } from '../data/items.js';

// A hit with no damage is never drawn as "0": armor = yellow spark, everything
// else (miss, defense, mitigation, immunity) = grey puff, as in Tibia.
// null = not a zero-damage hit.
export function zeroHitEffect(f) {
  if (f.amount || !['monster', 'spellhit', 'player'].includes(f.on)) return null;
  return f.block === 'armor' ? 'armor' : 'puff';
}

// The floating number of an effect (M24.2): no "+" or "-", never "0"; the
// colour the Canary server sends (src/data/colors.js): physical by the target's
// blood, the rest by element; heal, mana, XP (loot: lootFloat). A critical hit keeps
// colour and size (the client does not enlarge it); `crit` marks an effect.
// null = nothing to float.
export function floatFor(f) {
  if (!f.amount) return null; // never a "0" (M22.2)
  const n = (color, kind = 'num') => ({ amount: f.amount, kind, color, crit: Boolean(f.crit), text: floatText(kind, f.amount) });
  if (f.on === 'xp') return n(DAMAGE_COLORS.xp);
  if (f.on === 'heal' || f.on === 'mana') return n(DAMAGE_COLORS[f.on]);
  if (!['monster', 'spellhit', 'player'].includes(f.on)) return null;
  const race = f.on === 'player' ? 'blood' : f.race;
  const el = f.element ?? 'physical';
  return n(el === 'physical' ? physicalColor(race) : DAMAGE_COLORS[el] ?? physicalColor(race));
}
export const floatText = (kind, amount) => String(Math.round(amount)); // never "300.9999…" on screen

// Animation [OTCLIENT src/client/animatedtext.cpp]: 1000 ms; from the top of
// the SQM + 8 px it rises 48 px in a straight line; full alpha until 1000/1.2 ms,
// then linear down to 0 at 1000 ms. x centres the text on the SQM.
export const FLOAT_MS = 1000; // ANIMATED_TEXT_DURATION
export const FLOAT_RISE = 48; // px in FLOAT_MS
export const FLOAT_START = 8; // px below the top of the SQM
export const FLOAT_FADE_AT = FLOAT_MS / 1.2; // ≈833 ms
export const MERGE_MS = FLOAT_MS / 2.5; // 400 ms: a new number of the same colour on the same SQM joins it
export function floatPos(t, sqmX, sqmY, sqmPx, textW) {
  const k = Math.min(1, Math.max(0, t / FLOAT_MS));
  const alpha = t <= FLOAT_FADE_AT ? 1 : Math.max(0, 1 - (t - FLOAT_FADE_AT) / (FLOAT_MS - FLOAT_FADE_AT));
  return { x: Math.round(sqmX + sqmPx / 2 - textW / 2), y: Math.round(sqmY + FLOAT_START - FLOAT_RISE * k), alpha };
}

// Adds a number to the list, or joins it to one of the same colour on the same
// SQM younger than MERGE_MS, or still waiting its turn [OTCLIENT AnimatedText::merge].
// Different colours never join (physical + elemental of one weapon = two
// numbers) and never overlap: on one SQM each new number starts FLOAT_STAGGER
// after the one before it, so they rise in order, one line apart. Returns the float.
export const FLOAT_STAGGER = 250; // ms: 12 px of rise, one line of the client font
export function addFloat(list, fl, at, now) {
  const here = list.filter((f) => f.x === at.x && f.y === at.y);
  const same = here.find((f) => f.color === fl.color && f.kind === fl.kind && (f.t0 > now || now - f.t0 < MERGE_MS));
  if (same) {
    same.amount += fl.amount;
    same.text = floatText(same.kind, same.amount);
    same.crit ||= fl.crit;
    return same;
  }
  const after = here.reduce((t, f) => Math.max(t, f.t0 + FLOAT_STAGGER), -Infinity);
  const f = { ...fl, x: at.x, y: at.y, t0: Math.max(now, after) };
  list.push(f);
  return f;
}

// Loot over the corpse, as a little reel: the gold coin (its pile picture by the gold gained),
// then the icon of each item picked up (sold by auto-sell too), icons only,
// one exactly above the other. A new one comes up from the corpse
// every LOOT_STAGGER ms and pushes the column up. What the loot list left in
// the corpse (M23.3) is not in f.items. An item worth more than RARE_VALUE at
// the NPC is `rare` (bluish glow behind it). null = nothing picked.
export const LOOT_MS = 1600; // longer than a number: icons take longer to read
export const LOOT_STAGGER = 160;
export const RARE_VALUE = 5000;
export function lootFloat(f) {
  const entries = [];
  if (f.amount) entries.push({ key: ITEMS.gold_coin.assetKey, count: f.amount, gold: true });
  for (const { id, count } of f.items ?? []) if (ITEMS[id]) entries.push({ key: ITEMS[id].assetKey, count, ...((ITEMS[id].value ?? 0) > RARE_VALUE ? { rare: true } : {}) });
  return entries.length ? { kind: 'loot', entries } : null;
}
// Each extra entry adds its stagger, so the last one is seen as long as the first.
export const lootMs = (n) => LOOT_MS + Math.max(0, n - 1) * LOOT_STAGGER;
// Entry i of n at time t: how far above the column's base (in rows, eased while
// it is pushed) and its alpha (fades in over its first stagger). null = not up yet.
export function lootReel(t, i, n) {
  const shown = Math.min(n - 1, t / LOOT_STAGGER); // continuous: the column scrolls
  if (shown < i) return null;
  return { rows: shown - i, alpha: Math.min(1, (t - i * LOOT_STAGGER) / LOOT_STAGGER) };
}
// Same rise and fade as a number, stretched over the pile's whole time.
export const lootPos = (t, sqmX, sqmY, sqmPx, w, total = LOOT_MS) => floatPos(t * (FLOAT_MS / total), sqmX, sqmY, sqmPx, w);
// Two corpses on one SQM within MERGE_MS (an area spell) show as one pile.
export function addLoot(list, fl, at, now) {
  const same = list.find((f) => f.kind === 'loot' && f.x === at.x && f.y === at.y && now - f.t0 < MERGE_MS);
  if (!same) { const f = { ...fl, entries: fl.entries.map((e) => ({ ...e })), x: at.x, y: at.y, t0: now }; list.push(f); return f; }
  for (const e of fl.entries) {
    const k = same.entries.find((x) => x.key === e.key && Boolean(x.gold) === Boolean(e.gold));
    if (k) k.count += e.count; else if (e.gold) same.entries.unshift({ ...e }); else same.entries.push({ ...e });
  }
  return same;
}

// Stack picture of a coin pile [OTCLIENT Item::calculatePatterns, stackable
// with 8 patterns]: 1-4 coins = pattern 0-3, 5-9 = 4, 10-24 = 5, 25-49 = 6, 50+ = 7.
export function stackPattern(count, patterns = 8) {
  if (patterns < 8) return 0;
  return count < 5 ? Math.max(0, count - 1) : count < 10 ? 4 : count < 25 ? 5 : count < 50 ? 6 : 7;
}

// What the character says over its head (spell words, "Aaaah..." of a potion),
// as the client's static text [OTCLIENT src/client/statictext.cpp, data/setup.otml]:
// spell words in yellow, as the player's own speech in Tibia (MESSAGE_COLOR1
// 239,239,0); a potion's "Aaaah..." in orange (MESSAGE_COLOR2 254,101,0). No "says:"; each line
// stays max(60 ms per character, 3000 ms); a new line from the same SQM goes
// under the others in the same block (up to 10 lines, the oldest leaves first).
export const SAY_COLORS = { spell: '#EFEF00', potion: '#FE6500' };
export const SAY_MS_PER_CHAR = 60; // static-duration-per-character
export const SAY_MIN_MS = 3000; // min-static-text-duration
export const SAY_MAX_LINES = 10;
export const sayMs = (text) => Math.max(SAY_MS_PER_CHAR * text.length, SAY_MIN_MS);
export function addSay(list, text, at, now, color = SAY_COLORS.spell) {
  let b = list.find((x) => x.x === at.x && x.y === at.y);
  if (!b) list.push((b = { x: at.x, y: at.y, lines: [] }));
  if (b.lines.length > SAY_MAX_LINES) b.lines.shift();
  b.lines.push({ text, color, until: now + sayMs(text) });
  return b;
}
// Drops the lines whose time ended (each line waits for the one above it, as
// the client removes them in order) and the empty blocks. Returns the list.
export function sayTick(list, now) {
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i];
    while (b.lines.length && b.lines[0].until <= now) b.lines.shift();
    if (!b.lines.length) list.splice(i, 1);
  }
  return list;
}

// A magic effect over a SQM (CONST_ME_*), frame by frame [OTCLIENT effect-ticks-per-frame 75].
export const EFFECT_FRAME_MS = 75;
export const effectFrame = (t, frames) => (t < 0 || t >= frames * EFFECT_FRAME_MS ? null : Math.floor(t / EFFECT_FRAME_MS));
// E2: with the client's phases (local-sprites/meta.json) each frame lasts its
// own time instead of 75 ms (the client's blue sparks: 22 frames of 40 ms).
// durations: [ms] or [[min, max]] (the min: an effect plays once). null = ended.
export function effectFrameByPhases(t, durations) {
  if (t < 0) return null;
  let end = 0;
  for (let i = 0; i < durations.length; i++) {
    const d = durations[i];
    end += Array.isArray(d) ? d[0] : d;
    if (t < end) return i;
  }
  return null;
}
