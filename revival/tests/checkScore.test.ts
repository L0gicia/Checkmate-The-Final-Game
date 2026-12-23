import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES, scoreCheck } from '../src/roguelike/checkScore';

const direct = CHECK_CATEGORIES.find((category) => category.name === 'Direct Check')!;

describe('opt-in check category scoring', () => {
  it('uses the legacy direct category base and adds explicit piece chips', () => {
    expect(scoreCheck(direct, 1, [
      { name: 'checking rook', chips: 5 },
      { name: 'discovered bishop', chips: 3 },
    ])).toMatchObject({
      category: 'Direct Check', level: 1, categoryBaseChips: 5, categoryLevelChips: 0,
      pieceChips: [{ name: 'checking rook', chips: 5 }, { name: 'discovered bishop', chips: 3 }],
      pieceChipTotal: 8, chips: 13, multiplier: 1, total: 13,
    });
  });

  it('applies the legacy per-level additions deterministically', () => {
    expect(scoreCheck(direct, 2, [{ name: 'checking rook', chips: 5 }])).toMatchObject({
      categoryBaseChips: 5, categoryLevelChips: 10, pieceChipTotal: 5,
      chips: 20, multiplier: 2, total: 40,
    });
    expect(scoreCheck(direct, 3, [])).toMatchObject({ chips: 25, multiplier: 3, total: 75 });
  });

  it('applies category-specific level increments from the catalog', () => {
    const double = CHECK_CATEGORIES.find((category) => category.name === 'Double Check')!;
    expect(scoreCheck(double, 2, [])).toMatchObject({ chips: 60, multiplier: 7, total: 420 });
  });

  it('does not mutate the source category or piece inputs', () => {
    const pieces = [{ name: 'checking rook', chips: 5 }];
    scoreCheck(direct, 2, pieces);
    expect(direct).toMatchObject({ baseChips: 5, baseMultiplier: 1, chipsPerLevel: 10, multiplierPerLevel: 1 });
    expect(pieces).toEqual([{ name: 'checking rook', chips: 5 }]);
  });

  it('rejects invalid levels and non-finite piece inputs', () => {
    expect(() => scoreCheck(direct, 0, [])).toThrow(RangeError);
    expect(() => scoreCheck(direct, 1.5, [])).toThrow(RangeError);
    expect(() => scoreCheck(direct, 1, [{ name: 'bad', chips: Number.NaN }])).toThrow(RangeError);
  });
});
