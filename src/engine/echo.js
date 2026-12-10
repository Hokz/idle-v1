// Echo Raids and Echo Warden (F1) [WIKI Echo_Raid, Echo_Warden]. Pure: every roll
// uses the state's seeded RNG (or a seed of the day), time is s.timeMs.
//
// The global has subareas; here the area is the hunt [PROPOSTA]. A raid comes:
//  - from the server save: the area of the day (seed echo:<day>) fires its raid
//    when a room of that hunt fills up, on one of its creatures;
//  - from any creature death, with ECHO_TRIGGER_CHANCE, on top of the corpse.
// Either way the area must be ready (20-30 min after its last raid). The player
// never picks a raid.
import * as B from '../data/balance.js';
import { HUNTS } from '../data/hunts.js';
import { BESTIARY } from '../data/bestiary.js';
import { MONSTERS } from '../data/monsters.js';
import { WARDEN_CHARM_POINTS, SCROLL_ID, CATALYSTS } from '../data/echo.js';
import { seedToRng, nextFloat, range, pickWeighted } from './rng.js';
import * as Influence from './influence.js';
import * as Items from './items.js';

// rng: its own stream for the roll on every kill, so the rest of the game keeps
// the same sequence of draws whether or not raids exist.
export const newEcho = () => ({ areaReadyAt: {}, active: null, wardensKilled: {}, dayArea: null, dayDone: true, rng: seedToRng('echo') });

// "One common or uncommon spawn" [WIKI Echo_Raid]: bestiary creatures, never bosses.
export function eligible(id) {
  const e = BESTIARY[id];
  return Boolean(e && MONSTERS[id] && !MONSTERS[id].boss && (e.occurrence === 'Common' || e.occurrence === 'Uncommon'));
}

export const areas = () => HUNTS.filter((h) => h.monsters.some((x) => eligible(x.id))).map((h) => h.id);

export function areaOfDay(day) {
  const list = areas();
  return list[Math.floor(nextFloat({ rng: seedToRng(`echo:${day}`) }) * list.length)];
}

// Called by world.serverSave on a new day (state already cloned).
export function onServerSave(s, day) {
  s.echo = { ...newEcho(), ...s.echo, dayArea: areaOfDay(day), dayDone: false };
}

export const areaReady = (s, huntId) => (s.echo?.areaReadyAt?.[huntId] ?? 0) <= s.timeMs;

// A creature died (hunting.onCreatureKilled). Returns the trigger event or null;
// the engine places the raid on the corpse.
export function rollOnKill(s, monster) {
  if (!s.huntId || monster.boss || !eligible(monster.id) || !areaReady(s, s.huntId)) return null;
  s.echo ??= newEcho();
  if (nextFloat(s.echo) >= B.ECHO_TRIGGER_CHANCE) return null;
  return { kind: 'echoTrigger', id: monster.id };
}

// "If players have the bestiary for that creature" = complete entry [INFERIDO].
export const wardenChance = (s, id) => (s.bestiary?.completed?.[id] ? B.ECHO_WARDEN_CHANCE_BESTIARY : B.ECHO_WARDEN_CHANCE);

export function rollKind(s, id) {
  if (nextFloat(s) < wardenChance(s, id)) return 'warden';
  return nextFloat(s) < B.ECHO_NORMAL_SHARE ? 'normal' : 'influenced';
}

export function makeEchoCreature(s, m, x, y, until) {
  const hp = Math.round(m.hp * (m.hpFactor ?? 1));
  return { uid: ++s.uidSeq, id: m.id, hp, maxHp: hp, lvl: s.room?.n ?? 1, x, y, move: null, facing: 'west', wanderMs: 0, chase: true, echoUntil: until };
}

export function makeWarden(c) {
  c.warden = true;
  Influence.scaleHp(c, B.ECHO_WARDEN_HP_FACTOR);
}

// Fires a raid of `monsterId` around pos. place(pos, n) -> up to n free [x, y],
// nearest first (the engine knows the map). Returns { kind, creatures }.
export function trigger(s, monsterId, pos, place) {
  const e = (s.echo ??= newEcho());
  const kind = rollKind(s, monsterId);
  const n = kind === 'warden' ? 1 : kind === 'normal' ? B.ECHO_PACK_NORMAL : B.ECHO_PACK_INFLUENCED;
  const until = s.timeMs + B.ECHO_LIFETIME_MS;
  const creatures = place(pos, n).map(([x, y]) => {
    const c = makeEchoCreature(s, MONSTERS[monsterId], x, y, until);
    if (kind === 'warden') makeWarden(c);
    else if (kind === 'influenced') Influence.makeInfluenced(s, c); // the forge's own system, not a copy
    return c;
  });
  s.creatures.push(...creatures);
  e.areaReadyAt[s.huntId] = s.timeMs + Math.round(range(s, B.ECHO_AREA_COOLDOWN_MIN_MS, B.ECHO_AREA_COOLDOWN_MAX_MS));
  e.active = { huntId: s.huntId, kind, id: monsterId, until };
  s.session.echoRaids = (s.session.echoRaids ?? 0) + 1;
  empower(s);
  return { kind, creatures };
}

// After a room filled up: the raid of the day, on one of the room's creatures.
export function onRoomPopulated(s, place) {
  const e = s.echo;
  if (!e || e.dayDone || e.dayArea !== s.huntId || !areaReady(s, s.huntId)) return null;
  const pool = s.creatures.filter((c) => !c.elite && eligible(c.id));
  if (!pool.length) return null;
  const c = pool[Math.floor(nextFloat(s) * pool.length)];
  e.dayDone = true;
  return trigger(s, c.id, { x: c.x, y: c.y }, place);
}

// --- Strength -------------------------------------------------------------------

const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// c.empowered keeps the factor it got, so taking it off undoes exactly that.
export const dmgFactor = (c) => (c?.warden ? B.ECHO_WARDEN_DMG_FACTOR : 1) * (c?.empowered || 1);

// Creatures within ECHO_EMPOWER_RADIUS of a living Warden are empowered; the
// others (and all of them once no Warden is left) are not.
export function empower(s) {
  const all = [s.monster, ...s.creatures].filter((c) => c && c.x != null);
  const wardens = all.filter((c) => c.warden && c.hp > 0);
  for (const c of all) {
    if (c.warden) continue;
    const on = wardens.some((w) => cheb(w, c) <= B.ECHO_EMPOWER_RADIUS);
    if (on === Boolean(c.empowered)) continue;
    if (on) {
      c.empowered = 1 + B.ECHO_EMPOWER_FACTOR;
      Influence.scaleHp(c, c.empowered);
    } else {
      Influence.scaleHp(c, 1 / c.empowered);
      delete c.empowered;
    }
  }
}

// Every tick of a hunt: raid creatures past echoUntil leave (no XP, no loot,
// not a kill), then the Warden's aura is updated.
export function tick(s) {
  const gone = (c) => c?.echoUntil != null && c.echoUntil <= s.timeMs;
  const before = s.creatures.length;
  if (s.creatures.some(gone)) s.creatures = s.creatures.filter((c) => !gone(c));
  let vanished = before - s.creatures.length;
  const lostTarget = gone(s.monster);
  if (lostTarget) { s.monster = null; vanished++; }
  if (s.echo?.active && s.echo.active.until <= s.timeMs) s.echo.active = null;
  empower(s);
  return { vanished, lostTarget };
}

// A Warden died: scroll + catalyst always, charm points the first time per species.
export function onWardenKilled(s, dead, m) {
  if (!dead?.warden) return null;
  const e = (s.echo ??= newEcho());
  s.session.wardens = (s.session.wardens ?? 0) + 1;
  Items.addItem(s, SCROLL_ID, 1);
  const pick = pickWeighted(s, Object.entries(B.ECHO_CATALYST_WEIGHTS).map(([k, weight]) => ({ id: CATALYSTS[k], weight })));
  Items.addItem(s, pick.id, 1);
  let charmPoints = 0;
  if (!e.wardensKilled[m.id]) {
    e.wardensKilled[m.id] = true;
    charmPoints = WARDEN_CHARM_POINTS[BESTIARY[m.id]?.difficulty] ?? 0;
    const b = s.bestiary;
    if (b && charmPoints) { b.charmPoints += charmPoints; b.charmPointsEarned += charmPoints; }
  }
  empower(s);
  return { scroll: SCROLL_ID, catalyst: pick.id, charmPoints };
}
