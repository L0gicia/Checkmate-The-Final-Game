import { describe, expect, it } from 'vitest';
import { encounterSelectionCards } from '../src/roguelike/encounterSelection';

describe('encounter selection cards', () => {
  it('shows completed, current and locked blinds only within the current ante', () => {
    expect(encounterSelectionCards(0).map(({ encounter, status }) => [encounter.index, status])).toEqual([
      [0, 'current'], [1, 'upcoming'], [2, 'upcoming'],
    ]);
    expect(encounterSelectionCards(1).map(({ encounter, status }) => [encounter.index, status])).toEqual([
      [0, 'completed'], [1, 'current'], [2, 'upcoming'],
    ]);
    expect(encounterSelectionCards(2).map(({ encounter, status }) => [encounter.index, status])).toEqual([
      [0, 'completed'], [1, 'completed'], [2, 'current'],
    ]);
  });

  it('does not disclose the next ante from its current Boss selection screen', () => {
    const cards = encounterSelectionCards(2);
    expect(cards.map(({ encounter }) => encounter.ante)).toEqual([1, 1, 1]);
    expect(encounterSelectionCards(3).map(({ encounter }) => encounter.ante)).toEqual([2, 2, 2]);
  });
});
