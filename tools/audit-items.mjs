// Compares every equipment item of the game (src/data/items.js + weapons.js)
// with Tibia global (M22.3): TibiaWiki for weapons, shields and spellbooks
// (docs/ref/tibiawiki_weapons_2026-12-09.json, post 15.25 values), Canary
// items.xml for the rest (docs/ref/canary_items_equipment.json, made by
// tools/extract-canary-items.mjs). The wiki wins where both have a value.
// tests/items-audit.test.js runs the same comparison.
//
// Usage: node tools/audit-items.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { ITEMS } from '../src/data/items.js';
import { WEAPONS, AMMO } from '../src/data/weapons.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const WIKI_FILE = join(root, 'docs/ref/tibiawiki_weapons_2026-12-09.json');
export const CANARY_FILE = join(root, 'docs/ref/canary_items_equipment.json');

// Differences accepted on purpose: `${id}.${field}` -> reason.
export const ALLOWED = {
  // Q1: the game has no character without vocation, so the plain quiver is only for paladins
  'quiver.vocações': 'o jogo não tem personagem sem vocação (Q1)',
  // Q1: Canary items.xml absorbpercentfire / absorbpercentice = 2 (the wiki file has no protection field for quivers)
  'candy_coated_quiver.proteção': 'Canary items.xml 45644 absorbpercentfire 2 (Q1)',
  'naga_quiver.proteção': 'Canary items.xml 39160 absorbpercentice 2 (Q1)',
};

// Weapons follow the class rule of the game (user, 2026-12-09): knights melee,
// paladins distance, sorcerers wands, druids rods. Their own vocation in Tibia
// is not compared.
export const CLASS_RULE = 'vocações de armas seguem a regra de classe do jogo (usuário, 2026-12-09)';

const num = (v) => (v === undefined || v === null || v === '' ? null : Number(String(v).replace(/[^0-9.+-]/g, '')));

// "| key = value" lines of an Infobox Object page
function infobox(text) {
  const d = {};
  for (const line of String(text ?? '').split('\n')) {
    const m = line.match(/^\|\s*(\w+)\s*=\s*(.*)$/);
    if (m && m[2].trim() && !m[2].trim().startsWith('|')) d[m[1]] = m[2].trim();
  }
  return d;
}

const VOC = { knights: ['knight'], paladins: ['paladin'], sorcerers: ['sorcerer'], druids: ['druid'], 'sorcerers and druids': ['druid', 'sorcerer'], 'knights and paladins': ['knight', 'paladin'] };
const vocsWiki = (v) => (!v || /^none$/i.test(v) ? null : (VOC[v.toLowerCase()] ?? v.toLowerCase().split(/,| and /).map((x) => x.trim().replace(/s$/, '')).filter(Boolean)).sort().join(','));
// The game has no Monk yet: left out, unless the item is only for monks
const vocsXml = (v) => {
  if (!v) return null;
  const all = [...new Set(v.split(',').filter((x) => x.includes(';true')).map((x) => x.split(';')[0].trim().toLowerCase()))];
  const game = all.filter((x) => x !== 'monk');
  return (game.length ? game : all).sort().join(',') || null;
};
const vocsGame = (v) => (v ? [...v].sort().join(',') : null);
const SKILL_KEYS = { skillsword: 'sword', skillaxe: 'axe', skillclub: 'club', skillfist: 'fist', skilldist: 'distance', skillshield: 'shielding', magiclevelpoints: 'magic' };
const PROT_KEYS = { absorbpercentphysical: 'physical', absorbpercentfire: 'fire', absorbpercentpoison: 'earth', absorbpercentearth: 'earth', absorbpercentenergy: 'energy', absorbpercentice: 'ice', absorbpercentholy: 'holy', absorbpercentdeath: 'death' };
const pick = (a, keys) => { const o = {}; for (const [k, n] of Object.entries(keys)) if (a?.[k]) o[n] = (o[n] ?? 0) + Number(a[k]); return o; };
const objText = (o) => { const e = Object.entries(o ?? {}).filter(([, n]) => n).sort(); return e.length ? e.map(([k, n]) => `${k} ${n}`).join(', ') : null; };
const wikiML = (w) => num(String(w.attrib ?? '').match(/magic level \+?(\d+)/i)?.[1]);

// Elemental part of a weapon: wiki "fire_attack = 11" or items.xml elementfire="11"
const ELEMENTS = ['fire', 'ice', 'earth', 'energy', 'death', 'holy'];
function elementOf(w, a) {
  for (const e of ELEMENTS) {
    const v = num(w?.[`${e}_attack`]) ?? num(a?.[`element${e}`]);
    if (v) return [e, v];
  }
  return null;
}

export function loadRefs() {
  const wiki = JSON.parse(readFileSync(WIKI_FILE, 'utf8')).pages;
  const canary = JSON.parse(readFileSync(CANARY_FILE, 'utf8')).items;
  return { wiki, canary };
}

// What Tibia says about one item: { level, vocations, armor, defense, skills, protection, weapon fields }
export function tibiaOf(name, refs) {
  const w = refs.wiki[name] ? infobox(refs.wiki[name]) : null;
  const c = refs.canary[name.toLowerCase()];
  if (!w && !c) return null;
  const a = c?.attributes ?? {}, eq = c?.equipped?.attributes ?? {};
  const both = { ...a, ...eq };
  const skills = pick(both, SKILL_KEYS);
  if (w && wikiML(w) !== null) skills.magic = wikiML(w);
  const range = w?.damagerange?.match(/(\d+)\s*-\s*(\d+)/);
  return {
    source: w ? 'wiki' : 'canary',
    tibiaId: num(w?.itemid) ?? c?.id ?? null,
    level: num(w?.levelrequired) ?? num(a['script.level']) ?? 0,
    vocations: w ? vocsWiki(w.vocrequired) : vocsXml(a['script.vocation']),
    armor: num(w?.armor) ?? num(both.armor) ?? 0,
    defense: num(w?.defense) ?? num(a.defense) ?? 0,
    attack: num(w?.attack) ?? num(a.attack) ?? 0,
    extraDefense: num(w?.defensemod) ?? num(a.extradef) ?? 0,
    twoHanded: w?.hands ? w.hands === 'Two' : a.slotType === 'two-handed',
    range: num(w?.range) ?? num(a.range),
    hitBonus: num(w?.hit_mod) ?? num(a.hitchance) ?? 0,
    min: range ? Number(range[1]) : num(a['script.fromDamage']),
    max: range ? Number(range[2]) : num(a['script.toDamage']),
    mana: num(w?.manacost) ?? num(a['script.mana']),
    element: (w?.damagetype ?? a['script.wandType'] ?? elementOf(w, a)?.[0] ?? '').toLowerCase() || null,
    elementAttack: elementOf(w, a)?.[1] ?? 0,
    skills, protection: pick(both, PROT_KEYS),
  };
}

export function fieldsOf(it, t) {
  const wp = WEAPONS[it.id];
  const f = [
    ['level', it.level ?? 0, t.level],
    ['armadura', it.slot === 'shield' || it.slot === 'weapon' ? 0 : it.armor ?? 0, t.armor],
    ['skills', objText(it.skills), objText(t.skills)],
    ['proteção', objText(it.protection), objText(t.protection)],
    ['duas mãos', Boolean(it.twoHanded), t.twoHanded],
  ];
  if (it.slot === 'shield') f.push(['defesa', it.defense ?? 0, t.defense]);
  if (it.slot !== 'weapon') f.push(['vocações', vocsGame(it.vocations), t.vocations]);
  if (wp?.type === 'melee') f.push(['ataque', wp.attack, t.attack], ['defesa', wp.defense ?? 0, t.defense], ['defesa extra', wp.extraDefense ?? 0, t.extraDefense],
    ['elemento', wp.elementAttack ? wp.element : null, t.elementAttack ? t.element : null], ['ataque elemental', wp.elementAttack ?? 0, t.elementAttack]);
  if (wp?.type === 'distance') f.push(['ataque', wp.attack, t.attack], ['alcance', wp.range, t.range], ['acerto', wp.hitBonus ?? 0, t.hitBonus]);
  if (wp?.type === 'wand') f.push(['dano mín', wp.min, t.min], ['dano máx', wp.max, t.max], ['mana', wp.mana, t.mana], ['alcance', wp.range, t.range], ['elemento', wp.element, t.element]);
  return f;
}

// Every difference: [{ id, name, field, game, tibia }]; an item with no match counts too.
export function auditItems(refs = loadRefs()) {
  const out = [];
  // the Bounty Talisman (C7, 15.20) is newer than these item dumps: its numbers come from docs/ref/tibia/fontes/wiki_txt/Bounty_Talisman.txt
  for (const it of Object.values(ITEMS).filter((i) => i.kind === 'equipment' && i.slot !== 'extra')) {
    const t = tibiaOf(it.name, refs);
    if (!t) { out.push({ id: it.id, name: it.name, field: 'nome', game: it.name, tibia: '(não existe no wiki nem no items.xml)' }); continue; }
    for (const [field, game, tibia] of fieldsOf(it, t)) {
      if (String(game ?? null) !== String(tibia ?? null)) out.push({ id: it.id, name: it.name, field, game, tibia });
    }
  }
  for (const [id, a] of Object.entries(AMMO)) {
    const t = tibiaOf(a.name, refs);
    if (!t || t.attack !== a.attack) out.push({ id, name: a.name, field: 'ataque', game: a.attack, tibia: t?.attack ?? null });
  }
  return out;
}

export const unexplained = (diffs) => diffs.filter((d) => !ALLOWED[`${d.id}.${d.field}`]);

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const diffs = auditItems();
  if (!diffs.length) console.log('Nenhuma diferença: todo equipamento bate com o TibiaWiki / items.xml.');
  else console.table(diffs.map((d) => ({ ...d, aceito: ALLOWED[`${d.id}.${d.field}`] ?? '' })));
  console.log(`(${CLASS_RULE})`);
  process.exitCode = unexplained(diffs).length ? 1 : 0;
}
