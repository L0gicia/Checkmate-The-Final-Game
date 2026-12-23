import type { CheckCategory, PieceChipInput } from './checkScore';
import type { CheckTag } from './classifyCheck';
import type { PieceSymbol } from 'chess.js';

export type PieceEditionId = 'tempered' | 'glass' | 'plastic';
export type PieceAuraId = 'natural' | 'laminated';
export type PieceHeadId = 'purple' | 'red';
export type MasterCardId = 'rook-tempering' | 'knight-drill' | 'file-scholar' | 'capture-focus';
export interface PieceScoreSource extends PieceChipInput {
  readonly type: PieceSymbol | '';
  readonly extraChipBonuses?: readonly { readonly id: string; readonly label: string; readonly chips: number }[];
  readonly editionId?: PieceEditionId;
  readonly auraId?: PieceAuraId;
  readonly headId?: PieceHeadId;
}
export interface ScoreCardSource { readonly id: string; readonly cardId: MasterCardId }
export interface TraceOperation {
  readonly sequence: number;
  readonly phase: 'category' | 'piece' | 'master-card' | 'final';
  readonly kind: 'add-chips' | 'multiply-chips' | 'add-multiplier' | 'multiply-multiplier' | 'round-points' | 'double-points' | 'glass-activation';
  readonly sourceId: string;
  readonly sourceLabel: string;
  readonly targetId?: string;
  readonly beforeChips: number;
  readonly afterChips: number;
  readonly beforeMultiplier: number;
  readonly afterMultiplier: number;
  readonly note: string;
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
  readonly glassActivations: readonly { readonly pieceId: string; readonly activationIndex: number; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean }[];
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

export const PIECE_EDITIONS = {
  tempered: { label: 'Tempered', chips: 2 },
  glass: { label: 'Glass', multiplier: 3, shatterProbability: 0.2 },
  plastic: { label: 'Plastic', chips: 15 },
} as const;
export const PIECE_AURAS = {
  natural: { label: 'Natural', chips: 25 },
  laminated: { label: 'Laminated', multiplierBonus: 10 },
} as const;
export const PIECE_HEADS = { purple: { label: 'Purple Head', onCapture: true }, red: { label: 'Red Head', repeat: true } } as const;

export const MASTER_CARD_DEFINITIONS = {
  'rook-tempering': { name: 'The True Rook', description: 'Each checking rook adds 20 chips.', price: 4, sellPrice: 2 },
  'knight-drill': { name: 'The True Knight', description: 'Each checking knight adds 30 chips.', price: 4, sellPrice: 2 },
  'file-scholar': { name: 'File Scholar', description: 'A discovered check adds 2 multiplier.', price: 6, sellPrice: 3 },
  'capture-focus': { name: 'Capture Focus', description: 'A capture check multiplies chips by 1.5.', price: 6, sellPrice: 3 },
} as const;

export interface ScoreEngineInput {
  readonly category: CheckCategory;
  readonly tags: readonly CheckTag[];
  readonly level: number;
  readonly pieces: readonly PieceScoreSource[];
  readonly masterCards?: readonly ScoreCardSource[];
  readonly captureLevel?: number;
  readonly glassActivations?: readonly { readonly pieceId: string; readonly activationIndex: number; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean }[];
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
  const cards = input.masterCards ?? [];
  const committedGlassResults = input.glassActivations;
  for (const p of orderedPieces) {
    const id = p.pieceId ?? `unidentified:${p.square ?? p.name}`;
    if (seenIds.has(id)) throw new RangeError(`Duplicate checking piece ID ${id}`);
    seenIds.add(id);
    checkedInt(p.chips, `${p.name} chips`);
    const results = committedGlassResults?.filter((result) => result.pieceId === id) ?? [];
    let resultCursor = 0;
    const activation = (retrigger: boolean): boolean => {
      const glassResult = p.editionId === 'glass' && committedGlassResults !== undefined ? results[resultCursor++] : undefined;
      if (p.editionId === 'glass' && committedGlassResults !== undefined && !glassResult) return true;
      const suffix = retrigger ? `:red-retrigger:${id}` : '';
      const source = (base: string) => `${base}${suffix}`;
      const note = (value: string) => retrigger ? `Red Head retrigger: ${value}` : value;
      let pendingGlassTrace: { activationIndex: number; outcome: string } | undefined;
      add('piece', 'add-chips', retrigger ? `piece:${id}${suffix}` : id, p.name, id, p.chips, 0, note('Checking piece base chips'));
      for (const bonus of p.extraChipBonuses ?? []) add('piece', 'add-chips', source(bonus.id), bonus.label, id, bonus.chips, 0, note('Persistent piece-chip bonus'));
      if (p.editionId === 'tempered') add('piece', 'add-chips', source(`edition:${id}`), 'Tempered edition', id, PIECE_EDITIONS.tempered.chips, 0, note('Edition chips'));
      if (p.editionId === 'plastic') add('piece', 'add-chips', source(`edition:${id}`), 'Plastic edition', id, PIECE_EDITIONS.plastic.chips, 0, note('Edition chips'));
      if (p.editionId === 'glass') {
        const activationIndex = glassResult?.activationIndex ?? (retrigger ? 2 : 1);
        add('piece', 'multiply-multiplier', source(`edition:${id}`), 'Glass edition', id, 0, factor(PIECE_EDITIONS.glass.multiplier, 'Edition multiplier'), note('Edition multiplies the current multiplier'));
        if (glassResult) {
          const outcome = glassResult.cancelledByKingSafety
            ? '20% shatter roll succeeded; removal was canceled because it would expose the White king. Glass remains intact; the roll stays consumed.'
            : glassResult.shattered
              ? '20% shatter roll succeeded; the current activation completes, then this piece is permanently destroyed and receives no later activation.'
              : '20% shatter roll did not trigger.';
          pendingGlassTrace = { activationIndex, outcome };
        }
      }
      if (p.auraId === 'natural') add('piece', 'add-chips', source(`aura:${id}`), 'Natural aura', id, PIECE_AURAS.natural.chips, 0, note('Aura chips'));
      if (p.auraId === 'laminated') add('piece', 'add-multiplier', source(`aura:${id}`), 'Laminated aura', id, 0, PIECE_AURAS.laminated.multiplierBonus * MULT_SCALE, note('Aura multiplier bonus'));
      for (const card of cards) {
        if (card.cardId === 'rook-tempering' && p.type === 'r') add('master-card', 'add-chips', source(card.id), MASTER_CARD_DEFINITIONS[card.cardId].name, id, 20, 0, note('Checking-piece bonus'));
        else if (card.cardId === 'knight-drill' && p.type === 'n') add('master-card', 'add-chips', source(card.id), MASTER_CARD_DEFINITIONS[card.cardId].name, id, 30, 0, note('Checking-piece bonus'));
        else if (card.cardId === 'file-scholar' && tags.includes('discovered')) add('master-card', 'add-multiplier', source(card.id), MASTER_CARD_DEFINITIONS[card.cardId].name, `category:${category.name}`, 0, 2 * MULT_SCALE, note('Discovered check bonus'));
        else if (card.cardId === 'capture-focus' && tags.includes('capture')) add('master-card', 'multiply-chips', source(card.id), MASTER_CARD_DEFINITIONS[card.cardId].name, `category:${category.name}`, factor(1.5, 'Capture multiplier'), 0, note('Capture check ×1.5 chips'));
      }
      if (pendingGlassTrace) add('piece', 'glass-activation', `glass:${id}:activation:${pendingGlassTrace.activationIndex}`, 'Glass activation', id, 0, 0, pendingGlassTrace.outcome);
      return Boolean(glassResult?.shattered);
    };
    const primaryShattered = activation(false);
    if (p.headId === 'red' && !primaryShattered) activation(true);
  }

  const exactPoints = chips * mult / MULT_SCALE;
  if (!Number.isFinite(exactPoints) || exactPoints > MAX_POINTS) throw new RangeError('Final points exceed safe scoring range');
  const points = Math.round(exactPoints);
  const finalOps = [...ops, Object.freeze({ sequence: ops.length + 1, phase: 'final' as const, kind: 'round-points' as const, sourceId: 'final:rounding', sourceLabel: 'Final scoring', targetId: 'run-points', beforeChips: chips, afterChips: chips, beforeMultiplier: mult / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note: `Round chips × multiplier to nearest integer: ${points} points` })];
  const pieceChipTotal = orderedPieces.reduce((sum, p) => sum + p.chips, 0);
  const categoryLevelChips = (level - 1) * category.chipsPerLevel;
  const frozenPieces = Object.freeze(orderedPieces.map((p) => Object.freeze({ name: p.name, chips: p.chips, ...(p.pieceId ? { pieceId: p.pieceId } : {}), ...(p.square ? { square: p.square } : {}) })));
  const categoryTag: Partial<Record<string, CheckTag>> = { 'Direct Check': 'direct', 'Capture Check': 'capture', 'Double Check': 'double', 'Discovered Check': 'discovered', 'Promotion Check': 'promotion', 'Castling Check': 'castling', 'Cross Check': 'cross', 'En Passant Check': 'en-passant' };
  return Object.freeze({ category: category.name, primaryCategory: category.name, tags: Object.freeze([...tags]), secondaryTags: Object.freeze(tags.filter((tag) => tag !== categoryTag[category.name])), level, chips, multiplier: mult / MULT_SCALE, points, total: points, operations: Object.freeze(finalOps), pieceChips: frozenPieces, pieceChipTotal, categoryBaseChips: category.baseChips, categoryLevelChips, captureBonus: Object.freeze({ chips: captureChips, multiplier: captureMultiplier, level: captureLevel }), glassActivations: Object.freeze([...(input.glassActivations ?? [])]) });
}
