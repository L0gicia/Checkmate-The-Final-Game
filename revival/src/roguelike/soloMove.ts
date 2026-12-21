import type { Square } from 'chess.js';
import type { AnteRun } from './anteRun';
import { pieceChipBonus, recordPlayerMove, scorePlayerCheck } from './anteRun';

export interface SoloMoveGame {
  fen(): string;
  turn(): 'w' | 'b';
  move(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): null | { before: string; from: Square; to: Square; promotion?: string; san: string; flags: string };
  outcome(): 'checkmate' | 'stalemate' | 'draw' | null;
  undo(): unknown;
}

export function commitSoloPlayerMove(run: AnteRun, game: SoloMoveGame, from: Square, to: Square, promotion: 'q' | 'r' | 'b' | 'n' | undefined, eventId: string) {
  if (run.phase !== 'playing' || run.turn !== 'player' || game.turn() !== 'w' || !eventId || run.processedEventIds.includes(eventId)) return null;
  const beforeFen = game.fen();
  const move = game.move(from, to, promotion);
  if (!move) return null;
  try {
    const score = scorePlayerCheck(beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q' | 'r' | 'b' | 'n' | undefined }, run.levels, pieceChipBonus(run, 'rook'), pieceChipBonus(run, 'knight'));
    const gameOutcome = game.outcome();
    const nextRun = recordPlayerMove(run, score, gameOutcome === 'checkmate' ? 'checkmate' : gameOutcome ? 'draw' : 'live', eventId);
    if (nextRun === run) { game.undo(); return null; }
    return { move, score, run: nextRun };
  } catch (error) {
    game.undo();
    throw error;
  }
}
