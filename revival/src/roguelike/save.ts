import { Chess } from 'chess.js';
import type { AnteRun, Consumable, ShopOffer } from './anteRun';
import { encounterAt } from './progression';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'checkmate.ante-run.v1';
export interface SavedRun { schema: typeof SAVE_VERSION; savedAt: number; run: AnteRun; pgn: string }
export type SaveRead = { kind: 'empty' } | { kind: 'valid'; value: SavedRun } | { kind: 'invalid'; reason: string };

const phases = new Set(['prep', 'playing', 'cashout', 'shop', 'pack', 'won', 'lost']);
const turns = new Set(['player', 'engine', 'engine-error', 'done']);
const consumableIds = new Set<Consumable>(['Chaturanga: Direct Study', 'Chaturanga: Capture Study', 'Chaturanga: Knight Drill']);
function validOffer(value: unknown): value is ShopOffer {
  if (!value || typeof value !== 'object') return false;
  const offer = value as Partial<ShopOffer>;
  if (typeof offer.id !== 'string' || !offer.id || typeof offer.name !== 'string' || typeof offer.description !== 'string' || !Number.isFinite(offer.price) || (offer.price ?? -1) < 0) return false;
  if (offer.kind === 'category') return offer.category === 'Direct Check' || offer.category === 'Capture Check';
  if (offer.kind === 'piece-bonus') return (offer.piece === 'rook' || offer.piece === 'knight') && Number.isFinite(offer.bonus) && (offer.bonus ?? -1) >= 0;
  return offer.kind === 'consumable' && consumableIds.has(offer.consumable as Consumable);
}
export function createSave(run: AnteRun, game: { pgn(): string }): SavedRun { return { schema: SAVE_VERSION, savedAt: Date.now(), run: structuredClone(run), pgn: game.pgn() }; }
export function serializeSave(save: SavedRun): string { return JSON.stringify(save); }
export function readSave(raw: string | null): SaveRead {
  if (raw === null) return { kind: 'empty' };
  try {
    const value = JSON.parse(raw) as Partial<SavedRun>;
    if (value.schema !== SAVE_VERSION) return { kind: 'invalid', reason: `Save version ${String(value.schema)} is unsupported; the saved copy was preserved.` };
    const run = value.run as AnteRun | undefined;
    if (!Number.isFinite(value.savedAt) || !run || typeof run !== 'object' || !Number.isInteger(run.encounterIndex) || run.encounterIndex < 0 || run.encounterIndex >= 24 || !Number.isInteger(run.ante) || run.ante !== Math.floor(run.encounterIndex / 3) + 1 || !phases.has(run.phase) || !turns.has(run.turn) || !Number.isInteger(run.movesLeft) || run.movesLeft < 0 || run.movesLeft > 50 || !Number.isFinite(run.cash) || run.cash < 0 || !Number.isFinite(run.score) || run.score < 0 || !Array.isArray(run.processedEventIds) || run.processedEventIds.length > 128 || run.processedEventIds.some((id) => typeof id !== 'string') || !Array.isArray(run.masterCards) || run.masterCards.some((card) => !card || typeof card.id !== 'string' || !card.id || (card.cardId !== 'rook-tempering' && card.cardId !== 'knight-drill')) || !Array.isArray(run.consumables) || run.consumables.some((card) => !consumableIds.has(card)) || !run.seed || !run.randomCounters || Object.values(run.randomCounters).some((counter) => !Number.isInteger(counter) || (counter as number) < 0) || !run.levels || Object.values(run.levels).some((level) => !Number.isInteger(level) || (level as number) < 1) || !run.permanentPieceChipBonus || !Number.isFinite(run.permanentPieceChipBonus.rook) || run.permanentPieceChipBonus.rook < 0 || !Number.isFinite(run.permanentPieceChipBonus.knight) || run.permanentPieceChipBonus.knight < 0 || typeof run.packOfferId !== 'string' || typeof run.packOfferSold !== 'boolean' || !Array.isArray(run.packOffers) || run.packOffers.some((card) => !consumableIds.has(card)) || !Array.isArray(run.purchasedThisShop) || run.purchasedThisShop.some((id) => typeof id !== 'string') || !Array.isArray(run.offers) || run.offers.some((offer) => !validOffer(offer)) || typeof value.pgn !== 'string' || run.goal !== encounterAt(run.encounterIndex).goal || run.match !== encounterAt(run.encounterIndex).name) return { kind: 'invalid', reason: 'Save data failed validation; the saved copy was preserved.' };
    const chess = new Chess();
    if (value.pgn) chess.loadPgn(value.pgn);
    if (run.phase === 'playing' && ((run.turn === 'engine' || run.turn === 'engine-error') !== (chess.turn() === 'b') || (run.turn === 'player' && chess.turn() !== 'w') || run.turn === 'done')) return { kind: 'invalid', reason: `Saved board (${chess.turn()} to move) and pending turn (${run.turn}) disagree; the saved copy was preserved.` };
    if (run.phase === 'pack' && (!run.packOfferSold || !run.packOfferId || run.packOffers.length === 0)) return { kind: 'invalid', reason: 'Saved pack transaction is incomplete; the saved copy was preserved.' };
    if (run.phase === 'shop' && (run.offers.length !== 3 || new Set(run.offers.map((offer) => offer.id)).size !== 3)) return { kind: 'invalid', reason: 'Saved shop offers are incomplete; the saved copy was preserved.' };
    if (run.phase === 'cashout' && (!run.cashOutBreakdown || !Number.isFinite(run.cashOutBreakdown.total) || run.cashOutBreakdown.total !== run.cashOut || run.cashOutBreakdown.base < 0 || run.cashOutBreakdown.unusedMoves < 0 || run.cashOutBreakdown.interest < 0)) return { kind: 'invalid', reason: 'Saved payout transaction is incomplete; the saved copy was preserved.' };
    return { kind: 'valid', value: value as SavedRun };
  } catch { return { kind: 'invalid', reason: 'Save could not be parsed as a legal game; the saved copy was preserved.' }; }
}
export function restoreGame(saved: SavedRun): Chess { const chess = new Chess(); if (saved.pgn) chess.loadPgn(saved.pgn); return chess; }
