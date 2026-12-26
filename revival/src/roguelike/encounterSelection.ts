import { encounterAt, ENCOUNTERS_PER_ANTE } from './progression';
import { bossGoalForEncounter } from './bosses';

export type EncounterSelectionCard = {
  encounter: ReturnType<typeof encounterAt>;
  status: 'completed' | 'current' | 'upcoming';
  savedGoalDiffers: boolean;
};

/** Display the persisted quota only for the active encounter; future encounters use the restored curve. */
export function encounterGoalForRun(encounter: ReturnType<typeof encounterAt>, currentIndex: number, savedGoal: number): { goal: number; savedGoalDiffers: boolean } {
  const isCurrent = encounter.index === currentIndex;
  return { goal: isCurrent ? savedGoal : encounter.goal, savedGoalDiffers: isCurrent && savedGoal !== encounter.goal };
}

/** Keep the visible chooser inside the current ante; future antes stay undisclosed. */
export function encounterSelectionCards(currentIndex: number, savedGoal?: number, bossId?: string | null): EncounterSelectionCard[] {
  const current = encounterAt(currentIndex);
  const start = (current.ante - 1) * ENCOUNTERS_PER_ANTE;
  return Array.from({ length: ENCOUNTERS_PER_ANTE }, (_, slot) => {
    const encounter = encounterAt(start + slot);
    const status = encounter.index < currentIndex ? 'completed' : encounter.index === currentIndex ? 'current' : 'upcoming';
    const encounterGoal = encounter.slot === 2 && bossId ? bossGoalForEncounter(encounter.index, bossId) : encounter.goal;
    const display = savedGoal === undefined ? { goal: encounterGoal, savedGoalDiffers: false } : encounterGoalForRun({ ...encounter, goal: encounterGoal }, currentIndex, savedGoal);
    return { encounter: { ...encounter, goal: display.goal }, status, savedGoalDiffers: display.savedGoalDiffers };
  });
}
