import { describe, expect, it } from 'vitest';
import { BOSS_REGISTRY, advanceBoss, bossForOrdinal, bossReward, initialBossState } from '../src/roguelike/bosses';
import { createAnteRun, recordEngineOutcome, recordPlayerMove } from '../src/roguelike/anteRun';

describe('seeded boss registry and tactic counters', () => {
  it('selects deterministically without repeats until every registry entry is used', () => {
    const first = Array.from({ length: BOSS_REGISTRY.length }, (_, i) => bossForOrdinal('boss-seed', i).id);
    expect(new Set(first).size).toBe(BOSS_REGISTRY.length);
    expect(Array.from({ length: BOSS_REGISTRY.length }, (_, i) => bossForOrdinal('boss-seed', i).id)).toEqual(first);
    expect(BOSS_REGISTRY.some((boss) => bossForOrdinal('other-seed', 0).id !== boss.id)).toBe(true);
  });

  it('counts only the selected tactic and produces a one-time-on-clear reward amount', () => {
    const contract = BOSS_REGISTRY.find((boss) => boss.id === 'capture-contract')!;
    let state = initialBossState(contract.id);
    state = advanceBoss(state, 'quiet')!;
    expect(bossReward(state)).toBe(0);
    state = advanceBoss(state, 'capture')!;
    expect(state.counters.capture).toBe(1);
    expect(bossReward(state)).toBe(2);
    expect(advanceBoss(null, 'capture')).toBeNull();
  });

  it('snapshots the cash bonus once at clear and leaves ordinary scoring unchanged', () => {
    const initial = createAnteRun('capture-boss');
    const run = { ...initial, phase: 'playing' as const, turn: 'player' as const, score: initial.goal,
      boss: initialBossState('capture-contract') };
    const afterCapture = recordPlayerMove(run, null, 'live', 'boss:capture:1', 'capture');
    expect(afterCapture.score).toBe(initial.goal);
    expect(afterCapture.movesLeft).toBe(49);
    expect(afterCapture.boss?.counters.capture).toBe(1);
    const cleared = recordEngineOutcome(afterCapture, 'live', 'boss:engine:1');
    expect(cleared.phase).toBe('cashout');
    expect(cleared.cashOutBreakdown).toMatchObject({ bossBonus: 2, total: 11 });
    expect(cleared.boss?.awarded).toBe(true);
    expect(recordPlayerMove(cleared, null, 'live', 'boss:capture:1', 'capture')).toBe(cleared);
  });

  it('does not pay a boss reward on a drawn/lost match', () => {
    const run = { ...createAnteRun('capture-boss-loss'), phase: 'playing' as const, turn: 'player' as const,
      boss: initialBossState('capture-contract'), cash: 9 };
    const lost = recordPlayerMove(run, null, 'draw', 'boss:draw:1', 'capture');
    expect(lost.phase).toBe('cashout');
    expect(lost.cash).toBe(9);
    expect(lost.cashOut).toBe(0);
  });

  it('does not include a boss reward when a successful clear misses its tactic target', () => {
    const initial = createAnteRun('capture-boss-miss');
    const run = { ...initial, phase: 'playing' as const, turn: 'engine' as const, score: initial.goal,
      boss: initialBossState('capture-contract') };
    const cleared = recordEngineOutcome(run, 'live', 'boss:miss:clear');
    expect(cleared.phase).toBe('cashout');
    expect(cleared.cashOutBreakdown?.bossBonus).toBe(0);
    expect(cleared.cashOutBreakdown?.total).toBe(9);
  });
});
