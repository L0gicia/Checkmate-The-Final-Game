import { describe, expect, it } from 'vitest';
import { currentPurchaseValue, createInitialArmy } from '../src/roguelike/army';
import { applyRunMoveIdentity, createAnteRun, continueCashOut, recordEngineOutcome, resolveGlassReconstruction } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';

describe('Glass reconstruction cash-out', () => {
  const captured = () => {
    const army = createInitialArmy();
    const piece = army.pieces['white:r:a1'];
    piece.acquisitionPrice = 5; piece.editionId = 'glass'; piece.headId = 'red'; piece.auraId = 'laminated';
    army.pieces[piece.id] = { ...piece, status: 'captured' };
    return { ...createAnteRun('glass-cashout'), phase: 'cashout' as const, cash: 0, army: { ...army, pieces: { ...army.pieces, [piece.id]: { ...piece, status: 'captured' as const } }, capturedIds: [piece.id] }, glassPendingIds: [piece.id], cashOut: 5, cashOutCollected: false,
      cashOutBreakdown: { base: 5, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, bossBonus: 0, prePayoutBankroll: 0, total: 5 } };
  };
  it('quotes 20% of the current full purchase value and blocks Continue until resolved', () => {
    const run = captured();
    expect(currentPurchaseValue(run.army.pieces['white:r:a1'])).toBe(18);
    const poor = { ...run, cashOut: 2, cashOutBreakdown: { ...run.cashOutBreakdown!, total: 2 } };
    expect(resolveGlassReconstruction(poor, 'white:r:a1', 'pay')).toBe(poor);
    expect(continueCashOut(run)).toBe(run);
    const paid = resolveGlassReconstruction(run, 'white:r:a1', 'pay');
    expect(paid.cash).toBe(2);
    expect(paid.cashOutCollected).toBe(true);
    expect(paid.army.pieces['white:r:a1']).toMatchObject({ status: 'deployed', editionId: 'glass', headId: 'red', auraId: 'laminated' });
    expect(paid.glassPendingIds).toEqual([]);
    expect(continueCashOut(paid).phase).toBe('shop');
    expect(continueCashOut(paid).cash).toBe(2);
  });
  it('only an explicit decline forfeits the identity and is idempotent', () => {
    const run = captured();
    const declined = resolveGlassReconstruction(run, 'white:r:a1', 'decline');
    expect(declined.army.pieces['white:r:a1'].status).toBe('destroyed');
    expect(declined.army.lineup.a1).toBeUndefined();
    expect(resolveGlassReconstruction(declined, 'white:r:a1', 'decline')).toBe(declined);
  });
  it('does not let a zero-payout draw fund reconstruction', () => {
    const run = { ...captured(), cashOut: 0, cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, bossBonus: 0, prePayoutBankroll: 0, total: 0 } };
    expect(resolveGlassReconstruction(run, 'white:r:a1', 'pay')).toBe(run);
    expect(run.glassPendingIds).toEqual(['white:r:a1']);
    const declined = resolveGlassReconstruction(run, 'white:r:a1', 'decline');
    expect(declined.army.pieces['white:r:a1'].status).toBe('destroyed');
  });
  it('records a legal opponent capture and queues Glass only when the match cashes out', () => {
    const legal = createGame('4k3/8/8/8/8/8/r7/R6K b - - 0 1');
    const move = legal.move('a2', 'a1');
    expect(move).not.toBeNull();
    const base = createAnteRun('glass-capture');
    const glass = { ...base, army: { ...base.army, pieces: { ...base.army.pieces, 'white:r:a1': { ...base.army.pieces['white:r:a1'], editionId: 'glass' as const } } }, phase: 'playing' as const, turn: 'engine' as const,
      boardIds: { ...base.boardIds, a2: 'black:0:back:a8' } };
    const captured = applyRunMoveIdentity(glass, { from: 'a2', to: 'a1', color: 'b', flags: move!.flags })!;
    expect(captured.army.capturedIds).toContain('white:r:a1');
    expect(captured.glassPendingIds).toEqual([]);
    const cashed = recordEngineOutcome({ ...captured, turn: 'engine', score: captured.goal }, 'live', 'glass-clear');
    expect(cashed.glassPendingIds).toContain('white:r:a1');
    expect(continueCashOut(cashed)).toBe(cashed);
  });
});
