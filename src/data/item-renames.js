// M22.3: items whose names did not exist in Tibia, and the real item that took
// their place (same slot, same vocation, close level). Used by the save
// migration (v21 -> v22) and listed in the PR.
export const ITEM_RENAMES = {
  dark_blade: 'umbral_blade',
  elven_bow: 'elvish_bow',
  royal_trident: 'assassin_star',
  wand_spark: 'wand_of_dragonbreath',
  wand_flame: 'wand_of_everblazing',
  rod_moss: 'moonlight_rod',
  rod_frost: 'glacial_rod',
  rod_thorn: 'jungle_rod',
  round_shield: 'studded_shield',
  leaf_shield: 'spellbook_of_lost_souls',
  target_shield: 'dragon_shield',
  crystal_shield: 'great_shield',
  wizard_hat: 'batwing_hat',
  crested_helmet: 'crusader_helmet',
  knight_helmet: 'royal_helmet',
  crystal_plate: 'magic_plate_armor',
  mage_legs: 'lightning_legs',
  swift_boots: 'boots_of_haste',
  copper_ring: 'sword_ring',
  emerald_ring: 'club_ring',
  gem_ring: 'axe_ring',
  moon_ring: 'ring_of_healing',
  bone_amulet: 'protection_amulet',
  flame_amulet: 'dragon_necklace',
  sky_amulet: 'platinum_amulet',
  worm_bait: 'worm',
  dragon_scale: 'green_dragon_scale',
};

export const renamedItem = (id) => ITEM_RENAMES[id] ?? id;
