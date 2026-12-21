import { Chess } from 'chess.js';

export function createGame() {
  const chess = new Chess();
  return {
    fen: () => chess.fen(),
    turn: () => chess.turn(),
    board: () => chess.board(),
    legalMoves: (square) => chess.moves({ square, verbose: true }),
    move: (from, to, promotion = 'q') => {
      try { return chess.move({ from, to, promotion }); } catch { return null; }
    },
    undo: () => chess.undo(),
    inCheck: () => chess.isCheck(),
    isGameOver: () => chess.isGameOver(),
    outcome: () => chess.isCheckmate() ? 'checkmate' : chess.isStalemate() ? 'stalemate' : chess.isDraw() ? 'draw' : null,
    history: () => chess.history(),
  };
}
