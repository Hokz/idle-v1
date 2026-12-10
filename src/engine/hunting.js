// Hunting events (C1): the one place of the engine that knows "creature X was
// killed by the character". Bestiary (C2), tasks, prey, bosstiary and proficiency
// hang their rules here, never on reward() in engine.js.
//
// Credit [WIKI Cyclopedia#Bestiary]: the kill counts for whoever damaged the
// creature; in this single player game every death that reaches reward() does.
// Offline progress runs step(), so it goes through here once (no double count).

export function newBestiary() {
  return { kills: {}, charmPoints: 0, charmPointsEarned: 0, completed: {}, seenLoot: {} };
}

// s: engine state (mutable, inside step); monster: MONSTERS/BOSSES entry;
// ctx: { dead, elite }. Returns the events of this kill ([] for now).
export function onCreatureKilled(s, monster, ctx = {}) { // eslint-disable-line no-unused-vars
  const events = [];
  // bosses stay out of the bestiary: they count in s.bossKills (Bosstiary, C9) [WIKI Cyclopedia#Bosstiary]
  if (monster.boss) return events;
  const b = (s.bestiary ??= newBestiary());
  // a mini boss is one kill of its base creature [REGRA DO JOGO]
  b.kills[monster.id] = (b.kills[monster.id] ?? 0) + 1;
  return events;
}
