export const ENCOUNTERS_PER_ANTE = 3;
export const CONFIGURED_ANTE_COUNT = 8;
export const CONFIGURED_ENCOUNTER_COUNT = ENCOUNTERS_PER_ANTE * CONFIGURED_ANTE_COUNT;
/** At most the base rewind and its one upgrade can delay effective Ante 8. */
export const MAX_REWIND_COUNT = 2;
export const MAX_PHYSICAL_ANTE_COUNT = CONFIGURED_ANTE_COUNT + MAX_REWIND_COUNT;
export const MAX_PHYSICAL_ENCOUNTER_COUNT = ENCOUNTERS_PER_ANTE * MAX_PHYSICAL_ANTE_COUNT;
export const ENCOUNTER_NAMES = ['Your Friend', 'Your Enemy', 'Boss'] as const;
/** Owner-approved point bases mapped from historical Tournament.Round1 through Round8. */
export const ENCOUNTER_BASE_POINT_TARGETS = [100, 250, 750, 3000, 7500, 15000, 40000, 125000] as const;
/** Restored intended in-ante progression; source game numbering's apparent 0-based mismatch is resolved as 1×/1.5×/2×. */
export const ENCOUNTER_POINT_MULTIPLIERS = [1, 1.5, 2] as const;

export interface EncounterDefinition { index: number; ante: number; slot: number; name: string; goal: number; quotaStatus: 'configured' }
export interface EffectiveEncounterDefinition extends EncounterDefinition { physicalAnte: number }

export function encounterAt(index: number): EncounterDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= CONFIGURED_ENCOUNTER_COUNT) throw new RangeError(`Encounter index ${index} is outside this ${CONFIGURED_ANTE_COUNT}-ante run`);
  const ante = Math.floor(index / ENCOUNTERS_PER_ANTE) + 1;
  const slot = index % ENCOUNTERS_PER_ANTE;
  const base = ENCOUNTER_BASE_POINT_TARGETS[ante - 1];
  const goal = Math.round(base * ENCOUNTER_POINT_MULTIPLIERS[slot]);
  return { index, ante, slot, name: ENCOUNTER_NAMES[slot], goal, quotaStatus: 'configured' };
}

export function nextEncounter(index: number): EncounterDefinition | null {
  return index + 1 < CONFIGURED_ENCOUNTER_COUNT ? encounterAt(index + 1) : null;
}

/** Map a monotonic physical visit to its effective difficulty Ante without reusing the visit index. */
export function encounterAtEffectiveDifficulty(index: number, anteReduction: number): EffectiveEncounterDefinition {
  if (!Number.isInteger(index) || index < 0 || index >= MAX_PHYSICAL_ENCOUNTER_COUNT) throw new RangeError(`Encounter index ${index} is outside the maximum rewind-extended run`);
  if (!Number.isInteger(anteReduction) || anteReduction < 0 || anteReduction > MAX_REWIND_COUNT) throw new RangeError(`Invalid effective-Ante reduction ${anteReduction}`);
  const physicalAnte = Math.floor(index / ENCOUNTERS_PER_ANTE) + 1;
  const ante = Math.max(1, physicalAnte - anteReduction);
  if (ante > CONFIGURED_ANTE_COUNT) throw new RangeError(`Effective Ante ${ante} is outside the configured difficulty schedule`);
  const slot = index % ENCOUNTERS_PER_ANTE;
  return { index, physicalAnte, ante, slot, name: ENCOUNTER_NAMES[slot], goal: Math.round(ENCOUNTER_BASE_POINT_TARGETS[ante - 1] * ENCOUNTER_POINT_MULTIPLIERS[slot]), quotaStatus: 'configured' };
}

export function nextEncounterAtEffectiveDifficulty(index: number, anteReduction: number): EffectiveEncounterDefinition | null {
  const nextIndex = index + 1;
  if (nextIndex >= MAX_PHYSICAL_ENCOUNTER_COUNT) return null;
  const nextPhysicalAnte = Math.floor(nextIndex / ENCOUNTERS_PER_ANTE) + 1;
  if (nextPhysicalAnte - anteReduction > CONFIGURED_ANTE_COUNT) return null;
  const next = encounterAtEffectiveDifficulty(nextIndex, anteReduction);
  return next;
}
