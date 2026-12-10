// Which creature the character goes for in the hunt (Battle List priority).
// Pure: no DOM, no clock. `s.settings.targeting` = { order, special } (saved);
// `s.targetUid` = the creature the player clicked, attacked first until it dies.
import { TARGET_ORDERS, DEFAULT_TARGETING } from '../data/targeting.js';
import { MONSTERS } from '../data/monsters.js';
import { BOSSES } from '../data/bosses.js';

export const targetingOf = (s) => ({ ...DEFAULT_TARGETING, ...(s.settings?.targeting ?? {}) });

const cheb = (c, p) => Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y));
const pct = (c) => c.hp / (c.maxHp || c.hp || 1);
// boss / mini boss first, then fiendish, then influenced (more stacks first)
const special = (c) => (c.elite || (MONSTERS[c.id] ?? BOSSES[c.id])?.boss ? 100 : c.fiendish ? 50 : (c.stacks ?? 0) * 10);
const BY = {
  nearest: () => 0,
  lowestHpPct: (a, b) => pct(a) - pct(b),
  lowestHp: (a, b) => a.hp - b.hp,
  lowestMaxHp: (a, b) => a.maxHp - b.maxHp,
  highestMaxHp: (a, b) => b.maxHp - a.maxHp,
  highestHpPct: (a, b) => pct(b) - pct(a),
};

// The creature the player clicked, if it is still in `list`.
export const locked = (s, list = s.creatures) => (s.targetUid ? list.find((c) => c.uid === s.targetUid) ?? null : null);

// `list` sorted by priority (the first one is the target). Contact (already
// hitting the character) counts half a SQM nearer, as before.
export function rank(s, list) {
  const t = targetingOf(s);
  const by = BY[t.order] ?? BY.nearest;
  const d = (c) => cheb(c, s.pos) + (c.contact ? -0.5 : 0);
  const lock = locked(s, list);
  return [...list].sort((a, b) => (b === lock) - (a === lock) || (t.special ? special(b) - special(a) : 0) || by(a, b) || d(a) - d(b) || a.uid - b.uid);
}

export const pick = (s, list) => rank(s, list)[0] ?? null;

// Command setTargeting: { order?, special? }; keys left out keep their value.
export function setTargeting(s, a) {
  const t = targetingOf(s);
  if ('order' in a) {
    if (!(a.order in TARGET_ORDERS)) return 'prioridade de alvo inválida';
    t.order = a.order;
  }
  if ('special' in a) t.special = Boolean(a.special);
  s.settings.targeting = t;
  return null;
}

// Command attackCreature: attack this creature now (uid null: back to the
// priority). If the character is fighting another one, it lets go of it: that
// creature goes back to the room and keeps hitting it.
export function lockTarget(s, uid) {
  if (uid === null) { s.targetUid = null; return null; }
  if (!s.huntId || s.phase === 'dead') return 'só durante a hunt';
  const inRoom = s.creatures.some((c) => c.uid === uid);
  if (!inRoom && s.monster?.uid !== uid) return 'essa criatura não está mais aqui';
  s.targetUid = uid;
  if (inRoom && s.phase === 'fighting' && s.monster) {
    s.creatures.push({ ...s.monster, move: null, contact: true, chase: true, wanderMs: 0 });
    s.monster = null;
    s.phase = 'walking';
  }
  return null;
}
