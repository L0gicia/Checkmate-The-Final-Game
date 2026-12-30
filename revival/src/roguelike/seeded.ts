export type RandomPurpose = 'shop' | 'pack' | 'pack-ascension' | 'pack-market' | 'boss' | 'boss-effective-final' | 'boss-effective-regular' | 'boss-effect' | 'effects' | 'opponent' | 'skip-reward' | 'skip-tag-offer' | 'skip-tag-category' | 'skip-opponent' | 'skip-tag-shop-reward' | 'skip-tag-aura' | 'glass' | 'voucher' | 'ticket' | 'ticket-boss-reroll' | 'pack-size' | 'head-capture' | 'head-win' | 'glitched-cash' | 'glitched-multiplier';
export type RandomCounters = Partial<Record<RandomPurpose, number>>;

function hash32(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

export function seededValue(seed: string, purpose: RandomPurpose, counter: number): number {
  let value = hash32(`${seed}:${purpose}:${counter}`) || 0x9e3779b9;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  return (value >>> 0) / 0x100000000;
}

export function consumeSeed(seed: string, counters: RandomCounters, purpose: RandomPurpose): { value: number; counters: RandomCounters } {
  const counter = counters[purpose] ?? 0;
  return { value: seededValue(seed, purpose, counter), counters: { ...counters, [purpose]: counter + 1 } };
}
