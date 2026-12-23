import { describe, expect, it } from 'vitest';
import { armyAtEncounterStart, createInitialArmy, applyMoveIdentity } from '../src/roguelike/army';
import { applyRunMoveIdentity, createAnteRun, continueCashOut, recordEngineOutcome } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';

describe('Glass lifecycle', () => {
  it('does not roll on capture and returns captured Glass between encounters with its exact identity and modifiers', () => {
    const legal = createGame('4k3/8/8/8/8/8/r7/R6K b - - 0 1');
    const move = legal.move('a2', 'a1');
    expect(move).not.toBeNull();
    const base = createAnteRun('glass-capture');
    const glass = { ...base, army: { ...base.army, pieces: { ...base.army.pieces, 'white:r:a1': { ...base.army.pieces['white:r:a1'], editionId: 'glass' as const, modifierIds: ['glass'], headId: 'red' as const } } }, phase: 'playing' as const, turn: 'engine' as const,
      boardIds: { ...base.boardIds, a2: 'black:0:back:a8' } };
    const captured = applyRunMoveIdentity(glass, { from: 'a2', to: 'a1', color: 'b', flags: move!.flags })!;
    expect(captured.army.capturedIds).toContain('white:r:a1');
    expect(captured.randomCounters.glass).toBeUndefined();
    const cleared = recordEngineOutcome({ ...captured, turn: 'engine', score: captured.goal }, 'live', 'glass-clear');
    expect(cleared.army.capturedIds).toContain('white:r:a1');
    const shop = continueCashOut(cleared);
    expect(shop.phase).toBe('shop');
    expect(shop.cash).toBeGreaterThan(0);
    const next = armyAtEncounterStart(shop.army);
    expect(next.pieces['white:r:a1']).toMatchObject({ status: 'deployed', editionId: 'glass', modifierIds: ['glass'], headId: 'red' });
  });

  it('does not restore an already destroyed scoring-shattered identity', () => {
    const army = createInitialArmy();
    const id = 'white:r:a1';
    const lineup = { ...army.lineup }; delete lineup.a1;
    const destroyed = { ...army, lineup, pieces: { ...army.pieces, [id]: { ...army.pieces[id], status: 'destroyed' as const, editionId: 'glass' as const } }, destroyedIds: [id] };
    const next = armyAtEncounterStart(destroyed);
    expect(next.pieces[id].status).toBe('destroyed');
    expect(next.lineup.a1).toBeUndefined();
  });
});
