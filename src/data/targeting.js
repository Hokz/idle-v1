// Target priority in the hunt (Battle List). The character attacks the first
// creature of the list sorted this way; ties go to the nearest one. A creature
// clicked by the player is attacked first, until it dies.
export const TARGET_ORDERS = {
  nearest: 'Mais perto',
  lowestHpPct: 'Menor HP %',
  lowestHp: 'Menor HP',
  lowestMaxHp: 'Menor HP máximo',
  highestMaxHp: 'Maior HP máximo',
  highestHpPct: 'Maior HP %',
};
// settings.targeting when the save has none: nearest, no special first (as before)
export const DEFAULT_TARGETING = { order: 'nearest', special: false };
