import { describe, expect, it } from 'vitest';
import { projectBlindGuideRows, projectCaptureBonus, projectCheckGuideRows } from '../src/roguelike/fieldGuideProjection';

describe('compact live Field Guide projection', () => {
  it('derives current category level values and exact run counts', () => {
    const rows = projectCheckGuideRows({ 'Direct Check': 2 }, { 'Direct Check': 3 }, true);
    expect(rows[0]).toMatchObject({ name: 'Direct Check', level: 2, chips: 15, multiplier: 2, timesPlayed: 3, previousHistoryUnknown: false });
    expect(rows[1]).toMatchObject({ name: 'Discovered Check', level: 1, chips: 30, multiplier: 3, timesPlayed: 0 });
  });

  it('does not guess category counts from saves whose prior play history is unavailable', () => {
    const rows = projectCheckGuideRows({ 'Direct Check': 2 }, { 'Direct Check': 1 }, false);
    expect(rows[0]).toMatchObject({ level: 2, chips: 15, multiplier: 2, timesPlayed: null, previousHistoryUnknown: true });
  });

  it('projects the current independent capture bonus from its saved level', () => {
    expect(projectCaptureBonus(1)).toEqual({ level: 1, chips: 15, multiplier: 1 });
    expect(projectCaptureBonus(3)).toEqual({ level: 3, chips: 45, multiplier: 3 });
    expect(projectCaptureBonus(0)).toEqual({ level: 1, chips: 15, multiplier: 1 });
  });

  it('projects only the current ante and makes no future encounter assignment', () => {
    expect(projectBlindGuideRows(1).map(({ name, status, goal, basePayout }) => ({ name, status, goal, basePayout }))).toEqual([
      { name: 'Your Friend', status: 'completed', goal: 100, basePayout: 5 },
      { name: 'Your Enemy', status: 'current', goal: 150, basePayout: 7 },
      { name: 'Boss', status: 'upcoming', goal: 200, basePayout: 9 },
    ]);
    expect(projectBlindGuideRows(1)).toHaveLength(3);
  });

  it('shows a persisted legacy quota only on the active guide row', () => {
    expect(projectBlindGuideRows(0, 70).map(({ goal, status, savedGoalDiffers }) => ({ goal, status, savedGoalDiffers }))).toEqual([
      { goal: 70, status: 'current', savedGoalDiffers: true },
      { goal: 150, status: 'upcoming', savedGoalDiffers: false },
      { goal: 200, status: 'upcoming', savedGoalDiffers: false },
    ]);
  });

  it('shows the Ante 8 Press target on the current ante Boss row', () => {
    expect(projectBlindGuideRows(21, undefined, 'the-press').map(({ goal }) => goal)).toEqual([125000, 187500, 750000]);
  });
});
