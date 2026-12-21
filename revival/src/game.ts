import { Chess } from 'chess.js';

export function createGame(fen?: string) {
  const chess = new Chess(fen);
  return {
    fen: () => chess.fen(),
    turn: () => chess.turn(),
    board: () => chess.board(),
    legalMoves: (square) => chess.moves({ square, verbose: true }),
    promotionChoices: (from, to) => chess.moves({ square: from, verbose: true }).filter((move) => move.to === to && move.promotion).map((move) => move.promotion),
    move: (from, to, promotion = 'q') => {
      try { return chess.move({ from, to, promotion }); } catch { return null; }
    },
    undo: () => chess.undo(),
    inCheck: () => chess.isCheck(),
    isGameOver: () => chess.isGameOver(),
    outcome: () => chess.isCheckmate() ? 'checkmate' : chess.isStalemate() ? 'stalemate' : chess.isDraw() ? 'draw' : null,
    history: () => chess.history(),
    pgn: () => chess.pgn(),
    loadPgn: (pgn: string) => { if (pgn) chess.loadPgn(pgn); },
  };
}
