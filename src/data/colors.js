// Colours of the floating numbers (M24.2): the colour the server sends, as in
// the Tibia client. [CANARY src/game/game.cpp combatGetTypeInfo /
// combatChangeHealth / combatChangeMana; TextColor_t in src/utils/utils_definitions.hpp]
// The server sends an 8-bit index; the client turns it into RGB
// [OTCLIENT Color::from8bit]: r = floor(c/36)*51, g = (floor(c/6) mod 6)*51, b = (c mod 6)*51.
export function from8bit(c) {
  const hex = (n) => n.toString(16).padStart(2, '0');
  return `#${hex(Math.floor(c / 36) * 51)}${hex((Math.floor(c / 6) % 6) * 51)}${hex((c % 6) * 51)}`.toUpperCase();
}

// TextColor_t [CANARY utils_definitions.hpp]
export const TEXTCOLOR = {
  BLUE: 5, LIGHTGREEN: 30, LIGHTBLUE: 35, DARKBROWN: 78, MAYABLUE: 95, DARKRED: 108, NEUTRALDAMAGE: 109,
  LIGHTGREY: 129, SKYBLUE: 143, PURPLE: 154, RED: 180, PASTELRED: 194, ORANGE: 198, YELLOW: 210, WHITE_EXP: 215,
};

export const DAMAGE_COLORS = {
  energy: from8bit(TEXTCOLOR.PURPLE), // 154 #CC33CC
  earth: from8bit(TEXTCOLOR.LIGHTGREEN), // 30 #00FF00
  fire: from8bit(TEXTCOLOR.ORANGE), // 198 #FF9900
  ice: from8bit(TEXTCOLOR.SKYBLUE), // 143 #99FFFF
  holy: from8bit(TEXTCOLOR.YELLOW), // 210 #FFFF00
  death: from8bit(TEXTCOLOR.DARKRED), // 108 #990000
  drown: from8bit(TEXTCOLOR.LIGHTBLUE), // 35 #00FFFF
  lifedrain: from8bit(TEXTCOLOR.RED), // 180 #FF0000
  agony: from8bit(TEXTCOLOR.DARKBROWN), // 78 #663300
  neutral: from8bit(TEXTCOLOR.NEUTRALDAMAGE), // 109 #990033
  heal: from8bit(TEXTCOLOR.PASTELRED), // 194 #FF6666, life healed
  mana: from8bit(TEXTCOLOR.MAYABLUE), // 95 #6699FF, mana gained
  manaLoss: from8bit(TEXTCOLOR.BLUE), // 5 #0000FF, manadrain / damage on mana
  xp: from8bit(TEXTCOLOR.WHITE_EXP), // 215 #FFFFFF
  gold: '#FFD34D', // loot gold: the client has no such number, kept
};
DAMAGE_COLORS.manadrain = DAMAGE_COLORS.manaLoss;

// Physical damage: the colour of the TARGET's blood (monster.race in its Canary
// script; the character is 'blood') [CANARY game.cpp combatGetTypeInfo COMBAT_PHYSICALDAMAGE].
export const RACE_COLORS = {
  blood: from8bit(TEXTCOLOR.RED), // #FF0000
  venom: from8bit(TEXTCOLOR.LIGHTGREEN), // #00FF00
  undead: from8bit(TEXTCOLOR.LIGHTGREY), // #999999
  fire: from8bit(TEXTCOLOR.ORANGE), // #FF9900
  energy: from8bit(TEXTCOLOR.PURPLE), // #CC33CC
  ink: from8bit(TEXTCOLOR.LIGHTGREY), // #999999
  chocolate: from8bit(TEXTCOLOR.LIGHTGREY), // #999999
  candy: from8bit(TEXTCOLOR.DARKRED), // #990000
};
export const physicalColor = (race = 'blood') => RACE_COLORS[race] ?? RACE_COLORS.blood;
