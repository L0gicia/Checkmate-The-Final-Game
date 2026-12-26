import { describe, expect, it } from 'vitest';
import { CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT, encounterAt, nextEncounter } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('data-driven encounter ladder', () => {
  it('has eight antes with three encounters each and restores the historical score-target curve', () => {
    expect([CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT]).toEqual([8, 24]);
    expect(Array.from({ length: 24 }, (_, index) => encounterAt(index).goal)).toEqual([
      100, 150, 200, 250, 375, 500, 750, 1125, 1500, 3000, 4500, 6000,
      7500, 11250, 15000, 15000, 22500, 30000, 40000, 60000, 80000, 125000, 187500, 250000,
    ]);
    expect(encounterAt(3)).toMatchObject({ ante: 2, slot: 0, name: 'Your Friend', tier: 'placeholder' });
    expect(encounterAt(23)).toMatchObject({ ante: 8, slot: 2, name: 'Boss', tier: 'placeholder' });
    expect(nextEncounter(23)).toBeNull();
    expect(() => encounterAt(24)).toThrow(RangeError);
  });

  it('uses the historical base rating with the approved blind multipliers across eight antes', () => {
    expect([0, 1, 2].map((i) => getEncounterEngineConfig(i).targetElo)).toEqual([500, 550, 600]);
    expect([3, 4, 5].map((i) => getEncounterEngineConfig(i).targetElo)).toEqual([700, 770, 840]);
    const last = getEncounterEngineConfig(23);
    expect(last).toMatchObject({ mode: 'native-elo', targetElo: 2850, status: 'provisional' });
    expect(encounterAt(23).tier).toBe('placeholder');
    expect(() => getEncounterEngineConfig(24)).toThrow(RangeError);
  });
});
