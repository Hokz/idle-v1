// H1: reads the .otui styles of OTClient (opentibiabr/otclient, MIT) and writes
// the measures of the widgets the game copies to docs/ref/otui_layout.json, so
// the skin (tools/build-otc-skin.mjs -> src/ui/otc-skin.css) never has a layout
// number typed by hand. Only the props below are kept; anchors, Lua hooks and
// text are dropped.
// Usage: node tools/import-otui.mjs <otclient checkout> [--out docs/ref/otui_layout.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

// file -> style names / ids to keep ('*' = every top-level style of the file)
export const SELECTION = {
  'data/styles/30-miniwindow.otui': ['MiniWindow', 'MiniWindowContents'],
  'data/styles/10-buttons.otui': ['Button'],
  'data/styles/10-scrollbars.otui': '*',
  // H4: the public checkbox, radio and progress bar measures
  'data/styles/10-checkboxes.otui': ['CheckBox'],
  'data/styles/10-progressbars.otui': ['ProgressBar'],
  'data/styles/20-tabbars.otui': '*',
  'data/styles/30-statsbar.otui': '*',
  'modules/game_interface/gameinterface.otui': ['GameSidePanel', 'GameBottomPanel', 'GameMapPanel', 'gameLeftActionPanel', 'gameRightActionPanel'],
  'modules/client_topmenu/topmenu.otui': ['topMenu'],
  // H3: the titled panel and the table rows the new windows use, and the Blessings module
  'data/styles/40-outfitwindow.otui': ['MiniPanel'],
  'data/styles/20-tables.otui': ['TableRow'],
  'modules/game_blessing/style.otui': '*',
  // K1: the health/mana panel (PhantomMiniWindow mainhealthmanapanel)
  'modules/game_healthinfo/healthinfo.otui': ['mainhealthmanapanel'],
  // K2: the cooldown bar of the spell groups and the slot of the side action bars
  'modules/game_cooldown/cooldown.otui': ['SpellGroupIcon', 'SpellIcon', 'SpellProgressRect', 'cooldownWindow'],
  'modules/game_actionbar/otui/sideactionbar.otui': ['SideActionButton'],
};

// K2: the groups of the cooldown bar, by the name in the client (groupIcon<Name>
// of cooldown.otui), each with its clip in spellgroup-icons-20x20. Read by name,
// never by the place of the widget in the file.
export function spellGroupClips(widgets) {
  const win = widgets.cooldownWindow;
  const out = {};
  const walk = (n) => {
    const m = /^groupIcon(\w+)$/.exec(n.id ?? '');
    if (m && n.props?.['image-clip']) out[m[1]] = n.props['image-clip'];
    for (const c of n.children ?? []) walk(c);
  };
  if (win) walk(win);
  return out;
}

// H3: modules that come as HTML + CSS; the measures of their <style> block are kept
export const HTML_SELECTION = ['modules/game_blessing/blessing.html'];

const KEEP = /^(width|height|size|image-(source|border(-\w+)?|clip|repeated|size)|background(-color)?|color|opacity|margin(-\w+)?|padding(-\w+)?|spacing|font|text-offset|minimum|minimizedHeight|border-(width|color)(-\w+)?|type|fit-children|(odd|even)-background-color)$/;

const value = (v) => {
  v = v.trim();
  if (v === 'true' || v === 'false') return v === 'true';
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (/^-?\d+( -?\d+)+$/.test(v)) return v.split(' ').map(Number);
  return v;
};

// The .otui is indented by two spaces: `Name < Base` (style), `Name` (widget),
// `key: value`, `$state:` blocks and `layout:` blocks. Returns the top-level nodes.
export function parseOtui(text) {
  const top = [];
  const stack = [{ indent: -1, node: { children: top }, kind: 'widget' }];
  let skipBelow = null; // indentation of a Lua block (`@onClick: |`) being skipped
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || /^\s*\/\//.test(raw)) continue;
    const indent = raw.match(/^ */)[0].length;
    if (skipBelow !== null) { if (indent > skipBelow) continue; skipBelow = null; }
    const line = raw.trim();
    while (stack.at(-1).indent >= indent) stack.pop();
    const parent = stack.at(-1);
    const kv = line.match(/^([^:\s][^:]*?):\s*(.*)$/);
    if (!kv) {
      // a child widget: `Type`, `Type < Base`
      const [type, base] = line.split('<').map((s) => s.trim());
      const node = { type, ...(base ? { extends: base } : {}), props: {}, states: {}, children: [] };
      (parent.kind === 'widget' ? parent.node.children : []).push(node);
      stack.push({ indent, node, kind: 'widget' });
      continue;
    }
    let [, key, val] = kv;
    if (key.startsWith('@') || key.startsWith('!') || val === '|') { if (val === '|' || val === '') skipBelow = indent; continue; }
    if (key.startsWith('$')) { // state block
      const props = {};
      if (parent.kind === 'widget') parent.node.states[key.slice(1).trim()] = props;
      stack.push({ indent, node: { props }, kind: 'block' });
      continue;
    }
    if (val === '') { // nested block such as layout:
      const props = {};
      if (key === 'layout') parent.node.props.layout = props;
      stack.push({ indent, node: { props }, kind: 'block' });
      continue;
    }
    key = key.replace(/^&/, '');
    if (key === 'id' && parent.kind === 'widget') { parent.node.id = val.trim(); continue; }
    if (KEEP.test(key)) parent.node.props[key] = value(val);
  }
  return top;
}

// The <style> block of an OTClient .html module: { selector: { prop: value } }.
// "615px" -> 615; other values (100%, colours, var()) stay text; --image-* props are dropped.
export function parseHtmlStyle(text) {
  const css = (text.match(/<style>([\s\S]*?)<\/style>/) ?? [, ''])[1].replace(/\/\*[\s\S]*?\*\//g, '');
  const out = {};
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const props = {};
    for (const decl of body.split(';')) {
      const [k, ...v] = decl.split(':');
      if (!k.trim() || k.trim().startsWith('--')) continue;
      const val = v.join(':').trim();
      props[k.trim()] = /^-?\d+(\.\d+)?px$/.test(val) ? parseFloat(val) : val;
    }
    out[sel.trim().replace(/\s+/g, ' ')] = props;
  }
  return out;
}

const clean = (n) => {
  const out = { type: n.type };
  if (n.extends) out.extends = n.extends;
  if (n.id) out.id = n.id;
  if (Object.keys(n.props).length) out.props = n.props;
  if (Object.keys(n.states).length) out.states = n.states;
  const kids = n.children.map(clean).filter((c) => c.id || c.props || c.children);
  if (kids.length) out.children = kids;
  return out;
};

const findId = (nodes, id) => {
  for (const n of nodes) {
    if (n.id === id) return n;
    const f = findId(n.children, id);
    if (f) return f;
  }
  return null;
};

export function importOtui(dir, { commit = null, collected = null } = {}) {
  const widgets = {};
  for (const [file, names] of Object.entries(SELECTION)) {
    const nodes = parseOtui(readFileSync(join(dir, file), 'utf8'));
    const pick = names === '*' ? nodes.filter((n) => n.extends).map((n) => n.type) : names;
    for (const name of pick) {
      // a later definition of the same style replaces the earlier one, as in the client
      const node = names === '*' ? nodes.filter((n) => n.type === name && n.extends).at(-1)
        : nodes.find((n) => n.type === name && n.extends) ?? findId(nodes, name);
      if (!node) throw new Error(`${file}: widget ${name} not found`);
      widgets[name] = { file, ...clean(node) };
    }
  }
  const html = Object.fromEntries(HTML_SELECTION.map((file) => [file, parseHtmlStyle(readFileSync(join(dir, file), 'utf8'))]));
  return {
    source: 'OTClient (github.com/opentibiabr/otclient, MIT) .otui styles and .html modules; tools/import-otui.mjs',
    commit,
    collected,
    comment: 'Medidas da interface do cliente. Lido por tools/build-otc-skin.mjs (src/ui/otc-skin.css). Não editar à mão: rode o importador.',
    widgets,
    html,
    spellGroups: spellGroupClips(widgets),
  };
}

// K1: the condition table of the client (ConditionIcons in modules/gamelib/player.lua)
export const CONDITIONS_LUA = 'modules/gamelib/player.lua';
// game condition (src/data/conditions.js) -> the PlayerStates entry of its row in
// ConditionIcons; the clip, texts and flags are read from the row, never typed here.
export const GAME_CONDITION_STATE = {
  poisoned: 'Poison', burning: 'Burn', electrified: 'Energy', bleeding: 'Bleeding', rooted: 'Rooted', feared: 'Feared',
  powerless: 'Powerless', freezing: 'Freezing', dazzled: 'Dazzled', cursed: 'Cursed', drunk: 'Drunk', paralysed: 'Paralyze',
};
const FIELDS = ['state', 'clip', 'name', 'id', 'visibleHud', 'visibleBar', 'tooltipBar', 'tooltip', 'hidden'];

// A Lua table constructor (the subset player.lua uses: strings, numbers, booleans,
// dotted names, tr(...) calls, nested tables, [n] = and key = fields).
export function parseLuaTable(text, at = 0) {
  let i = at;
  const ws = () => { for (;;) { while (/\s/.test(text[i] ?? '')) i++; if (text.startsWith('--', i)) { while (i < text.length && text[i] !== '\n') i++; } else return; } };
  const expr = () => {
    ws();
    const ch = text[i];
    if (ch === '{') return table();
    if (ch === '"' || ch === "'") {
      let out = '';
      for (i++; text[i] !== ch; i++) {
        if (text[i] === '\\') { i++; out += { n: '\n', t: '\t' }[text[i]] ?? text[i]; } else out += text[i];
      }
      i++;
      return out;
    }
    const m = /^-?\d+(\.\d+)?|^[A-Za-z_][\w.]*/.exec(text.slice(i));
    if (!m) throw new Error(`lua: unexpected ${JSON.stringify(text.slice(i, i + 20))}`);
    i += m[0].length;
    if (/^-?\d/.test(m[0])) return Number(m[0]);
    if (m[0] === 'true' || m[0] === 'false') return m[0] === 'true';
    ws();
    if (text[i] === '(') { i++; const v = expr(); ws(); i++; return v; } // tr('x') -> 'x'
    return { ref: m[0] };
  };
  const table = () => {
    i++; // {
    const out = {};
    let n = 1;
    for (;;) {
      ws();
      if (text[i] === '}') { i++; return out; }
      let key;
      const k = /^\[\s*(\d+)\s*\]\s*=|^([A-Za-z_]\w*)\s*=(?!=)/.exec(text.slice(i));
      if (k) { key = k[1] ?? k[2]; i += k[0].length; } else key = String(n++);
      out[key] = expr();
      ws();
      if (text[i] === ',' || text[i] === ';') i++;
    }
  };
  ws();
  return { value: table(), end: i };
}

// The ConditionIcons rows of player.lua, keyed by their id, plus PlayerStates bits.
export function parseConditionIcons(lua) {
  const states = parseLuaTable(lua, lua.indexOf('{', lua.indexOf('PlayerStates = {'))).value;
  const rows = parseLuaTable(lua, lua.indexOf('{', lua.indexOf('ConditionIcons = {'))).value;
  const out = {};
  for (const [n, row] of Object.entries(rows)) {
    const r = { row: Number(n) };
    for (const f of FIELDS) if (row[f] !== undefined) r[f] = f === 'state' ? row[f].ref.replace(/^PlayerStates\./, '') : row[f];
    if (r.state) r.stateBit = states[r.state];
    out[r.id] = r;
  }
  return out;
}

// docs/ref/otui_conditions.json: every row of the client, and which one each game
// condition uses (gameTypes: the keys of src/data/conditions.js).
export function importConditions(lua, gameTypes, { commit = null, collected = null } = {}) {
  const conditions = parseConditionIcons(lua);
  const byState = Object.fromEntries(Object.values(conditions).filter((c) => c.state).map((c) => [c.state, c.id]));
  const game = {};
  for (const t of gameTypes) {
    const id = byState[GAME_CONDITION_STATE[t]];
    if (!id) throw new Error(`${CONDITIONS_LUA}: no ConditionIcons row for the game condition ${t}`);
    game[t] = id;
  }
  const used = new Set(Object.values(game));
  return {
    source: `OTClient (github.com/opentibiabr/otclient, MIT) ${CONDITIONS_LUA} ConditionIcons; tools/import-otui.mjs`,
    commit,
    collected,
    comment: 'Ícones de condição do cliente: clip = posição (1..41) na tira data/images/game/states/player-state-flags.png (9x9), recorte (clip - 1) x 9, 0, 9, 9. game = condição do jogo -> linha. ignored = linhas sem condição no jogo (não viram condição por causa do ícone). Não editar à mão: rode o importador.',
    game,
    ignored: Object.keys(conditions).filter((id) => !used.has(id)),
    conditions,
  };
}

// src/data/condition-hud.js: the rows the game uses, for the browser (no JSON import there)
export function conditionHudModule(doc) {
  const rows = Object.fromEntries(Object.entries(doc.game).map(([t, id]) => {
    const { clip, visibleHud, visibleBar, tooltipBar, tooltip } = doc.conditions[id];
    return [t, { clip, visibleHud, visibleBar, tooltipBar, tooltip }];
  }));
  return `// Generated by tools/import-otui.mjs (K1) from docs/ref/otui_conditions.json
// (OTClient ${String(doc.commit).slice(0, 7)}, ${CONDITIONS_LUA}). Do not edit by hand.
// Each game condition: clip in player-state-flags.png (1-based, 9x9), whether the
// client shows it over the creature (visibleHud) and in the status bar (visibleBar),
// and the client's texts (English; the Portuguese ones are in condition-texts.js).
export const CONDITION_HUD = ${JSON.stringify(rows, null, 1)};
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith('--'));
  if (!dir) { console.error('usage: node tools/import-otui.mjs <otclient checkout> [--out file]'); process.exit(1); }
  const i = args.indexOf('--out');
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const out = i >= 0 ? args[i + 1] : join(root, 'docs/ref/otui_layout.json');
  const commit = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  const doc = importOtui(dir, { commit, collected: new Date().toISOString().slice(0, 10) });
  writeFileSync(out, `${JSON.stringify(doc, null, 1)}\n`);
  console.log(`${Object.keys(doc.widgets).length} widgets -> ${out} (otclient ${commit.slice(0, 7)})`);
  // K1: the condition table, and the module the game reads
  const { CONDITION_TYPES } = await import('../src/data/conditions.js');
  const conds = importConditions(readFileSync(join(dir, CONDITIONS_LUA), 'utf8'), CONDITION_TYPES, { commit, collected: doc.collected });
  writeFileSync(join(root, 'docs/ref/otui_conditions.json'), `${JSON.stringify(conds, null, 1)}\n`);
  writeFileSync(join(root, 'src/data/condition-hud.js'), conditionHudModule(conds));
  console.log(`${Object.keys(conds.conditions).length} condições do cliente, ${Object.keys(conds.game).length} do jogo -> docs/ref/otui_conditions.json`);
}
