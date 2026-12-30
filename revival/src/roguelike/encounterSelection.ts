import { encounterAtEffectiveDifficulty, ENCOUNTERS_PER_ANTE, type EffectiveEncounterDefinition } from './progression';
import { bossGoalForEncounter } from './bosses';

export type EncounterSelectionCard = {
  encounter: ReturnType<typeof encounterAtEffectiveDifficulty>;
  status: 'completed' | 'current' | 'upcoming';
  savedGoalDiffers: boolean;
};

/** Display the persisted quota only for the active encounter; future encounters use the restored curve. */
export function encounterGoalForRun(encounter: EffectiveEncounterDefinition, currentIndex: number, savedGoal: number): { goal: number; savedGoalDiffers: boolean } {
  const isCurrent = encounter.index === currentIndex;
  return { goal: isCurrent ? savedGoal : encounter.goal, savedGoalDiffers: isCurrent && savedGoal !== encounter.goal };
}

/** Keep the visible chooser inside the current ante; future antes stay undisclosed. */
export function encounterSelectionCards(currentIndex: number, savedGoal?: number, bossId?: string | null, effectiveAnte = Math.min(8, Math.floor(currentIndex / ENCOUNTERS_PER_ANTE) + 1)): EncounterSelectionCard[] {
  const start = Math.floor(currentIndex / ENCOUNTERS_PER_ANTE) * ENCOUNTERS_PER_ANTE;
  return Array.from({ length: ENCOUNTERS_PER_ANTE }, (_, slot) => {
    const encounter = encounterAtEffectiveDifficulty(start + slot, Math.max(0, Math.floor((start / ENCOUNTERS_PER_ANTE) + 1) - effectiveAnte));
    const status = encounter.index < currentIndex ? 'completed' : encounter.index === currentIndex ? 'current' : 'upcoming';
    const encounterGoal = encounter.slot === 2 && bossId ? bossGoalForEncounter(encounter.index, bossId, false, effectiveAnte) : encounter.goal;
    const display = savedGoal === undefined ? { goal: encounterGoal, savedGoalDiffers: false } : encounterGoalForRun({ ...encounter, goal: encounterGoal }, currentIndex, savedGoal);
    return { encounter: { ...encounter, goal: display.goal }, status, savedGoalDiffers: display.savedGoalDiffers };
  });
}
