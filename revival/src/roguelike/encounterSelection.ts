import { encounterAt, ENCOUNTERS_PER_ANTE } from './progression';

export type EncounterSelectionCard = {
  encounter: ReturnType<typeof encounterAt>;
  status: 'completed' | 'current' | 'upcoming';
};

/** Keep the visible chooser inside the current ante; future antes stay undisclosed. */
export function encounterSelectionCards(currentIndex: number): EncounterSelectionCard[] {
  const current = encounterAt(currentIndex);
  const start = (current.ante - 1) * ENCOUNTERS_PER_ANTE;
  return Array.from({ length: ENCOUNTERS_PER_ANTE }, (_, slot) => {
    const encounter = encounterAt(start + slot);
    return { encounter, status: encounter.index < currentIndex ? 'completed' : encounter.index === currentIndex ? 'current' : 'upcoming' };
  });
}
