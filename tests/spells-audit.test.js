// M21.5: the spells of the game against the TibiaWiki (docs/ref/tibia_spells_wiki.json).
// Fails on any difference that is not in ALLOWED_DIFFS with a written reason.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditSpells, loadRef } from '../tools/audit-spells.mjs';
import { SPELLS } from '../src/data/spells.js';

// { 'spellId|field': 'reason' } — empty: the game follows the wiki in every field compared.
export const ALLOWED_DIFFS = {};

test('every spell matches the TibiaWiki (level, mana, cooldowns, groups, words, premium, vocations, base power)', () => {
  const diffs = auditSpells().filter((d) => !ALLOWED_DIFFS[`${d.id}|${d.field}`]);
  assert.deepEqual(diffs, [], diffs.map((d) => `${d.name} ${d.field}: jogo ${d.game}, wiki ${d.wiki}`).join('\n'));
});

test('every allowed difference still exists and has a reason', () => {
  const all = new Set(auditSpells().map((d) => `${d.id}|${d.field}`));
  for (const [k, why] of Object.entries(ALLOWED_DIFFS)) {
    assert.ok(all.has(k), `${k} is no longer different: remove it from ALLOWED_DIFFS`);
    assert.ok(String(why).length > 10, `${k} needs a reason`);
  }
});

test('the reference file is the one of the spec (218 spells) and every game spell has a basePower field', () => {
  assert.equal(loadRef().spells.length, 218);
  for (const sp of Object.values(SPELLS)) assert.ok('basePower' in sp, sp.id);
});
