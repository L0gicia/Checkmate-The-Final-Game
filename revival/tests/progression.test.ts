import { describe, expect, it } from 'vitest';
import { CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT, encounterAt, nextEncounter } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('data-driven encounter ladder', () => {
  it('has eight antes with three encounters each and uses provisional jackpot-policy quotas', () => {
    expect([CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT]).toEqual([8, 24]);
    expect([encounterAt(0).goal, encounterAt(1).goal, encounterAt(2).goal]).toEqual([70, 105, 150]);
    expect(encounterAt(3)).toMatchObject({ ante: 2, slot: 0, name: 'Small Blind', tier: 'placeholder' });
    expect(encounterAt(23)).toMatchObject({ ante: 8, slot: 2, name: 'Boss Blind', tier: 'placeholder' });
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
