import type { Square } from 'chess.js';
import type { AnteRun } from './anteRun';
import { applyRunMoveIdentity, recordPlayerMove, scorePlayerCheck } from './anteRun';
import type { MoveIdentityInput } from './army';

export interface SoloMoveGame {
  fen(): string;
  turn(): 'w' | 'b';
  move(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): null | { before: string; from: Square; to: Square; promotion?: string; captured?: string; san: string; flags: string };
  outcome(): 'checkmate' | 'stalemate' | 'draw' | null;
  inCheck(): boolean;
  undo(): unknown;
}

export function commitSoloPlayerMove(run: AnteRun, game: SoloMoveGame, from: Square, to: Square, promotion: 'q' | 'r' | 'b' | 'n' | undefined, eventId: string) {
  if (run.phase !== 'playing' || run.turn !== 'player' || game.turn() !== 'w' || !eventId || run.processedEventIds.includes(eventId)) return null;
  const beforeFen = game.fen();
  const move = game.move(from, to, promotion);
  if (!move) return null;
  try {
    const identityRun = applyRunMoveIdentity(run, { from: move.from, to: move.to, color: 'w', flags: move.flags });
    if (!identityRun) { game.undo(); return null; }
    const score = scorePlayerCheck(beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q' | 'r' | 'b' | 'n' | undefined }, run.levels, run.permanentPieceChipBonus.rook, run.permanentPieceChipBonus.knight, run.army, identityRun.boardIds, run.masterCards);
    const gameOutcome = game.outcome();
    const tactic = move.flags.includes('c') || move.flags.includes('e') ? 'capture' : move.flags.includes('k') || move.flags.includes('q') ? 'castle' : !game.inCheck() ? 'quiet' : null;
    const captureValue = move.flags.includes('c') || move.flags.includes('e') ? ({ p: 1, n: 3, b: 3, r: 5, q: 9 } as Record<string, number>)[move.flags.includes('e') ? 'p' : move.captured ?? ''] ?? 0 : 0;
    const nextRun = recordPlayerMove(identityRun, score, gameOutcome === 'checkmate' ? 'checkmate' : gameOutcome ? 'draw' : 'live', eventId, tactic, captureValue);
    if (nextRun === identityRun) { game.undo(); return null; }
    return { move, score, run: nextRun };
  } catch (error) {
    game.undo();
    throw error;
  }
}

export function applySoloEngineMoveIdentity(run: AnteRun, move: MoveIdentityInput): AnteRun | null { return applyRunMoveIdentity(run, move); }
