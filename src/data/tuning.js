// Editable numbers (M11). Every data file declares the numbers a player may
// tune with defineTuning(); the "Ajustes" screen lists them, and changes are
// kept outside the source code (in the browser, or in an exported JSON file).
// The defaults in the data files stay as the reference (Tibia global first).
//
//   defineTuning({ id, title, fields, get, set })
//     fields: { KEY: { label, unit, min, max, step } }  unit '%' shows value*100
//     get(): { KEY: value }   set(values): writes them back into the data file
//
//   applyTuning(overrides)  overrides = { groupId: { KEY: value } }; anything
//                           not given goes back to its default
//   tuningGroups()          what the screen shows
//   cleanTuning(overrides)  drops unknown keys, bad numbers and defaults

const GROUPS = [];

export function defineTuning(g) {
  if (GROUPS.some((x) => x.id === g.id)) throw new Error(`tuning group defined twice: ${g.id}`);
  const defaults = g.get();
  for (const k of Object.keys(g.fields)) {
    if (typeof defaults[k] !== 'number') throw new Error(`tuning ${g.id}.${k} has no number`);
  }
  GROUPS.push({ ...g, defaults });
}

function clamp(f, v) {
  let n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (f.min !== undefined) n = Math.max(f.min, n);
  if (f.max !== undefined) n = Math.min(f.max, n);
  return n;
}

export function cleanTuning(over = {}) {
  const out = {};
  for (const g of GROUPS) {
    const src = over?.[g.id];
    if (!src || typeof src !== 'object') continue;
    for (const [k, f] of Object.entries(g.fields)) {
      if (!(k in src)) continue;
      const n = clamp(f, src[k]);
      if (n === null || n === g.defaults[k]) continue;
      (out[g.id] ??= {})[k] = n;
    }
  }
  return out;
}

export function applyTuning(over = {}) {
  const clean = cleanTuning(over);
  for (const g of GROUPS) g.set({ ...g.defaults, ...(clean[g.id] ?? {}) });
  return clean;
}

export function tuningGroups() {
  return GROUPS.map((g) => ({ id: g.id, title: g.title, fields: g.fields, defaults: { ...g.defaults }, values: g.get() }));
}

// For data files with nested tables: each number of the table becomes one field,
// named by its path (STACKS.1.hp). describe(path) gives its label and limits.
export function leaves(name, obj, describe) {
  const out = [];
  const walk = (o, path) => {
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'number') out.push({ key: [name, ...path, k].join('.'), field: describe([...path, k]), get: () => o[k], set: (x) => { o[k] = x; } });
      else if (v && typeof v === 'object') walk(v, [...path, k]);
    }
  };
  walk(obj, []);
  return out;
}

// A group made of leaves (from leaves() or written by hand: { key, field, get, set }).
export function defineTuningLeaves({ id, title, items }) {
  defineTuning({
    id, title,
    fields: Object.fromEntries(items.map((l) => [l.key, l.field])),
    get: () => Object.fromEntries(items.map((l) => [l.key, l.get()])),
    set: (v) => { for (const l of items) l.set(v[l.key]); },
  });
}
