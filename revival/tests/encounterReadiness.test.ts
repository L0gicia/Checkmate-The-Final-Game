import { describe, expect, it } from 'vitest';
import { canBeginEncounter } from '../src/engine/encounterReadiness';

describe('solo encounter engine readiness', () => {
  it('does not enter a live encounter until the local engine is ready', () => {
    expect(canBeginEncounter(false, false)).toBe(false);
    expect(canBeginEncounter(true, false)).toBe(true);
  });

  it('keeps the existing invalid-save gate', () => {
    expect(canBeginEncounter(true, true)).toBe(false);
    expect(canBeginEncounter(false, true)).toBe(false);
  });
});
