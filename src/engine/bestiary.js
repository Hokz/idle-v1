// Bestiary (C2): kills -> stages -> charm points, and what each stage reveals.
// Pure: reads the state, changes it only in onKill (called by hunting.js).
//   stages and charm points  [WIKI Bestiary/Difficulties] (src/data/bestiary.js, generated)
//   what each stage shows    [WIKI Cyclopedia#Bestiary]
//   loot rarity by chance    [WIKI Loot]
import { WARDEN_CHARM_POINTS } from '../data/echo.js';
import { BESTIARY, BESTIARY_GLOBAL } from '../data/bestiary.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNTS } from '../data/hunts.js';

// 0 = nothing unlocked yet, 3 = complete
export function stageOf(entry, kills) {
  return entry.stages.filter((k) => kills >= k).length;
}

// After kills[id] went up by one: pushes { kind:'bestiaryStage', id, stage, charmPoints? }
// when a stage opens. The charm points come once per creature, at stage 3.
export function onKill(s, id, events, added = 1) {
  const e = BESTIARY[id];
  if (!e) return;
  const b = s.bestiary;
  const k = b.kills[id] ?? 0;
  const stage = stageOf(e, k);
  if (stage <= stageOf(e, k - added)) return;
  const ev = { kind: 'bestiaryStage', id, stage };
  if (stage === 3 && !b.completed[id]) {
    b.completed[id] = true;
    b.charmPoints += e.charmPoints;
    b.charmPointsEarned += e.charmPoints;
    ev.charmPoints = e.charmPoints;
  }
  events.push(ev);
}

// [WIKI Loot] always 100%; common 25-100; uncommon 5-25; semi-rare 1-5; rare 0.5-1; very rare < 0.5
export function rarityOf(chance) {
  if (chance >= 1) return 'always';
  if (chance >= 0.25) return 'common';
  if (chance >= 0.05) return 'uncommon';
  if (chance >= 0.01) return 'semi-rare';
  if (chance >= 0.005) return 'rare';
  return 'very rare';
}
export const RARITY_STAGE = { always: 1, common: 1, uncommon: 2, 'semi-rare': 3, rare: 3, 'very rare': 3 };

export const huntsOf = (id) => HUNTS.filter((h) => h.monsters.some((x) => x.id === id)).map((h) => h.name);

// Only what the stage reveals. A creature never killed is a silhouette ("?").
export function bestiaryView(state, id) {
  const e = BESTIARY[id];
  if (!e) return null;
  const b = state.bestiary;
  const kills = b?.kills?.[id] ?? 0;
  if (!kills) return { id, known: false, kills: 0, stage: 0, cls: e.cls, animus: Boolean(state.soulpit?.masteries?.[id]) }; // C9: a mastery needs no bestiary [WIKI Soulpit]
  const stage = stageOf(e, kills);
  const v = {
    id, known: true, name: e.name, cls: e.cls, difficulty: e.difficulty, occurrence: e.occurrence,
    kills, stage, stages: e.stages, next: e.stages[stage] ?? null, charmPoints: e.charmPoints, completed: Boolean(b.completed?.[id]),
    // F1: has its Echo Warden fallen? like Animus Mastery [WIKI Echo_Warden]
    warden: { defeated: Boolean(state.echo?.wardensKilled?.[id]), charmPoints: WARDEN_CHARM_POINTS[e.difficulty] ?? 0 },
    animus: Boolean(state.soulpit?.masteries?.[id]), // C9: Animus Mastery [WIKI Animus_Mastery#Display]
  };
  if (stage < 1) return v;
  const m = MONSTERS[id];
  v.stats = { hp: m.hp, xp: m.xp, speed: m.speed, armor: m.armor, mitigation: m.mitigation };
  const seen = b.seenLoot?.[id] ?? {};
  v.loot = (m.loot ?? []).flatMap((l) => (l.oneOf ?? [l.id]).map((item) => ({ id: item, rarity: rarityOf(l.chance), min: l.min ?? 1, max: l.max ?? 1 })))
    .filter((l) => RARITY_STAGE[l.rarity] <= stage && (l.rarity !== 'very rare' || seen[l.id]));
  if (stage >= 2) {
    v.elements = m.elements;
    v.locations = huntsOf(id);
  }
  return v;
}

// Per class of the game: how many known (killed at least once) and complete.
export function bestiaryOverview(state) {
  const b = state.bestiary;
  const classes = {};
  for (const e of Object.values(BESTIARY)) {
    const c = (classes[e.cls] ??= { cls: e.cls, unlocked: 0, completed: 0, totalNoJogo: 0, totalGlobal: BESTIARY_GLOBAL.classes[e.cls] ?? 0, ids: [] });
    c.totalNoJogo++;
    c.ids.push(e.id);
    if (b?.kills?.[e.id]) c.unlocked++;
    if (b?.completed?.[e.id]) c.completed++;
  }
  return {
    classes: Object.values(classes).sort((x, y) => x.cls.localeCompare(y.cls)),
    charmPoints: b?.charmPoints ?? 0, charmPointsEarned: b?.charmPointsEarned ?? 0,
    totalNoJogo: Object.keys(BESTIARY).length, totalGlobal: BESTIARY_GLOBAL.total,
  };
}
