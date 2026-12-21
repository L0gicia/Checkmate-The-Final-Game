import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { applyLegalUciMove } from '../src/engine/legalUciMove';

describe('engine move validation', () => {
  it('applies legal engine moves and discards malformed or illegal replies without changing the board', () => {
    const game = createGame('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1');
    expect(applyLegalUciMove(game, 'e7e5').san).toBe('e5');
    const before = game.fen();
    expect(() => applyLegalUciMove(game, 'banana')).toThrow(/malformed move/);
    expect(() => applyLegalUciMove(game, 'a7a6')).toThrow(/illegal move/);
    expect(game.fen()).toBe(before);
  });

  it('requires a valid promotion suffix and applies the chosen engine underpromotion', () => {
    const game = createGame('2r4k/1P6/8/8/8/8/8/4K3 b - - 0 1');
    expect(() => applyLegalUciMove(game, 'b7c8r')).toThrow(/promotion suffix/);
    expect(() => applyLegalUciMove(game, 'b7c8')).toThrow(/illegal move/);
    const promotingGame = createGame('2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1');
    const move = applyLegalUciMove(promotingGame, 'b7c8r');
    expect(move.promotion).toBe('r');
    expect(move.flags).toContain('p');
  });
});
