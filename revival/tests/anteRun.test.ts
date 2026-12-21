import { describe, expect, it } from 'vitest';
import { advanceAnte, createAnteRun, MOVES_PER_ANTE, recordEngineOutcome, recordPlayerMove, scorePlayerCheck } from '../src/roguelike/anteRun';
import { getAnteEngineConfig } from '../src/engine/anteStrength';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';

describe('two-ante solo run rules', () => {
  it('scores legal checks, waits for an engine reply, then gates clear on quota', () => {
    const run = createAnteRun();
    const check = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, run.levels)!;
    expect(check).toMatchObject({ category: 'Direct Check', pieceChipTotal: 6, chips: 11, multiplier: 1, total: 11 });
    const afterPlayer = recordPlayerMove(run, check, 'live');
    expect(afterPlayer).toMatchObject({ phase: 'playing', score: 11, movesLeft: MOVES_PER_ANTE - 1 });
    expect(recordEngineOutcome(afterPlayer, 'live').phase).toBe('playing');
    const second = recordPlayerMove(afterPlayer, check, 'live');
    expect(recordEngineOutcome(second, 'live')).toMatchObject({ phase: 'reward', score: 22 });
  });

  it('uses one highest-base category on overlap and exposes each involved piece fixture', () => {
    const check = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {});
    expect(check).toMatchObject({ category: 'Discovered Check', pieceChipTotal: 10, chips: 40, multiplier: 4, total: 160 });
    expect(check?.pieceChips.map((piece) => piece.name)).toEqual(['B on h5 (provisional)', 'R on e1 (provisional)']);
  });

  it('blocks manual skip, applies a selected upgrade to Ante 2, and wins after its quota', () => {
    const initial = createAnteRun();
    expect(advanceAnte(initial, 'Direct Check')).toBe(initial);
    expect(getAnteEngineConfig(initial.ante).targetUciElo).toBe(1320);
    expect(advanceAnte(initial, 'not a category')).toBe(initial);
    const check = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, initial.levels)!;
    const cleared = recordEngineOutcome(recordPlayerMove(recordPlayerMove(initial, check, 'live'), check, 'live'), 'live');
    expect(cleared.phase).toBe('reward');
    expect(advanceAnte(cleared, '')).toBe(cleared);
    const next = advanceAnte(cleared, 'Direct Check');
    expect(next).toMatchObject({ ante: 2, phase: 'playing', goal: 40, movesLeft: MOVES_PER_ANTE, levels: { 'Direct Check': 2 } });
    expect(advanceAnte(next, 'Direct Check')).toBe(next);
    expect(getAnteEngineConfig(next.ante).targetUciElo).toBe(1500);
    const upgraded = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, next.levels)!;
    expect(upgraded.total).toBe(42);
    const ant2 = { ...next, score: 42 };
    expect(recordEngineOutcome(ant2, 'live')).toMatchObject({ phase: 'won', ante: 2 });
    expect(createAnteRun()).toMatchObject({ ante: 1, phase: 'playing', score: 0, movesLeft: MOVES_PER_ANTE, levels: {} });
  });

  it('loses on engine mate/draw or exhausted moves, with terminal engine outcomes ahead of quota', () => {
    const run = createAnteRun();
    expect(recordEngineOutcome({ ...run, score: 20 }, 'checkmate').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, score: 20 }, 'draw').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 19 }, 'live').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 20 }, 'live').phase).toBe('reward');
    expect(recordPlayerMove(run, null, 'checkmate').phase).toBe('reward');
    expect(recordPlayerMove({ ...run, ante: 2, goal: 40 }, null, 'checkmate').phase).toBe('won');
    expect(recordPlayerMove(run, null, 'draw').phase).toBe('lost');
  });
});
