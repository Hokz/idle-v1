// Pure simulation. No DOM, no wall clock, no unseeded randomness: the only inputs are
// the state and the elapsed time, and the state is plain JSON.
//
//   step(state, dtMs) -> new state      (fixed 100 ms ticks, leftover kept in accMs)
//   createCharacter({ name, vocation, seed }) -> state
//   selectHunt(state, huntId) -> new state
//   view(state) -> numbers the UI shows (max HP, XP progress, XP/h, hunt list...)
import * as B from '../data/balance.js';
import { VOCATIONS } from '../data/vocations.js';
import { MONSTERS } from '../data/monsters.js';
import { HUNTS, huntById } from '../data/hunts.js';
import { seedToRng, range, pickWeighted } from './rng.js';

export const STATE_VERSION = 1;
export const MAX_FRAME_MS = B.MAX_FRAME_MS;

// ---------------------------------------------------------------------------
// Creation and actions

export function createCharacter({ name, vocation, seed = 1, level = B.START_LEVEL }) {
  const voc = VOCATIONS[vocation];
  if (!voc) throw new Error(`unknown vocation: ${vocation}`);
  const skills = {};
  for (const sk of Object.keys(voc.skillMultiplier)) skills[sk] = { value: B.typicalSkill(voc, sk, level), tries: 0 };
  return {
    version: STATE_VERSION,
    seed: String(seed),
    rng: seedToRng(seed),
    timeMs: 0,
    accMs: 0,
    player: {
      name: String(name).trim() || 'Sem nome',
      vocation,
      level,
      xp: B.xpForLevel(level),
      hp: B.maxHp(voc, level),
      mana: B.maxMana(voc, level),
      skills,
    },
    huntId: null,
    phase: 'city', // city | respawn | fighting | resting | dead
    timerMs: 0,
    playerAttackMs: 0,
    monster: null,
    session: { timeMs: 0, xp: 0, kills: 0, deaths: 0, attacks: 0 },
    log: [],
    fx: [],
    fxSeq: 0,
  };
}

export function isUnlocked(state, hunt) {
  return state.player.level >= hunt.minLevel;
}

// Changes hunt at any moment. The current monster is left behind.
// huntId null goes back to the city. `ignoreLevel` exists only for tests and
// tools/simulate.mjs (to check what happens two hunts above your level).
export function selectHunt(state, huntId, { ignoreLevel = false } = {}) {
  const s = structuredClone(state);
  if (huntId === null) {
    s.huntId = null;
    s.monster = null;
    if (s.phase !== 'dead') s.phase = 'city';
    log(s, 'info', 'Você volta para a cidade.');
    return s;
  }
  const hunt = huntById(huntId);
  if (!hunt) throw new Error(`unknown hunt: ${huntId}`);
  if (!ignoreLevel && !isUnlocked(s, hunt)) throw new Error(`hunt ${huntId} needs level ${hunt.minLevel}`);
  s.huntId = huntId;
  s.monster = null;
  if (s.phase !== 'dead') {
    s.phase = 'respawn';
    s.timerMs = 0;
  }
  log(s, 'info', `Indo para a hunt ${hunt.name}.`);
  return s;
}

export function resetSession(state) {
  const s = structuredClone(state);
  s.session = { timeMs: 0, xp: 0, kills: 0, deaths: 0, attacks: 0 };
  return s;
}

// ---------------------------------------------------------------------------
// Time

export function step(state, dtMs) {
  const s = structuredClone(state);
  s.accMs += Math.max(0, dtMs);
  while (s.accMs >= B.TICK_MS) {
    tick(s);
    s.accMs -= B.TICK_MS;
  }
  return s;
}

function tick(s) {
  const p = s.player;
  const voc = VOCATIONS[p.vocation];
  s.timeMs += B.TICK_MS;
  s.session.timeMs += B.TICK_MS;
  s.playerAttackMs = Math.max(0, s.playerAttackMs - B.TICK_MS);

  switch (s.phase) {
    case 'city':
      regen(s, voc);
      break;
    case 'dead':
      s.timerMs -= B.TICK_MS;
      if (s.timerMs <= 0) {
        p.hp = B.maxHp(voc, p.level);
        p.mana = B.maxMana(voc, p.level);
        if (s.huntId) {
          s.phase = 'respawn';
          s.timerMs = 0;
          log(s, 'info', `Você volta para a hunt ${huntById(s.huntId).name} com HP cheio.`);
        } else {
          s.phase = 'city';
        }
      }
      break;
    case 'respawn':
      regen(s, voc);
      s.timerMs -= B.TICK_MS;
      if (s.timerMs <= 0) {
        if (needsRest(s, voc)) {
          s.phase = 'resting';
          log(s, 'info', 'Você para e descansa.');
        } else spawn(s);
      }
      break;
    case 'resting':
      regen(s, voc);
      if (rested(s, voc)) spawn(s);
      break;
    case 'fighting':
      fight(s, voc);
      break;
  }
}

function regen(s, voc) {
  const p = s.player;
  const mh = B.maxHp(voc, p.level);
  const mm = B.maxMana(voc, p.level);
  const r = B.regenPerSecond(voc, mh, mm);
  p.hp = Math.min(mh, p.hp + (r.hp * B.TICK_MS) / 1000);
  p.mana = Math.min(mm, p.mana + (r.mana * B.TICK_MS) / 1000);
}

function needsRest(s, voc) {
  const p = s.player;
  if (p.hp < B.REST_BELOW * B.maxHp(voc, p.level)) return true;
  return voc.usesMana && p.mana < B.REST_BELOW * B.maxMana(voc, p.level);
}

function rested(s, voc) {
  const p = s.player;
  if (p.hp < B.REST_UNTIL * B.maxHp(voc, p.level)) return false;
  return !voc.usesMana || p.mana >= B.REST_UNTIL * B.maxMana(voc, p.level);
}

function spawn(s) {
  const hunt = huntById(s.huntId);
  const pick = pickWeighted(s, hunt.monsters);
  const m = MONSTERS[pick.id];
  s.monster = { id: m.id, hp: m.hp, maxHp: m.hp, attackMs: B.MONSTER_FIRST_ATTACK_MS };
  s.phase = 'fighting';
  log(s, 'info', `${m.name} aparece.`);
}

function fight(s, voc) {
  const p = s.player;
  const mon = s.monster;
  const m = MONSTERS[mon.id];

  // Player first when both are ready on the same tick.
  if (s.playerAttackMs <= 0) {
    s.playerAttackMs = B.ATTACK_INTERVAL_MS;
    s.session.attacks++;
    let factor = 1;
    let spent = 0;
    if (voc.usesMana) {
      const cost = B.manaCost(voc, p.level);
      if (p.mana >= cost) {
        p.mana -= cost;
        spent = cost;
      } else factor = B.NO_MANA_FACTOR;
    }
    const max = B.playerMaxHit(voc, p.level, p.skills[voc.skill].value) * factor;
    const raw = range(s, B.MIN_ROLL * max, max);
    const dmg = Math.max(0, Math.round(raw - range(s, m.armor / 2, m.armor)));
    mon.hp -= dmg;
    fx(s, 'monster', dmg);
    log(s, 'hit', dmg > 0 ? `Você ${voc.verb} ${m.name}: ${dmg} de dano.` : `${m.name} bloqueia o seu ataque.`);
    if (voc.usesMana) {
      if (spent > 0) train(s, voc, 'magic', spent);
    } else train(s, voc, voc.skill, 1);
    if (mon.hp <= 0) return kill(s, voc, m);
  }

  mon.attackMs -= B.TICK_MS;
  if (mon.attackMs <= 0) {
    mon.attackMs += B.ATTACK_INTERVAL_MS;
    const raw = range(s, 0, m.maxHit);
    const dmg = Math.round(raw * (1 - B.shieldReduction(p.skills.shielding.value)));
    p.hp -= dmg;
    fx(s, 'player', dmg);
    log(s, 'hurt', dmg > 0 ? `${m.name} causa ${dmg} de dano em você.` : `${m.name} erra o ataque.`);
    if (dmg > 0) train(s, voc, 'shielding', 1);
    if (p.hp <= 0) die(s, voc, m);
  }
}

function kill(s, voc, m) {
  const p = s.player;
  const gain = m.xp * B.XP_RATE;
  p.xp += gain;
  s.session.xp += gain;
  s.session.kills++;
  s.monster = null;
  s.phase = 'respawn';
  s.timerMs = B.RESPAWN_MS;
  log(s, 'kill', `Você matou ${m.name} e ganhou ${gain} de XP.`);
  while (p.xp >= B.xpForLevel(p.level + 1)) {
    p.level++;
    p.hp += voc.hpPerLevel;
    p.mana += voc.manaPerLevel;
    log(s, 'level', `Você subiu para o level ${p.level}!`);
  }
}

function die(s, voc, m) {
  const p = s.player;
  const loss = B.deathXpLoss(p.level, p.xp);
  p.xp -= loss;
  p.hp = 0;
  s.session.xp -= loss;
  s.session.deaths++;
  s.monster = null;
  s.phase = 'dead';
  s.timerMs = B.DEATH_RETURN_MS;
  log(s, 'death', `Você foi morto por ${m.name} e perdeu ${loss} de XP. Voltando à cidade.`);
}

function train(s, voc, skill, amount) {
  const sk = s.player.skills[skill];
  if (!sk) return;
  sk.tries += amount;
  let need = B.skillTriesFor(voc, skill, sk.value);
  while (sk.tries >= need) {
    sk.tries -= need;
    sk.value++;
    log(s, 'skill', `Você avançou em ${skillLabel(skill)}: ${sk.value}.`);
    need = B.skillTriesFor(voc, skill, sk.value);
  }
}

const SKILL_LABEL = { melee: 'melee', distance: 'distance', shielding: 'shielding', magic: 'magic level' };
function skillLabel(skill) {
  return SKILL_LABEL[skill] ?? skill;
}

function log(s, kind, text) {
  s.log.push({ t: s.timeMs, kind, text });
  if (s.log.length > B.LOG_LINES) s.log.splice(0, s.log.length - B.LOG_LINES);
}

function fx(s, on, amount) {
  s.fx.push({ id: ++s.fxSeq, t: s.timeMs, on, amount });
  if (s.fx.length > B.FX_KEPT) s.fx.splice(0, s.fx.length - B.FX_KEPT);
}

// ---------------------------------------------------------------------------
// Read-only numbers for the UI (no rules there).

export function view(state) {
  const p = state.player;
  const voc = VOCATIONS[p.vocation];
  const from = B.xpForLevel(p.level);
  const to = B.xpForLevel(p.level + 1);
  const hours = state.session.timeMs / 3600000;
  const mon = state.monster ? { ...state.monster, ...pick(MONSTERS[state.monster.id], ['name', 'assetKey']) } : null;
  return {
    vocation: voc,
    maxHp: B.maxHp(voc, p.level),
    maxMana: B.maxMana(voc, p.level),
    xpLevelStart: from,
    xpNextLevel: to,
    xpProgress: (p.xp - from) / (to - from),
    monster: mon,
    hunt: state.huntId ? huntById(state.huntId) : null,
    hunts: HUNTS.map((h) => ({ id: h.id, name: h.name, minLevel: h.minLevel, unlocked: isUnlocked(state, h), current: h.id === state.huntId })),
    skills: Object.entries(p.skills).map(([id, sk]) => {
      const need = B.skillTriesFor(voc, id, sk.value);
      return { id, value: sk.value, progress: sk.tries / need, tries: sk.tries, need };
    }),
    session: {
      ...state.session,
      xpPerHour: hours > 0 ? state.session.xp / hours : 0,
      killsPerHour: hours > 0 ? state.session.kills / hours : 0,
    },
    deadSeconds: state.phase === 'dead' ? Math.ceil(state.timerMs / 1000) : 0,
    status: statusText(state),
  };
}

function statusText(state) {
  switch (state.phase) {
    case 'city': return 'Na cidade. Escolha uma hunt.';
    case 'dead': return `Você morreu. Voltando à hunt em ${Math.ceil(state.timerMs / 1000)} s.`;
    case 'resting': return 'Descansando para recuperar HP e mana.';
    case 'respawn': return 'Procurando o próximo monstro...';
    default: return `Caçando em ${huntById(state.huntId)?.name ?? ''}.`;
  }
}

function pick(o, keys) {
  return Object.fromEntries(keys.map((k) => [k, o[k]]));
}
