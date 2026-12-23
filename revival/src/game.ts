import { Chess, type Square } from 'chess.js';
import type { GlassShatterMutation } from './roguelike/anteRun';

export function pgnSanTokens(pgn: string): string[] {
  return pgn.replace(/^\s*\[[^\]]*\]\s*$/gm, '').replace(/\{[^}]*\}/g, '').replace(/;[^\n]*/g, '').replace(/\([^)]*\)/g, '')
    .split(/\s+/).map((token) => token.replace(/^\d+\.(?:\.\.)?/, '')).filter((token) => !!token && !/^\d+\.{1,3}$/.test(token) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token) && !/^\$\d+$/.test(token));
}
export function replayPgnWithMutations(chess: Chess, pgn: string, mutations: readonly GlassShatterMutation[] = []): Chess {
  const ordered = [...mutations].sort((a, b) => a.ply - b.ply);
  let mutationIndex = 0;
  let ply = 0;
  const applyAtPly = () => {
    while (ordered[mutationIndex]?.ply === ply) {
      const mutation = ordered[mutationIndex++];
      chess.remove(mutation.square);
    }
  };
  applyAtPly();
  for (const token of pgnSanTokens(pgn)) {
    chess.move(token);
    ply++;
    applyAtPly();
  }
  if (mutationIndex !== ordered.length) throw new Error('Saved Glass mutation does not match the replayed move count.');
  return chess;
}

export function createGame(fen?: string) {
  const initialFen = fen ?? new Chess().fen();
  const chess = new Chess(initialFen);
  let hasBoardMutation = false;
  let moveSans: string[] = [];
  const outcomeBoard = () => hasBoardMutation ? new Chess(chess.fen()) : chess;
  const pgn = () => {
    const headers = initialFen === new Chess().fen() ? '' : `[SetUp "1"]\n[FEN "${initialFen}"]\n\n`;
    const tokens: string[] = [];
    for (let i = 0; i < moveSans.length; i++) {
      if (i % 2 === 0) tokens.push(`${Math.floor(i / 2) + 1}.`);
      tokens.push(moveSans[i]);
    }
    return `${headers}${tokens.join(' ')}${tokens.length ? ' ' : ''}*`;
  };
  return {
    fen: () => chess.fen(),
    turn: () => chess.turn(),
    board: () => chess.board(),
    get: (square: string) => chess.get(square as Square),
    legalMoves: (square: string) => chess.moves({ square: square as Square, verbose: true }),
    promotionChoices: (from: string, to: string) => chess.moves({ square: from as Square, verbose: true }).filter((move) => move.to === to && move.promotion).map((move) => move.promotion),
    move: (from: string, to: string, promotion: string = 'q') => {
      try { const move = chess.move({ from: from as Square, to: to as Square, promotion: promotion as 'q' | 'r' | 'b' | 'n' }); moveSans.push(move.san); return move; } catch { return null; }
    },
    undo: () => { const move = chess.undo(); if (move) moveSans.pop(); return move; },
    inCheck: () => chess.isCheck(),
    isGameOver: () => outcomeBoard().isGameOver(),
    outcome: () => { const board = outcomeBoard(); return board.isCheckmate() ? 'checkmate' as const : board.isStalemate() ? 'stalemate' as const : board.isDraw() ? 'draw' as const : null; },
    history: () => [...moveSans],
    historyLength: () => moveSans.length,
    removePiece: (square: string) => { const removed = chess.remove(square as Square); hasBoardMutation ||= Boolean(removed); return Boolean(removed); },
    pgn,
    loadPgn: (history: string, mutations: readonly GlassShatterMutation[] = []) => {
      if (!history) return;
      replayPgnWithMutations(chess, history, mutations);
      moveSans = pgnSanTokens(history);
      hasBoardMutation = mutations.length > 0;
    },
  };
}
