// Balance check: runs the real engine (no UI) and prints, for each vocation in
// each hunt at the hunt's minimum level, XP/h, kills/h and deaths/h, then the
// balance references. Since M9.3 they only inform (the goal of the game is to stay
// alive, so dying in a hard room is expected); nothing has to pass.  Usage: node tools/simulate.mjs [--minutes 10] [--seeds 5] [--sem-equipamento]
//
// The rates come from the first --minutes of play converted to per hour: the
// character levels up while it hunts, so a full hour would no longer be "at the
// minimum level".
import { listFromHotbar, defaultRefillList } from '../src/data/supplies.js';
import { createCharacter, selectHunt, step, challengeBoss } from '../src/engine/engine.js';
import { bossOfHunt } from '../src/data/bosses.js';
import { expectedGear } from './expected-gear.mjs';
import { VOCATIONS } from '../src/data/vocations.js';
import { HUNTS } from '../src/data/hunts.js';
import { XP_RATE } from '../src/data/balance.js';

const FIRST_ROOMS = 3; // the 'first rooms' reference below

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? Number(args[i + 1]) : d; };
const MINUTES = opt('--minutes', 10);
const HOURS = MINUTES / 60;
const SEEDS = opt('--seeds', 5);
const NAKED = args.includes('--sem-equipamento');
const MIN = 60000;

function at(voc, level, huntId, seed, { potions = true } = {}) {
  const c = createCharacter({ name: 'sim', vocation: voc, seed, level });
  const s = NAKED ? c : expectedGear(c);
  if (potions && !NAKED) s.gold = 1e7; // money for potions (refilled when they run out)
  // the potions of the bar up to 20, as the refill did before M21.2
  s.settings.refillList = !potions || NAKED ? [] : listFromHotbar(s, 20).length ? listFromHotbar(s, 20) : defaultRefillList();
  return selectHunt(s, huntId);
}

// Runs until `ms` or the first death, in 1 s steps (or until the character
// gets past room `maxRoom`). Returns the time of the first death or null.
function firstDeath(s, ms, maxRoom = Infinity) {
  for (let t = 0; t < ms; t += 1000) {
    s = step(s, 1000);
    if (s.session.deaths > 0) return t + 1000;
    if (s.room.n > maxRoom) return null;
  }
  return null;
}

// Plays from the minimum level until the first full round (10 rooms and the
// boss); deaths allowed. Returns { ms, deaths, level } or null after `capMs`.
function fullRound(s, capMs) {
  for (let t = 0; t < capMs; t += 5000) {
    s = step(s, 5000);
    if (s.session.bosses > 0) return { ms: t + 5000, deaths: s.session.deaths, level: s.player.level };
  }
  return null;
}

const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
const vocs = Object.keys(VOCATIONS);

console.log(`XP_RATE ${XP_RATE}. Taxas por hora medidas nos primeiros ${MINUTES} min de cada hunt, no level mínimo, ${NAKED ? 'sem equipamento' : 'com o equipamento das hunts anteriores e poções'}, seed 1\n`);
const rows = [];
for (const h of HUNTS) {
  for (const v of vocs) {
    const s = step(at(v, h.recommendedLevel, h.id, 1), HOURS * 3600000);
    rows.push({
      hunt: `${h.name} (${h.recommendedLevel})`, voc: VOCATIONS[v].name,
      'XP/h': fmt(s.session.xp / HOURS), 'kills/h': fmt(s.session.kills / HOURS), 'mortes/h': (s.session.deaths / HOURS).toFixed(1),
      'ataques/kill': (s.session.attacks / Math.max(1, s.session.kills)).toFixed(1),
      'gold/h': fmt(s.session.gold / HOURS), 'poções/h': fmt(s.session.potions / HOURS),
      'lucro/h': fmt((s.session.gold - s.session.spent) / HOURS),
      'level ao fim': s.player.level,
    });
  }
}
console.table(rows);

// --- Goals ---------------------------------------------------------------
const goals = [];
const seeds = Array.from({ length: SEEDS }, (_, i) => i + 1);
for (const [i, h] of HUNTS.entries()) {
  for (const v of vocs) {
    // own hunt: 3-6 attacks per kill, no death in the first rooms (every seed)
    let attacks = 0, kills = 0, worst = null;
    for (const seed of seeds) {
      let s = at(v, h.recommendedLevel, h.id, seed);
      const d = firstDeath(s, 10 * MIN, FIRST_ROOMS);
      if (d !== null) worst = worst === null ? d : Math.min(worst, d);
      s = step(at(v, h.recommendedLevel, h.id, seed), 2 * MIN);
      attacks += s.session.attacks; kills += s.session.kills;
    }
    const apk = attacks / Math.max(1, kills);
    goals.push({ meta: 'na hunt do level: 3-6 ataques/kill (2 min)', hunt: h.name, voc: VOCATIONS[v].name, valor: apk.toFixed(1), ok: apk >= 3 && apk <= 6 });
    goals.push({ meta: `na hunt do level: salas 1-${FIRST_ROOMS} sem morrer`, hunt: h.name, voc: VOCATIONS[v].name, valor: worst === null ? 'sem mortes' : `morreu em ${(worst / 1000).toFixed(0)} s`, ok: worst === null });
    const up = HUNTS[i + 2];
    if (up) {
      let slowest = 0;
      for (const seed of seeds) {
        const d = firstDeath(at(v, h.recommendedLevel, up.id, seed, { potions: false }), 5 * MIN);
        slowest = Math.max(slowest, d ?? Infinity);
      }
      goals.push({ meta: '2 hunts acima, sem poções: morrer < 1 min', hunt: `${up.name} no lvl ${h.recommendedLevel}`, voc: VOCATIONS[v].name, valor: Number.isFinite(slowest) ? `${(slowest / 1000).toFixed(0)} s` : 'não morreu', ok: slowest < MIN });
    }
  }
}

// 8 -> 30: always the highest unlocked hunt
for (const v of vocs) {
  let total = 0;
  for (const seed of seeds) {
    let s = createCharacter({ name: 'sim', vocation: v, seed });
    let t = 0;
    while (s.player.level < 30 && t < 4 * 3600000) {
      const best = [...HUNTS].reverse().find((h) => h.recommendedLevel <= s.player.level);
      if (best.id !== s.huntId) s = selectHunt(s, best.id);
      s = step(s, 10000);
      t += 10000;
    }
    total += t;
  }
  const min = total / seeds.length / MIN;
  goals.push({ meta: 'level 8 a 30 em ~30 min', hunt: 'melhor liberada', voc: VOCATIONS[v].name, valor: `${min.toFixed(0)} min`, ok: min >= 20 && min <= 40 });
}
// Full round (10 rooms + boss) from the minimum level of each hunt
const roundRows = [];
for (const h of HUNTS) {
  for (const v of vocs) {
    const runs = seeds.slice(0, 3).map((seed) => fullRound(at(v, h.recommendedLevel, h.id, seed), 3 * 3600000));
    const done = runs.filter(Boolean);
    const avg = (k) => done.reduce((a, r) => a + r[k], 0) / Math.max(1, done.length);
    roundRows.push({ hunt: `${h.name} (${h.recommendedLevel})`, voc: VOCATIONS[v].name, completas: `${done.length}/${runs.length}`,
      tempo: done.length ? `${Math.round(avg('ms') / MIN)} min` : '-', mortes: done.length ? avg('deaths').toFixed(1) : '-', 'level ao fim': done.length ? Math.round(avg('level')) : '-' });
    goals.push({ meta: 'rodada completa (10 salas + chefe) em até 2 h', hunt: h.name, voc: VOCATIONS[v].name,
      valor: done.length === runs.length ? `${Math.round(Math.max(...done.map((r) => r.ms)) / MIN)} min` : `${done.length}/${runs.length}`,
      ok: done.length === runs.length && Math.max(...done.map((r) => r.ms)) <= 2 * 3600000 });
    // the last rooms are a real challenge, but not a wall
    goals.push({ meta: 'primeira rodada: até 8 mortes em média', hunt: h.name, voc: VOCATIONS[v].name, valor: avg('deaths').toFixed(1), ok: avg('deaths') <= 8 });
  }
}
console.log('\nPrimeira rodada completa (10 salas + chefe) a partir do level mínimo, mortes permitidas (3 seeds)');
console.table(roundRows);

// Bosses: challenge the boss of the hunt at its minimum level (gear + potions)
const bossRows = [];
for (const h of HUNTS) {
  const b = bossOfHunt(h.id);
  for (const v of vocs) {
    let wins = 0, time = 0;
    for (const seed of seeds) {
      let s = challengeBoss(at(v, h.recommendedLevel, h.id, seed));
      let t = 0;
      while (t < 5 * MIN && s.session.deaths === 0 && !(s.bossKills[b.id] > 0)) { s = step(s, 1000); t += 1000; }
      if (s.bossKills[b.id] > 0) { wins++; time += t; }
    }
    bossRows.push({ chefe: `${b.name} (${h.name} ${h.recommendedLevel})`, voc: VOCATIONS[v].name, vitórias: `${wins}/${seeds.length}`, 'tempo médio': wins ? `${Math.round(time / wins / 1000)} s` : '-' });
  }
}
console.log(`\nChefes no level mínimo da hunt, com equipamento e poções (${SEEDS} seeds)`);
console.table(bossRows);
const bossWins = bossRows.map((r) => Number(r.vitórias.split('/')[0]) / seeds.length);
goals.push({ meta: 'chefe vencível no level mínimo (≥ 60% das vezes)', hunt: 'todas', voc: 'todas', valor: `pior: ${Math.round(Math.min(...bossWins) * 100)}%`, ok: Math.min(...bossWins) >= 0.6 });

console.log(`\nReferências de balanceamento, só informativas (${SEEDS} seeds)`);
console.table(goals.map((g) => ({ ...g, ok: g.ok ? 'dentro' : 'fora' })));
const fails = goals.filter((g) => !g.ok).length;
console.log(fails ? `${fails} referência(s) fora (informativo)` : 'Todas as referências dentro');
process.exitCode = 0;
