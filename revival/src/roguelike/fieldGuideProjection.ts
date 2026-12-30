import { CHECK_CATEGORIES } from './checkScore';
import { SECRET_CHESSVOLUTION_CARDS, type SecretCheckCategory } from './anteRun';
import { encounterSelectionCards } from './encounterSelection';
import { BASE_PAYOUTS } from './anteRun';

export interface CheckGuideRow {
  name: string;
  level: number;
  chips: number;
  multiplier: number;
  timesPlayed: number | null;
  previousHistoryUnknown: boolean;
}

/** Current owner-approved category values with exact persisted primary-score counts. */
export function projectCheckGuideRows(
  levels: Readonly<Record<string, number>>,
  categoryPlayCounts: Readonly<Record<string, number>>,
  categoryCountsComplete: boolean,
  discoveredSecretCheckCategories: readonly SecretCheckCategory[] = [],
): CheckGuideRow[] {
  return CHECK_CATEGORIES.filter((category) => !SECRET_CHESSVOLUTION_CARDS.some((secret) => secret.category === category.name) || discoveredSecretCheckCategories.includes(category.name as SecretCheckCategory)).map((category) => {
    const level = levels[category.name] ?? 1;
    return {
      name: category.name,
      level,
      chips: category.baseChips + (level - 1) * category.chipsPerLevel,
      multiplier: category.baseMultiplier + (level - 1) * category.multiplierPerLevel,
      timesPlayed: categoryCountsComplete ? categoryPlayCounts[category.name] ?? 0 : null,
      previousHistoryUnknown: !categoryCountsComplete,
    };
  });
}

export interface BlindGuideRow {
  index: number;
  ante: number;
  name: string;
  goal: number;
  savedGoalDiffers: boolean;
  basePayout: number;
  status: 'completed' | 'current' | 'upcoming';
}

export interface CaptureBonusGuideRow {
  level: number;
  chips: number;
  multiplier: number;
}

/** Current independent capture bonus, with the owner-approved per-level increment. */
export function projectCaptureBonus(level: number): CaptureBonusGuideRow {
  const currentLevel = Number.isInteger(level) && level >= 1 ? level : 1;
  return { level: currentLevel, chips: 15 + (currentLevel - 1) * 15, multiplier: currentLevel };
}

/** Restrict the guide to the current ante; it never draws or names a future Boss. */
export function projectBlindGuideRows(currentIndex: number, savedCurrentGoal?: number, bossId?: string | null, effectiveAnte = Math.min(8, Math.floor(currentIndex / 3) + 1)): BlindGuideRow[] {
  return encounterSelectionCards(currentIndex, savedCurrentGoal, bossId, effectiveAnte).map(({ encounter, status, savedGoalDiffers }) => ({
    index: encounter.index,
    ante: encounter.ante,
    name: encounter.name,
    goal: encounter.goal,
    savedGoalDiffers,
    basePayout: BASE_PAYOUTS[encounter.slot],
    status,
  }));
}

export function currentAnteLabel(currentIndex: number, effectiveAnte = Math.min(8, Math.floor(currentIndex / 3) + 1)): string {
  return `Ante ${effectiveAnte}`;
}
