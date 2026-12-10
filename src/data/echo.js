// Echo Raids (F1) [WIKI Echo_Raid, Echo_Warden]. Tables only; the numbers that
// can be tuned live in balance.js (group "echo" in Ajustes).

// Charm points for the first Echo Warden of a species, by its bestiary difficulty
// [WIKI Echo_Warden#Rewards]. Not the same table as completing the bestiary (C2):
// two separate gains on the same creature.
export const WARDEN_CHARM_POINTS = { Harmless: 1, Trivial: 2, Easy: 5, Medium: 10, Hard: 15, Challenging: 30 };

// What a Warden always drops [WIKI Echo_Warden#Rewards]: one scroll and one catalyst.
export const SCROLL_ID = 'basic_imbuement_scroll';
// keys of balance.js ECHO_CATALYST_WEIGHTS -> item id
export const CATALYSTS = { lesser: 'lesser_proficiency_catalyst', normal: 'proficiency_catalyst', greater: 'greater_proficiency_catalyst' };
export const CATALYST_IDS = Object.values(CATALYSTS);
