import { describe, expect, it } from 'vitest';
import { BENCH_IMPLEMENTED, BENCH_UNAVAILABLE } from '../src/dev/consumableBench';
import { createAnteRun, useConsumable, type AnteRun, type Consumable } from '../src/roguelike/anteRun';

function held(item: Consumable): AnteRun {
  const base = createAnteRun('dev-consumable-bench-v1', 'prep');
  return { ...base, consumables: [item], heldConsumableIds: ['bench-held:test'], nextHeldConsumableSerial: 1 };
}

function targetFor(item: Consumable): string | readonly string[] | undefined {
  if (item === 'Cards of Chess: Apocalypse') return ['white:r:a1', 'a3', 'b3'];
  if (item === 'Recruitment: Tempered Rook') return 'a3';
  if (['Chaturanga: Tempered Training', 'Chaturanga: Laminated Polish', 'Chaturanga: The Princess', 'Cards of Chess: Deja Vu'].includes(item)) return 'white:r:a1';
  return undefined;
}

describe('development consumable bench', () => {
  it('covers each currently reducer-backed consumable with a real committed use', () => {
    expect(BENCH_IMPLEMENTED.length).toBe(22);
    for (const [index, item] of BENCH_IMPLEMENTED.entries()) {
      const before = held(item);
      const target = targetFor(item);
      const used = useConsumable(before, 'bench-held:test', target, true, `bench-test:${index}`, 'bench-held:test');
      expect(used, item).not.toBe(before);
      expect(used.consumables, item).toEqual([]);
      expect(used.processedEventIds, item).toContain(`bench-test:${index}`);
      expect(used.message, item).not.toContain('no-op');
    }
  });

  it('lists legacy or unresolved inventory distinctly from working cards', () => {
    expect(BENCH_UNAVAILABLE.map(({ item }) => item)).toEqual(expect.arrayContaining([
      'Chaturanga: Capture Study', 'Cards of Chess: Sacrifice!', 'Cards of Chess: Sacrifice Pair',
      'Cards of Chess: Sacrifice Trio', 'Recruitment: Reserve Knight',
    ]));
  });

  it('rejects blocked phase, wrong held instance, invalid target and unconfirmed Apocalypse without consuming the card', () => {
    const targeted = held('Chaturanga: Tempered Training');
    expect(useConsumable(targeted, 'bench-held:test', 'missing-piece', true, 'invalid-target', 'bench-held:test')).toBe(targeted);
    expect(useConsumable(targeted, 'wrong-id', 'white:r:a1', true, 'wrong-instance')).toBe(targeted);
    const blocked = { ...targeted, phase: 'lost' as const };
    expect(useConsumable(blocked, 'bench-held:test', 'white:r:a1', true, 'blocked-phase', 'bench-held:test')).toBe(blocked);
    const apocalypse = held('Cards of Chess: Apocalypse');
    const invalidApocalypse = useConsumable(apocalypse, 'bench-held:test', ['white:r:a1', 'a3', 'a3'], true, 'same-square', 'bench-held:test');
    expect(invalidApocalypse).toMatchObject({ army: apocalypse.army, cash: apocalypse.cash, consumables: apocalypse.consumables, heldConsumableIds: apocalypse.heldConsumableIds, processedEventIds: apocalypse.processedEventIds });
    expect(useConsumable(apocalypse, 'bench-held:test', ['white:r:a1', 'a3', 'b3'], false, 'not-confirmed', 'bench-held:test')).toBe(apocalypse);
  });

  it('marks Capture Study as a reducer no-op and preserves the held legacy card', () => {
    const legacy = held('Chaturanga: Capture Study');
    expect(useConsumable(legacy, 'bench-held:test', undefined, true, 'capture-study-noop', 'bench-held:test')).toBe(legacy);
  });
});
