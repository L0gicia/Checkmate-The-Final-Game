/**
 * A pure, opt-in check-category scoring slice.
 *
 * Category bases and per-level increments are transcribed from the active
 * Checks.createChecks catalog in legacy UserStats.cs. Piece chips are passed
 * explicitly: no legacy per-piece amount is silently baked into this rule.
 */
export interface CheckCategory {
  readonly name: string;
  readonly baseChips: number;
  readonly baseMultiplier: number;
  readonly chipsPerLevel: number;
  readonly multiplierPerLevel: number;
}

export const CHECK_CATEGORIES: readonly CheckCategory[] = [
  { name: 'Direct Check', baseChips: 5, baseMultiplier: 1, chipsPerLevel: 10, multiplierPerLevel: 1 },
  { name: 'Capture Check', baseChips: 20, baseMultiplier: 2, chipsPerLevel: 15, multiplierPerLevel: 1 },
  { name: 'Double Check', baseChips: 30, baseMultiplier: 3, chipsPerLevel: 20, multiplierPerLevel: 2 },
  { name: 'Discovered Check', baseChips: 30, baseMultiplier: 4, chipsPerLevel: 30, multiplierPerLevel: 3 },
  { name: 'Promotion Check', baseChips: 35, baseMultiplier: 4, chipsPerLevel: 15, multiplierPerLevel: 2 },
  { name: 'Castling Check', baseChips: 60, baseMultiplier: 7, chipsPerLevel: 30, multiplierPerLevel: 3 },
  { name: 'Cross Check', baseChips: 100, baseMultiplier: 8, chipsPerLevel: 40, multiplierPerLevel: 4 },
  { name: 'En Passant Check', baseChips: 120, baseMultiplier: 12, chipsPerLevel: 35, multiplierPerLevel: 3 },
] as const;

export interface PieceChipInput {
  readonly name: string;
  /** Explicit additive chip contribution for this check. */
  readonly chips: number;
  readonly pieceId?: string;
  readonly square?: string;
}

export interface CheckScoreBreakdown {
  readonly category: string;
  readonly level: number;
  readonly categoryBaseChips: number;
  readonly categoryLevelChips: number;
  readonly pieceChips: readonly { name: string; chips: number; pieceId?: string; square?: string }[];
  readonly pieceChipTotal: number;
  readonly chips: number;
  readonly multiplier: number;
  readonly total: number;
}

/** Level 1 is the catalog base; each later level adds the legacy increment. */
export function scoreCheck(
  category: CheckCategory,
  level: number,
  pieces: readonly PieceChipInput[],
): CheckScoreBreakdown {
  if (!Number.isInteger(level) || level < 1) throw new RangeError('Check level must be an integer of at least 1');
  for (const piece of pieces) {
    if (!Number.isFinite(piece.chips)) throw new RangeError(`Chip input for ${piece.name} must be finite`);
  }
  const categoryLevelChips = (level - 1) * category.chipsPerLevel;
  const multiplier = category.baseMultiplier + (level - 1) * category.multiplierPerLevel;
  const pieceChipTotal = pieces.reduce((sum, piece) => sum + piece.chips, 0);
  const chips = category.baseChips + categoryLevelChips + pieceChipTotal;
  return {
    category: category.name,
    level,
    categoryBaseChips: category.baseChips,
    categoryLevelChips,
    pieceChips: pieces.map(({ name, chips: value, pieceId, square }) => ({ name, chips: value, ...(pieceId ? { pieceId } : {}), ...(square ? { square } : {}) })),
    pieceChipTotal,
    chips,
    multiplier,
    total: chips * multiplier,
  };
}
