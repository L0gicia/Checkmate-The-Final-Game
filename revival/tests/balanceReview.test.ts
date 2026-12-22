import { describe, expect, it } from 'vitest';
import { encounterAt } from '../src/roguelike/progression';
import { MATCH_GOALS, scorePlayerCheck } from '../src/roguelike/anteRun';
import { createInitialArmy } from '../src/roguelike/army';

describe('bounded Stage 6 progression and balance evidence', () => {
  it('uses conservative provisional jackpot-policy quotas and structural later values', () => {
    const goals = Array.from({ length: 8 }, (_, ante) => [0, 1, 2].map((slot) => encounterAt(ante * 3 + slot).goal));
    expect(goals[0]).toEqual(MATCH_GOALS);
    expect(goals[0]).toEqual([70, 105, 150]);
    expect(goals[3]).toEqual([213, 320, 457]);
    expect(goals[7]).toEqual([943, 1415, 2021]);
  });

  it('keeps ordinary checks below every base quota while allowing tactical and powered-up jackpots', () => {
    const bishopDirect = scorePlayerCheck('4k3/8/8/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const bishopCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const overlap = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {}, 0)!;
    const army = createInitialArmy();
    const cross = scorePlayerCheck('4k3/8/8/8/8/8/R3r3/4K3 w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, army, { a2: 'rook:cross', e1: 'king:w' })!;
    const enPassantCross = scorePlayerCheck('4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', { from: 'e5', to: 'f6' }, {}, 0, 0, army, { e1: 'rook:ep', e5: 'pawn:ep' })!;
    const upgradedCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, { 'Capture Check': 2 }, 0)!;

    expect([bishopDirect.points, bishopCapture.points, overlap.points, cross.points, enPassantCross.points]).toEqual([9, 48, 160, 848, 1512]);
    const goals = Array.from({ length: 24 }, (_, index) => encounterAt(index).goal);
    expect(Math.min(...goals)).toBe(70);
    expect(bishopDirect.points).toBeLessThan(Math.min(...goals));
    expect(bishopCapture.points).toBeLessThan(Math.min(...goals));
    expect(upgradedCapture.points).toBeGreaterThan(bishopCapture.points);
    expect(upgradedCapture.points).toBeGreaterThanOrEqual(encounterAt(0).goal);
    expect(upgradedCapture.points).toBeLessThan(encounterAt(2).goal);
    expect(overlap.points).toBeGreaterThan(encounterAt(0).goal);
    expect(overlap.points).toBeGreaterThan(encounterAt(1).goal);
    expect(overlap.points).toBeGreaterThan(encounterAt(2).goal);
    expect(goals.filter((goal) => goal <= cross.points)).toHaveLength(18);
    expect(goals.filter((goal) => goal <= enPassantCross.points)).toHaveLength(23);
  });
});
