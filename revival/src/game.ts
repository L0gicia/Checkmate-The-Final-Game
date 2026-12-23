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

function repetitionKey(chess: Chess): string { return chess.fen().split(' ').slice(0, 4).join(' '); }
function addPosition(counts: Map<string, number>, chess: Chess) {
  const key = repetitionKey(chess); counts.set(key, (counts.get(key) ?? 0) + 1);
}
function postMutationRepetitions(initialFen: string, pgn: string, mutations: readonly GlassShatterMutation[]): Map<string, number> {
  const replay = new Chess(initialFen);
  const ordered = [...mutations].sort((a, b) => a.ply - b.ply);
  let mutationIndex = 0;
  let ply = 0;
  const counts = new Map<string, number>();
  const applyAtPly = () => {
    let mutated = false;
    while (ordered[mutationIndex]?.ply === ply) {
      replay.remove(ordered[mutationIndex++].square);
      mutated = true;
    }
    if (mutated) { counts.clear(); addPosition(counts, replay); }
  };
  addPosition(counts, replay);
  applyAtPly();
  for (const token of pgnSanTokens(pgn)) {
    replay.move(token); ply++; addPosition(counts, replay); applyAtPly();
  }
  return counts;
}

export function createGame(fen?: string) {
  const initialFen = fen ?? new Chess().fen();
  let chess = new Chess(initialFen);
  let repetitionCounts = new Map<string, number>();
  addPosition(repetitionCounts, chess);
  let hasBoardMutation = false;
  let moveSans: string[] = [];
  let mutationLedger: Array<{ square: Square; ply: number }> = [];
  const restoreHistory = (history: string, savedMutations: readonly { square: Square; ply: number }[]) => {
    chess = new Chess(initialFen);
    const ordered = [...savedMutations].sort((a, b) => a.ply - b.ply);
    let mutationIndex = 0;
    let ply = 0;
    const applyAtPly = () => { while (ordered[mutationIndex]?.ply === ply) chess.remove(ordered[mutationIndex++].square); };
    applyAtPly();
    for (const token of pgnSanTokens(history)) { chess.move(token); ply++; applyAtPly(); }
    moveSans = pgnSanTokens(history);
    mutationLedger = [...savedMutations];
    hasBoardMutation = mutationLedger.length > 0;
    repetitionCounts = postMutationRepetitions(initialFen, history, mutationLedger.map((mutation) => ({ eventId: `replay:${mutation.ply}`, pieceId: 'replay', square: mutation.square, startSquare: 'a1', ply: mutation.ply })));
  };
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
    initialFen: () => initialFen,
    fen: () => chess.fen(),
    turn: () => chess.turn(),
    board: () => chess.board(),
    get: (square: string) => chess.get(square as Square),
    legalMoves: (square: string) => chess.moves({ square: square as Square, verbose: true }),
    promotionChoices: (from: string, to: string) => chess.moves({ square: from as Square, verbose: true }).filter((move) => move.to === to && move.promotion).map((move) => move.promotion),
    move: (from: string, to: string, promotion: string = 'q') => {
      try { const move = chess.move({ from: from as Square, to: to as Square, promotion: promotion as 'q' | 'r' | 'b' | 'n' }); moveSans.push(move.san); addPosition(repetitionCounts, chess); return move; } catch { return null; }
    },
    undo: () => { const departedKey = repetitionKey(chess); const move = chess.undo(); if (move) { moveSans.pop(); if (hasBoardMutation) restoreHistory(pgn(), mutationLedger.filter((mutation) => mutation.ply <= moveSans.length)); else { const count = repetitionCounts.get(departedKey) ?? 0; if (count <= 1) repetitionCounts.delete(departedKey); else repetitionCounts.set(departedKey, count - 1); } } return move; },
    inCheck: () => chess.isCheck(),
    isGameOver: () => { const board = outcomeBoard(); return board.isGameOver() || (repetitionCounts.get(repetitionKey(chess)) ?? 0) >= 3; },
    outcome: () => { const board = outcomeBoard(); return board.isCheckmate() ? 'checkmate' as const : board.isStalemate() ? 'stalemate' as const : (repetitionCounts.get(repetitionKey(chess)) ?? 0) >= 3 || board.isDraw() ? 'draw' as const : null; },
    history: () => [...moveSans],
    historyLength: () => moveSans.length,
    removePiece: (square: string) => { const removed = chess.remove(square as Square); if (removed) { hasBoardMutation = true; mutationLedger.push({ square: square as Square, ply: moveSans.length }); repetitionCounts.clear(); addPosition(repetitionCounts, chess); } return Boolean(removed); },
    checkpoint: () => ({ pgn: pgn(), mutations: [...mutationLedger] }),
    restore: (checkpoint: { pgn: string; mutations: readonly { square: Square; ply: number }[] }) => restoreHistory(checkpoint.pgn, checkpoint.mutations),
    pgn,
    loadPgn: (history: string, mutations: readonly GlassShatterMutation[] = []) => {
      if (!history) return;
      replayPgnWithMutations(chess, history, mutations);
      moveSans = pgnSanTokens(history);
      hasBoardMutation = mutations.length > 0;
      mutationLedger = mutations.map((mutation) => ({ square: mutation.square, ply: mutation.ply }));
      repetitionCounts = postMutationRepetitions(initialFen, history, mutations);
    },
  };
}
