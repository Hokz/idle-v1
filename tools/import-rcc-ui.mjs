// H4: reads the interface art of the CipSoft/RubinOT client (a Qt resource
// file, bin/graphics_resources.rcc) on the player's own PC and writes, under
// local-sprites/ui/ (gitignored, never committed):
//   files/<original path>   every resource, byte for byte, paths and names kept
//   catalog.json, catalog.csv   the UI asset catalog (id, name, category,
//                               component, dimensions, state, SHA-256, licence, integration)
//   gallery.html            searchable gallery of every picture (name, category, component)
//   skin.css                the local skin: the CSS variables of src/ui/otc-skin.css
//                           pointed at the client's pictures (src/data/hud-skin.js)
//   PROVENIENCIA.md         source, hashes, licence and the lists of the delivery
// Nothing is resized, recompressed or renamed. Zero dependencies.
// Usage: node tools/import-rcc-ui.mjs <graphics_resources.rcc> [--out local-sprites/ui] [--no-files]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { HUD_SKIN, filesUsed } from '../src/data/hud-skin.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_OUT = 'local-sprites/ui';
const SOURCE_NAME = 'graphics_resources.rcc';
export const LICENSE = 'CipSoft GmbH / RubinOT: arte proprietária, referência privada; só na versão local do PC, nunca distribuída';

// --- the .rcc (Qt "qres" resource bundle, format 1-3, zlib) ----------------------

export function parseRcc(buf) {
  if (buf.toString('latin1', 0, 4) !== 'qres') throw new Error('not a Qt .rcc (no qres header)');
  const version = buf.readUInt32BE(4);
  const tree = buf.readUInt32BE(8);
  const data = buf.readUInt32BE(12);
  const names = buf.readUInt32BE(16);
  const entry = version === 1 ? 14 : 22; // v2+ adds a 64-bit last-modified
  const name = (off) => {
    const n = buf.readUInt16BE(names + off);
    const be = buf.subarray(names + off + 6, names + off + 6 + n * 2); // UTF-16 big-endian
    return Buffer.from(be).swap16().toString('utf16le');
  };
  const files = [];
  const walk = (i, prefix) => {
    const p = tree + i * entry;
    const noff = buf.readUInt32BE(p);
    const flags = buf.readUInt16BE(p + 4);
    const nm = i ? name(noff) : '';
    if (flags & 2) { // directory
      const count = buf.readUInt32BE(p + 6);
      const first = buf.readUInt32BE(p + 10);
      for (let c = first; c < first + count; c++) walk(c, i ? `${prefix}${nm}/` : '');
      return;
    }
    const doff = buf.readUInt32BE(p + 10);
    const size = buf.readUInt32BE(data + doff);
    let blob = buf.subarray(data + doff + 4, data + doff + 4 + size);
    if (flags & 1) blob = inflateSync(blob.subarray(4)); // qCompress: 4-byte length, then a zlib stream
    else if (flags & 4) throw new Error(`${prefix}${nm}: zstd compression is not supported`);
    files.push({ path: prefix + nm, data: Buffer.from(blob), compressed: Boolean(flags & 1) });
  };
  walk(0, '');
  return { version, files };
}

// Width and height of a PNG or JPEG, else null.
export function imageSize(buf) {
  if (buf.length > 24 && buf.toString('latin1', 1, 4) === 'PNG') return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let p = 2;
    while (p + 9 < buf.length) {
      if (buf[p] !== 0xff) { p++; continue; }
      const m = buf[p + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [buf.readUInt16BE(p + 7), buf.readUInt16BE(p + 5)];
      p += 2 + buf.readUInt16BE(p + 2);
    }
  }
  return null;
}

// --- classification (section 3 of the spec) --------------------------------------
// [regex on the path, category, subcategory, confidence]. First match wins.
// confidence: 'identified' (the name and the picture say what it is), 'probable'
// (a likely use, not proved in the client), else UNIDENTIFIED.
export const CATEGORIES = ['UI Skin', 'Window Frames', 'Backgrounds', 'Panels', 'Borders', 'Buttons', 'Tabs', 'Scrollbars', 'Inventory Slots', 'Equipment Slots', 'Containers', 'Action Bars', 'Hotbars', 'Cooldowns', 'Health Bars', 'Mana Bars', 'Experience Bars', 'Progress Bars', 'Status Icons', 'Buffs and Debuffs', 'Battle List', 'Minimap UI', 'Map Markers', 'Tooltips', 'Dialogs', 'Context Menus', 'Checkboxes', 'Sliders', 'Input Fields', 'Login Screen', 'Character Selection', 'NPC Dialogue', 'Trade Interface', 'Market Interface', 'Store Interface', 'Chat and Console', 'Fonts', 'Cursors', 'Miscellaneous UI', 'UNIDENTIFIED'];
const I = 'identified', P = 'probable';
export const RULES = [
  [/^cursors\/highlight-baseplate/, 'Map Markers', 'tile highlight under the cursor', P],
  [/^cursors\//, 'Cursors', 'mouse cursor (strips of 256x32 are 8 animation frames)', I],
  [/^fonts\//, 'Fonts', 'bitmap font (BMFont .fnt + page)', I],
  [/^animations\/button-store|^animations\/animation-purchase/, 'Store Interface', 'animation strip', I],
  [/^animations\/animation-dragonheader/, 'Login Screen', 'animated header', P],
  [/^css\//, 'Miscellaneous UI', 'stylesheet of the news panel', I],
  [/^data\//, 'Miscellaneous UI', 'data file (balancing message)', I],
  [/^shaders\//, 'Miscellaneous UI', 'GLSL shader (world map highlight)', I],
  [/^sounds\//, 'Miscellaneous UI', 'placeholder sound', I],
  [/^tutorial\//, 'Miscellaneous UI', 'tutorial data', I],
  [/^minimap\/default\//, 'Minimap UI', 'default minimap tiles (colour / waypoint cost)', I],
  [/^images\/minimap\//, 'Map Markers', 'minimap markers', I],
  [/^images\/automap-rose/, 'Minimap UI', 'compass rose', I],
  [/^images\/automap-button|^images\/automap-/, 'Minimap UI', 'minimap controls', I],
  [/^images\/icon-map-/, 'Map Markers', 'map icons', I],
  [/^images\/skin\/classic\/(button-back|button-contextmenu|button-dropdown|button-expand|button-storeimage|container-level|exit-button|max-button|min-button)/, 'Buttons', 'small buttons (12x12 / 20x20)', I],
  [/^images\/skin\/classic\/button-9grid/, 'Buttons', '9-grid button (idle / pressed)', I],
  [/^images\/skin\/classic\/button-(blue|gold|green|grey|darkgrey|verydarkgrey|textured)/, 'Buttons', 'coloured 9-grid button', I],
  [/^images\/skin\/classic\/(checkbox|radiobutton)/, 'Checkboxes', 'checkbox / radio button', I],
  [/^images\/skin\/classic\/scrollbar/, 'Scrollbars', 'scrollbar track, handle and buttons', I],
  [/^images\/skin\/classic\/slider/, 'Sliders', 'slider track and buttons', I],
  [/^images\/(skin\/classic\/)?(4pixel-up-frame|dialog-frame|widget-borderimage)/, 'Window Frames', '9-slice frame', I],
  [/^images\/skin\/classic\/(horizontal|vertical)-line/, 'Borders', 'separator line', I],
  [/^images\/skin\/classic\/progress-bar/, 'Progress Bars', 'generic progress bar (empty / full)', I],
  [/^images\/skin\/classic\/unjustified-points/, 'Progress Bars', 'unjustified points bar', I],
  [/^images\/(skin\/classic\/)?icon-battlelist/, 'Battle List', 'battle list filters and icons', I],
  [/^images\/skin\/classic\/(cipsoft-logo|client-dragon-logo|pic-premium)/, 'Login Screen', 'logos', I],
  [/^images\/skin\/classic\/(show-gui-help|warning-triangle|indicator-arrowright|icon-lenshelp)/, 'Dialogs', 'help and warning marks', I],
  [/^images\/skin\/classic\/icon-.*-widget/, 'Panels', 'icon of a side panel (widget)', I],
  [/^images\/skin\/classic\/icon-(trade|transfercoins|balance)/, 'Trade Interface', 'trade icons', I],
  [/^images\/skin\/classic\/icon-(golden|crownset)outfit/, 'Store Interface', 'outfit badges', P],
  [/^images\/skin\/classic\/icon-(healing|damage)/, 'Status Icons', 'damage / healing marks', I],
  [/^images\/skin\/classic\/icon-(left|right)-arrow/, 'Buttons', 'arrows', I],
  [/^images\/skin\/classic\/icon-/, 'Miscellaneous UI', 'small icon of the classic skin', P],
  [/^images\/skin\/classic\//, 'UI Skin', 'classic skin', P],
  [/^images\/skillwheel\//, 'Miscellaneous UI', 'Wheel of Destiny', I],
  [/^images\/tutorial\//, 'Miscellaneous UI', 'tutorial pictures', I],
  [/^images\/dailyreward\//, 'Miscellaneous UI', 'daily reward', I],
  [/^images\/imbuing\//, 'Miscellaneous UI', 'imbuing', I],
  [/^images\/social\//, 'Miscellaneous UI', 'social (friends, party finder)', I],
  [/^images\/premium\//, 'Miscellaneous UI', 'premium', I],
  [/^images\/blessings\//, 'Miscellaneous UI', 'blessings', I],
  [/^images\/news\//, 'Miscellaneous UI', 'news', I],
  [/^images\/latency\//, 'Status Icons', 'connection latency', I],
  [/^images\/dynamic\//, 'Miscellaneous UI', 'loading / error placeholders', I],
  [/^images\/passiveabilities\//, 'Miscellaneous UI', 'passive abilities', I],
  [/^images\/spells\/action-bar-cooldown/, 'Cooldowns', 'cooldown sweep strip (101 frames of 32x32)', I],
  [/^images\/spells\/spellgroup/, 'Cooldowns', 'spell group icons', I],
  [/^images\/spells\//, 'Action Bars', 'spell icons strip', I],
  [/^images\/creatures\/player-state-flags/, 'Buffs and Debuffs', 'player conditions strip (9x9)', I],
  [/^images\/creatures\/hud\/flags\/modifications/, 'Status Icons', 'forge marks over creatures', I],
  [/^images\/creatures\//, 'Status Icons', 'flags over creatures and players (skull, party, guild, speech, vip)', I],
  [/^images\/grid\//, 'Borders', 'frame sides and corners (1 / 3 px)', I],
  [/^images\/(1pixel|2pixel|3pixel)-/, 'Window Frames', '9-slice frame', I],
  [/^images\/borderimage-statusbar|^images\/statusbar-/, 'Panels', 'status bar frame', I],
  [/^images\/(background|backdrop|ditherpattern)/, 'Backgrounds', 'repeating background', I],
  [/^images\/button-sidebar/, 'Buttons', 'add / remove side bar', I],
  [/^images\/button-combat|^images\/button-(follow|stand|expert)/, 'Battle List', 'combat controls (fight mode, chase, expert)', I],
  [/^images\/button-store|^images\/button-storeicon|^images\/button-featured|^images\/button_startplaying|^images\/store-|^images\/icon-store|^images\/icon-tibiastore|^images\/icon-tibiacoin/, 'Store Interface', 'store', I],
  [/^images\/button-arrow|^images\/button-rotate|^images\/button-select|^images\/button-clear|^images\/button-copytoclipboard|^images\/button-gender/, 'Buttons', 'small buttons (20x20 / 12x12)', I],
  [/^images\/button-/, 'Buttons', 'top menu button (20x20, up / down)', I],
  [/^images\/console-tab/, 'Tabs', 'console tab (active / passive)', I],
  [/^images\/console-/, 'Chat and Console', 'console buttons', I],
  [/^images\/icon-speech|^images\/icon-mute|^images\/icon-splitchat|^images\/icon-resize-chat/, 'Chat and Console', 'console icons', I],
  [/^images\/container-browse/, 'Containers', 'container paging', I],
  [/^images\/containerslot/, 'Inventory Slots', 'container slot and its highlight borders', I],
  [/^images\/inventory-states-bar/, 'Status Icons', 'states bar of the inventory window', I],
  [/^images\/inventory-/, 'Equipment Slots', 'empty equipment slot silhouette', I],
  [/^images\/slot-actionbar/, 'Action Bars', 'action bar slot', I],
  [/^images\/icon-cooldown/, 'Cooldowns', 'cooldown marks', I],
  [/^images\/(hitpoints|manashield)/, 'Health Bars', 'health bar and symbol', I],
  [/^images\/mana-/, 'Mana Bars', 'mana bar and symbol', I],
  [/^images\/progressbar-(large|small)-(4|10|30|60|95|100)/, 'Experience Bars', 'experience bar textures (by bonus rate)', P],
  [/^images\/progressbar-/, 'Progress Bars', 'bar textures (1 px, repeated)', I],
  [/^images\/icon-cyclopedia|^images\/icon-character-|^images\/cyclopedia-/, 'Miscellaneous UI', 'cyclopedia', I],
  [/^images\/monster-|^images\/icon-bosstiary|^images\/boostedboss/, 'Miscellaneous UI', 'bestiary / bosstiary', I],
  [/^images\/prey|^images\/icon-prey/, 'Miscellaneous UI', 'prey and hunting tasks', I],
  [/^images\/tiers-strip|^images\/icon-(fusion|conversion|transfer|history|currency-)/, 'Miscellaneous UI', 'exaltation forge', I],
  [/^images\/icon-(charactertrade|trade)|^images\/icons-charactertrade/, 'Trade Interface', 'character trade', I],
  [/^images\/icon-(bankaccount|guildaccount|goldcoin)/, 'Market Interface', 'bank and market currency marks', P],
  [/^images\/icons-skills/, 'Status Icons', 'skill icons strip (9x9)', I],
  [/^images\/context-menu/, 'Context Menus', 'separator', I],
  [/^images\/rectangle-highlight/, 'Tooltips', 'highlight frame', P],
  [/^images\/banner/, 'Character Selection', 'character list banners', P],
  [/^images\/title\.jpg/, 'Login Screen', 'background picture', I],
  [/^images\/(gauge|timedisplay)/, 'Miscellaneous UI', 'time / gauge', I],
  [/^images\/icon-(arrow|downarrow|uparrow|delete|edit|pin|boxed|summary|pending|refresh|search|yes|no|add|erase|lock|unlock|exclamation|questionmark|menu|help|controls|graphics|interface|misc|options|sound|leader|invite|players|status-hidden|displayresults|widget-search|inline-warning|normal-mode|secure-mode|exiva|raid|imminentraid|achievement|twitch|youtube|viewers|streamers|supplystash|depot|inbox|loot-container|equipmentdetails|playerdetails|skillwheel|star|daily|dailyreward|instant|gender|maincharacter|hierarchy|edit-list|transaction|unknownoutfit|seasonal|3arrows|lenshelp|resize)/, 'Miscellaneous UI', 'small icon', I],
  [/^images\/(lenshelp|hierarchy|edit-list|maincharacter|transaction|unknownoutfit|instant-reward|indicator_soulcore|windowresizer|divider|marker-)/, 'Miscellaneous UI', 'small widget', I],
];

const STATES = [[/-(up|idle|normal)(\.|$|-)/, 'normal'], [/-(down|pressed)(\.|$|-)/, 'pressed'], [/-(hover|highlight)(\.|$|-)/, 'hover'], [/-(disabled|inactive)(\.|$|-)/, 'disabled'],
  [/-unchecked/, 'unchecked'], [/-checked/, 'checked'], [/-active/, 'active'], [/-passive/, 'inactive'], [/-flash/, 'flash'], [/-(empty)(\.|$)/, 'empty'], [/-(full|filled)(\.|$)/, 'full']];

export function classify(path) {
  for (const [re, category, subcategory, confidence] of RULES) if (re.test(path)) return { category, subcategory, identification: confidence };
  return { category: 'UNIDENTIFIED', subcategory: '', identification: 'unidentified' };
}
export const stateOf = (path) => STATES.find(([re]) => re.test(path))?.[1] ?? 'single';

// --- the catalog ---------------------------------------------------------------

export function buildCatalog(rcc, { source, sourceSha, when = new Date().toISOString() } = {}) {
  const used = filesUsed();
  const entries = rcc.files.map((f, i) => {
    const size = imageSize(f.data);
    const c = classify(f.path);
    const keys = [...(used.get(f.path) ?? [])];
    return {
      assetId: `rubinot.ui.${String(i + 1).padStart(4, '0')}`,
      originalName: posix.basename(f.path),
      category: c.category, subcategory: c.subcategory,
      sourceFile: source ?? SOURCE_NAME, originalPath: `:/${f.path}`, extractedPath: `files/${f.path}`,
      width: size?.[0] ?? null, height: size?.[1] ?? null, bytes: f.data.length,
      state: stateOf(f.path),
      component: keys.join(' '),
      sha256: createHash('sha256').update(f.data).digest('hex'),
      identification: c.identification,
      license: LICENSE,
      integration: keys.length ? 'local skin (skin.css)' : c.category === 'UNIDENTIFIED' ? 'not integrated: unidentified' : 'reference only',
    };
  });
  const byCategory = {};
  for (const e of entries) byCategory[e.category] = (byCategory[e.category] ?? 0) + 1;
  return { format: 'gi.ui-catalog', version: '1.0', source: source ?? SOURCE_NAME, sourceSha256: sourceSha ?? null, rccVersion: rcc.version, extractedAt: when, license: LICENSE, count: entries.length, byCategory, entries };
}

const csvCell = (v) => (/[",\n]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
export function catalogCsv(cat) {
  const cols = ['assetId', 'originalName', 'category', 'subcategory', 'sourceFile', 'originalPath', 'extractedPath', 'width', 'height', 'bytes', 'state', 'component', 'sha256', 'identification', 'license', 'integration'];
  return [cols.join(','), ...cat.entries.map((e) => cols.map((c) => csvCell(e[c])).join(','))].join('\n') + '\n';
}

export function galleryHtml(cat) {
  const data = JSON.stringify(cat.entries.map((e) => [e.assetId, e.originalName, e.category, e.subcategory, e.extractedPath, e.width, e.height, e.state, e.component, e.identification, e.integration, e.sha256]));
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Galeria da interface do cliente (local)</title>
<style>
body{margin:0;font:13px/1.4 system-ui,sans-serif;background:#1b1a22;color:#e8e4d8}header{position:sticky;top:0;background:#272531;padding:8px 12px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
input,select{font:inherit;padding:4px 6px;background:#15141b;color:#e8e4d8;border:1px solid #fff3;border-radius:4px}#n{color:#9a958a;margin-left:auto}
#g{display:flex;flex-wrap:wrap;gap:6px;padding:10px}figure{margin:0;width:150px;padding:6px;background:#272531;border-radius:6px;display:flex;flex-direction:column;align-items:center;gap:4px}
.pic{width:136px;height:96px;display:flex;align-items:center;justify-content:center;background:#3b3b3b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16'%3E%3Crect width='8' height='8' fill='%23444'/%3E%3Crect x='8' y='8' width='8' height='8' fill='%23444'/%3E%3C/svg%3E");overflow:hidden}
img{image-rendering:pixelated;max-width:136px;max-height:96px}figcaption{font-size:11px;text-align:center;word-break:break-all;color:#cfcbc0}small{display:block;color:#9a958a}.u{color:#ff9b6b}
</style></head><body><header><input id="q" placeholder="nome, caminho ou componente" size="34"><select id="c"><option value="">todas as categorias</option></select><select id="k"><option value="">todos os componentes</option></select><select id="s"><option value="">todas as identificações</option><option>identified</option><option>probable</option><option>unidentified</option></select><span id="n"></span></header>
<p style="padding:0 12px;color:#9a958a">Arte do cliente RubinOT/CipSoft lida de ${cat.source} em ${cat.extractedAt}. Uso só local, nunca distribuída. ${cat.count} recursos.</p><div id="g"></div>
<script>
const D=${data};const g=document.getElementById('g'),q=document.getElementById('q'),c=document.getElementById('c'),k=document.getElementById('k'),s=document.getElementById('s'),n=document.getElementById('n');
for(const v of [...new Set(D.map(e=>e[2]))].sort())c.append(new Option(v));for(const v of [...new Set(D.flatMap(e=>e[8].split(' ').filter(Boolean)))].sort())k.append(new Option(v));
function draw(){const t=q.value.toLowerCase();const out=D.filter(e=>(!t||e[1].toLowerCase().includes(t)||e[4].toLowerCase().includes(t)||e[8].includes(t))&&(!c.value||e[2]===c.value)&&(!k.value||e[8].split(' ').includes(k.value))&&(!s.value||e[9]===s.value));
n.textContent=out.length+' de '+D.length;g.replaceChildren(...out.map(e=>{const f=document.createElement('figure');const img=e[5]?'<div class="pic"><img loading="lazy" src="'+e[4]+'" alt="" style="'+(e[5]<=48&&e[6]<=48?'transform:scale(2)':'')+'"></div>':'<div class="pic">'+e[1].split('.').pop()+'</div>';
f.innerHTML=img+'<figcaption>'+e[1]+'<small>'+e[2]+(e[3]?' · '+e[3]:'')+'</small><small>'+(e[5]?e[5]+'×'+e[6]:'')+' · '+e[7]+'</small>'+(e[8]?'<small>'+e[8]+'</small>':'')+(e[9]!=='identified'?'<small class="u">'+e[9]+'</small>':'')+'<small>'+e[10]+'</small></figcaption>';f.title=e[0]+' · '+e[4]+' · sha256 '+e[11];return f;}));}
for(const x of [q,c,k,s])x.addEventListener('input',draw);draw();
</script></body></html>
`;
}

// key of the skin -> the client files it uses
const byKey = () => { const m = {}; for (const [f, keys] of filesUsed()) for (const k of keys) (m[k] ??= []).push(f); return m; };
export function provenanceMd(cat, { sourcePath, sourceBytes } = {}) {
  const lines = [`# Interface do cliente RubinOT: proveniência e licenciamento`, '',
    `- Fonte: \`${sourcePath ?? cat.source}\` (${sourceBytes ?? '?'} bytes, SHA-256 \`${cat.sourceSha256 ?? '?'}\`), formato Qt rcc versão ${cat.rccVersion}.`,
    `- Extraído em ${cat.extractedAt} por \`tools/import-rcc-ui.mjs\`; ${cat.count} arquivos, bytes, caminhos e nomes originais preservados em \`files/\`.`,
    `- Licença: ${cat.license}. Nada daqui entra no repositório nem no link público (\`local-sprites/\` está no .gitignore).`,
    `- Qt, QML e DLLs do cliente (bin/, bin.zip) são do Qt (LGPL), não da interface do jogo, e ficaram fora.`, '',
    '## Recursos por categoria', '', '| Categoria | Arquivos |', '|---|---:|',
    ...Object.entries(cat.byCategory).sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`), '',
    '## Integrados na pele local (skin.css)', '', '| Chave | Arquivos do cliente |', '|---|---|',
    ...Object.entries(byKey()).map(([k, fs]) => `| ${k} | ${fs.join(', ')} |`), '',
    '## Não identificados', '', ...cat.entries.filter((e) => e.identification === 'unidentified').map((e) => `- ${e.originalPath} (${e.width ? `${e.width}x${e.height}` : `${e.bytes} bytes`})`), '',
    '## Prováveis (uso deduzido da imagem, não provado no cliente)', '', ...cat.entries.filter((e) => e.identification === 'probable').map((e) => `- ${e.originalPath}: ${e.subcategory}`), ''];
  return lines.join('\n');
}

// --- the local skin --------------------------------------------------------------

const pngSize = (buf) => imageSize(buf) ?? [0, 0];
// several pictures composed into one sheet (an SVG holding each PNG at its place)
function sheetUrl(cells, w, h, read) {
  const imgs = cells.map((c) => { const b = read(c.file); const [cw, ch] = pngSize(b); return `<image x="${c.x}" y="${c.y}" width="${cw}" height="${ch}" href="data:image/png;base64,${b.toString('base64')}"/>`; });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="image-rendering:pixelated">${imgs.join('')}</svg>`;
  return `url("data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}")`;
}
const px = (b) => String(b).split(' ').map((n) => `${n}px`).join(' ');

// The CSS of the local skin: only the variables of src/ui/otc-skin.css, with
// the client's files. `read(file)` gives the bytes of a client file (for sheets).
export function buildLocalSkin(read, { header = '' } = {}) {
  const out = [];
  const url = (file) => `url(files/${file})`;
  for (const [key, e] of Object.entries(HUD_SKIN)) {
    const r = e.rubinot;
    out.push(`  /* ${key}: ${e.name} */`);
    if (r.kind === 'frame') {
      out.push(`  ${r.img}: ${url(r.file)};`);
      if (r.borderVar) out.push(`  ${r.borderVar}: ${r.border};`);
      if (r.borderPx) out.push(`  ${r.borderPx}: ${px(r.border)};`);
    } else if (r.kind === 'image') out.push(`  ${r.img}: ${url(r.file)};`);
    else if (r.kind === 'sheet') out.push(`  ${r.img}: ${sheetUrl(r.cells, r.w, r.h, read)};`);
    else if (r.kind === 'cursor') out.push(`  ${r.img}: ${url(r.file)} ${r.hotspot.join(' ')}, auto;`);
    for (const [v, f] of Object.entries(r.vars ?? {})) out.push(`  ${v}: ${url(f)};`);
    for (const [v, f] of Object.entries(r.images ?? {})) out.push(`  ${v}: ${url(f)};`);
    for (const [v, c] of Object.entries(r.cursors ?? {})) out.push(`  ${v}: ${url(c.file)} ${c.hotspot.join(' ')}, pointer;`);
    for (const [v, val] of Object.entries(r.set ?? {})) out.push(`  ${v}: ${val};`);
  }
  return `/* Local skin: the client's interface art (local-sprites/ui/, never committed).\n   Generated by tools/import-rcc-ui.mjs from src/data/hud-skin.js. Do not edit.${header ? `\n   ${header}` : ''} */\n:root {\n${out.join('\n')}\n}\n`;
}

// --- main ----------------------------------------------------------------------

export function importRccUi(rccPath, outDir, { writeFiles = true, log = () => {} } = {}) {
  const buf = readFileSync(rccPath);
  const rcc = parseRcc(buf);
  const sourceSha = createHash('sha256').update(buf).digest('hex');
  const cat = buildCatalog(rcc, { source: posix.basename(rccPath.replace(/\\/g, '/')), sourceSha });
  const bytes = new Map(rcc.files.map((f) => [f.path, f.data]));
  for (const f of [...filesUsed().keys()]) if (!bytes.has(f)) throw new Error(`src/data/hud-skin.js names ${f}, which is not in the .rcc`);
  mkdirSync(outDir, { recursive: true });
  if (writeFiles) {
    for (const f of rcc.files) {
      const dst = join(outDir, 'files', ...f.path.split('/'));
      mkdirSync(dirname(dst), { recursive: true });
      writeFileSync(dst, f.data);
    }
  }
  writeFileSync(join(outDir, 'catalog.json'), JSON.stringify(cat, null, 1));
  writeFileSync(join(outDir, 'catalog.csv'), catalogCsv(cat));
  writeFileSync(join(outDir, 'gallery.html'), galleryHtml(cat));
  writeFileSync(join(outDir, 'skin.css'), buildLocalSkin((f) => bytes.get(f), { header: `Source ${cat.source} sha256 ${sourceSha.slice(0, 16)}… (${cat.extractedAt})` }));
  writeFileSync(join(outDir, 'PROVENIENCIA.md'), provenanceMd(cat, { sourcePath: rccPath, sourceBytes: buf.length }));
  log(`${rcc.files.length} files from ${rccPath} -> ${outDir} (${Object.keys(cat.byCategory).length} categories, ${cat.entries.filter((e) => e.identification === 'unidentified').length} unidentified, ${cat.entries.filter((e) => e.component).length} in the local skin)`);
  return cat;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
  const rccPath = args.find((a) => !a.startsWith('--') && a !== opt('--out'));
  if (!rccPath || !existsSync(rccPath)) { console.error('usage: node tools/import-rcc-ui.mjs <graphics_resources.rcc> [--out local-sprites/ui] [--no-files]'); process.exit(2); }
  importRccUi(rccPath, join(root, opt('--out', DEFAULT_OUT)), { writeFiles: !args.includes('--no-files'), log: console.log });
}
