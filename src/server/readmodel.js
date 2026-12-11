// What the interface may read (M20.2): a snapshot built by the host from the
// state after every tick and every command. The interface never calls the
// engine; whatever it shows that needs a rule comes ready here.
import * as E from '../engine/engine.js';
import { forgeView } from '../engine/forge.js';
import { spellsView } from '../engine/spells.js';
import { bestiaryView, bestiaryOverview } from '../engine/bestiary.js';
import { BESTIARY } from '../data/bestiary.js';
import { charmsView } from '../engine/charms.js';
import { bosstiaryView } from '../engine/bosstiary.js';
import { soulpitView } from '../engine/soulpit.js';
import { preyView } from '../engine/prey.js';
import { tasksView } from '../engine/tasks.js';
import { tierEffectsView, itemTierEffect } from '../engine/tier-effects.js';
import { isUsable, itemProblem } from '../engine/hotbar.js';
import { capabilitiesOf, can } from '../engine/access.js';
import { ITEMS } from '../data/items.js';
import { SHOP_SELLS } from '../data/shop.js';
import { MAX_TIER } from '../data/forge.js';
import { VOCATIONS } from '../data/vocations.js';
import { ACCOUNT_TYPES } from '../data/capabilities.js';
import { tuningGroups } from '../data/tuning.js';
import { WORLD_RATES } from '../engine/commands.js';
import { offlineMaxMs } from '../engine/engine.js';

// Facts about one item (id + tier) for this character: why it cannot be worn
// or drunk, whether it goes on the hotkey bar, its tier effect.
function itemFacts(s, id, tier) {
  const it = ITEMS[id];
  return {
    equipProblem: it.kind === 'equipment' ? E.equipProblem(s, id) : null,
    potionProblem: it.kind === 'potion' ? E.potionProblem(s, id) : null,
    runeProblem: it.kind === 'rune' ? E.runeProblem(s, id) : null, // G2
    usable: isUsable(id),
    useProblem: isUsable(id) ? itemProblem(s, id) : null,
    tierEffect: it.kind === 'equipment' ? itemTierEffect(it.slot, tier) : null,
  };
}

export function itemKey(id, tier = 0) {
  return `${id}|${tier ?? 0}`;
}

export function buildSnapshot({ state: s, account, tuning, speed, lastSave }) {
  const caps = capabilitiesOf(account);
  const base = {
    account: { id: account.id, accountType: account.accountType, typeName: ACCOUNT_TYPES[account.accountType] },
    caps,
    speed,
    lastSave,
    offlineMaxMs: offlineMaxMs(),
  };
  if (!s) return { ...base, state: null };
  const items = {};
  const add = (id, tier = 0) => {
    if (!ITEMS[id]) return;
    const k = itemKey(id, tier);
    if (!items[k]) items[k] = itemFacts(s, id, tier);
  };
  for (const e of s.inventory) add(e.id, e.tier ?? 0);
  for (const [slot, id] of Object.entries(s.equipment)) if (id) add(id, s.equipmentTier[slot] ?? 0);
  for (const { id } of SHOP_SELLS) add(id);
  for (const e of s.hotbar?.slots ?? []) if (e?.kind === 'item') add(e.id);
  const snap = {
    ...base,
    state: s,
    view: E.view(s),
    hotbar: E.hotbarView(s),
    forge: forgeView(s),
    spells: spellsView(s),
    tierEffects: tierEffectsView(s),
    basic: E.basicAttackRange(s),
    spendsMana: E.spendsMana(VOCATIONS[s.player.vocation]),
    items,
    maxTier: MAX_TIER,
    bestiary: { overview: bestiaryOverview(s), entries: Object.fromEntries(Object.keys(BESTIARY).map((id) => [id, bestiaryView(s, id)])) }, // C2
    charms: charmsView(s), // C4
    blessings: E.blessingsView(s), // G3
    bosstiary: bosstiaryView(s), // C8
    soulpit: soulpitView(s), // C9
    prey: preyView(s), // C6
    tasks: tasksView(s), // C7
  };
  if (can(account, 'dev.balance')) snap.tuning = { values: tuning, groups: tuningGroups() };
  if (can(account, 'world.rates')) {
    const groups = Object.fromEntries(tuningGroups().map((g) => [g.id, g]));
    snap.worldRates = Object.entries(WORLD_RATES).map(([key, r]) => ({
      key, label: r.label,
      value: r.state ? s.settings.minibossChance : groups[r.group]?.values[key],
      field: r.state ? { unit: '%', min: 0, max: 1, step: 0.05 } : groups[r.group]?.fields[key],
    }));
  }
  if (can(account, 'audit.view')) snap.audit = s.audit ?? [];
  return snap;
}
