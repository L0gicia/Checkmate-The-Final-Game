/**
 * Category data and compatibility wrapper for the pure score engine.
 *
 * Category bases and per-level increments are transcribed from the active
 * Checks.createChecks catalog in legacy UserStats.cs. Piece chips are passed
 * explicitly: no legacy per-piece amount is silently baked into this rule.
 */
import { calculateCheckScore as scoreEngine } from './scoreEngine';
export interface CheckCategory {
  readonly name: string;
  readonly baseChips: number;
  readonly baseMultiplier: number;
  readonly chipsPerLevel: number;
  readonly multiplierPerLevel: number;
}
export const CHECK_CATEGORIES: readonly CheckCategory[] = [
  { name: 'Direct Check', baseChips: 5, baseMultiplier: 1, chipsPerLevel: 10, multiplierPerLevel: 1 },
  { name: 'Discovered Check', baseChips: 30, baseMultiplier: 3, chipsPerLevel: 20, multiplierPerLevel: 2 },
  { name: 'Double Check', baseChips: 30, baseMultiplier: 4, chipsPerLevel: 30, multiplierPerLevel: 3 },
  { name: 'Promotion Check', baseChips: 35, baseMultiplier: 4, chipsPerLevel: 15, multiplierPerLevel: 2 },
  { name: 'Castling Check', baseChips: 60, baseMultiplier: 7, chipsPerLevel: 30, multiplierPerLevel: 3 },
  { name: 'Cross Check', baseChips: 100, baseMultiplier: 8, chipsPerLevel: 40, multiplierPerLevel: 4 },
  { name: 'En Passant Check', baseChips: 120, baseMultiplier: 12, chipsPerLevel: 35, multiplierPerLevel: 3 },
  { name: 'Singly Disambiguated Check', baseChips: 140, baseMultiplier: 14, chipsPerLevel: 40, multiplierPerLevel: 4 },
  { name: 'Doubly Disambiguated Check', baseChips: 160, baseMultiplier: 16, chipsPerLevel: 50, multiplierPerLevel: 3 },
  { name: 'Doubly Disambiguated Bishop Capture Mate', baseChips: 200, baseMultiplier: 20, chipsPerLevel: 100, multiplierPerLevel: 10 },
] as const;

export interface PieceChipInput {
  readonly name: string;
  /** Explicit additive chip contribution for this check. */
  readonly chips: number;
  readonly pieceId?: string;
  readonly square?: string;
  /** Internal Boss-policy marker; modifiers remain owned but do not score. */
  readonly scoringModifiersSuppressed?: boolean;
}

export interface CheckScoreBreakdown {
  readonly category: string;
  readonly level: number;
  readonly categoryBaseChips: number;
  readonly categoryLevelChips: number;
  readonly pieceChips: readonly { name: string; chips: number; pieceId?: string; square?: string; scoringModifiersSuppressed?: boolean }[];
  readonly pieceChipTotal: number;
  readonly chips: number;
  readonly multiplier: number;
  readonly total: number;
  readonly points: number;
  readonly primaryCategory: string;
  readonly tags: readonly import('./classifyCheck').CheckTag[];
  readonly secondaryTags: readonly import('./classifyCheck').CheckTag[];
  readonly operations: readonly import('./scoreEngine').TraceOperation[];
  readonly captureBonus?: { readonly chips: number; readonly multiplier: number; readonly level: number };
  readonly glassActivations?: readonly { readonly pieceId: string; readonly activationIndex: number; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean; readonly editionId?: 'glass' | 'ancient' }[];
  readonly masterCardProgressUpdates?: readonly { readonly instanceId: string; readonly progress: import('./scoreEngine').MasterCardProgress }[];
}

/** Level 1 is the catalog base; each later level adds the legacy increment. */
export function scoreCheck(
  category: CheckCategory,
  level: number,
  pieces: readonly PieceChipInput[],
  tags: readonly import('./classifyCheck').CheckTag[] = [],
): CheckScoreBreakdown {
  if (!Number.isInteger(level) || level < 1) throw new RangeError('Check level must be an integer of at least 1');
  for (const piece of pieces) {
    if (!Number.isFinite(piece.chips)) throw new RangeError(`Chip input for ${piece.name} must be finite`);
  }
  return scoreEngine({ category, level, tags, pieces: pieces.map((piece) => ({ ...piece, type: '' })), captureLevel: 1 });
}
