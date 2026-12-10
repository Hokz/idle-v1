// Extracts the equipment of Canary's data/items/items.xml (Hokz/canary) into
// docs/ref/canary_items_equipment.json, so tools/audit-items.mjs and its test run
// without the Canary checkout. Generated file: never edit it by hand.
//
// Usage: node tools/extract-canary-items.mjs PATH/TO/canary/data/items/items.xml [COMMIT]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [file, commit = null] = process.argv.slice(2);
if (!file) { console.error('usage: node tools/extract-canary-items.mjs items.xml [commit]'); process.exit(1); }
const xml = readFileSync(file, 'utf8');

const SLOTS = new Set(['head', 'body', 'armor', 'legs', 'feet', 'necklace', 'ring', 'shield', 'hand', 'two-handed']);
const items = {};
// <item id="3355" name="leather helmet"> ... </item>  or  <item fromid=.. toid=.. name=..>
const re = /<item\s+([^>]*?)(\/>|>([\s\S]*?)<\/item>)/g;
const attr = (s, k) => s.match(new RegExp(`\\b${k}="([^"]*)"`))?.[1] ?? null;
const byId = {};
for (const m of xml.matchAll(re)) {
  const head = m[1], body = m[3] ?? '';
  const id = attr(head, 'id'), name = attr(head, 'name');
  if (!id || !name) continue;
  const a = {};
  // nested <attribute key="script"> blocks are flattened as script.<key>
  const stack = [];
  for (const t of body.matchAll(/<attribute\s+key="([^"]*)"\s+value="([^"]*)"\s*(\/?)>|<\/attribute>/g)) {
    if (t[0] === '</attribute>') { stack.pop(); continue; }
    const k = [...stack, t[1]].join('.');
    if (t[3] !== '/') { stack.push(t[1]); continue; }
    if (!/^(imbuementslot|description|weight|augments)/.test(k)) a[k] = t[2];
  }
  byId[id] = { id: Number(id), name, a };
}
for (const it of Object.values(byId)) {
  const slot = it.a['script.slot'] ?? it.a.slotType ?? null;
  if (!slot || !SLOTS.has(slot)) continue;
  const key = it.name.toLowerCase();
  if (items[key]) continue; // the first entry of a name is the item itself
  const out = { id: it.id, name: it.name, attributes: it.a };
  // a ring or amulet worn turns into another id that holds its effect
  const eq = it.a.transformequipto && byId[it.a.transformequipto];
  if (eq) out.equipped = { id: eq.id, attributes: eq.a };
  items[key] = out;
}
const ref = { source: 'Canary data/items/items.xml (github.com/Hokz/canary)', commit, extractedFrom: 'tools/extract-canary-items.mjs', items };
writeFileSync(join(root, 'docs/ref/canary_items_equipment.json'), JSON.stringify(ref, null, 1) + '\n');
console.log(`${Object.keys(items).length} items`);
