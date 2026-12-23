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
  readonly glassActivations: readonly { readonly pieceId: string; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean }[];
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
  natural: { label: 'Natural', chips: 5 },
  laminated: { label: 'Laminated', multiplier: 2 },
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
  readonly glassShatteredIds?: readonly string[];
  readonly glassActivations?: readonly { readonly pieceId: string; readonly shattered: boolean; readonly cancelledByKingSafety?: boolean }[];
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
  for (const p of orderedPieces) {
    const id = p.pieceId ?? `unidentified:${p.square ?? p.name}`;
    if (seenIds.has(id)) throw new RangeError(`Duplicate checking piece ID ${id}`);
    seenIds.add(id);
    checkedInt(p.chips, `${p.name} chips`);
    const label = p.name;
    add('piece', 'add-chips', id, label, id, p.chips, 0, 'Checking piece base chips');
    for (const bonus of p.extraChipBonuses ?? []) add('piece', 'add-chips', bonus.id, bonus.label, id, bonus.chips, 0, 'Persistent piece-chip bonus');
    if (p.editionId === 'tempered') add('piece', 'add-chips', `edition:${id}`, 'Tempered edition', id, PIECE_EDITIONS.tempered.chips, 0, 'Edition chips');
    if (p.editionId === 'plastic') add('piece', 'add-chips', `edition:${id}`, 'Plastic edition', id, PIECE_EDITIONS.plastic.chips, 0, 'Edition chips');
    if (p.editionId === 'glass') add('piece', 'multiply-multiplier', `edition:${id}`, 'Glass edition', id, 0, factor(PIECE_EDITIONS.glass.multiplier, 'Edition multiplier'), 'Edition multiplies the current multiplier');
    if (p.editionId === 'glass' && input.glassShatteredIds?.includes(id)) add('piece', 'add-multiplier', `glass-shatter:${id}`, 'Glass shatter', id, 0, 0, 'Glass shatter roll succeeded on this scoring activation; the exact piece was permanently removed immediately');
    if (p.auraId === 'natural') add('piece', 'add-chips', `aura:${id}`, 'Natural aura', id, PIECE_AURAS.natural.chips, 0, 'Aura chips');
    if (p.auraId === 'laminated') add('piece', 'add-multiplier', `aura:${id}`, 'Laminated aura', id, 0, PIECE_AURAS.laminated.multiplier * MULT_SCALE, 'Aura multiplier');
  }

  for (const card of input.masterCards ?? []) {
    if (card.cardId === 'rook-tempering' || card.cardId === 'knight-drill') {
      const wanted = card.cardId === 'rook-tempering' ? 'r' : 'n';
      const bonus = card.cardId === 'rook-tempering' ? 20 : 30;
      for (const piece of orderedPieces.filter((p) => p.type === wanted)) add('master-card', 'add-chips', card.id, MASTER_CARD_DEFINITIONS[card.cardId].name, piece.pieceId ?? piece.square ?? piece.name, bonus, 0, 'Checking-piece bonus');
    } else if (card.cardId === 'file-scholar' && tags.includes('discovered')) {
      add('master-card', 'add-multiplier', card.id, MASTER_CARD_DEFINITIONS['file-scholar'].name, `category:${category.name}`, 0, 2 * MULT_SCALE, 'Discovered check bonus');
    } else if (card.cardId === 'capture-focus' && tags.includes('capture')) {
      add('master-card', 'multiply-chips', card.id, MASTER_CARD_DEFINITIONS['capture-focus'].name, `category:${category.name}`, factor(1.5, 'Capture multiplier'), 0, 'Capture check ×1.5 chips');
    }
  }

  // Red Head retriggers the eligible ordered effects once for its checker.
  // Source IDs are namespaced per activation, so intentional repeats remain
  // visible in the trace and distinct from duplicate event delivery.
  for (const p of orderedPieces.filter((piece) => piece.headId === 'red')) {
    const id = p.pieceId ?? p.square ?? p.name;
    const repeatId = (sourceId: string) => `${sourceId}:red-retrigger:${id}`;
    const repeatAdd = (kind: TraceOperation['kind'], sourceId: string, label: string, target: string, chip: number, mult: number, note: string) => add('piece', kind, repeatId(sourceId), label, target, chip, mult, `Red Head retrigger: ${note}`);
    repeatAdd('add-chips', `piece:${id}`, p.name, id, p.chips, 0, 'checking-piece chips');
    for (const bonus of p.extraChipBonuses ?? []) repeatAdd('add-chips', bonus.id, bonus.label, id, bonus.chips, 0, 'persistent piece-chip bonus');
    if (p.editionId === 'tempered') repeatAdd('add-chips', `edition:${id}`, 'Tempered edition', id, PIECE_EDITIONS.tempered.chips, 0, 'edition chips');
    if (p.editionId === 'plastic') repeatAdd('add-chips', `edition:${id}`, 'Plastic edition', id, PIECE_EDITIONS.plastic.chips, 0, 'edition chips');
    if (p.editionId === 'glass') repeatAdd('multiply-multiplier', `edition:${id}`, 'Glass edition', id, 0, factor(PIECE_EDITIONS.glass.multiplier, 'Edition multiplier'), 'edition multiplier');
    if (p.auraId === 'natural') repeatAdd('add-chips', `aura:${id}`, 'Natural aura', id, PIECE_AURAS.natural.chips, 0, 'aura chips');
    if (p.auraId === 'laminated') repeatAdd('add-multiplier', `aura:${id}`, 'Laminated aura', id, 0, PIECE_AURAS.laminated.multiplier * MULT_SCALE, 'aura multiplier');
    for (const card of input.masterCards ?? []) {
      const matches = (card.cardId === 'rook-tempering' && p.type === 'r') || (card.cardId === 'knight-drill' && p.type === 'n');
      if (matches) repeatAdd('add-chips', card.id, MASTER_CARD_DEFINITIONS[card.cardId].name, id, card.cardId === 'rook-tempering' ? 20 : 30, 0, 'checking-piece Master Card bonus');
      if (card.cardId === 'file-scholar' && tags.includes('discovered')) repeatAdd('add-multiplier', card.id, MASTER_CARD_DEFINITIONS['file-scholar'].name, `category:${category.name}`, 0, 2 * MULT_SCALE, 'discovered-check Master Card bonus');
      if (card.cardId === 'capture-focus' && tags.includes('capture')) repeatAdd('multiply-chips', card.id, MASTER_CARD_DEFINITIONS['capture-focus'].name, `category:${category.name}`, factor(1.5, 'Capture multiplier'), 0, 'capture-check Master Card bonus');
    }
  }

  const exactPoints = chips * mult / MULT_SCALE;
  if (!Number.isFinite(exactPoints) || exactPoints > MAX_POINTS) throw new RangeError('Final points exceed safe scoring range');
  const points = Math.round(exactPoints);
  const finalOps = [...ops, Object.freeze({ sequence: ops.length + 1, phase: 'final' as const, kind: 'round-points' as const, sourceId: 'final:rounding', sourceLabel: 'Final scoring', targetId: 'run-points', beforeChips: chips, afterChips: chips, beforeMultiplier: mult / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note: `Round chips × multiplier to nearest integer: ${points} points` })];
  for (const activation of input.glassActivations ?? []) finalOps.push(Object.freeze({ sequence: finalOps.length + 1, phase: 'final' as const, kind: 'glass-activation' as const, sourceId: `glass:${activation.pieceId}`, sourceLabel: 'Glass activation', targetId: activation.pieceId, beforeChips: chips, afterChips: chips, beforeMultiplier: mult / MULT_SCALE, afterMultiplier: mult / MULT_SCALE, note: activation.cancelledByKingSafety ? '20% shatter roll succeeded; removal was canceled because it would expose the White king. Glass remains intact; the roll stays consumed.' : activation.shattered ? '20% shatter roll succeeded; the exact Glass piece was permanently destroyed immediately.' : '20% shatter roll did not trigger.' }));
  const pieceChipTotal = orderedPieces.reduce((sum, p) => sum + p.chips, 0);
  const categoryLevelChips = (level - 1) * category.chipsPerLevel;
  const frozenPieces = Object.freeze(orderedPieces.map((p) => Object.freeze({ name: p.name, chips: p.chips, ...(p.pieceId ? { pieceId: p.pieceId } : {}), ...(p.square ? { square: p.square } : {}) })));
  const categoryTag: Partial<Record<string, CheckTag>> = { 'Direct Check': 'direct', 'Capture Check': 'capture', 'Double Check': 'double', 'Discovered Check': 'discovered', 'Promotion Check': 'promotion', 'Castling Check': 'castling', 'Cross Check': 'cross', 'En Passant Check': 'en-passant' };
  return Object.freeze({ category: category.name, primaryCategory: category.name, tags: Object.freeze([...tags]), secondaryTags: Object.freeze(tags.filter((tag) => tag !== categoryTag[category.name])), level, chips, multiplier: mult / MULT_SCALE, points, total: points, operations: Object.freeze(finalOps), pieceChips: frozenPieces, pieceChipTotal, categoryBaseChips: category.baseChips, categoryLevelChips, captureBonus: Object.freeze({ chips: captureChips, multiplier: captureMultiplier, level: captureLevel }), glassActivations: Object.freeze([...(input.glassActivations ?? [])]) });
}
