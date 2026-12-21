import type { Square } from 'chess.js';

interface EngineMoveGame {
  promotionChoices(from: Square, to: Square): string[];
  move(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): null | { san: string; from: Square; to: Square; promotion?: string; flags: string };
}

export function applyLegalUciMove(game: EngineMoveGame, uci: string) {
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) throw new Error(`The local engine returned a malformed move (${uci}). Retry the engine.`);
  const from = uci.slice(0, 2) as Square;
  const to = uci.slice(2, 4) as Square;
  const promotion = uci[4] as 'q' | 'r' | 'b' | 'n' | undefined;
  const choices = game.promotionChoices(from, to);
  if (choices.length && (!promotion || !choices.includes(promotion))) throw new Error(`The local engine returned a promotion without a valid piece (${uci}). Retry the engine.`);
  if (!choices.length && promotion) throw new Error(`The local engine returned a promotion suffix for a non-promotion (${uci}). Retry the engine.`);
  const move = game.move(from, to, promotion);
  if (!move) throw new Error(`The local engine returned an illegal move (${uci}). Retry the engine.`);
  return move;
}
