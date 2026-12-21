import { describe, expect, it } from 'vitest';
import { CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT, encounterAt, nextEncounter } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('data-driven encounter ladder', () => {
  it('has eight antes with three encounters each and keeps the first blind goals exact', () => {
    expect([CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT]).toEqual([8, 24]);
    expect([encounterAt(0).goal, encounterAt(1).goal, encounterAt(2).goal]).toEqual([60, 90, 125]);
    expect(encounterAt(3)).toMatchObject({ ante: 2, slot: 0, name: 'Small Blind', tier: 'placeholder' });
    expect(encounterAt(23)).toMatchObject({ ante: 8, slot: 2, name: 'Boss Blind', tier: 'placeholder' });
    expect(nextEncounter(23)).toBeNull();
    expect(() => encounterAt(24)).toThrow(RangeError);
  });

  it('keeps the initial three engine settings while exposing a bounded later placeholder ladder', () => {
    expect([0, 1, 2].map((i) => getEncounterEngineConfig(i).skillLevel)).toEqual([0, 5, 8]);
    expect(getEncounterEngineConfig(23).skillLevel).toBe(20);
    expect(() => getEncounterEngineConfig(24)).toThrow(RangeError);
  });
});
