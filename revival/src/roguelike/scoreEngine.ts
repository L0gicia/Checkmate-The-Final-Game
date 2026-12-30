import type { CheckCategory, PieceChipInput } from './checkScore';
import type { CheckTag } from './classifyCheck';
import type { PieceSymbol, Square } from 'chess.js';
import { seededValue } from './seeded';

export type PieceEditionId = 'tempered' | 'glass' | 'plastic' | 'ancient' | 'magnetic' | 'metal' | 'gold' | 'glitched';
export type PieceAuraId = 'natural' | 'laminated' | 'rainbow';
export type PieceHeadId = 'purple' | 'red' | 'blue' | 'gold';
export type MasterCardRarity = 'common' | 'uncommon' | 'rare' | 'legendary' | 'unresolved';
export type MasterCardPiece = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type MasterCardProgress =
  | { readonly kind: 'evolutionary-scholar'; readonly chessvolutionUses: number }
  | { readonly kind: 'checkmate-collector'; readonly winningMates: number }
  | { readonly kind: 'opening-book'; readonly growth: number; readonly lastEncounterIndex: number | null }
  | { readonly kind: 'shopkeepers-favor'; readonly rerollCashSpent: number }
  | { readonly kind: 'shattered-crown'; readonly destroyedWhitePieceIds: readonly string[] }
  | { readonly kind: 'bounty-hunter-tally'; readonly capturedBlackPieceIds: readonly string[] }
  | { readonly kind: 'dagger-of-greater-good'; readonly sacrificedCardIds: readonly string[]; readonly sacrificedSellValue: number }
  | { readonly kind: 'nepomniatchi-scaling'; readonly additiveMultiplier: number }
  | { readonly kind: 'kasparov-growth'; readonly multiplierFactor: number }
  | { readonly kind: 'nakamura-growth'; readonly chipsFactor: number; readonly lastEncounterIndex: number; readonly lastScoredCheckWhiteMoveNumber: number }
  | { readonly kind: 'anand-growth'; readonly multiplierBonus: number; readonly encounterIndex: number; readonly categories: readonly string[] }
  | { readonly kind: 'sindarov-win-growth'; readonly multiplierBonus: number };

export type MasterCardEffect =
  | { readonly kind: 'matching-chips'; readonly piece: MasterCardPiece; readonly amount: number }
  | { readonly kind: 'matching-multiplier'; readonly piece: MasterCardPiece; readonly amount: number }
  | { readonly kind: 'major-piece-activation'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'nepomniatchi-scaling' }
  | { readonly kind: 'lasker-random-activation'; readonly maximumInclusive: 24 }
  | { readonly kind: 'whole-check-chips'; readonly amount: number }
  | { readonly kind: 'whole-check-multiplier'; readonly amount: number }
  | { readonly kind: 'primary-category-multiplier'; readonly category: 'Direct Check' | 'Discovered Check' | 'Double Check'; readonly amount: number }
  | { readonly kind: 'capture-check-chips'; readonly amount: number }
  | { readonly kind: 'noncapture-check'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'primary-category-bonus'; readonly category: 'Promotion Check' | 'Castling Check'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'checkmate-chips'; readonly amount: number }
  | { readonly kind: 'square-color-bonus'; readonly color: 'light' | 'dark'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'white-move-parity-bonus'; readonly parity: 'even' | 'odd'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'checking-move-index-bonus'; readonly indices: readonly number[]; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'white-move-range-bonus'; readonly from: number; readonly through?: number; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'previous-check-gap-bonus'; readonly trigger: 'within-four-white-moves' | 'six-quiet-white-moves'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'last-check-factor'; readonly factor: number }
  | { readonly kind: 'primary-category-factor'; readonly categories: readonly ('Discovered Check' | 'Double Check' | 'Cross Check' | 'En Passant Check' | 'Singly Disambiguated Check' | 'Doubly Disambiguated Check')[]; readonly factor: number }
  | { readonly kind: 'cash-chip-rate'; readonly chipsPerDollar: number; readonly maxDollars: number }
  | { readonly kind: 'single-slot-factor'; readonly factor: number }
  | { readonly kind: 'consumable-count-factor'; readonly base: number; readonly perConsumable: number }
  | { readonly kind: 'cash-at-most-factor'; readonly maximum: number; readonly factor: number }
  | { readonly kind: 'boss-encounter-factor'; readonly factor: number }
  | { readonly kind: 'modifier-composition-bonus'; readonly condition: 'laminated-count' | 'natural-count'; readonly amountPerPiece: number; readonly cap: number }
  | { readonly kind: 'modifier-composition-factor'; readonly minimum: number; readonly factor: number }
  | { readonly kind: 'occupied-slot-position'; readonly rightmostFactor: number; readonly otherMultiplier: number }
  | { readonly kind: 'occupied-slot-multiplier'; readonly multiplierPerSlot: number }
  | { readonly kind: 'encounter-start-army-factor'; readonly maximumWhitePieces: number; readonly factor: number }
  | { readonly kind: 'reviewed-board-trial'; readonly condition: 'rooks-on-seventh' | 'three-same-piece-type' | 'defended-center-checker' | 'opposite-bishop-colors'; readonly factor: number; readonly otherMultiplier?: number; readonly chips?: number }
  | { readonly kind: 'rare-board-trial'; readonly condition: 'advanced-central-pawns' | 'no-live-queens' | 'opposite-color-bishop-pair'; readonly factor?: number; readonly chipsPerPawn?: number; readonly multiplierPerPawn?: number }
  | { readonly kind: 'primary-level-factor-bonus'; readonly chips: number; readonly incrementPerLevel: number; readonly cap: number }
  | { readonly kind: 'actual-checker-board-factor'; readonly files: readonly ('a' | 'b' | 'g' | 'h')[]; readonly minimumRank: number; readonly maximumRank: number; readonly factor: number }
  | { readonly kind: 'alekhine-battery' }
  | { readonly kind: 'tal-level-up' }
  | { readonly kind: 'morphy-opening-bonus' }
  | { readonly kind: 'hou-yifan-switch' }
  | { readonly kind: 'karpov-quiet-move-factor' }
  | { readonly kind: 'wesley-loss-chips' }
  | { readonly kind: 'tactical-board-trial'; readonly condition: 'smothered-crown' | 'forked-tongue' | 'skewer-line' | 'pin-and-win' | 'back-rank-guillotine'; readonly factor?: number; readonly chipsPerPiece?: number; readonly multiplierPerPiece?: number; readonly cap?: number }
  | { readonly kind: 'activation-synergy'; readonly trigger: 'glass' | 'red-head-retrigger' | 'plastic' | 'unmodified' | 'two-modifier-zones'; readonly chips: number; readonly multiplier: number; readonly factor?: number }
  | { readonly kind: 'queen-seventh-rank-bonus'; readonly specialSquare: Square; readonly specialChips: number; readonly specialMultiplier: number; readonly otherMultiplier: number }
  | { readonly kind: 'pawn-population-advantage'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'material-edge-bonus'; readonly minimumAdvantage: number; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'win-cashout-bonus'; readonly amount: number }
  | { readonly kind: 'scored-check-cash'; readonly amount: number }
  | { readonly kind: 'black-pawn-capture-rebate'; readonly amount: number; readonly cap: number }
  | { readonly kind: 'first-reroll-discount'; readonly amount: number }
  | { readonly kind: 'persistent-card-growth'; readonly progressKind: MasterCardProgress['kind']; readonly initial: number; readonly growth: number; readonly cap: number; readonly operation: 'multiply-multiplier' | 'add-multiplier' | 'add-chips' }
  | { readonly kind: 'dagger-of-greater-good' }
  | { readonly kind: 'castle-keep' }
  | { readonly kind: 'promotion-march' }
  | { readonly kind: 'double-stamp' }
  | { readonly kind: 'shatter-insurance' }
  | { readonly kind: 'board-position-bonus'; readonly trigger: 'moved-piece-center' | 'actual-checker-rim' | 'actual-checker-black-half' | 'actual-slider-long-shot' | 'actual-checker-point-blank' | 'actual-rook-queen-open-file' | 'actual-slider-main-diagonal' | 'moved-white-king-rank-four' | 'white-pawn-ranks-six-seven'; readonly chips: number; readonly multiplier: number; readonly cap?: number }
  | { readonly kind: 'knight-rim-bonus'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'cash-threshold-multiplier'; readonly minimum: number; readonly amount: number }
  | { readonly kind: 'consumable-count-multiplier'; readonly minimum: number; readonly amount: number }
  | { readonly kind: 'aura-activation-bonus'; readonly chips: number; readonly multiplier: number }
  | { readonly kind: 'glass-activation-multiplier'; readonly amount: number }
  | { readonly kind: 'plastic-activation-chips'; readonly amount: number }
  | { readonly kind: 'board-composition-bonus'; readonly condition: 'fianchetto-watch' | 'connected-rooks' | 'passed-pawn-pride' | 'minor-piece-harmony' | 'heavy-artillery' | 'full-ranks' | 'pawn-shield' | 'royal-escort'; readonly chips: number; readonly multiplier: number; readonly perMatchingPiece?: boolean; readonly cap?: number }
  | { readonly kind: 'copy-right' | 'copy-leftmost' }
  | { readonly kind: 'legacy-discovered-multiplier'; readonly amount: number }
  | { readonly kind: 'legacy-capture-chip-factor'; readonly factor: number }
  | { readonly kind: 'boss-suppression' }
  | { readonly kind: 'legendary-kasparov'; readonly initialFactor: number; readonly growth: number }
  | { readonly kind: 'legendary-nakamura'; readonly initialFactor: number; readonly growth: number }
  | { readonly kind: 'legendary-anand'; readonly initialMultiplierBonus: number; readonly growth: number }
  | { readonly kind: 'legendary-sindarov'; readonly oneConditionFactor: number; readonly bothConditionsFactor: number; readonly winGrowth: number }
  | { readonly kind: 'inactive' };
export interface MasterCardDefinition {
  readonly name: string;
  readonly previousNames?: readonly string[];
  readonly description: string;
  readonly rarity: MasterCardRarity;
  readonly rarityValue: number | null;
  readonly price: number;
  readonly sellPrice: number;
  readonly priceConfidence: 'source' | 'owner' | 'prototype';
  readonly rarityConfidence: 'source' | 'owner' | 'unknown';
  readonly eligibilityConfidence: 'source' | 'owner' | 'unknown';
  readonly status: 'eligible' | 'blocked';
  readonly provenance: 'source-supported' | 'owner-approved' | 'revival-prototype';
  readonly source: string | null;
  readonly ownerDecision: string | null;
  readonly packEligible: boolean;
  readonly copyEligible: boolean;
  readonly effect: MasterCardEffect;
}
export interface PieceScoreSource extends PieceChipInput {
  readonly type: PieceSymbol | '';
  readonly extraChipBonuses?: readonly { readonly id: string; readonly label: string; readonly chips: number }[];
  readonly editionId?: PieceEditionId;
  readonly auraId?: PieceAuraId;
  readonly headId?: PieceHeadId;
}
export interface ScoreCardSource { readonly id: string; readonly cardId: MasterCardId; readonly disabled?: boolean; readonly progress?: MasterCardProgress; readonly auraId?: PieceAuraId }
export interface TraceOperation {
  readonly sequence: number;
  readonly phase: 'category' | 'piece' | 'in-hand' | 'master-card' | 'whole-check' | 'final';
  readonly kind: 'add-chips' | 'multiply-chips' | 'add-multiplier' | 'multiply-multiplier' | 'round-points' | 'double-points' | 'glass-activation' | 'random-roll' | 'cash-award';
  readonly sourceId: string;
  readonly sourceLabel: string;
  readonly targetId?: string;
  readonly beforeChips: number;
  readonly afterChips: number;
  readonly beforeMultiplier: number;
  readonly afterMultiplier: number;
  readonly note: string;
  readonly cashDelta?: number;
}
export interface ScoreEngineResult {
  readonly category: string;
  readonly primaryCategory: string;
  readonly tags: readonly CheckTag[];
  readonly secondaryTags: readonly CheckTag[];
  readonly level: number;
  readonly chips: number;
  readonly multiplier: number;
  readonly points: number;
  readonly total: number;
  readonly operations: readonly TraceOperation[];
  readonly pieceChips: readonly PieceChipInput[];
  readonly pieceChipTotal: number;
  readonly categoryBaseChips: number;
  readonly categoryLevelChips: number;
  readonly captureBonus: { readonly chips: number; readonly multiplier: number; readonly level: number };
  readonly glassActivations: readonly { readonly pieceId: string; readonly activationIndex: number; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean; readonly editionId?: 'glass' | 'ancient' }[];
  readonly masterCardProgressUpdates: readonly { readonly instanceId: string; readonly progress: MasterCardProgress }[];
}

// Multipliers are held in thousandths so every state transition is deterministic.
const MULT_SCALE = 1000;
const FACTOR_SCALE = 10000;
const MAX_CHIPS = 1_000_000_000;
const MAX_MULT = 1_000_000_000;
const MAX_POINTS = Number.MAX_SAFE_INTEGER;
function checkedInt(n: number, label: string, max = MAX_CHIPS): number {
  if (!Number.isSafeInteger(n) || n < 0 || n > max) throw new RangeError(`${label} is outside the safe scoring range`);
  return n;
}
function factor(n: number, label: string): number {
  if (!Number.isFinite(n) || n <= 0 || n > 1000) throw new RangeError(`${label} must be positive and bounded`);
  return Math.round(n * FACTOR_SCALE);
}
function squareColor(square?: string): 'light' | 'dark' | undefined {
  if (!square || !/^[a-h][1-8]$/.test(square)) return undefined;
  const file = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  return (file + rank) % 2 === 0 ? 'light' : 'dark'; // a1 is dark.
}
function isOuterRim(square?: string): boolean { return !!square && (/^[ah][1-8]$/.test(square) || /^[a-h][18]$/.test(square)); }
function chebyshevDistance(a: Square, b: Square): number {
  return Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(Number(a[1]) - Number(b[1])));
}

export const PIECE_EDITIONS = {
  tempered: { label: 'Tempered', chips: 2 },
  glass: { label: 'Glass', multiplier: 3, shatterProbability: 0.2 },
  plastic: { label: 'Plastic', chips: 15 },
  ancient: { label: 'Ancient', chipsMultiplier: 2, shatterProbability: 0.2 },
  magnetic: { label: 'Magnetic', multiplierBonus: 3 },
  metal: { label: 'Metal', multiplier: 2 },
  gold: { label: 'Gold', winCashBonus: 3 },
  glitched: { label: 'Glitched', cashChance: 1 / 25, cashAmount: 15, multiplierChance: 1 / 25, multiplierBonus: 30, addedPurchaseValue: 5 },
} as const;
export const PIECE_AURAS = {
  natural: { label: 'Natural', chips: 25 },
  laminated: { label: 'Laminated', multiplierBonus: 10 },
  rainbow: { label: 'Rainbow', multiplier: 1.5 },
} as const;
export const PIECE_HEADS = { purple: { label: 'Purple Head', onCapture: true, randomFamily: 'chaturanga' }, red: { label: 'Red Head', repeat: true }, blue: { label: 'Blue Head', onWin: true, randomFamily: 'chessvolution' }, gold: { label: 'Gold Head', winCashBonus: 3 } } as const;

/** Source/owner checked Master Card authority. Pack output stays disabled until a typed Master Pack is approved. */
export const MASTER_CARD_REGISTRY = Object.freeze({
  'rook-tempering': { name: 'The True Rook', description: 'Each participating checking rook adds 20 chips.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,78; effect 225–228', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-chips', piece: 'r', amount: 20 } },
  'knight-drill': { name: 'The True Knight', description: 'Each participating checking knight adds 30 chips.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,75; effect 213–216', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-chips', piece: 'n', amount: 30 } },
  'true-pawn': { name: 'The True Pawn', description: 'Each participating checking pawn adds 50 chips.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,77,221–224', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-chips', piece: 'p', amount: 50 } },
  'true-bishop': { name: 'The True Bishop', description: 'Each participating checking bishop adds 30 chips.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,76,217–220', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-chips', piece: 'b', amount: 30 } },
  'true-queen': { name: 'The True Queen', description: 'Each participating checking queen adds 15 chips.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,79,229–232', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-chips', piece: 'q', amount: 15 } },
  'false-pawn': { name: 'The False Pawn', description: 'Each participating checking pawn adds 10 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,72,201–204', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-multiplier', piece: 'p', amount: 10 } },
  'false-knight': { name: 'The False Knight', description: 'Each participating checking knight adds 6 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,70,193–196', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-multiplier', piece: 'n', amount: 6 } },
  'false-bishop': { name: 'The False Bishop', description: 'Each participating checking bishop adds 6 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,71,197–200', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-multiplier', piece: 'b', amount: 6 } },
  'false-rook': { name: 'The False Rook', description: 'Each participating checking rook adds 4 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,73,205–208', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-multiplier', piece: 'r', amount: 4 } },
  'false-queen': { name: 'The False Queen', description: 'Each participating checking queen adds 3 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,74,209–212', ownerDecision: null, packEligible: true, copyEligible: true, effect: { kind: 'matching-multiplier', piece: 'q', amount: 3 } },
  'praggnanandhaa-r': { name: 'Praggnanandhaa R', description: 'Copies the pure scoring effect of the immediately right Master Card.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50,107', ownerDecision: 'David confirmed immediate-right copy direction, Dec 26, 2026 12:55 Central', packEligible: true, copyEligible: true, effect: { kind: 'copy-right' } },
  'judit-polgar': { name: 'Judit Polgar', description: 'Copies the pure scoring effect of the leftmost Master Card.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50,108', ownerDecision: 'David confirmed leftmost copy direction, Dec 26, 2026 12:55 Central', packEligible: true, copyEligible: true, effect: { kind: 'copy-leftmost' } },
  'ian-nepomniatchi': { name: 'Ian Nepomniachtchi', previousNames: ['Ian Nepomniatchi'], description: 'Each participating Pawn, Knight, or Bishop activation increases this held card’s additive multiplier by 1, then applies the new value. A participating Rook, Queen, or King resets its scaling to 0. Red Head retriggers are separate activations.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50,82–85,240–246; Pieces.cs:261–310', ownerDecision: 'Owner-approved Rare roster R19 promotion (Dec 26, 2026 12:55 PM CT); historical source declares this card Common. Restores the source type-based scaling/reset without extending Ding Liren behavior. Stateful growth is per owned instance and is not copied.', packEligible: true, copyEligible: false, effect: { kind: 'nepomniatchi-scaling' } },
  'mikhail-botvinnik': { name: 'Mikhail Botvinnik', description: 'Adds 10 chips and 1 multiplier for each live White Pawn on the d or e file, ranks 5–7, capped at four Pawns; once per scored check.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare proposal; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative board trial for R12; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'rare-board-trial', condition: 'advanced-central-pawns', chipsPerPawn: 10, multiplierPerPawn: 1 } },
  'vladimir-kramnik': { name: 'Vladimir Kramnik', description: 'Multiplies by 2 once per scored check only when neither side has a live Queen.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare proposal; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative board trial for R14; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'rare-board-trial', condition: 'no-live-queens', factor: 2 } },
  'bobby-fischer': { name: 'Bobby Fischer', description: 'Multiplies by 1.5 once per scored check when two live White Bishops occupy opposite square colors.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare proposal; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative Bishop Pair trial for R4; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'rare-board-trial', condition: 'opposite-color-bishop-pair', factor: 1.5 } },
  'tigran-petrosian': { name: 'Tigran Petrosian', description: 'Each participating White Rook, Queen, or King activation adds 5 multiplier.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,94,251–254; Pieces.cs:256–310', ownerDecision: 'Pieces.cs maps numeric type 1 to Rook, Queen, and King; legal castling includes the King and castling Rook as participants.', packEligible: true, copyEligible: true, effect: { kind: 'major-piece-activation', chips: 0, multiplier: 5 } },
  'boris-spassky': { name: 'Boris Spassky', description: 'Each participating White Rook, Queen, or King activation adds 25 chips.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:31–50,95,255–258; Pieces.cs:256–310', ownerDecision: 'Pieces.cs maps numeric type 1 to Rook, Queen, and King; legal castling includes the King and castling Rook as participants.', packEligible: true, copyEligible: true, effect: { kind: 'major-piece-activation', chips: 25, multiplier: 0 } },
  'emanuel-lasker': { name: 'Emanuel Lasker', description: 'Each participating checker activation adds a seeded integer from 0 through 24 multiplier; Red Head retriggers receive their own stable activation value.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50,234–237; Score.cs:112,119; deterministic revival seed policy', ownerDecision: 'Preserve source range and per-activation cadence using a pure immutable transaction-keyed value; this does not claim to reproduce the historical unseeded RNG algorithm.', packEligible: true, copyEligible: true, effect: { kind: 'lasker-random-activation', maximumInclusive: 24 } },
  'alexander-alekhine': { name: 'Alexander Alekhine', description: 'Multiplies by 2.5 for a complete Rook–Rook–Queen Alekhine battery checking the Black King, or 1.5 for a checking Rook with an allied Queen immediately behind it.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare trial; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved precise battery geometry trial for R6; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'alekhine-battery' } },
  'hou-yifan': { name: 'Hou Yifan', description: 'On a scored check by a different moved-piece type, adds 30 chips and a stacking +0.25× factor up to ×2; a repeated type resets the factor to ×1.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare trial; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved committed-check moved-piece history trial for R7; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'hou-yifan-switch' } },
  'anatoly-karpov': { name: 'Anatoly Karpov', description: 'Multiplies by 1 + 0.15 per earlier committed ordinary quiet White move in this encounter, capped at ×2.5.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare trial; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved encounter quiet-move count trial for R5; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'karpov-quiet-move-factor' } },
  'wesley-so': { name: 'Wesley So', description: 'Adds max(0, 100 − 20 per previously captured or permanently destroyed White piece this encounter) chips once per scored check.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed provisional Rare trial; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Provisional approved R18 trial; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'wesley-loss-chips' } },
  'mikhail-tal': { name: 'Mikhail Tal', description: 'After each genuinely scored check, has a deterministic 1-in-4 chance to raise that selected category level by one for later scoring.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs historical Tal 1-in-4 category upgrade; deterministic revival transaction key', ownerDecision: 'Preserves source chance and post-score timing with an immutable committed-event roll; no Capture Bonus upgrade or copied level transaction.', packEligible: true, copyEligible: false, effect: { kind: 'tal-level-up' } },
  'paul-morphy': { name: 'Paul Morphy', description: 'On White moves 1–8, adds 10 chips and 1 multiplier for each of up to five undeveloped ordinary Black Knight, Bishop, Rook, or Queen instances still on their original encounter square.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare trial; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative R3 opening development trial; not historical content. Boss-added Black identities are excluded.', packEligible: true, copyEligible: true, effect: { kind: 'morphy-opening-bonus' } },
  'fabiano-caruana': { name: 'Fabiano Caruana', description: 'Adds 25 chips and multiplies by min(3, 1 + 0.25 × (selected primary check level − 1)) once per scored check.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare proposal; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved Deep Preparation trial for R8; uses selected primary category level only.', packEligible: true, copyEligible: true, effect: { kind: 'primary-level-factor-bonus', chips: 25, incrementPerLevel: 0.25, cap: 3 } },
  'alireza-firouzja': { name: 'Alireza Firouzja', description: 'Multiplies by 1.5 once when an actual checking piece is on file a, b, g, or h and rank 6–8.', rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Rare proposal; historical Rare price rule MasterCard.cs:31–50', ownerDecision: 'Approved Flank Attack trial for R20; only actual checkers qualify, not a nonchecking moved participant.', packEligible: true, copyEligible: true, effect: { kind: 'actual-checker-board-factor', files: ['a', 'b', 'g', 'h'], minimumRank: 6, maximumRank: 8, factor: 1.5 } },
  tempo: { name: 'Tempo', previousNames: ['Opening Move'], description: 'Adds 3 multiplier once per scored check.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'whole-check-multiplier', amount: 3 } },
  'sharp-eye': { name: 'Sharp Eye', description: 'Adds 30 chips once per scored check.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'whole-check-chips', amount: 30 } },
  'direct-pressure': { name: 'Direct Pressure', description: 'Adds 3 multiplier when Direct Check is the primary category.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-multiplier', category: 'Direct Check', amount: 3 } },
  'hidden-blade': { name: 'Hidden Blade', description: 'Adds 4 multiplier when Discovered Check is the primary category.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-multiplier', category: 'Discovered Check', amount: 4 } },
  'twin-strike': { name: 'Twin Strike', previousNames: ['Double Trouble'], description: 'Adds 5 multiplier when Double Check is the primary category.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-multiplier', category: 'Double Check', amount: 5 } },
  'captured-spoils': { name: 'Captured Spoils', description: 'Adds 20 chips on a checking capture. Capture bonus and capture cash are unchanged.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'capture-check-chips', amount: 20 } },
  'quiet-check': { name: 'Quiet Check', description: 'Adds 20 chips and 2 multiplier on a noncapture check.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'noncapture-check', chips: 20, multiplier: 2 } },
  'pawns-ambition': { name: 'Pawn’s Ambition', description: 'Adds 30 chips and 6 multiplier when Promotion Check is the primary category.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-bonus', category: 'Promotion Check', chips: 30, multiplier: 6 } },
  drawbridge: { name: 'Drawbridge', description: 'Adds 30 chips and 6 multiplier when Castling Check is the primary category.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-bonus', category: 'Castling Check', chips: 30, multiplier: 6 } },
  'checkmate-flourish': { name: 'Checkmate Flourish', description: 'Adds 35 chips on an actual legal checkmate, before the final mate double.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'checkmate-chips', amount: 35 } },
  'light-square-maestro': { name: 'Light-Square Maestro', description: 'Each participating checker on a light square adds 20 chips and 2 multiplier per activation.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'square-color-bonus', color: 'light', chips: 20, multiplier: 2 } },
  'dark-square-maestro': { name: 'Dark-Square Maestro', description: 'Each participating checker on a dark square adds 20 chips and 2 multiplier per activation.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'square-color-bonus', color: 'dark', chips: 20, multiplier: 2 } },
  'even-tempo': { name: 'Even Tempo', description: 'Adds 3 multiplier once per scored check on an even White move number.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'white-move-parity-bonus', parity: 'even', chips: 0, multiplier: 3 } },
  'odd-tempo': { name: 'Odd Tempo', description: 'Adds 35 chips once per scored check on an odd White move number.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved seven-card Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'white-move-parity-bonus', parity: 'odd', chips: 35, multiplier: 0 } },
  'first-strike': { name: 'First Strike', description: 'Adds 15 chips and 3 multiplier on the first checking move of the encounter.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved timing Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'checking-move-index-bonus', indices: [1], chips: 15, multiplier: 3 } },
  'closing-blow': { name: 'Closing Blow', description: 'Adds 5 multiplier on White’s third or fourth checking move.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved timing Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'checking-move-index-bonus', indices: [3, 4], chips: 0, multiplier: 5 } },
  'opening-salvo': { name: 'Opening Salvo', previousNames: ['Opening Gambit'], description: 'Adds 15 chips and 3 multiplier on White moves 1 through 10.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved timing Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'white-move-range-bonus', from: 1, through: 10, chips: 15, multiplier: 3 } },
  patience: { name: 'Patience', previousNames: ['Endgame Patience'], description: 'Adds 20 chips and 4 multiplier on White move 20 onward.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved timing Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'white-move-range-bonus', from: 20, chips: 20, multiplier: 4 } },
  'center-control': { name: 'Center Control', description: 'Adds 15 chips and 3 multiplier when the moved piece lands in the extended center c3–f6.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'moved-piece-center', chips: 15, multiplier: 3 } },
  'edge-raider': { name: 'Edge Raider', description: 'Adds 15 chips and 3 multiplier when an actual checking piece is on the outer rim.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-checker-rim', chips: 15, multiplier: 3 } },
  'enemy-territory': { name: 'Enemy Territory', description: 'Adds 20 chips when an actual checking piece is on Black’s half, ranks 5–8.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-checker-black-half', chips: 20, multiplier: 0 } },
  'long-shot': { name: 'Long Shot', previousNames: ['Long-Range Sniper'], description: 'Adds 25 chips and 3 multiplier when an actual checking slider is at least 4 squares from Black’s King by Chebyshev distance.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-slider-long-shot', chips: 25, multiplier: 3 } },
  'point-blank-check': { name: 'Point-Blank Check', description: 'Adds 20 chips and 4 multiplier when an actual checking piece is adjacent to Black’s King.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-checker-point-blank', chips: 20, multiplier: 4 } },
  'knight-on-the-rim': { name: 'Knight on the Rim', previousNames: ["Knight's Rim Joke"], description: 'Each participating Knight activation on the outer rim adds 30 chips and 5 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-position Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'knight-rim-bonus', chips: 30, multiplier: 5 } },
  'interest-keeper': { name: 'Interest Keeper', description: 'Adds 3 multiplier once per scored check when pre-move cash is at least $15.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'cash-threshold-multiplier', minimum: 15, amount: 3 } },
  'aura-polish': { name: 'Aura Polish', description: 'Each participating checker activation with a Natural or Laminated aura adds 15 chips and 2 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'aura-activation-bonus', chips: 15, multiplier: 2 } },
  'fragile-flair': { name: 'Fragile Flair', description: 'Each Glass checker activation adds 4 multiplier after its Edition and Aura effects.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'glass-activation-multiplier', amount: 4 } },
  'plastic-fantastic': { name: 'Plastic Fantastic', description: 'Each Plastic checker activation adds 20 chips after its Edition and Aura effects.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'plastic-activation-chips', amount: 20 } },
  'packed-satchel': { name: 'Packed Satchel', previousNames: ['Reserve Bench'], description: 'Adds 2 multiplier once per scored check when the pre-move inventory holds at least one consumable.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'consumable-count-multiplier', minimum: 1, amount: 2 } },
  'fianchetto-watch': { name: 'Fianchetto Watch', description: 'Adds 2 multiplier when White has a Bishop on b2 with a b3 pawn shelter, or a Bishop on g2 with a g3 pawn shelter.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'fianchetto-watch', chips: 0, multiplier: 2 } },
  'connected-rooks': { name: 'Connected Rooks', description: 'Adds 25 chips when any two live White Rooks see each other along an unobstructed shared rank or file.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'connected-rooks', chips: 25, multiplier: 0 } },
  'passed-pawn-pride': { name: 'Passed Pawn Pride', description: 'Each genuine passed White Pawn adds 30 chips, capped at three Pawns.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'passed-pawn-pride', chips: 30, multiplier: 0, perMatchingPiece: true, cap: 3 } },
  'minor-piece-harmony': { name: 'Minor Piece Harmony', description: 'Adds 2 multiplier when White has at least three live Knights and Bishops.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'minor-piece-harmony', chips: 0, multiplier: 2 } },
  'heavy-artillery': { name: 'Heavy Artillery', description: 'Adds 2 multiplier when White has at least three live Rooks and Queens; Kings do not count.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'heavy-artillery', chips: 0, multiplier: 2 } },
  'full-ranks': { name: 'Full Ranks', description: 'Adds 2 multiplier with at least 14 live White pieces on the board, including the King.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'full-ranks', chips: 0, multiplier: 2 } },
  'pawn-shield': { name: 'Pawn Shield', description: 'Each live White Pawn adds 4 chips, capped at eight Pawns.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'pawn-shield', chips: 4, multiplier: 0, perMatchingPiece: true, cap: 8 } },
  'royal-escort': { name: 'Royal Escort', description: 'Adds 2 multiplier when the White King has at least two adjacent friendly pieces.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved board-composition Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-composition-bonus', condition: 'royal-escort', chips: 0, multiplier: 2 } },
  'scholars-lesson': { name: 'Scholar’s Lesson', previousNames: ['Scholar’s Mate Nod'], description: 'A White Queen checking from f7 adds 35 chips and 6 multiplier; otherwise a White Queen checking from another seventh-rank square adds 2 multiplier.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved pure-scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'queen-seventh-rank-bonus', specialSquare: 'f7', specialChips: 35, specialMultiplier: 6, otherMultiplier: 2 } },
  'rush-to-judgment': { name: 'Rush to Judgment', previousNames: ['Fool’s Rush'], description: 'Adds 25 chips and 4 multiplier on White moves 1 through 5.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved pure-scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'white-move-range-bonus', from: 1, through: 5, chips: 25, multiplier: 4 } },
  'pawn-gambit': { name: 'Pawn Gambit', previousNames: ['Queen’s Gambit'], description: 'Adds 20 chips and 3 multiplier when White has fewer live on-board Pawns than Black after the move.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved pure-scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'pawn-population-advantage', chips: 20, multiplier: 3 } },
  'material-edge': { name: 'Material Edge', previousNames: ['Exchange Up'], description: 'Adds 15 chips and 3 multiplier when White’s live on-board standard material exceeds Black’s by at least 2 points (P1, N3, B3, R5, Q9). Kings do not count.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved pure-scoring Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'material-edge-bonus', minimumAdvantage: 2, chips: 15, multiplier: 3 } },
  'pawn-broker': { name: 'Purse', previousNames: ['Pawn Broker'], description: 'Adds $2 on a real encounter win as a separate cash-out line. Draws, skips, and losses pay $0.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved stateful/economy Common Master Card trial cohort.', packEligible: true, copyEligible: false, effect: { kind: 'win-cashout-bonus', amount: 2 } },
  'check-tax': { name: 'Check Tax', description: 'Adds $1 immediately to a separate earned ledger for each committed scored check.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved stateful/economy Common Master Card trial cohort.', packEligible: true, copyEligible: false, effect: { kind: 'scored-check-cash', amount: 1 } },
  'capture-rebate': { name: 'Capture Rebate', description: 'Adds $1 for each actual White capture of a Black Pawn, up to five per encounter.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved stateful/economy Common Master Card trial cohort.', packEligible: true, copyEligible: false, effect: { kind: 'black-pawn-capture-rebate', amount: 1, cap: 5 } },
  'bargain-hunter': { name: 'Bargain Hunter', description: 'Reduces the first successful paid reroll in each shop by $1; rerolls cannot become free or negative.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved stateful/economy Common Master Card trial cohort.', packEligible: true, copyEligible: false, effect: { kind: 'first-reroll-discount', amount: 1 } },
  'tempo-gainer': { name: 'Tempo Gainer', description: 'Adds 3 multiplier once per scored check when an actual White checking move occurred within the preceding four White moves (gap 1–4).', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved committed-move-gap Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'previous-check-gap-bonus', trigger: 'within-four-white-moves', chips: 0, multiplier: 3 } },
  'patient-setup': { name: 'Patient Setup', description: 'Adds 15 chips and 3 multiplier once per scored check after six consecutive nonchecking White moves since the preceding check, or six quiet White moves from encounter start.', rarity: 'common', rarityValue: 0, price: 4, sellPrice: 2, priceConfidence: 'owner', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal', ownerDecision: 'Approved committed-move-gap Common Master Card trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'previous-check-gap-bonus', trigger: 'six-quiet-white-moves', chips: 15, multiplier: 3 } },
  'overtime': { name: 'Overtime', description: 'Multiplies the scored check by 2 when exactly one check remains before the committed move, regardless of category.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'last-check-factor', factor: 2 } },
  'battery-alignment': { name: 'Battery Alignment', description: 'Multiplies the scored check by 1.5 when the primary category is Discovered Check or Double Check.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-factor', categories: ['Discovered Check', 'Double Check'], factor: 1.5 } },
  'crossfire': { name: 'Crossfire', description: 'Multiplies the scored check by 1.75 only when Cross Check is the primary category.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-factor', categories: ['Cross Check'], factor: 1.75 } },
  'en-passant-specialist': { name: 'En Passant Specialist', description: 'Multiplies the scored check by 2 only when En Passant Check is the primary category.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-factor', categories: ['En Passant Check'], factor: 2 } },
  'twin-notation': { name: 'Twin Notation', description: 'Multiplies the scored check by 1.5 when the primary category is Singly or Doubly Disambiguated Check; excludes the secret Doubly Disambiguated Bishop Capture Mate category.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'primary-category-factor', categories: ['Singly Disambiguated Check', 'Doubly Disambiguated Check'], factor: 1.5 } },
  'golden-ledger': { name: 'Golden Ledger', previousNames: ['Zugzwang Ledger'], description: 'Adds 2 chips per whole pre-move dollar held, counting at most $25; adds no multiplier.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'cash-chip-rate', chipsPerDollar: 2, maxDollars: 25 } },
  'empty-throne': { name: 'Empty Throne', description: 'Multiplies the scored check by 2.4 when exactly one held Master Card slot is occupied, including this card; disabled cards still occupy slots.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'single-slot-factor', factor: 2.4 } },
  'evolutionary-scholar': { name: 'Evolutionary Scholar', description: 'Starts at ×1 and grows by +0.12× after each successful use of a Chessvolution card while owned, capped at ×2.8.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; successful Chessvolution card use only.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'evolutionary-scholar', initial: 1, growth: 0.12, cap: 2.8, operation: 'multiply-multiplier' } },
  'opening-book': { name: 'Opening Book', description: 'Starts with +0 multiplier. After its first successfully scored check on White move 1–8 in each encounter, it gains +1 multiplier for later checks, capped at +16.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; growth starts after the triggering score.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'opening-book', initial: 0, growth: 1, cap: 16, operation: 'add-multiplier' } },
  'checkmate-collector': { name: 'Checkmate Collector', description: 'Starts at ×1 and grows by +0.25× after a genuine checkmate that clears the score quota, capped at ×2.75.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; winning checkmate only.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'checkmate-collector', initial: 1, growth: 0.25, cap: 2.75, operation: 'multiply-multiplier' } },
  'shopkeepers-favor': { name: "Shopkeeper’s Favor", description: 'Starts with +0 multiplier and gains +1 for each completed $5 cumulatively spent on paid rerolls while owned, capped at +20.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; paid reroll cash only.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'shopkeepers-favor', initial: 0, growth: 1, cap: 20, operation: 'add-multiplier' } },
  'dagger-of-greater-good': { name: 'The Dagger of the Greater Good', description: 'At Boss encounter start, sacrifices the immediate right held Master Card without sale proceeds and permanently adds half its sell value to each participating checker activation.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'source', status: 'eligible', provenance: 'source-supported', source: 'MasterCard.cs:90,184–188,271; Score.cs:101–118,136–141', ownerDecision: null, packEligible: true, copyEligible: false, effect: { kind: 'dagger-of-greater-good' } },
  'shattered-crown': { name: 'Shattered Crown', description: 'Starts at ×1 and grows by +0.15× for each distinct White piece permanently destroyed while owned, capped at ×2.8; growth applies to later checks.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; permanent White destruction events only.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'shattered-crown', initial: 1, growth: 0.15, cap: 2.8, operation: 'multiply-multiplier' } },
  'bounty-hunter-tally': { name: 'Bounty Hunter’s Tally', description: 'Starts at +0 chips and gains +5 chips for each distinct Black non-Pawn captured by White while owned, capped at +125; growth applies to later checks.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved persistent per-instance growth trial; distinct actual Black non-Pawn captures only.', packEligible: true, copyEligible: true, effect: { kind: 'persistent-card-growth', progressKind: 'bounty-hunter-tally', initial: 0, growth: 5, cap: 125, operation: 'add-chips' } },
  'dividend': { name: 'Dividend', previousNames: ['Interest Compound'], description: 'Adds $2 to a genuine match-win payout when pre-reward cash is at least $25. Draws, skips, and copied payouts do not qualify.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved genuine-win cashout trial; independent from capped interest.', packEligible: true, copyEligible: false, effect: { kind: 'win-cashout-bonus', amount: 2 } },
  'castle-keep': { name: 'Castle Keep', description: 'Multiplies the checking castle move by 2 once. Later scored checks in the same encounter add 5 multiplier after a legal White castle, including a nonchecking castle; resets each encounter.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative U22 event-timing trial.', packEligible: true, copyEligible: true, effect: { kind: 'castle-keep' } },
  'promotion-march': { name: 'Promotion March', description: 'Multiplies an actual scored promotion check by 1.75 once. Each participating activation of a piece promoted earlier in this run adds 5 multiplier; the promotion move does not receive this later bonus.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative U24 event-timing trial.', packEligible: true, copyEligible: true, effect: { kind: 'promotion-march' } },
  'double-stamp': { name: 'Double Stamp', description: 'Repeats the supported Natural (+25 chips) or Laminated (+10 multiplier) Aura bonus once per scored check on the first eligible activation after its normal Aura bonus.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative U35 aura-repeat trial; no modifier or Glass behavior is duplicated.', packEligible: true, copyEligible: true, effect: { kind: 'double-stamp' } },
  'shatter-insurance': { name: 'Shatter Insurance', description: 'Pays $3 once per encounter when an owned White Glass piece actually shatters from a scoring activation; copies do not pay.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative U43 actual-shatter insurance trial.', packEligible: true, copyEligible: false, effect: { kind: 'shatter-insurance' } },
  'consumable-hoarder': { name: 'Consumable Hoarder', description: 'Multiplies the scored check by 1 + 0.4 for each pre-move held consumable (0: ×1, 1: ×1.4, 2: ×1.8).', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'consumable-count-factor', base: 1, perConsumable: 0.4 } },
  'high-roller': { name: 'High Roller', description: 'Multiplies the scored check by 1.5 when pre-move cash is $4 or less.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'cash-at-most-factor', maximum: 4, factor: 1.5 } },
  'boss-slayer': { name: 'Boss Slayer', description: 'Multiplies a scored check by 1.5 during an actual Boss encounter; does not disable the Boss.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'boss-encounter-factor', factor: 1.5 } },
  'open-file-highway': { name: 'Open File Highway', description: 'Multiplies the scored check by 1.5 when an actual checking Rook or Queen attacks the Black King along a file with no Pawn of either color anywhere on that file.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-rook-queen-open-file', chips: 0, multiplier: 1.5 } },
  'long-diagonal': { name: 'Long Diagonal', description: 'Adds 20 chips and multiplies the scored check by 1.5 when an actual checking Bishop or Queen attacks along a1–h8 or h1–a8.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'actual-slider-main-diagonal', chips: 20, multiplier: 1.5 } },
  'kings-march': { name: "King's March", description: 'Multiplies a scored check by 1.5 when White legally moves its King to rank 4 or higher and that move produces the check.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'moved-white-king-rank-four', chips: 0, multiplier: 1.5 } },
  'pawn-storm': { name: 'Pawn Storm', description: 'Adds 15 chips and 2 multiplier for each live White Pawn on ranks 6–7, capped at four Pawns, once per scored check.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved Uncommon board/cash/Boss pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'board-position-bonus', trigger: 'white-pawn-ranks-six-seven', chips: 15, multiplier: 2, cap: 4 } },
  'lacquer-master': { name: 'Lacquer Master', description: 'Adds 2 multiplier per live White Laminated piece, capped at six pieces.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'modifier-composition-bonus', condition: 'laminated-count', amountPerPiece: 2, cap: 6 } },
  'verdant-grove': { name: 'Verdant Grove', description: 'Adds 10 chips per live White Natural piece, capped at eight pieces.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'modifier-composition-bonus', condition: 'natural-count', amountPerPiece: 10, cap: 8 } },
  'mod-collector': { name: 'Mod Collector', description: 'Multiplies the scored check by 1.75 when at least five distinct live White piece IDs have any supported Edition, Aura, or Head.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'modifier-composition-factor', minimum: 5, factor: 1.75 } },
  'glass-resonance': { name: 'Crystal Resonance', previousNames: ['Glass Resonance'], description: 'Adds 25 chips for each actual Glass checker activation after Edition and Aura effects; it does not add or alter shatter rolls.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'activation-synergy', trigger: 'glass', chips: 25, multiplier: 0 } },
  'crimson-echo': { name: 'Crimson Echo', description: 'On an actual Red Head retrigger only, adds 15 chips and 3 multiplier.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'activation-synergy', trigger: 'red-head-retrigger', chips: 15, multiplier: 3 } },
  'polymer-press': { name: 'Polymer Press', previousNames: ['Polycarbonate Shield'], description: 'Adds 5 multiplier for each Plastic checker activation after Edition and Aura effects.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'activation-synergy', trigger: 'plastic', chips: 0, multiplier: 5 } },
  'pure-ivory': { name: 'Pure Ivory', description: 'Adds 20 chips and 3 multiplier per participating activation with no Edition, Aura, or Head; legacy Tempered counts as modified.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'activation-synergy', trigger: 'unmodified', chips: 20, multiplier: 3 } },
  'layered-craft': { name: 'Layered Craft', description: 'Multiplies each participating activation by 1.25 when it has at least two distinct supported modifier zones: Edition, Aura, and Head.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed Gemini proposal; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved modifier-synergy Uncommon pure-scoring trial cohort.', packEligible: true, copyEligible: true, effect: { kind: 'activation-synergy', trigger: 'two-modifier-zones', chips: 0, multiplier: 0, factor: 1.25 } },
  'two-pigs-on-the-seventh': { name: 'Two Pigs on the Seventh', description: 'Once per scored check, two or more distinct live White Rooks on rank 7 multiply the multiplier by 2; exactly one adds 4 multiplier.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U34.', packEligible: true, copyEligible: true, effect: { kind: 'reviewed-board-trial', condition: 'rooks-on-seventh', factor: 2, otherMultiplier: 4 } },
  'position-matters': { name: 'Position Matters', previousNames: ['Mirror Opening'], description: 'Multiplies by 1.5 when this activation occupies the rightmost occupied held slot; otherwise adds 4 multiplier. A copier uses its own held slot.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U46.', packEligible: true, copyEligible: true, effect: { kind: 'occupied-slot-position', rightmostFactor: 1.5, otherMultiplier: 4 } },
  'patron-of-the-arts': { name: 'Patron of the Arts', description: 'Adds 2 multiplier per occupied held Master Card slot, including this card; no rarity bonus.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U47.', packEligible: true, copyEligible: true, effect: { kind: 'occupied-slot-multiplier', multiplierPerSlot: 2 } },
  'apocalypse-prophet': { name: 'Apocalypse Prophet', description: 'Multiplies by 1.5 once per scored check when at least three live White Knights, Bishops, Rooks, or Queens share a type.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U51.', packEligible: true, copyEligible: true, effect: { kind: 'reviewed-board-trial', condition: 'three-same-piece-type', factor: 1.5 } },
  'minimalist-army': { name: 'Minimalist Army', description: 'Multiplies by 1.5 when the committed encounter-start board had at most eight White pieces, including the King.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U52.', packEligible: true, copyEligible: true, effect: { kind: 'encounter-start-army-factor', maximumWhitePieces: 8, factor: 1.5 } },
  'center-anchor': { name: 'Center Anchor', previousNames: ['Central Outpost'], description: 'Adds 20 chips and multiplies by 1.5 once when an actual checking piece occupies d4, e4, d5, or e5 and a live White Pawn geometrically defends that square.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U55.', packEligible: true, copyEligible: true, effect: { kind: 'reviewed-board-trial', condition: 'defended-center-checker', factor: 1.5, chips: 20 } },
  'color-complex': { name: 'Color Complex', previousNames: ['Opposite-Color Chaos'], description: 'Adds 5 multiplier when both sides have Bishops, all live White Bishops share one square color, and all live Black Bishops occupy the opposite color.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed balance decision; historical Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial wording for U56.', packEligible: true, copyEligible: true, effect: { kind: 'reviewed-board-trial', condition: 'opposite-bishop-colors', factor: 1, otherMultiplier: 5 } },
  'smothered-crown': { name: 'Smothered Crown', description: 'Adds 10 chips for each in-board adjacent square occupied by a Black piece, capped at six pieces, once per scored check.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed tactical-board trial; source Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial definition for U27; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'tactical-board-trial', condition: 'smothered-crown', chipsPerPiece: 10, cap: 6 } },
  'forked-tongue': { name: 'Forked Tongue', description: 'Multiplies by 1.5 once when one actual White checker legally attacks the Black King and a Black Queen or Rook.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed tactical-board trial; source Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial definition for U28; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'tactical-board-trial', condition: 'forked-tongue', factor: 1.5 } },
  'skewer-line': { name: 'Skewer Line', description: 'Multiplies by 1.75 once when an actual White checking Bishop, Rook, or Queen has an unobstructed ray through the Black King to a Black Queen or Rook as the first piece beyond it.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed tactical-board trial; source Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial definition for U29; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'tactical-board-trial', condition: 'skewer-line', factor: 1.75 } },
  'pin-and-win': { name: 'Pin & Win', description: 'Adds 15 chips and 5 multiplier per distinct absolutely pinned live Black piece, capped at two pieces, once per scored check.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed tactical-board trial; source Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial definition for U30; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'tactical-board-trial', condition: 'pin-and-win', chipsPerPiece: 15, multiplierPerPiece: 5, cap: 2 } },
  'back-rank-guillotine': { name: 'Back-Rank Guillotine', description: 'Multiplies by 1.5 once on an actual horizontal Rook or Queen check to a Black King on rank 8 when every in-board adjacent rank-7 escape square is occupied by a Black Pawn.', rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed tactical-board trial; source Uncommon price rule MasterCard.cs:31–50', ownerDecision: 'Approved conservative trial definition for U32; not historical content.', packEligible: true, copyEligible: true, effect: { kind: 'tactical-board-trial', condition: 'back-rank-guillotine', factor: 1.5 } },
  'magnus-carlsen': { name: 'Magnus Carlsen', description: 'When held at the actual start of a Boss encounter, suppresses that encounter’s special Boss modifiers while preserving its identity, standard Boss rating, base quota, cash-out, and run progression.', rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, priceConfidence: 'source', rarityConfidence: 'source', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50; owner-approved Legendary roster/effect', ownerDecision: 'Owner-approved Boss suppression; no extra ×1.5 multiplier. Ascension is the exclusive acquisition path.', packEligible: false, copyEligible: false, effect: { kind: 'boss-suppression' } },
  'garry-kasparov': { name: 'Garry Kasparov', description: 'Starts at ×1.5 Mult. After each scored check where at least three distinct live White pieces attack the Black King’s on-board 3×3 neighborhood, or on checkmate, permanently gains +0.25× Mult for later checks with no gameplay cap.', rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50 price rule; owner-approved Legendary trial mechanics, Dec 27', ownerDecision: 'Reviewed Legendary trial; progress applies after the triggering check, once per owned instance and committed scoring event. Growth is uncapped.', packEligible: false, copyEligible: true, effect: { kind: 'legendary-kasparov', initialFactor: 1.5, growth: 0.25 } },
  'hikaru-nakamura': { name: 'Hikaru Nakamura', description: 'Starts at ×1.25 Chips. On the first scored check at White move 10 or earlier, or a later scored check within three White moves of the preceding scored check in the same encounter, permanently gains +0.25× Chips for later checks with no gameplay cap.', rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50 price rule; owner-approved Legendary trial mechanics, Dec 27', ownerDecision: 'Reviewed Legendary trial; only committed scored checks are tracked; progress applies after the triggering check. Growth is uncapped.', packEligible: false, copyEligible: true, effect: { kind: 'legendary-nakamura', initialFactor: 1.25, growth: 0.25 } },
  'javokhir-sindarov': { name: 'Javokhir Sindarov', description: 'Checks are multiplied by ×1 plus accrued win growth when neither trial condition is met, ×1.75 plus accrued win growth when one is met, or ×3.0 plus accrued win growth when both are met: White’s non-Pawn material deficit versus encounter start has worsened by at least three pieces, and the moved checking participant can be legally captured by Black after the check. Each genuine encounter win with the material condition adds +0.25× Mult for later checks, uncapped.', rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'Owner-reviewed corrected Legendary roster; MasterCard.cs:31–50 price rule', ownerDecision: 'Replaces Capablanca. Reviewed trial compares live non-Pawn counts to the actual encounter start; no post-mate capture trigger. Qualifying genuine encounter wins add +0.25× per held instance.', packEligible: false, copyEligible: true, effect: { kind: 'legendary-sindarov', oneConditionFactor: 1.75, bothConditionsFactor: 3, winGrowth: 0.25 } },
  'viswanathan-anand': { name: 'Viswanathan Anand', description: 'Starts with +15 Mult. Permanently gains +8 Mult after the first scored occurrence of each distinct non-Direct primary check category in each encounter, with no gameplay cap; growth applies after the triggering check.', rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, priceConfidence: 'source', rarityConfidence: 'owner', eligibilityConfidence: 'owner', status: 'eligible', provenance: 'owner-approved', source: 'MasterCard.cs:31–50 price rule; owner-approved Legendary trial mechanics, Dec 27', ownerDecision: 'Reviewed Legendary trial; categories are tracked per owned instance and encounter, additive bonus persists across the run. Growth is uncapped.', packEligible: false, copyEligible: true, effect: { kind: 'legendary-anand', initialMultiplierBonus: 15, growth: 8 } },
  'file-scholar': { name: 'File Scholar', description: 'A discovered check adds 2 multiplier.', rarity: 'unresolved', rarityValue: null, price: 6, sellPrice: 3, priceConfidence: 'prototype', rarityConfidence: 'unknown', eligibilityConfidence: 'unknown', status: 'blocked', provenance: 'revival-prototype', source: null, ownerDecision: null, packEligible: false, copyEligible: false, effect: { kind: 'legacy-discovered-multiplier', amount: 2 } },
  'capture-focus': { name: 'Capture Focus', description: 'A capture check multiplies chips by 1.5.', rarity: 'unresolved', rarityValue: null, price: 6, sellPrice: 3, priceConfidence: 'prototype', rarityConfidence: 'unknown', eligibilityConfidence: 'unknown', status: 'blocked', provenance: 'revival-prototype', source: null, ownerDecision: null, packEligible: false, copyEligible: false, effect: { kind: 'legacy-capture-chip-factor', factor: 1.5 } },
} as const satisfies Readonly<Record<string, MasterCardDefinition>>);
export type MasterCardId = keyof typeof MASTER_CARD_REGISTRY;
export const MASTER_CARD_IDS = Object.freeze(Object.keys(MASTER_CARD_REGISTRY) as MasterCardId[]);
export const isMasterCardId = (id: string): id is MasterCardId => Object.hasOwn(MASTER_CARD_REGISTRY, id);
export const MASTER_CARD_DEFINITIONS = MASTER_CARD_REGISTRY;

type MasterCardPhase = 'piece' | 'whole-check' | 'copy';
function masterCardPhase(effect: MasterCardEffect): MasterCardPhase {
  if (effect.kind === 'copy-right' || effect.kind === 'copy-leftmost') return 'copy';
  if (effect.kind === 'square-color-bonus') return 'piece';
  return effect.kind === 'whole-check-chips' || effect.kind === 'whole-check-multiplier' || effect.kind === 'primary-category-multiplier' || effect.kind === 'capture-check-chips' || effect.kind === 'noncapture-check' || effect.kind === 'primary-category-bonus' || effect.kind === 'checkmate-chips' || effect.kind === 'white-move-parity-bonus' || effect.kind === 'checking-move-index-bonus' || effect.kind === 'white-move-range-bonus' || effect.kind === 'previous-check-gap-bonus' || effect.kind === 'last-check-factor' || effect.kind === 'primary-category-factor' || effect.kind === 'cash-chip-rate' || effect.kind === 'single-slot-factor' || effect.kind === 'consumable-count-factor' || effect.kind === 'cash-at-most-factor' || effect.kind === 'boss-encounter-factor' || effect.kind === 'modifier-composition-bonus' || effect.kind === 'modifier-composition-factor' || effect.kind === 'occupied-slot-position' || effect.kind === 'occupied-slot-multiplier' || effect.kind === 'encounter-start-army-factor' || effect.kind === 'reviewed-board-trial' || effect.kind === 'rare-board-trial' || effect.kind === 'primary-level-factor-bonus' || effect.kind === 'actual-checker-board-factor' || effect.kind === 'tactical-board-trial' || effect.kind === 'queen-seventh-rank-bonus' || effect.kind === 'pawn-population-advantage' || effect.kind === 'material-edge-bonus' || effect.kind === 'board-position-bonus' || effect.kind === 'cash-threshold-multiplier' || effect.kind === 'consumable-count-multiplier' || effect.kind === 'board-composition-bonus' || effect.kind === 'persistent-card-growth' || effect.kind === 'castle-keep' || effect.kind === 'promotion-march' || effect.kind === 'alekhine-battery' || effect.kind === 'hou-yifan-switch' || effect.kind === 'karpov-quiet-move-factor' || effect.kind === 'wesley-loss-chips' || effect.kind === 'morphy-opening-bonus' || effect.kind === 'legendary-kasparov' || effect.kind === 'legendary-nakamura' || effect.kind === 'legendary-anand' || effect.kind === 'legendary-sindarov' ? 'whole-check' : 'piece';
}

export interface ScoreEngineInput {
  readonly category: CheckCategory;
  readonly tags: readonly CheckTag[];
  readonly level: number;
  readonly pieces: readonly PieceScoreSource[];
  readonly masterCards?: readonly ScoreCardSource[];
  readonly captureLevel?: number;
  readonly glassActivations?: readonly { readonly pieceId: string; readonly activationIndex: number; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean; readonly editionId?: 'glass' | 'ancient' }[];
  readonly checkmate?: boolean;
  readonly whiteMoveNumber?: number;
  readonly checkingMoveNumber?: number;
  readonly checksLeft?: number;
  readonly bossEncounter?: boolean;
  readonly encounterIndex?: number;
  readonly previousCheckingWhiteMoveNumber?: number | null;
  readonly whiteCheckHistoryComplete?: boolean;
  readonly boardPosition?: { readonly movedPieceSquare: Square; readonly movedPieceType: PieceSymbol; readonly blackKingSquare: Square; readonly actualCheckers: readonly { readonly square: Square; readonly type: PieceSymbol }[]; readonly whitePieces: readonly { readonly square: Square; readonly type: PieceSymbol }[]; readonly blackPieces: readonly { readonly square: Square; readonly type: PieceSymbol }[]; readonly whiteModifierPieces?: readonly { readonly pieceId: string; readonly editionId?: PieceEditionId; readonly auraId?: PieceAuraId; readonly headId?: PieceHeadId; readonly scoringModifiersSuppressed?: boolean }[]; readonly legalMajorCapturesByChecker?: readonly { readonly checkerSquare: Square; readonly targetSquare: Square }[]; readonly nonPawnMaterialDeficitWorsenedBy?: number; readonly movedPieceCanBeLegallyCapturedByBlack?: boolean };
  readonly preMoveCash?: number;
  readonly preMoveConsumableCount?: number;
  readonly encounterStartWhitePieceCount?: number;
  readonly castleMove?: boolean;
  readonly castledEarlier?: boolean;
  readonly promotionMove?: boolean;
  readonly promotedPieceIds?: readonly string[] | null;
  readonly currentPromotionPieceId?: string;
  readonly laskerActivationContext?: { readonly seed: string; readonly transactionKey: string };
  readonly editionActivationContext?: { readonly seed: string; readonly transactionKey: string };
  /** Number of held studies matching the selected check; supplied only by the committed run path when Check Theorist is owned. */
  readonly checkTheoristStudyCount?: number;
  readonly priorScoredCheckPieceType?: PieceSymbol | null;
  readonly houYifanSwitchCount?: number | null;
  readonly ordinaryQuietWhiteMoves?: number | null;
  readonly priorWhitePieceLosses?: number | null;
  readonly undevelopedBlackPieceCount?: number | null;
}

function boardSquare(file: number, rank: number): Square | undefined {
  return file >= 0 && file < 8 && rank >= 1 && rank <= 8 ? `${String.fromCharCode(97 + file)}${rank}` as Square : undefined;
}
function whitePieceAttacksSquare(piece: { readonly square: Square; readonly type: PieceSymbol }, target: Square, occupied: ReadonlySet<Square>): boolean {
  const df = target.charCodeAt(0) - piece.square.charCodeAt(0);
  const dr = Number(target[1]) - Number(piece.square[1]);
  const af = Math.abs(df); const ar = Math.abs(dr);
  if (piece.type === 'p') return dr === 1 && af === 1;
  if (piece.type === 'n') return af * ar === 2;
  if (piece.type === 'k') return Math.max(af, ar) === 1;
  const diagonal = af === ar && af > 0;
  const orthogonal = (df === 0 || dr === 0) && af + ar > 0;
  if (piece.type === 'b' && !diagonal || piece.type === 'r' && !orthogonal || piece.type === 'q' && !diagonal && !orthogonal) return false;
  if (!diagonal && !orthogonal) return false;
  const stepFile = Math.sign(df); const stepRank = Math.sign(dr);
  let file = piece.square.charCodeAt(0) - 97 + stepFile; let rank = Number(piece.square[1]) + stepRank;
  while (file !== target.charCodeAt(0) - 97 || rank !== Number(target[1])) {
    const middle = boardSquare(file, rank);
    if (!middle || occupied.has(middle)) return false;
    file += stepFile; rank += stepRank;
  }
  return true;
}
function whiteAttackersInBlackKingNeighborhood(position: ScoreEngineInput['boardPosition']): number {
  if (!position) return 0;
  const kingFile = position.blackKingSquare.charCodeAt(0) - 97;
  const kingRank = Number(position.blackKingSquare[1]);
  const neighborhood = new Set<Square>();
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
    const square = boardSquare(kingFile + df, kingRank + dr);
    if (square) neighborhood.add(square);
  }
  const occupied = new Set<Square>([...position.whitePieces, ...position.blackPieces].map(({ square }) => square));
  return position.whitePieces.filter((piece) => [...neighborhood].some((square) => whitePieceAttacksSquare(piece, square, occupied))).length;
}

/** Pure ordered calculation. Card inventory/order is input data; no event, cash or RNG is consumed. */
export function calculateCheckScore(input: ScoreEngineInput): ScoreEngineResult {
  const { category, tags, level } = input;
  checkedInt(category.baseChips, 'Category chips');
  checkedInt(category.chipsPerLevel, 'Category level chips');
  if (!Number.isSafeInteger(level) || level < 1 || level > 1000) throw new RangeError('Check level must be a bounded positive integer');
  const ops: TraceOperation[] = [];
  let chips = 0;
  let mult = 0;
  const add = (phase: TraceOperation['phase'], kind: TraceOperation['kind'], sourceId: string, sourceLabel: string, targetId: string | undefined, chipDelta: number, multDelta: number, note: string) => {
    const beforeChips = chips; const beforeMultiplier = mult;
    if (kind === 'add-chips') chips = checkedInt(chips + chipDelta, 'Chip total');
    if (kind === 'multiply-chips') chips = checkedInt(Math.round(chips * chipDelta / FACTOR_SCALE), 'Chip total');
    if (kind === 'add-multiplier') mult = checkedInt(mult + multDelta, 'Multiplier', MAX_MULT);
    if (kind === 'multiply-multiplier') mult = checkedInt(Math.round(mult * multDelta / FACTOR_SCALE), 'Multiplier', MAX_MULT);
    ops.push(Object.freeze({ sequence: ops.length + 1, phase, kind, sourceId, sourceLabel, ...(targetId ? { targetId } : {}), beforeChips, afterChips: chips, beforeMultiplier: beforeMultiplier / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note }));
  };
  const traceRoll = (sourceId: string, sourceLabel: string, targetId: string, note: string, cashDelta?: number) => {
    ops.push(Object.freeze({ sequence: ops.length + 1, phase: 'piece' as const, kind: cashDelta === undefined ? 'random-roll' as const : 'cash-award' as const, sourceId, sourceLabel, targetId,
      beforeChips: chips, afterChips: chips, beforeMultiplier: mult / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note, ...(cashDelta !== undefined ? { cashDelta } : {}) }));
  };
  // Category base then every Chessvolution level increment is a discrete trace step.
  add('category', 'add-chips', `category:${category.name}`, category.name, `category:${category.name}`, category.baseChips, 0, 'Category base chips');
  add('category', 'add-multiplier', `category:${category.name}`, category.name, `category:${category.name}`, 0, checkedInt(Math.round(category.baseMultiplier * MULT_SCALE), 'Category multiplier', MAX_MULT), 'Category base multiplier');
  if (level > 1) add('category', 'add-chips', `category:${category.name}:level:${level}`, category.name, `category:${category.name}`, (level - 1) * category.chipsPerLevel, 0, `Chessvolution level ${level}`);
  const levelMult = (level - 1) * category.multiplierPerLevel;
  if (levelMult) add('category', 'add-multiplier', `category:${category.name}`, category.name, undefined, 0, levelMult * MULT_SCALE, `Chessvolution level ${level}`);

  const captureLevel = tags.includes('capture') ? Math.max(1, input.captureLevel ?? 1) : 0;
  const captureChips = captureLevel ? 15 * captureLevel : 0;
  const captureMultiplier = captureLevel;
  if (captureLevel) {
    add('category', 'add-chips', 'capture-bonus', 'Capture bonus', 'capture-bonus', captureChips, 0, `Independent Capture bonus level ${captureLevel}`);
    add('category', 'add-multiplier', 'capture-bonus', 'Capture bonus', 'capture-bonus', 0, captureMultiplier * MULT_SCALE, `Independent Capture bonus level ${captureLevel}`);
  }

  const orderedPieces = [...input.pieces].sort((a, b) => (a.square ?? '').localeCompare(b.square ?? '') || (a.pieceId ?? '').localeCompare(b.pieceId ?? ''));
  const seenIds = new Set<string>();
  // Resolve against one immutable inventory-order snapshot. Copy traversal follows stable IDs,
  // keeps disabled slots in their positions, and never changes owned inventory.
  const cards = [...(input.masterCards ?? [])];
  const auraRepeatUsed = new Set<string>();
  const nepomniatchiScaling = new Map(cards.filter((card) => card.cardId === 'ian-nepomniatchi').map((card) => [card.id, card.progress?.kind === 'nepomniatchi-scaling' ? card.progress.additiveMultiplier : 0]));
  const legendaryProgressUpdates = new Map<string, MasterCardProgress>();
  const legendaryUpdatedInstances = new Set<string>();
  const encounterIndex = Number.isSafeInteger(input.encounterIndex) && input.encounterIndex! >= 0 ? input.encounterIndex! : 0;
  const whiteKingNeighborhoodAttackers = whiteAttackersInBlackKingNeighborhood(input.boardPosition);
  const resolveTerminalEffect = (root: ScoreCardSource): { definition: MasterCardDefinition; path: readonly string[]; card: ScoreCardSource } | undefined => {
    const visit = (card: ScoreCardSource, visited: readonly string[]): { definition: MasterCardDefinition; path: readonly string[]; card: ScoreCardSource } | undefined => {
      if (card.disabled || visited.includes(card.id)) return undefined;
      const path = [...visited, card.id];
      const definition = MASTER_CARD_REGISTRY[card.cardId];
      const effect = definition.effect;
      if (effect.kind !== 'copy-right' && effect.kind !== 'copy-leftmost') return { definition, path, card };
      const index = cards.indexOf(card);
      const target = effect.kind === 'copy-right' ? cards[index + 1] : cards[0];
      if (!target || target === card || target.disabled || !MASTER_CARD_REGISTRY[target.cardId].copyEligible || path.includes(target.id)) return undefined;
      return visit(target, path);
    };
    return visit(root, []);
  };
  const committedGlassResults = input.glassActivations;
  for (const p of orderedPieces) {
    const id = p.pieceId ?? `unidentified:${p.square ?? p.name}`;
    if (seenIds.has(id)) throw new RangeError(`Duplicate checking piece ID ${id}`);
    seenIds.add(id);
    checkedInt(p.chips, `${p.name} chips`);
    const results = committedGlassResults?.filter((result) => result.pieceId === id) ?? [];
    let resultCursor = 0;
    const activation = (retrigger: boolean): boolean => {
      const shatterEdition = !p.scoringModifiersSuppressed && (p.editionId === 'glass' || p.editionId === 'ancient') ? p.editionId : undefined;
      const glassResult = shatterEdition && committedGlassResults !== undefined ? results[resultCursor++] : undefined;
      if (shatterEdition && committedGlassResults !== undefined && !glassResult) return true;
      const suffix = retrigger ? `:red-retrigger:${id}` : '';
      const source = (base: string) => `${base}${suffix}`;
      const note = (value: string) => retrigger ? `Red Head retrigger: ${value}` : value;
      let pendingGlassTrace: { activationIndex: number; outcome: string } | undefined;
      add('piece', 'add-chips', retrigger ? `piece:${id}${suffix}` : id, p.name, id, p.chips, 0, note('Checking piece base chips'));
      for (const bonus of p.extraChipBonuses ?? []) add('piece', 'add-chips', source(bonus.id), bonus.label, id, bonus.chips, 0, note('Persistent piece-chip bonus'));
      if (!p.scoringModifiersSuppressed && p.editionId === 'tempered') add('piece', 'add-chips', source(`edition:${id}`), 'Tempered edition', id, PIECE_EDITIONS.tempered.chips, 0, note('Edition chips'));
      if (!p.scoringModifiersSuppressed && p.editionId === 'plastic') add('piece', 'add-chips', source(`edition:${id}`), 'Plastic edition', id, PIECE_EDITIONS.plastic.chips, 0, note('Edition chips'));
      if (!p.scoringModifiersSuppressed && p.editionId === 'magnetic') add('piece', 'add-multiplier', source(`edition:${id}`), 'Magnetic edition', id, 0, PIECE_EDITIONS.magnetic.multiplierBonus * MULT_SCALE, note('Edition multiplier bonus'));
      if (!p.scoringModifiersSuppressed && p.editionId === 'ancient') add('piece', 'multiply-chips', source(`edition:${id}`), 'Ancient edition', id, factor(PIECE_EDITIONS.ancient.chipsMultiplier, 'Edition chip factor'), 0, note('Edition multiplies this activation’s chips'));
      if (!p.scoringModifiersSuppressed && p.editionId === 'glitched' && input.editionActivationContext) {
        const activationIndex = retrigger ? 2 : 1;
        const transactionSeed = `${input.editionActivationContext.seed}:${input.editionActivationContext.transactionKey}:${id}:${activationIndex}`;
        const cashSucceeded = seededValue(transactionSeed, 'glitched-cash', 0) < PIECE_EDITIONS.glitched.cashChance;
        const multiplierSucceeded = seededValue(transactionSeed, 'glitched-multiplier', 0) < PIECE_EDITIONS.glitched.multiplierChance;
        traceRoll(source(`edition:${id}:glitched-cash`), 'Glitched cash roll', id, `Independent 1-in-25 cash roll ${cashSucceeded ? 'succeeded' : 'did not trigger'} on activation ${activationIndex}.`);
        if (cashSucceeded) traceRoll(source(`edition:${id}:glitched-cash-award`), 'Glitched cash award', id, `+$${PIECE_EDITIONS.glitched.cashAmount} cash, attributed to this scored activation.`, PIECE_EDITIONS.glitched.cashAmount);
        traceRoll(source(`edition:${id}:glitched-multiplier`), 'Glitched multiplier roll', id, `Independent 1-in-25 multiplier roll ${multiplierSucceeded ? 'succeeded' : 'did not trigger'} on activation ${activationIndex}.`);
        if (multiplierSucceeded) add('piece', 'add-multiplier', source(`edition:${id}:glitched-multiplier`), 'Glitched Edition', id, 0, PIECE_EDITIONS.glitched.multiplierBonus * MULT_SCALE, note('Independent 1-in-25 roll added +30 multiplier'));
      }
      if (!p.scoringModifiersSuppressed && (p.editionId === 'glass' || p.editionId === 'ancient')) {
        const activationIndex = glassResult?.activationIndex ?? (retrigger ? 2 : 1);
        if (p.editionId === 'glass') add('piece', 'multiply-multiplier', source(`edition:${id}`), 'Glass edition', id, 0, factor(PIECE_EDITIONS.glass.multiplier, 'Edition multiplier'), note('Edition multiplies the current multiplier'));
        if (glassResult) {
          const label = p.editionId === 'ancient' ? 'Ancient' : 'Glass';
          const outcome = glassResult.cancelledByKingSafety
            ? `20% shatter roll succeeded; removal was canceled because it would expose the White king. ${label} remains intact; the roll stays consumed.`
            : glassResult.shattered
              ? `20% shatter roll succeeded; the current activation completes, then this piece is permanently destroyed and receives no later activation. Edition: ${label}.`
              : '20% shatter roll did not trigger.';
          pendingGlassTrace = { activationIndex, outcome };
        }
      }
      if (!p.scoringModifiersSuppressed && p.auraId === 'natural') add('piece', 'add-chips', source(`aura:${id}`), 'Natural aura', id, PIECE_AURAS.natural.chips, 0, note('Aura chips'));
      if (!p.scoringModifiersSuppressed && p.auraId === 'laminated') add('piece', 'add-multiplier', source(`aura:${id}`), 'Laminated aura', id, 0, PIECE_AURAS.laminated.multiplierBonus * MULT_SCALE, note('Aura multiplier bonus'));
      if (!p.scoringModifiersSuppressed && p.auraId === 'rainbow') add('piece', 'multiply-multiplier', source(`aura:${id}`), 'Rainbow aura', id, 0, factor(PIECE_AURAS.rainbow.multiplier, 'Aura multiplier'), note('Aura multiplies the current multiplier'));
      const applyMasterCard = (card: ScoreCardSource, phase: MasterCardPhase): void => {
        const resolved = resolveTerminalEffect(card);
        if (!resolved || masterCardPhase(resolved.definition.effect) !== phase && !(resolved.definition.effect.kind === 'promotion-march' && phase === 'piece')) return;
        const { definition, path } = resolved;
        const effect = definition.effect;
        const sourceIdFor = (base: string) => `${path.length > 1 ? path.join('->') : base}${suffix}`;
        const withCopyNote = (message: string) => note(path.length > 1 ? `Copied by ${path.slice(0, -1).join(' → ')}: ${message}` : message);
        if (effect.kind === 'matching-chips' && p.type === effect.piece) {
          add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.amount, 0, withCopyNote(`Matching ${p.name} adds ${effect.amount} chips`));
        } else if (effect.kind === 'matching-multiplier' && p.type === effect.piece) {
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.amount * MULT_SCALE, withCopyNote(`Matching ${p.name} adds ${effect.amount} multiplier`));
        } else if (effect.kind === 'major-piece-activation' && (p.type === 'r' || p.type === 'q' || p.type === 'k')) {
          if (effect.chips) add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.chips, 0, withCopyNote(`Participating White ${p.name} major-piece activation`));
          if (effect.multiplier) add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.multiplier * MULT_SCALE, withCopyNote(`Participating White ${p.name} major-piece activation`));
        } else if (effect.kind === 'nepomniatchi-scaling') {
          const next = p.type === 'p' || p.type === 'n' || p.type === 'b'
            ? (nepomniatchiScaling.get(card.id) ?? 0) + 1
            : p.type === 'r' || p.type === 'q' || p.type === 'k' ? 0 : nepomniatchiScaling.get(card.id) ?? 0;
          nepomniatchiScaling.set(card.id, next);
          if (p.type === 'p' || p.type === 'n' || p.type === 'b') add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, next * MULT_SCALE, withCopyNote(`Minor-piece activation grows this owned card to +${next} multiplier, then applies it`));
        } else if (effect.kind === 'lasker-random-activation' && input.laskerActivationContext) {
          const activationIndex = retrigger ? 2 : 1;
          const transactionSeed = `${input.laskerActivationContext.seed}:${input.laskerActivationContext.transactionKey}:${card.id}:${id}:${activationIndex}`;
          const amount = Math.floor(seededValue(transactionSeed, 'effects', 0) * (effect.maximumInclusive + 1));
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, amount * MULT_SCALE,
            withCopyNote(`Seeded per-activation multiplier +${amount}; stable for this committed move, held instance, checker, and activation`));
        } else if (effect.kind === 'legacy-discovered-multiplier' && tags.includes('discovered')) {
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, `category:${category.name}`, 0, effect.amount * MULT_SCALE, withCopyNote('Discovered check bonus'));
        } else if (effect.kind === 'legacy-capture-chip-factor' && tags.includes('capture')) {
          add('master-card', 'multiply-chips', sourceIdFor(card.id), definition.name, `category:${category.name}`, factor(effect.factor, 'Capture multiplier'), 0, withCopyNote(`Capture check ×${effect.factor} chips`));
        } else if (effect.kind === 'square-color-bonus' && squareColor(p.square) === effect.color) {
          add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.chips, 0, withCopyNote(`${p.square} is a ${effect.color} square; checker activation bonus`));
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.multiplier * MULT_SCALE, withCopyNote(`${p.square} is a ${effect.color} square; checker activation bonus`));
        } else if (effect.kind === 'knight-rim-bonus' && p.type === 'n' && isOuterRim(p.square)) {
          add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.chips, 0, withCopyNote(`${p.square} Knight is on the outer rim; checker activation bonus`));
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.multiplier * MULT_SCALE, withCopyNote(`${p.square} Knight is on the outer rim; checker activation bonus`));
        } else if (effect.kind === 'aura-activation-bonus' && (p.auraId === 'natural' || p.auraId === 'laminated')) {
          add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.chips, 0, withCopyNote(`${p.auraId} aura activation bonus`));
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.multiplier * MULT_SCALE, withCopyNote(`${p.auraId} aura activation bonus`));
        } else if (effect.kind === 'glass-activation-multiplier' && p.editionId === 'glass') {
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.amount * MULT_SCALE, withCopyNote('Glass activation bonus after Edition and Aura; additive, not multiplied by Glass'));
        } else if (effect.kind === 'plastic-activation-chips' && p.editionId === 'plastic') {
          add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.amount, 0, withCopyNote('Plastic activation bonus after Edition and Aura'));
        } else if (effect.kind === 'dagger-of-greater-good' && card.progress?.kind === 'dagger-of-greater-good' && card.progress.sacrificedSellValue > 0) {
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, card.progress.sacrificedSellValue * MULT_SCALE / 2, withCopyNote(`Sacrificed sell value $${card.progress.sacrificedSellValue}; half applies to this checker activation`));
        } else if (effect.kind === 'promotion-march' && p.pieceId && p.pieceId !== input.currentPromotionPieceId && input.promotedPieceIds?.includes(p.pieceId)) {
          add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, 5 * MULT_SCALE, withCopyNote('This stable White piece identity promoted earlier in the run'));
        } else if (effect.kind === 'double-stamp' && (p.auraId === 'natural' || p.auraId === 'laminated') && !auraRepeatUsed.has(card.id)) {
          auraRepeatUsed.add(card.id);
          if (p.auraId === 'natural') add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, PIECE_AURAS.natural.chips, 0, withCopyNote('Repeats the supported Natural aura bonus once this check after normal Aura'));
          else add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, PIECE_AURAS.laminated.multiplierBonus * MULT_SCALE, withCopyNote('Repeats the supported Laminated aura bonus once this check after normal Aura'));
        } else if (effect.kind === 'activation-synergy') {
          const zoneCount = Number(!!p.editionId) + Number(!!p.auraId) + Number(!!p.headId);
          const applies = effect.trigger === 'glass' ? p.editionId === 'glass'
            : effect.trigger === 'red-head-retrigger' ? retrigger && p.headId === 'red'
              : effect.trigger === 'plastic' ? p.editionId === 'plastic'
                : effect.trigger === 'unmodified' ? !p.editionId && !p.auraId && !p.headId
                  : zoneCount >= 2;
          if (applies) {
            if (effect.factor !== undefined) add('master-card', 'multiply-multiplier', sourceIdFor(card.id), definition.name, id, 0,
              factor(effect.factor, 'Modifier synergy factor'), withCopyNote('Two or more distinct modifier zones on this activation'));
            else {
              if (effect.chips) add('master-card', 'add-chips', sourceIdFor(card.id), definition.name, id, effect.chips, 0, withCopyNote('Modifier synergy activation chips'));
              if (effect.multiplier) add('master-card', 'add-multiplier', sourceIdFor(card.id), definition.name, id, 0, effect.multiplier * MULT_SCALE, withCopyNote('Modifier synergy activation multiplier'));
            }
          }
        }
      };
      for (const card of cards) applyMasterCard(card, 'piece');
      if (pendingGlassTrace) add('piece', 'glass-activation', `${p.editionId}:${id}:activation:${pendingGlassTrace.activationIndex}`, `${p.editionId === 'ancient' ? 'Ancient' : 'Glass'} activation`, id, 0, 0, pendingGlassTrace.outcome);
      return Boolean(glassResult?.shattered);
    };
    const primaryShattered = activation(false);
    if (p.headId === 'red' && !p.scoringModifiersSuppressed && !primaryShattered) activation(true);
  }

  // Metal scores once per surviving live White Metal identity after all checker
  // and Red Head activations, before the whole-check Master Card phase.
  const inHandIds = new Set<string>();
  for (const piece of input.boardPosition?.whiteModifierPieces ?? []) {
    if (piece.scoringModifiersSuppressed || piece.editionId !== 'metal' || !piece.pieceId || inHandIds.has(piece.pieceId)) continue;
    inHandIds.add(piece.pieceId);
    add('in-hand', 'multiply-multiplier', `in-hand:metal:${piece.pieceId}`, 'Metal edition', piece.pieceId, 0,
      factor(PIECE_EDITIONS.metal.multiplier, 'Metal in-hand multiplier'), 'One surviving live White Metal piece in the in-hand phase');
  }

  // Whole-check Master Cards resolve once after every checker activation (including Red Head)
  // and before points rounding. They are never multiplied by checker count or retriggers.
  const applyResolvedWholeCheckCard = (card: ScoreCardSource, resolved: NonNullable<ReturnType<typeof resolveTerminalEffect>>): void => {
    const { definition, path, card: terminalCard } = resolved;
    const effect = definition.effect;
    const sourceId = path.length > 1 ? path.join('->') : card.id;
    const note = path.length > 1 ? `Copied by ${path.slice(0, -1).join(' → ')}: ` : '';
    const target = `check:${category.name}`;
    // Slot-sensitive copied effects use the copier's slot, because `card` is the
    // original held instance even when its terminal effect resolves elsewhere.
    const activationSlot = cards.indexOf(card);
    if (effect.kind === 'whole-check-chips') add('whole-check', 'add-chips', sourceId, definition.name, target, effect.amount, 0, `${note}Once for this scored check`);
    else if (effect.kind === 'whole-check-multiplier') add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.amount * MULT_SCALE, `${note}Once for this scored check`);
    else if (effect.kind === 'primary-category-multiplier' && category.name === effect.category) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.amount * MULT_SCALE, `${note}Primary ${effect.category} check`);
    else if (effect.kind === 'capture-check-chips' && tags.includes('capture')) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.amount, 0, `${note}Checking capture; independent of capture bonus and cash`);
    else if (effect.kind === 'noncapture-check' && !tags.includes('capture')) {
      add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}Noncapture scored check`);
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}Noncapture scored check`);
    } else if (effect.kind === 'primary-category-bonus' && category.name === effect.category) {
      add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}Primary ${effect.category} check`);
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}Primary ${effect.category} check`);
    } else if (effect.kind === 'checkmate-chips' && input.checkmate) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.amount, 0, `${note}Actual legal checkmate, before final mate double`);
    else if (effect.kind === 'white-move-parity-bonus' && Number.isSafeInteger(input.whiteMoveNumber) && input.whiteMoveNumber! > 0 && (input.whiteMoveNumber! % 2 === 0 ? 'even' : 'odd') === effect.parity) {
      if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}White move ${input.whiteMoveNumber} is ${effect.parity}`);
      if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}White move ${input.whiteMoveNumber} is ${effect.parity}`);
    } else if (effect.kind === 'checking-move-index-bonus' && Number.isSafeInteger(input.checkingMoveNumber) && effect.indices.includes(input.checkingMoveNumber!)) {
      if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}Checking move ${input.checkingMoveNumber}`);
      if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}Checking move ${input.checkingMoveNumber}`);
    } else if (effect.kind === 'white-move-range-bonus' && Number.isSafeInteger(input.whiteMoveNumber) && input.whiteMoveNumber! >= effect.from && (effect.through === undefined || input.whiteMoveNumber! <= effect.through)) {
      if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}White move ${input.whiteMoveNumber} is in range`);
      if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}White move ${input.whiteMoveNumber} is in range`);
    } else if (effect.kind === 'previous-check-gap-bonus' && input.whiteCheckHistoryComplete === true && Number.isSafeInteger(input.whiteMoveNumber)) {
      const previous = input.previousCheckingWhiteMoveNumber;
      const gap = Number.isSafeInteger(previous) ? input.whiteMoveNumber! - previous! : null;
      const qualifies = effect.trigger === 'within-four-white-moves'
        ? gap !== null && gap >= 1 && gap <= 4
        : gap !== null ? gap >= 7 : previous === null && input.whiteMoveNumber! >= 7;
      if (qualifies) {
        if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}White-move gap since the preceding check qualifies`);
        if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}White-move gap since the preceding check qualifies`);
      }
    } else if (effect.kind === 'last-check-factor' && input.checksLeft === 1) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Exactly one check remained before this move`);
    } else if (effect.kind === 'primary-category-factor' && effect.categories.includes(category.name as typeof effect.categories[number])) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Primary ${category.name} check`);
    } else if (effect.kind === 'persistent-card-growth') {
      const progress = terminalCard.progress;
      let current = effect.initial;
      if (progress?.kind === effect.progressKind) {
        if (progress.kind === 'evolutionary-scholar') current = Math.min(effect.cap, effect.initial + progress.chessvolutionUses * effect.growth);
        else if (progress.kind === 'checkmate-collector') current = Math.min(effect.cap, effect.initial + progress.winningMates * effect.growth);
        else if (progress.kind === 'opening-book') current = Math.min(effect.cap, progress.growth);
        else if (progress.kind === 'shopkeepers-favor') current = Math.min(effect.cap, Math.floor(progress.rerollCashSpent / 5) * effect.growth);
        else if (progress.kind === 'shattered-crown') current = Math.min(effect.cap, effect.initial + progress.destroyedWhitePieceIds.length * effect.growth);
        else if (progress.kind === 'bounty-hunter-tally') current = Math.min(effect.cap, progress.capturedBlackPieceIds.length * effect.growth);
      }
      if (current > 0 && effect.operation === 'multiply-multiplier') add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(current, 'Persistent Master Card multiplier'), `${note}Current per-instance growth: ×${current}`);
      else if (current > 0 && effect.operation === 'add-chips') add('whole-check', 'add-chips', sourceId, definition.name, target, current, 0, `${note}Current per-instance growth: +${current} chips`);
      else if (current > 0) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, current * MULT_SCALE, `${note}Current per-instance growth: +${current} multiplier`);
    } else if (effect.kind === 'castle-keep' && input.castleMove) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(2, 'Castle Keep factor'), `${note}This legal White castling move itself scored check`);
    } else if (effect.kind === 'castle-keep' && input.castledEarlier) {
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, 5 * MULT_SCALE, `${note}A legal White castle occurred earlier in this encounter`);
    } else if (effect.kind === 'promotion-march' && input.promotionMove) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(1.75, 'Promotion March factor'), `${note}This legal promotion move itself scored check`);
    } else if (effect.kind === 'cash-chip-rate' && Number.isFinite(input.preMoveCash)) {
      const countedDollars = Math.min(effect.maxDollars, Math.max(0, Math.floor(input.preMoveCash!)));
      const chips = checkedInt(countedDollars * effect.chipsPerDollar, 'Cash-based Master Card chips');
      if (chips) add('whole-check', 'add-chips', sourceId, definition.name, target, chips, 0, `${note}Counts $${countedDollars} whole pre-move dollars, capped at $${effect.maxDollars}`);
    } else if (effect.kind === 'single-slot-factor' && cards.length === 1) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Exactly one occupied held Master Card slot`);
    } else if (effect.kind === 'occupied-slot-position' && activationSlot >= 0) {
      if (activationSlot === cards.length - 1) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.rightmostFactor, 'Master Card multiplier factor'), `${note}This held activation occupies the rightmost occupied slot`);
      else add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.otherMultiplier * MULT_SCALE, `${note}This held activation is not in the rightmost occupied slot`);
    } else if (effect.kind === 'occupied-slot-multiplier' && cards.length > 0) {
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplierPerSlot * cards.length * MULT_SCALE, `${note}${cards.length} occupied held Master Card slots, including this card`);
    } else if (effect.kind === 'encounter-start-army-factor' && Number.isSafeInteger(input.encounterStartWhitePieceCount) && input.encounterStartWhitePieceCount! <= effect.maximumWhitePieces) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Encounter-start White army had ${input.encounterStartWhitePieceCount} pieces`);
    } else if (effect.kind === 'reviewed-board-trial' && input.boardPosition) {
      const { whitePieces, blackPieces, actualCheckers } = input.boardPosition;
      const count = (pieces: readonly { readonly type: PieceSymbol }[], type: PieceSymbol) => pieces.filter((piece) => piece.type === type).length;
      const file = (square: Square) => square.charCodeAt(0) - 97;
      const rank = (square: Square) => Number(square[1]);
      let qualifies = false;
      if (effect.condition === 'rooks-on-seventh') {
        const rooks = whitePieces.filter(({ type, square }) => type === 'r' && rank(square) === 7).length;
        if (rooks >= 2) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}${rooks} live White Rooks occupy rank 7`);
        else if (rooks === 1) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, (effect.otherMultiplier ?? 0) * MULT_SCALE, `${note}Exactly one live White Rook occupies rank 7`);
        return;
      } else if (effect.condition === 'three-same-piece-type') {
        qualifies = (['n', 'b', 'r', 'q'] as const).some((type) => count(whitePieces, type) >= 3);
      } else if (effect.condition === 'defended-center-checker') {
        const center = new Set<Square>(['d4', 'e4', 'd5', 'e5']);
        qualifies = actualCheckers.some(({ square }) => center.has(square) && whitePieces.some(({ type, square: pawnSquare }) => type === 'p' && rank(pawnSquare) + 1 === rank(square) && Math.abs(file(pawnSquare) - file(square)) === 1));
      } else {
        const whiteBishops = whitePieces.filter(({ type }) => type === 'b').map(({ square }) => (file(square) + rank(square)) % 2);
        const blackBishops = blackPieces.filter(({ type }) => type === 'b').map(({ square }) => (file(square) + rank(square)) % 2);
        qualifies = whiteBishops.length > 0 && blackBishops.length > 0 && new Set(whiteBishops).size === 1 && new Set(blackBishops).size === 1 && whiteBishops[0] !== blackBishops[0];
      }
      if (qualifies) {
        if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}The live post-move board qualifies: ${effect.condition}`);
        if (effect.condition === 'opposite-bishop-colors') add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, (effect.otherMultiplier ?? 0) * MULT_SCALE, `${note}Both sides' Bishops occupy opposite single square colors`);
        else add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}The live post-move board qualifies: ${effect.condition}`);
      }
    } else if (effect.kind === 'rare-board-trial' && input.boardPosition) {
      const { whitePieces, blackPieces } = input.boardPosition;
      if (effect.condition === 'advanced-central-pawns') {
        const count = Math.min(4, whitePieces.filter(({ type, square }) => type === 'p' && (square[0] === 'd' || square[0] === 'e') && Number(square[1]) >= 5 && Number(square[1]) <= 7).length);
        if (count > 0) {
          add('whole-check', 'add-chips', sourceId, definition.name, target, count * (effect.chipsPerPawn ?? 0), 0, `${note}${count} live White advanced central Pawns (cap four)`);
          add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, count * (effect.multiplierPerPawn ?? 0) * MULT_SCALE, `${note}${count} live White advanced central Pawns (cap four)`);
        }
      } else if (effect.condition === 'no-live-queens') {
        if (!whitePieces.some(({ type }) => type === 'q') && !blackPieces.some(({ type }) => type === 'q')) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor ?? 2, 'Master Card multiplier factor'), `${note}Neither side has a live Queen`);
      } else {
        const colors = whitePieces.filter(({ type }) => type === 'b').map(({ square }) => squareColor(square));
        if (colors.length >= 2 && colors.includes('light') && colors.includes('dark')) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor ?? 1.5, 'Master Card multiplier factor'), `${note}Two live White Bishops occupy opposite square colors`);
      }
    } else if (effect.kind === 'alekhine-battery' && input.boardPosition) {
      const { actualCheckers, blackKingSquare, whitePieces, blackPieces } = input.boardPosition;
      const file = (s: Square) => s.charCodeAt(0) - 97; const rank = (s: Square) => Number(s[1]);
      for (const checker of actualCheckers.filter((piece) => piece.type === 'r')) {
        const df = Math.sign(file(blackKingSquare) - file(checker.square)); const dr = Math.sign(rank(blackKingSquare) - rank(checker.square));
        if (df !== 0 && dr !== 0) continue;
        const distance = Math.max(Math.abs(file(blackKingSquare) - file(checker.square)), Math.abs(rank(blackKingSquare) - rank(checker.square)));
        const occupied = new Set([...whitePieces, ...blackPieces].map((piece) => piece.square));
        let clear = true;
        for (let step = 1; step < distance; step++) if (occupied.has(`${String.fromCharCode(checker.square.charCodeAt(0) + df * step)}${rank(checker.square) + dr * step}` as Square)) clear = false;
        if (!clear) continue;
        const behind1 = `${String.fromCharCode(checker.square.charCodeAt(0) - df)}${rank(checker.square) - dr}` as Square;
        const behind2 = `${String.fromCharCode(checker.square.charCodeAt(0) - 2 * df)}${rank(checker.square) - 2 * dr}` as Square;
        const first = whitePieces.find((piece) => piece.square === behind1)?.type;
        const second = whitePieces.find((piece) => piece.square === behind2)?.type;
        const battery = first === 'r' && second === 'q' ? 2.5 : first === 'q' ? 1.5 : 1;
        if (battery > 1) { add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(battery, 'Alekhine battery factor'), `${note}Actual checking Rook has a contiguous allied battery toward the Black King`); break; }
      }
    } else if (effect.kind === 'hou-yifan-switch' && input.boardPosition && input.priorScoredCheckPieceType && Number.isSafeInteger(input.houYifanSwitchCount)) {
      const count = input.boardPosition.movedPieceType === input.priorScoredCheckPieceType ? 0 : Math.min(4, Math.max(0, input.houYifanSwitchCount!) + 1);
      if (count > 0) { add('whole-check', 'add-chips', sourceId, definition.name, target, 30, 0, `${note}Moved-piece checker type changed from the last scored check`); add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(1 + count * 0.25, 'Hou Yifan type-switch factor'), `${note}${count} consecutive moved-piece type switches (cap ×2)`); }
    } else if (effect.kind === 'karpov-quiet-move-factor' && Number.isSafeInteger(input.ordinaryQuietWhiteMoves) && input.ordinaryQuietWhiteMoves! > 0) {
      const n = Math.min(10, input.ordinaryQuietWhiteMoves!); add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(1 + 0.15 * n, 'Karpov quiet-move factor'), `${note}${n} earlier committed ordinary quiet White moves, capped at ×2.5`);
    } else if (effect.kind === 'wesley-loss-chips' && Number.isSafeInteger(input.priorWhitePieceLosses) && input.priorWhitePieceLosses! >= 0) {
      const chips = Math.max(0, 100 - 20 * input.priorWhitePieceLosses!); if (chips) add('whole-check', 'add-chips', sourceId, definition.name, target, chips, 0, `${note}${input.priorWhitePieceLosses} previously lost White pieces this encounter`);
    } else if (effect.kind === 'morphy-opening-bonus' && Number.isSafeInteger(input.whiteMoveNumber) && input.whiteMoveNumber! >= 1 && input.whiteMoveNumber! <= 8 && Number.isSafeInteger(input.undevelopedBlackPieceCount) && input.undevelopedBlackPieceCount! > 0) {
      const count = Math.min(5, input.undevelopedBlackPieceCount!);
      add('whole-check', 'add-chips', sourceId, definition.name, target, count * 10, 0, `${note}${count} undeveloped ordinary Black pieces remain on original squares on White move ${input.whiteMoveNumber}`);
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, count * MULT_SCALE, `${note}${count} undeveloped ordinary Black pieces (cap five)`);
    } else if (effect.kind === 'primary-level-factor-bonus') {
      const factorValue = Math.min(effect.cap, 1 + effect.incrementPerLevel * (level - 1));
      add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}Selected primary ${category.name} level ${level}; preparation chips`);
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(factorValue, 'Primary-level multiplier factor'), `${note}Selected primary ${category.name} level ${level}; factor capped at ×${effect.cap}`);
    } else if (effect.kind === 'actual-checker-board-factor' && input.boardPosition) {
      const qualifies = input.boardPosition.actualCheckers.some(({ square }) => effect.files.includes(square[0] as typeof effect.files[number]) && Number(square[1]) >= effect.minimumRank && Number(square[1]) <= effect.maximumRank);
      if (qualifies) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Actual-checker board factor'), `${note}An actual checking piece occupies a qualifying flank square`);
    } else if (effect.kind === 'tactical-board-trial' && input.boardPosition) {
      const { blackKingSquare, actualCheckers, whitePieces, blackPieces } = input.boardPosition;
      const file = (square: Square) => square.charCodeAt(0) - 97;
      const rank = (square: Square) => Number(square[1]);
      const squareAt = (f: number, r: number): Square | undefined => f >= 0 && f < 8 && r >= 1 && r <= 8 ? `${String.fromCharCode(97 + f)}${r}` as Square : undefined;
      let matches = false;
      let count = 0;
      if (effect.condition === 'smothered-crown') {
        for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) {
          if (!df && !dr) continue;
          const adjacent = squareAt(file(blackKingSquare) + df, rank(blackKingSquare) + dr);
          if (adjacent && blackPieces.some((piece) => piece.square === adjacent)) count++;
        }
        count = Math.min(effect.cap ?? 6, count);
        if (count > 0) add('whole-check', 'add-chips', sourceId, definition.name, target, (effect.chipsPerPiece ?? 0) * count, 0, `${note}${count} occupied in-board squares adjacent to the Black King (cap ${effect.cap ?? 6})`);
        return;
      }
      if (effect.condition === 'forked-tongue') {
        matches = (input.boardPosition.legalMajorCapturesByChecker ?? []).some(({ checkerSquare, targetSquare }) =>
          actualCheckers.some((checker) => checker.square === checkerSquare) && blackPieces.some((piece) => piece.square === targetSquare && (piece.type === 'q' || piece.type === 'r')));
      } else if (effect.condition === 'skewer-line') {
        matches = actualCheckers.some(({ square, type }) => {
          if (type !== 'b' && type !== 'r' && type !== 'q') return false;
          const dfRaw = file(blackKingSquare) - file(square); const drRaw = rank(blackKingSquare) - rank(square);
          const diagonal = Math.abs(dfRaw) === Math.abs(drRaw) && dfRaw !== 0;
          const orthogonal = (dfRaw === 0) !== (drRaw === 0);
          if (type === 'b' && !diagonal || type === 'r' && !orthogonal || type === 'q' && !diagonal && !orthogonal) return false;
          const df = Math.sign(dfRaw); const dr = Math.sign(drRaw);
          let f = file(square) + df; let r = rank(square) + dr;
          while (f !== file(blackKingSquare) || r !== rank(blackKingSquare)) {
            const step = squareAt(f, r);
            if (!step || whitePieces.some((piece) => piece.square === step) || blackPieces.some((piece) => piece.square === step)) return false;
            f += df; r += dr;
          }
          f += df; r += dr;
          while (squareAt(f, r)) {
            const step = squareAt(f, r)!;
            const piece = [...whitePieces, ...blackPieces].find((candidate) => candidate.square === step);
            if (piece) return piece.type !== 'k' && blackPieces.includes(piece) && (piece.type === 'q' || piece.type === 'r');
            f += df; r += dr;
          }
          return false;
        });
      } else if (effect.condition === 'pin-and-win') {
        const directions = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;
        const pinned = new Set<Square>();
        for (const [df, dr] of directions) {
          let f = file(blackKingSquare) + df; let r = rank(blackKingSquare) + dr;
          let first: (typeof blackPieces)[number] | undefined;
          while (squareAt(f, r)) {
            const step = squareAt(f, r)!;
            const piece = [...whitePieces, ...blackPieces].find((candidate) => candidate.square === step);
            if (piece) {
              if (!first) {
                if (blackPieces.includes(piece) && piece.type !== 'k') first = piece;
                else break;
              } else {
                const diagonal = df !== 0 && dr !== 0;
                const matchingSlider = piece.type === 'q' || diagonal && piece.type === 'b' || !diagonal && piece.type === 'r';
                if (whitePieces.includes(piece) && matchingSlider) pinned.add(first.square);
                break;
              }
            }
            f += df; r += dr;
          }
        }
        count = Math.min(effect.cap ?? 2, pinned.size);
        if (count > 0) {
          add('whole-check', 'add-chips', sourceId, definition.name, target, (effect.chipsPerPiece ?? 0) * count, 0, `${note}${count} distinct absolutely pinned live Black pieces (cap ${effect.cap ?? 2})`);
          add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, (effect.multiplierPerPiece ?? 0) * count * MULT_SCALE, `${note}${count} distinct absolutely pinned live Black pieces (cap ${effect.cap ?? 2})`);
        }
        return;
      } else {
        const kingFile = file(blackKingSquare);
        const escapes = [kingFile - 1, kingFile, kingFile + 1].map((f) => squareAt(f, 7)).filter((square): square is Square => !!square);
        matches = rank(blackKingSquare) === 8 && actualCheckers.some(({ square, type }) => (type === 'r' || type === 'q') && rank(square) === 8 && file(square) !== kingFile) &&
          escapes.length > 0 && escapes.every((square) => blackPieces.some((piece) => piece.square === square && piece.type === 'p'));
      }
      if (matches) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor ?? 1, 'Master Card multiplier factor'), `${note}The actual post-move tactical board qualifies: ${effect.condition}`);
    } else if (effect.kind === 'consumable-count-factor' && Number.isSafeInteger(input.preMoveConsumableCount) && input.preMoveConsumableCount! > 0) {
      const count = input.preMoveConsumableCount!;
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.base + effect.perConsumable * count, 'Consumable Hoarder multiplier factor'), `${note}${count} actual pre-move held consumables`);
    } else if (effect.kind === 'cash-at-most-factor' && Number.isFinite(input.preMoveCash) && input.preMoveCash! <= effect.maximum) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Pre-move cash $${input.preMoveCash} is at most $${effect.maximum}`);
    } else if (effect.kind === 'boss-encounter-factor' && input.bossEncounter === true) {
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Master Card multiplier factor'), `${note}Actual Boss encounter`);
    } else if (effect.kind === 'queen-seventh-rank-bonus' && input.boardPosition) {
      const queenCheckers = input.boardPosition.actualCheckers.filter(({ square, type }) => type === 'q' && square[1] === '7');
      const special = queenCheckers.some(({ square }) => square === effect.specialSquare);
      if (special) {
        add('whole-check', 'add-chips', sourceId, definition.name, target, effect.specialChips, 0, `${note}Actual White Queen check from ${effect.specialSquare}`);
        add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.specialMultiplier * MULT_SCALE, `${note}Actual White Queen check from ${effect.specialSquare}`);
      } else if (queenCheckers.length) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.otherMultiplier * MULT_SCALE, `${note}Actual White Queen check from another seventh-rank square`);
    } else if (effect.kind === 'pawn-population-advantage' && input.boardPosition) {
      const whitePawns = input.boardPosition.whitePieces.filter(({ type }) => type === 'p').length;
      const blackPawns = input.boardPosition.blackPieces.filter(({ type }) => type === 'p').length;
      if (whitePawns < blackPawns) {
        add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}White has ${whitePawns} post-move Pawns to Black’s ${blackPawns}`);
        add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}White has fewer post-move Pawns than Black`);
      }
    } else if (effect.kind === 'material-edge-bonus' && input.boardPosition) {
      const material = (pieces: readonly { readonly type: PieceSymbol }[]) => pieces.reduce((total, piece) => total + ({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[piece.type]), 0);
      const advantage = material(input.boardPosition.whitePieces) - material(input.boardPosition.blackPieces);
      if (advantage >= effect.minimumAdvantage) {
        add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}White’s post-move material leads by ${advantage}`);
        add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * MULT_SCALE, `${note}White’s post-move material lead meets ${effect.minimumAdvantage}`);
      }
    } else if (effect.kind === 'board-position-bonus' && input.boardPosition) {
      const { movedPieceSquare, movedPieceType, blackKingSquare, actualCheckers, whitePieces, blackPieces } = input.boardPosition;
      const file = (square: Square) => square.charCodeAt(0) - 'a'.charCodeAt(0);
      const rank = (square: Square) => Number(square[1]);
      const onMainBoardDiagonal = (square: Square) => file(square) === rank(square) - 1 || file(square) + rank(square) === 8;
      let count = 0;
      const matches = effect.trigger === 'moved-piece-center'
        ? 'cdef'.includes(movedPieceSquare[0]) && rank(movedPieceSquare) >= 3 && rank(movedPieceSquare) <= 6
        : effect.trigger === 'actual-checker-rim'
          ? actualCheckers.some(({ square }) => isOuterRim(square))
          : effect.trigger === 'actual-checker-black-half'
            ? actualCheckers.some(({ square }) => rank(square) >= 5)
            : effect.trigger === 'actual-slider-long-shot'
              ? actualCheckers.some(({ square, type }) => ['b', 'r', 'q'].includes(type) && chebyshevDistance(square, blackKingSquare) >= 4)
              : effect.trigger === 'actual-checker-point-blank'
                ? actualCheckers.some(({ square }) => chebyshevDistance(square, blackKingSquare) === 1)
                : effect.trigger === 'actual-rook-queen-open-file'
                  ? actualCheckers.some(({ square, type }) => (type === 'r' || type === 'q') && square[0] === blackKingSquare[0] && ![...whitePieces, ...blackPieces].some((piece) => piece.type === 'p' && piece.square[0] === square[0]))
                  : effect.trigger === 'actual-slider-main-diagonal'
                    ? actualCheckers.some(({ square, type }) => (type === 'b' || type === 'q') && onMainBoardDiagonal(square) && onMainBoardDiagonal(blackKingSquare) && ((file(square) - rank(square) === file(blackKingSquare) - rank(blackKingSquare)) || (file(square) + rank(square) === file(blackKingSquare) + rank(blackKingSquare))))
                    : effect.trigger === 'moved-white-king-rank-four'
                      ? movedPieceType === 'k' && rank(movedPieceSquare) >= 4
                      : (count = Math.min(effect.cap ?? 4, whitePieces.filter(({ type, square }) => type === 'p' && (rank(square) === 6 || rank(square) === 7)).length)) > 0;
      if (effect.trigger === 'white-pawn-ranks-six-seven' && count > 0) {
        if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips * count, 0, `${note}${count} post-move White Pawns on ranks 6–7 (cap ${effect.cap ?? 4})`);
        if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * count * MULT_SCALE, `${note}${count} post-move White Pawns on ranks 6–7 (cap ${effect.cap ?? 4})`);
      } else if (matches) {
        if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips, 0, `${note}Actual check position qualifies: ${effect.trigger}`);
        if (effect.multiplier) {
          const multiplicative = effect.trigger === 'actual-rook-queen-open-file' || effect.trigger === 'actual-slider-main-diagonal' || effect.trigger === 'moved-white-king-rank-four';
          add('whole-check', multiplicative ? 'multiply-multiplier' : 'add-multiplier', sourceId, definition.name, target, 0,
            multiplicative ? factor(effect.multiplier, 'Master Card multiplier factor') : effect.multiplier * MULT_SCALE, `${note}Actual check position qualifies: ${effect.trigger}`);
        }
      }
    } else if (effect.kind === 'cash-threshold-multiplier' && Number.isFinite(input.preMoveCash) && input.preMoveCash! >= effect.minimum) {
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.amount * MULT_SCALE, `${note}Pre-move cash $${input.preMoveCash} meets $${effect.minimum}`);
    } else if (effect.kind === 'consumable-count-multiplier' && Number.isSafeInteger(input.preMoveConsumableCount) && input.preMoveConsumableCount! >= effect.minimum) {
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.amount * MULT_SCALE, `${note}Pre-move consumables ${input.preMoveConsumableCount} meets ${effect.minimum}`);
    } else if (effect.kind === 'modifier-composition-bonus' && input.boardPosition?.whiteModifierPieces) {
      const count = Math.min(effect.cap, input.boardPosition.whiteModifierPieces.filter((piece) => effect.condition === 'laminated-count' ? piece.auraId === 'laminated' : piece.auraId === 'natural').length);
      if (count > 0) {
        if (effect.condition === 'laminated-count') add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.amountPerPiece * count * MULT_SCALE, `${note}${count} distinct live White Laminated piece IDs (cap ${effect.cap})`);
        else add('whole-check', 'add-chips', sourceId, definition.name, target, effect.amountPerPiece * count, 0, `${note}${count} distinct live White Natural piece IDs (cap ${effect.cap})`);
      }
    } else if (effect.kind === 'modifier-composition-factor' && input.boardPosition?.whiteModifierPieces) {
      const modifiedIds = new Set(input.boardPosition.whiteModifierPieces.filter((piece) => piece.editionId || piece.auraId || piece.headId).map((piece) => piece.pieceId));
      if (modifiedIds.size >= effect.minimum) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(effect.factor, 'Modifier composition factor'), `${note}${modifiedIds.size} distinct live White piece IDs have a supported modifier`);
    } else if (effect.kind === 'board-composition-bonus' && input.boardPosition) {
      const { whitePieces, blackPieces } = input.boardPosition;
      const whitePawns = whitePieces.filter(({ type }) => type === 'p');
      let matchingCount = 0;
      if (effect.condition === 'fianchetto-watch') {
        matchingCount = Number(whitePieces.some(({ square, type }) => type === 'b' && (square === 'b2' && whitePawns.some((pawn) => pawn.square === 'b3') || square === 'g2' && whitePawns.some((pawn) => pawn.square === 'g3'))));
      } else if (effect.condition === 'connected-rooks') {
        const rooks = whitePieces.filter(({ type }) => type === 'r');
        const occupied = new Set([...whitePieces, ...blackPieces].map(({ square }) => square));
        const sees = (a: Square, b: Square) => {
          if (a === b || a[0] !== b[0] && a[1] !== b[1]) return false;
          const fileStep = Math.sign(b.charCodeAt(0) - a.charCodeAt(0));
          const rankStep = Math.sign(Number(b[1]) - Number(a[1]));
          let file = a.charCodeAt(0) + fileStep;
          let rank = Number(a[1]) + rankStep;
          while (file !== b.charCodeAt(0) || rank !== Number(b[1])) {
            if (occupied.has(`${String.fromCharCode(file)}${rank}` as Square)) return false;
            file += fileStep; rank += rankStep;
          }
          return true;
        };
        matchingCount = Number(rooks.some((rook, index) => rooks.slice(index + 1).some((other) => sees(rook.square, other.square))));
      } else if (effect.condition === 'passed-pawn-pride') {
        matchingCount = whitePawns.filter((pawn) => !blackPieces.some((enemy) => enemy.type === 'p' && Number(enemy.square[1]) > Number(pawn.square[1]) && Math.abs(enemy.square.charCodeAt(0) - pawn.square.charCodeAt(0)) <= 1)).length;
      } else if (effect.condition === 'minor-piece-harmony') matchingCount = Number(whitePieces.filter(({ type }) => type === 'n' || type === 'b').length >= 3);
      else if (effect.condition === 'heavy-artillery') matchingCount = Number(whitePieces.filter(({ type }) => type === 'r' || type === 'q').length >= 3);
      else if (effect.condition === 'full-ranks') matchingCount = Number(whitePieces.length >= 14);
      else if (effect.condition === 'pawn-shield') matchingCount = whitePawns.length;
      else if (effect.condition === 'royal-escort') {
        const king = whitePieces.find(({ type }) => type === 'k');
        matchingCount = Number(!!king && whitePieces.filter(({ type, square }) => type !== 'k' && Math.max(Math.abs(square.charCodeAt(0) - king.square.charCodeAt(0)), Math.abs(Number(square[1]) - Number(king.square[1]))) === 1).length >= 2);
      }
      const count = effect.perMatchingPiece ? Math.min(matchingCount, effect.cap ?? matchingCount) : Number(matchingCount > 0);
      if (count > 0) {
        if (effect.chips) add('whole-check', 'add-chips', sourceId, definition.name, target, effect.chips * count, 0, `${note}Post-move board composition: ${count} qualifying ${effect.condition}`);
        if (effect.multiplier) add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, effect.multiplier * count * MULT_SCALE, `${note}Post-move board composition: ${count} qualifying ${effect.condition}`);
      }
    } else if (effect.kind === 'legendary-kasparov') {
      const current = terminalCard.progress?.kind === 'kasparov-growth' ? terminalCard.progress.multiplierFactor : effect.initialFactor;
      add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(current, 'Kasparov multiplier factor'), `${note}Current owned-instance factor ×${current}; growth applies after this check`);
      if ((input.checkmate || whiteKingNeighborhoodAttackers >= 3) && !legendaryUpdatedInstances.has(terminalCard.id)) {
        legendaryUpdatedInstances.add(terminalCard.id);
        legendaryProgressUpdates.set(terminalCard.id, { kind: 'kasparov-growth', multiplierFactor: current + effect.growth });
      }
    } else if (effect.kind === 'legendary-nakamura' && Number.isSafeInteger(input.whiteMoveNumber) && input.whiteMoveNumber! > 0) {
      const prior = terminalCard.progress?.kind === 'nakamura-growth' && terminalCard.progress.lastEncounterIndex === encounterIndex ? terminalCard.progress : undefined;
      const current = terminalCard.progress?.kind === 'nakamura-growth' ? terminalCard.progress.chipsFactor : effect.initialFactor;
      const previousMove = prior?.lastScoredCheckWhiteMoveNumber;
      const qualifies = previousMove === undefined ? input.whiteMoveNumber! <= 10 : input.whiteMoveNumber! - previousMove <= 3;
      add('whole-check', 'multiply-chips', sourceId, definition.name, target, factor(current, 'Nakamura chip factor'), 0, `${note}Current owned-instance chip factor ×${current}; growth applies after this check`);
      if (!legendaryUpdatedInstances.has(terminalCard.id)) {
        legendaryUpdatedInstances.add(terminalCard.id);
        legendaryProgressUpdates.set(terminalCard.id, { kind: 'nakamura-growth', chipsFactor: qualifies ? current + effect.growth : current,
          lastEncounterIndex: encounterIndex, lastScoredCheckWhiteMoveNumber: input.whiteMoveNumber! });
      }
    } else if (effect.kind === 'legendary-anand') {
      const prior = terminalCard.progress?.kind === 'anand-growth' && terminalCard.progress.encounterIndex === encounterIndex ? terminalCard.progress : undefined;
      const current = terminalCard.progress?.kind === 'anand-growth' ? terminalCard.progress.multiplierBonus : effect.initialMultiplierBonus;
      add('whole-check', 'add-multiplier', sourceId, definition.name, target, 0, current * MULT_SCALE, `${note}Current owned-instance Anand bonus +${current} Mult; growth applies after this check`);
      if (category.name !== 'Direct Check' && !legendaryUpdatedInstances.has(terminalCard.id)) {
        const categories = prior?.categories ?? [];
        if (!categories.includes(category.name)) {
          legendaryUpdatedInstances.add(terminalCard.id);
          legendaryProgressUpdates.set(terminalCard.id, { kind: 'anand-growth', multiplierBonus: current + effect.growth, encounterIndex, categories: [...categories, category.name] });
        }
      }
    } else if (effect.kind === 'legendary-sindarov' && Number.isSafeInteger(input.boardPosition?.nonPawnMaterialDeficitWorsenedBy) && typeof input.boardPosition?.movedPieceCanBeLegallyCapturedByBlack === 'boolean') {
      const materialCondition = input.boardPosition!.nonPawnMaterialDeficitWorsenedBy! >= 3;
      const captureCondition = input.boardPosition!.movedPieceCanBeLegallyCapturedByBlack;
      const accruedGrowth = terminalCard.progress?.kind === 'sindarov-win-growth' ? terminalCard.progress.multiplierBonus : 0;
      const multiplierFactor = (materialCondition && captureCondition ? effect.bothConditionsFactor : materialCondition || captureCondition ? effect.oneConditionFactor : 1) + accruedGrowth;
      if (multiplierFactor > 1) add('whole-check', 'multiply-multiplier', sourceId, definition.name, target, 0, factor(multiplierFactor, 'Sindarov multiplier factor'), `${note}Post-move trial conditions: material deficit ${materialCondition ? 'met' : 'not met'}; moved participant legally capturable ${captureCondition ? 'yes' : 'no'}`);
    }
  };
  const applyWholeCheckCard = (card: ScoreCardSource): void => {
    if (card.disabled || !MASTER_CARD_REGISTRY[card.cardId]) return;
    const target = `check:${category.name}`;
    // Source Score.cs orders additive editions before the independent card ability
    // and multiplicative editions after it. Aura identity belongs to this held
    // instance, regardless of the held card's repeated piece ability or whether
    // a copier has a target; copy descriptors never inherit a target's Aura.
    if (card.auraId === 'natural') add('whole-check', 'add-chips', `master-aura:${card.id}`, 'Natural Master Card Aura', target, PIECE_AURAS.natural.chips, 0, 'One Natural Aura on this active held Master Card');
    else if (card.auraId === 'laminated') add('whole-check', 'add-multiplier', `master-aura:${card.id}`, 'Laminated Master Card Aura', target, 0, PIECE_AURAS.laminated.multiplierBonus * MULT_SCALE, 'One Laminated Aura before this held card’s ability');
    const resolved = resolveTerminalEffect(card);
    if (resolved && masterCardPhase(resolved.definition.effect) === 'whole-check') applyResolvedWholeCheckCard(card, resolved);
    if (card.auraId === 'rainbow') add('whole-check', 'multiply-multiplier', `master-aura:${card.id}`, 'Rainbow Master Card Aura', target, 0, factor(PIECE_AURAS.rainbow.multiplier, 'Master Card Aura multiplier'), 'One Rainbow Aura after this held card’s ability');
  };
  for (const card of cards) applyWholeCheckCard(card);

  const checkTheoristStudyCount = input.checkTheoristStudyCount ?? 0;
  if (!Number.isSafeInteger(checkTheoristStudyCount) || checkTheoristStudyCount < 0 || checkTheoristStudyCount > 64) throw new RangeError('Check Theorist study count is outside the safe scoring range');
  if (checkTheoristStudyCount > 0) add('whole-check', 'multiply-multiplier', 'ticket:check-theorist', 'Check Theorist Ticket', `check:${category.name}`, 0,
    factor(1.5 ** checkTheoristStudyCount, 'Check Theorist matching-study multiplier'), `${checkTheoristStudyCount} held study/studies match this actual scored check`);

  const exactPoints = chips * mult / MULT_SCALE;
  if (!Number.isFinite(exactPoints) || exactPoints > MAX_POINTS) throw new RangeError('Final points exceed safe scoring range');
  const points = Math.round(exactPoints);
  const finalOps = [...ops, Object.freeze({ sequence: ops.length + 1, phase: 'final' as const, kind: 'round-points' as const, sourceId: 'final:rounding', sourceLabel: 'Final scoring', targetId: 'run-points', beforeChips: chips, afterChips: chips, beforeMultiplier: mult / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note: `Round chips × multiplier to nearest integer: ${points} points` })];
  const pieceChipTotal = orderedPieces.reduce((sum, p) => sum + p.chips, 0);
  const categoryLevelChips = (level - 1) * category.chipsPerLevel;
  const frozenPieces = Object.freeze(orderedPieces.map((p) => Object.freeze({ name: p.name, chips: p.chips, ...(p.pieceId ? { pieceId: p.pieceId } : {}), ...(p.square ? { square: p.square } : {}), ...(p.scoringModifiersSuppressed ? { scoringModifiersSuppressed: true } : {}) })));
  const categoryTag: Partial<Record<string, CheckTag>> = { 'Direct Check': 'direct', 'Capture Check': 'capture', 'Double Check': 'double', 'Discovered Check': 'discovered', 'Promotion Check': 'promotion', 'Castling Check': 'castling', 'Cross Check': 'cross', 'En Passant Check': 'en-passant' };
  const progressUpdates = new Map<string, MasterCardProgress>();
  for (const card of cards) if (card.cardId === 'ian-nepomniatchi') {
    const value = nepomniatchiScaling.get(card.id);
    if (value !== undefined && value !== (card.progress?.kind === 'nepomniatchi-scaling' ? card.progress.additiveMultiplier : 0)) progressUpdates.set(card.id, Object.freeze({ kind: 'nepomniatchi-scaling', additiveMultiplier: value }));
  }
  for (const [instanceId, progress] of legendaryProgressUpdates) progressUpdates.set(instanceId, Object.freeze(progress));
  return Object.freeze({ category: category.name, primaryCategory: category.name, tags: Object.freeze([...tags]), secondaryTags: Object.freeze(tags.filter((tag) => tag !== categoryTag[category.name])), level, chips, multiplier: mult / MULT_SCALE, points, total: points, operations: Object.freeze(finalOps), pieceChips: frozenPieces, pieceChipTotal, categoryBaseChips: category.baseChips, categoryLevelChips, captureBonus: Object.freeze({ chips: captureChips, multiplier: captureMultiplier, level: captureLevel }), glassActivations: Object.freeze([...(input.glassActivations ?? [])]), masterCardProgressUpdates: Object.freeze([...progressUpdates].map(([instanceId, progress]) => ({ instanceId, progress }))) });
}
