// K2: the cooldown bar with the client's look (modules/game_cooldown) and the
// side action bars (gameinterface.otui), both only views of the engine's state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importOtui, parseOtui, spellGroupClips } from '../tools/import-otui.mjs';
import { buildSkin, LAYOUT, OUT } from '../tools/build-otc-skin.mjs';
import { COOLDOWN_GROUPS, cooldownGroups, spellsCooling } from '../src/ui/cooldown-bar.js';
import { SPELLS } from '../src/data/spells.js';
import { ACTIONBAR_MODES, DEFAULT_PREFS } from '../src/data/prefs.js';
import { ACTION_BAR_WIDTH, ACTION_BAR_SLOTS, FRAME_ORDER, BAR_WIDTH } from '../src/data/layout.js';
import { createCharacter, selectHunt, step } from '../src/engine/engine.js';
import { execute } from '../src/engine/commands.js';
import { startCooldowns, groupCooldowns } from '../src/engine/spells.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const FIXTURE = join(root, 'tests/fixtures/otui');
const COOLDOWN_OTUI = join(FIXTURE, 'modules/game_cooldown/cooldown.otui');
const clipInOtui = (text, name) => {
  const m = new RegExp(`id: groupIcon${name}\\s*\\n\\s*image-clip: ([\\d ]+)`).exec(text);
  return m[1].trim().split(' ').map(Number);
};

test('K2 test 1: the importer reads the group clips by name; Attack and Healing as in the .otui', () => {
  const text = readFileSync(COOLDOWN_OTUI, 'utf8').replace(/\r\n/g, '\n'); // a Windows checkout has CRLF
  const doc = importOtui(FIXTURE);
  assert.deepEqual(doc.spellGroups.Attack, clipInOtui(text, 'Attack'));
  assert.deepEqual(doc.spellGroups.Healing, clipInOtui(text, 'Healing'));
  assert.deepEqual(doc.spellGroups.Attack, [0, 0, 20, 20]);
  assert.deepEqual(doc.spellGroups.Healing, [20, 0, 20, 20]);
  // by name, not by place: Healing written before Attack keeps each clip
  const healing = text.slice(text.indexOf('    SpellGroupIcon\n      id: groupIconHealing'), text.indexOf('    SpellGroupIcon\n      id: groupIconSupport'));
  const swapped = text.replace(healing, '').replace('    SpellGroupIcon\n      id: groupIconAttack', `${healing}    SpellGroupIcon\n      id: groupIconAttack`);
  assert.notEqual(swapped, text);
  const win = parseOtui(swapped).find((n) => n.id === 'cooldownWindow');
  const clean = (n) => ({ id: n.id, props: n.props, children: n.children.map(clean) });
  const clips = spellGroupClips({ cooldownWindow: clean(win) });
  assert.deepEqual(clips.Attack, [0, 0, 20, 20]);
  assert.deepEqual(clips.Healing, [20, 0, 20, 20]);
  // the committed file holds the same clips
  assert.deepEqual(JSON.parse(readFileSync(LAYOUT, 'utf8')).spellGroups, doc.spellGroups);
});

test('K2 test 2: the cooldown bar shows exactly the groups that have a spell in src/data/spells.js', () => {
  const used = new Set(Object.values(SPELLS).flatMap((sp) => [sp.group, sp.secondary].filter(Boolean)));
  assert.deepEqual(new Set(COOLDOWN_GROUPS), used);
  assert.deepEqual(cooldownGroups().map((g) => g.group), COOLDOWN_GROUPS);
  // today: attack, healing + four secondary groups; none of the client-only ones
  assert.deepEqual(COOLDOWN_GROUPS, ['attack', 'healing', 'special', 'focus', 'ultimatestrikes', 'greatbeams']);
  for (const g of ['support', 'crippling', 'virtue', 'burstsofnature']) assert.ok(!COOLDOWN_GROUPS.includes(g), g);
  // the skin has an icon position for each shown group, and for no other
  const css = readFileSync(OUT, 'utf8');
  const xs = [...css.matchAll(/--cdg-x-(\w+):/g)].map((m) => m[1]);
  assert.deepEqual(xs, COOLDOWN_GROUPS);
  assert.match(css, /--cdg-x-healing: -22px;/); // clip 20 of the 20x20 sheet drawn at 22x22
  assert.match(css, /--cd-w: 220px;/);
  assert.match(css, /--cd-h: 28px;/);
  assert.match(css, /--cdg-size: 22px;/);
  assert.match(css, /--cd-spell: 20px;/);
});

test('K2 test 3: after an attack spell the attack group is in cooldown, and free at the end', () => {
  const s = createCharacter({ name: 'Teste', vocation: 'sorcerer', level: 60, seed: 3 });
  const id = Object.keys(SPELLS).find((k) => SPELLS[k].group === 'attack' && !SPELLS[k].secondary && SPELLS[k].cooldownMs > 0);
  const spell = { ...SPELLS[id], id };
  startCooldowns(s, spell);
  const attack = () => cooldownGroups(groupCooldowns(s)).find((g) => g.group === 'attack');
  assert.ok(attack().leftMs > 0);
  assert.equal(attack().totalMs, spell.groupMs);
  assert.ok(spellsCooling(s).some((c) => c.id === spell.id), 'its own icon right of the groups');
  assert.ok(cooldownGroups(groupCooldowns(s)).filter((g) => g.group !== 'attack').every((g) => g.leftMs === 0));
  s.timeMs += Math.max(spell.groupMs, spell.cooldownMs);
  assert.equal(attack().leftMs, 0);
  assert.equal(spellsCooling(s).length, 0);
});

const char = () => createCharacter({ name: 'Teste', vocation: 'sorcerer', seed: 7, level: 40, characterId: 'c1', accountId: 'a1' });
const setPref = (s, key, value) => execute({ state: s, account: { id: 'a1', accountType: 0 }, env: {} }, { id: 1, type: 'setPreference', accountId: 'a1', args: { key, value } });

test('K2 test 4: the side bars on or off, the hotbar and the character play the same (N ticks per option)', () => {
  const runs = Object.keys(ACTIONBAR_MODES).map((mode) => {
    const r = setPref(char(), 'actionbar', mode);
    assert.equal(r.result.ok, true, mode);
    assert.equal(r.state.prefs.actionbar, mode);
    let s = selectHunt(r.state, 'rats');
    for (let i = 0; i < 600; i++) s = step(s, 250);
    const { prefs, ...rest } = s;
    return rest;
  });
  assert.ok(Object.keys(runs[0].spells.cd).length > 0, 'the hotbar used spells by itself');
  for (const r of runs.slice(1)) {
    assert.deepEqual(r.hotbar, runs[0].hotbar);
    assert.deepEqual(r, runs[0]);
  }
});

test('K2 test 5: setPreference refuses an action bar mode that does not exist', () => {
  assert.equal(DEFAULT_PREFS.actionbar, 'baixo');
  assert.deepEqual(Object.keys(ACTIONBAR_MODES), ['baixo', 'lados', 'ambos']);
  for (const bad of ['cima', '', null, 3, 'Lados']) {
    const r = setPref(char(), 'actionbar', bad);
    assert.equal(r.result.ok, false, String(bad));
  }
  assert.equal(setPref(char(), 'zoom', '9').result.ok, false, 'zoom still checked');
});

test('K2 test 6: no layout number in the CSS; the side bars follow the client order and measures', () => {
  const doc = JSON.parse(readFileSync(LAYOUT, 'utf8'));
  assert.equal(readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'), buildSkin(doc), 'otc-skin.css is what the generator writes');
  for (const id of ['gameLeftActionPanel', 'gameRightActionPanel']) assert.equal(doc.widgets[id].props.width, ACTION_BAR_WIDTH);
  assert.deepEqual(doc.widgets.SideActionButton.props.size, [34, 34]);
  assert.deepEqual(FRAME_ORDER, ['sidebar', 'actionbar', 'map']);
  assert.ok(ACTION_BAR_WIDTH < BAR_WIDTH);
  assert.deepEqual([...Array(12).keys()], [...Array(12).keys()].filter((i) => Object.values(ACTION_BAR_SLOTS).some(([a, b]) => i >= a && i < b)));
  const css = readFileSync(join(root, 'src/ui/game.css'), 'utf8');
  const k2 = css.slice(css.indexOf('/* K2: the cooldown bar of the client'));
  assert.ok(k2.length > 100, 'K2 block');
  const rules = k2.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.deepEqual((rules.match(/\b\d+(\.\d+)?(px|em|rem|%)/g) ?? []).filter((n) => n !== '100%'), []);
  for (const v of ['--cd-w', '--cd-h', '--cdg-size', '--cdg-gap', '--cdg-first', '--cdg-off', '--cd-spell', '--action-w', '--action-slot', '--action-pad', '--action-margin-bottom', '--action-line-l', '--action-line-r', '--action-img']) assert.ok(rules.includes(`var(${v})`), v);
  // the phone keeps the bottom bar: every side-bar rule is under #app.frame
  for (const sel of rules.match(/[^{}]+(?=\{)/g).map((x) => x.trim()).filter((x) => x && x !== '}')) assert.match(sel, /^#app\.frame/, sel);
  // game.js puts the action bars inside the scene, beside the map, from FRAME_ORDER
  const js = readFileSync(join(root, 'src/ui/game.js'), 'utf8');
  assert.match(js, /FRAME_ORDER\.slice\(FRAME_ORDER\.indexOf\('sidebar'\) \+ 1\)/);
  assert.match(js, /el\('section', \{ class: 'scene' \}, topbar, row\)/);
});

test('K2 test 7: the group sheet and the slot picture are client copies, never in the repo', () => {
  const walk = (d) => readdirSync(d).flatMap((f) => {
    const p = join(d, f);
    if (['.git', 'node_modules', 'local-sprites'].includes(f) || p.endsWith(join('tests', 'out'))) return [];
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
  for (const f of walk(root)) assert.ok(!/(spellgroup-icons[^/\\]*\.png|actionbarslot[^/\\]*\.png|slot-actionbar\.png)$/.test(f), `client file in repo: ${f}`);
  assert.match(readFileSync(OUT, 'utf8'), /--cdg-img: none;/);
});
