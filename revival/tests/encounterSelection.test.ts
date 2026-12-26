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

  it('keeps a saved active quota while future cards use the restored curve', () => {
    const cards = encounterSelectionCards(0, 70);
    expect(cards.map(({ encounter, status, savedGoalDiffers }) => [encounter.goal, status, savedGoalDiffers])).toEqual([
      [70, 'current', true], [150, 'upcoming', false], [200, 'upcoming', false],
    ]);
    expect(encounterSelectionCards(0, 100)[0].savedGoalDiffers).toBe(false);
  });

  it('previews The Press at 750000 for the Ante 8 Boss selection card', () => {
    const cards = encounterSelectionCards(21, undefined, 'the-press');
    expect(cards.map(({ encounter }) => encounter.goal)).toEqual([125000, 187500, 750000]);
  });

  it('previews One-Check at the ante base without changing the other current-ante targets', () => {
    expect(encounterSelectionCards(0, undefined, 'the-one-check').map(({ encounter }) => encounter.goal)).toEqual([100, 150, 100]);
    expect(encounterSelectionCards(21, undefined, 'the-ai').map(({ encounter }) => encounter.goal)).toEqual([125000, 187500, 375000]);
  });
});
