export const ENCOUNTERS_PER_ANTE = 3;
export const CONFIGURED_ANTE_COUNT = 8;
export const CONFIGURED_ENCOUNTER_COUNT = ENCOUNTERS_PER_ANTE * CONFIGURED_ANTE_COUNT;
export const ENCOUNTER_NAMES = ['Your Friend', 'Your Enemy', 'Boss'] as const;
/** Owner-approved point bases mapped from historical Tournament.Round1 through Round8. */
export const ENCOUNTER_BASE_POINT_TARGETS = [100, 250, 750, 3000, 7500, 15000, 40000, 125000] as const;
/** Restored intended in-ante progression; source game numbering's apparent 0-based mismatch is resolved as 1×/1.5×/2×. */
export const ENCOUNTER_POINT_MULTIPLIERS = [1, 1.5, 2] as const;

export interface EncounterDefinition { index: number; ante: number; slot: number; name: string; goal: number; tier: 'configured' | 'placeholder' }

export function encounterAt(index: number): EncounterDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= CONFIGURED_ENCOUNTER_COUNT) throw new RangeError(`Encounter index ${index} is outside this ${CONFIGURED_ANTE_COUNT}-ante run`);
  const ante = Math.floor(index / ENCOUNTERS_PER_ANTE) + 1;
  const slot = index % ENCOUNTERS_PER_ANTE;
  const base = ENCOUNTER_BASE_POINT_TARGETS[ante - 1];
  const goal = Math.round(base * ENCOUNTER_POINT_MULTIPLIERS[slot]);
  return { index, ante, slot, name: ENCOUNTER_NAMES[slot], goal, tier: ante === 1 ? 'configured' : 'placeholder' };
}

export function nextEncounter(index: number): EncounterDefinition | null {
  return index + 1 < CONFIGURED_ENCOUNTER_COUNT ? encounterAt(index + 1) : null;
}
