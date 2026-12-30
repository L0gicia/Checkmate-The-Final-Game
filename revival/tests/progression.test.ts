import { describe, expect, it } from 'vitest';
import { CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT, MAX_PHYSICAL_ENCOUNTER_COUNT, encounterAt, encounterAtEffectiveDifficulty, nextEncounter, nextEncounterAtEffectiveDifficulty } from '../src/roguelike/progression';
import { ANTE_ENGINE_CONFIGS, getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('data-driven encounter ladder', () => {
  it('has eight antes with three encounters each and restores the historical score-target curve', () => {
    expect([CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT]).toEqual([8, 24]);
    expect(Array.from({ length: 24 }, (_, index) => encounterAt(index).goal)).toEqual([
      100, 150, 200, 250, 375, 500, 750, 1125, 1500, 3000, 4500, 6000,
      7500, 11250, 15000, 15000, 22500, 30000, 40000, 60000, 80000, 125000, 187500, 250000,
    ]);
    expect(encounterAt(3)).toMatchObject({ ante: 2, slot: 0, name: 'Your Friend', quotaStatus: 'configured' });
    expect(encounterAt(23)).toMatchObject({ ante: 8, slot: 2, name: 'Boss', quotaStatus: 'configured' });
    expect(Array.from({ length: CONFIGURED_ENCOUNTER_COUNT }, (_, index) => encounterAt(index).quotaStatus)).toEqual(Array(24).fill('configured'));
    expect(nextEncounter(23)).toBeNull();
    expect(() => encounterAt(24)).toThrow(RangeError);
    expect(Array.from({ length: 24 }, (_, index) => getEncounterEngineConfig(index))).toEqual(ANTE_ENGINE_CONFIGS);
    expect(() => getEncounterEngineConfig(24)).toThrow(RangeError);
  });

  it('keeps physical visits monotonic while effective difficulty falls and then advances to Ante 8', () => {
    expect([MAX_PHYSICAL_ENCOUNTER_COUNT, encounterAtEffectiveDifficulty(6, 1)]).toEqual([
      30, { index: 6, physicalAnte: 3, ante: 2, slot: 0, name: 'Your Friend', goal: 250, quotaStatus: 'configured' },
    ]);
    expect(encounterAtEffectiveDifficulty(23, 2)).toMatchObject({ index: 23, physicalAnte: 8, ante: 6, slot: 2, goal: 30000 });
    expect(nextEncounterAtEffectiveDifficulty(23, 2)).toMatchObject({ index: 24, physicalAnte: 9, ante: 7, slot: 0, goal: 40000 });
    expect(nextEncounterAtEffectiveDifficulty(26, 2)).toMatchObject({ index: 27, physicalAnte: 10, ante: 8, slot: 0, goal: 125000 });
    expect(nextEncounterAtEffectiveDifficulty(29, 2)).toBeNull();
    expect(nextEncounterAtEffectiveDifficulty(23, 0)).toBeNull();
    expect(() => encounterAtEffectiveDifficulty(6, 3)).toThrow(RangeError);
    expect(getEncounterEngineConfig(27, null, false, 0, 8).approximateTargetElo).toBe(2500);
    expect(getEncounterEngineConfig(27, null, false, 0, 8).tierName).toContain('Ante 8');
    expect(getEncounterEngineConfig(29, 'the-ai', false, 0, 8).mode).toBe('full-strength');
    expect(getEncounterEngineConfig(27, 'the-ai', false, 0, 7).mode).not.toBe('full-strength');
  });
});
