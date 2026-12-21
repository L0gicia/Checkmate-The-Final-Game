import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { createAnteRun } from '../src/roguelike/anteRun';

describe('single solo player move transaction', () => {
  it('commits a nonchecking move once and records no check score', () => {
    const game = createGame();
    const result = commitSoloPlayerMove(createAnteRun(), game, 'e2', 'e4', undefined, 'move:e2e4');
    expect(result?.run).toMatchObject({ movesLeft: 49, score: 0, turn: 'engine', processedEventIds: ['move:e2e4'] });
    expect(result?.score).toBeNull();
    expect(game.history()).toEqual(['e4']);
    expect(commitSoloPlayerMove(result!.run, game, 'd2', 'd4', undefined, 'move:d2d4')).toBeNull();
    expect(game.history()).toEqual(['e4']);
  });

  it('scores a direct checking move and a capture check exactly once', () => {
    const direct = createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1');
    const directResult = commitSoloPlayerMove(createAnteRun(), direct, 'a1', 'e1', undefined, 'direct-check');
    expect(directResult?.score?.category).toBe('Direct Check');
    expect(directResult?.run).toMatchObject({ score: 11, movesLeft: 49 });

    const capture = createGame('4k3/8/8/8/8/8/8/R3r2K w - - 0 1');
    const captureResult = commitSoloPlayerMove(createAnteRun(), capture, 'a1', 'e1', undefined, 'capture-check');
    expect(captureResult?.move.flags).toContain('c');
    expect(captureResult?.score?.category).toBe('Capture Check');
    expect(captureResult?.run.movesLeft).toBe(49);
  });

  it('routes capture underpromotion through scoring, move budget and engine turn exactly once', () => {
    const game = createGame('2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1');
    expect(game.promotionChoices('b7', 'c8').sort()).toEqual(['b', 'n', 'q', 'r']);
    const result = commitSoloPlayerMove(createAnteRun(), game, 'b7', 'c8', 'r', 'promotion:b7c8r');
    expect(result?.move.promotion).toBe('r');
    expect(result?.move.flags).toContain('p');
    expect(result?.move.flags).toContain('c');
    expect(result?.score).toBeTruthy();
    expect(result?.run).toMatchObject({ turn: 'engine', movesLeft: 49, processedEventIds: ['promotion:b7c8r'] });
    expect(game.history()).toEqual(['bxc8=R+']);
    expect(commitSoloPlayerMove(result!.run, game, 'e1', 'e2', undefined, 'promotion:b7c8r')).toBeNull();
    expect(game.history()).toHaveLength(1);
  });

  it('applies checkmate and draw precedence through the same one-move transaction', () => {
    const mate = createGame('7k/7p/5KQ1/8/8/8/8/8 w - - 0 1');
    const mateResult = commitSoloPlayerMove(createAnteRun(), mate, 'g6', 'g7', undefined, 'mate:qxg7');
    expect(mateResult?.move.san).toMatch(/#/);
    expect(mateResult?.run).toMatchObject({ phase: 'cashout', turn: 'done', movesLeft: 49 });

    const stalemate = createGame('k7/2Q5/2K5/8/8/8/8/8 w - - 0 1');
    const drawResult = commitSoloPlayerMove(createAnteRun(), stalemate, 'c7', 'b6', undefined, 'draw:qb6');
    expect(stalemate.outcome()).toBe('stalemate');
    expect(drawResult?.run).toMatchObject({ phase: 'lost', turn: 'done', movesLeft: 49 });
  });
});
