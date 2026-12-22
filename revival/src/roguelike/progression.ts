export const ENCOUNTERS_PER_ANTE = 3;
export const CONFIGURED_ANTE_COUNT = 8;
export const CONFIGURED_ENCOUNTER_COUNT = ENCOUNTERS_PER_ANTE * CONFIGURED_ANTE_COUNT;
export const ENCOUNTER_NAMES = ['Small Blind', 'Big Blind', 'Boss Blind'] as const;

export interface EncounterDefinition { index: number; ante: number; slot: number; name: string; goal: number; tier: 'configured' | 'placeholder' }

export function encounterAt(index: number): EncounterDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= CONFIGURED_ENCOUNTER_COUNT) throw new RangeError(`Encounter index ${index} is outside this ${CONFIGURED_ANTE_COUNT}-ante run`);
  const ante = Math.floor(index / ENCOUNTERS_PER_ANTE) + 1;
  const slot = index % ENCOUNTERS_PER_ANTE;
  // Provisional jackpot policy: ordinary level-one bishop checks (9 direct,
  // 48 capture) stay below every baseline quota, while tactical overlaps and
  // powered-up builds may still clear a blind in one move. Later values remain
  // structural placeholders, not calibrated balance.
  const base = [70, 105, 150][slot];
  const goal = ante === 1 ? base : Math.round(base * Math.pow(1.45, ante - 1));
  return { index, ante, slot, name: ENCOUNTER_NAMES[slot], goal, tier: ante === 1 ? 'configured' : 'placeholder' };
}

export function nextEncounter(index: number): EncounterDefinition | null {
  return index + 1 < CONFIGURED_ENCOUNTER_COUNT ? encounterAt(index + 1) : null;
}
