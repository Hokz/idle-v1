// Hunting events (C1): the one place of the engine that knows "creature X was
// killed by the character". Bestiary (C2), tasks, prey, bosstiary and proficiency
// hang their rules here, never on reward() in engine.js.
//
// Credit [WIKI Cyclopedia#Bestiary]: the kill counts for whoever damaged the
// creature; in this single player game every death that reaches reward() does.
// Offline progress runs step(), so it goes through here once (no double count).
import * as Bestiary from './bestiary.js';
import * as Tasks from './tasks.js';
import * as Echo from './echo.js';
import * as Bosstiary from './bosstiary.js';

export function newBestiary() {
  return { kills: {}, charmPoints: 0, charmPointsEarned: 0, completed: {}, seenLoot: {} };
}

// s: engine state (mutable, inside step); monster: MONSTERS/BOSSES entry;
// ctx: { dead, elite }. Returns the events of this kill (bestiaryStage, echoTrigger...).
export function onCreatureKilled(s, monster, ctx = {}) { // eslint-disable-line no-unused-vars
  const events = [];
  // bosses stay out of the bestiary: they go to the Bosstiary (C8) [WIKI Cyclopedia#Bosstiary]
  if (monster.boss) {
    Bosstiary.onKill(s, monster, events); // s.bossKills, stages and boss points
    return events;
  }
  const raid = Echo.rollOnKill(s, monster); // F1: small chance of an Echo Raid on the corpse
  if (raid) events.push(raid);
  const b = (s.bestiary ??= newBestiary());
  // a mini boss is one kill of its base creature [REGRA DO JOGO]
  const n = Tasks.bestiaryKills(s, monster.id); // C7: the talisman may count 2 for the bounty creature
  b.kills[monster.id] = (b.kills[monster.id] ?? 0) + n;
  Bestiary.onKill(s, monster.id, events, n); // C2: stages and charm points
  Tasks.onKill(s, monster.id, events); // C7: bounty and weekly kill tasks
  return events;
}
