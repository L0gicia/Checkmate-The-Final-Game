import { describe, expect, it } from 'vitest';
import { encounterAt } from '../src/roguelike/progression';
import { scorePlayerCheck } from '../src/roguelike/anteRun';
import { createInitialArmy } from '../src/roguelike/army';

describe('bounded Stage 6 progression and balance evidence', () => {
  it('uses the owner-approved historical base targets and 1×/1.5×/2× blind scaling', () => {
    const goals = Array.from({ length: 8 }, (_, ante) => [0, 1, 2].map((slot) => encounterAt(ante * 3 + slot).goal));
    expect(goals.flat()).toEqual([
      100, 150, 200, 250, 375, 500, 750, 1125, 1500, 3000, 4500, 6000,
      7500, 11250, 15000, 15000, 22500, 30000, 40000, 60000, 80000, 125000, 187500, 250000,
    ]);
  });

  it('keeps ordinary checks below every base quota while allowing tactical and powered-up jackpots', () => {
    const bishopDirect = scorePlayerCheck('4k3/8/8/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const bishopCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const overlap = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {}, 0)!;
    const army = createInitialArmy();
    const cross = scorePlayerCheck('4k3/8/8/8/8/8/R3r3/4K3 w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, army, { a2: 'rook:cross', e1: 'king:w' })!;
    const enPassantCross = scorePlayerCheck('4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', { from: 'e5', to: 'f6' }, {}, 0, 0, army, { e1: 'rook:ep', e5: 'pawn:ep' })!;
    const upgradedCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, { 'Capture Check': 2 }, 0)!;

    expect([bishopDirect.points, bishopCapture.points, overlap.points, cross.points, enPassantCross.points]).toEqual([8, 46, 152, 50, 1833]);
    const goals = Array.from({ length: 24 }, (_, index) => encounterAt(index).goal);
    expect(Math.min(...goals)).toBe(100);
    expect(bishopDirect.points).toBeLessThan(Math.min(...goals));
    expect(bishopCapture.points).toBeLessThan(Math.min(...goals));
    expect(upgradedCapture.points).toBeGreaterThan(bishopCapture.points);
    expect(upgradedCapture.points).toBeGreaterThanOrEqual(encounterAt(0).goal);
    expect(upgradedCapture.points).toBeLessThan(encounterAt(2).goal);
    expect(overlap.points).toBeGreaterThan(encounterAt(0).goal);
    expect(overlap.points).toBeGreaterThan(encounterAt(1).goal);
    expect(overlap.points).toBeLessThan(encounterAt(2).goal);
    expect(goals.filter((goal) => goal <= cross.points)).toHaveLength(0);
    expect(goals.filter((goal) => goal <= enPassantCross.points)).toHaveLength(9);
  });
});
