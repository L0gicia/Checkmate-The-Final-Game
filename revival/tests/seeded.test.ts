import { describe, expect, it } from 'vitest';
import { consumeSeed, seededValue } from '../src/roguelike/seeded';

describe('purpose-isolated deterministic random streams', () => {
  it('replays within a purpose and does not advance sibling streams', () => {
    const first = consumeSeed('run-42', {}, 'shop');
    const second = consumeSeed('run-42', first.counters, 'pack');
    expect(first.value).toBe(seededValue('run-42', 'shop', 0));
    expect(second.counters).toEqual({ shop: 1, pack: 1 });
    expect(consumeSeed('run-42', {}, 'shop')).toEqual(first);
  });

  it('varies with seed and counter', () => {
    expect(seededValue('a', 'shop', 0)).not.toBe(seededValue('b', 'shop', 0));
    expect(seededValue('a', 'shop', 0)).not.toBe(seededValue('a', 'shop', 1));
    expect(seededValue('a', 'shop', 0)).not.toBe(seededValue('a', 'pack', 0));
  });
});
