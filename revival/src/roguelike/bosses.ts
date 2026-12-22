import { seededValue } from './seeded';

export type BossId = 'capture-contract' | 'castle-dividend' | 'quiet-study';
export type BossTactic = 'capture' | 'castle' | 'quiet';
export interface BossDefinition {
  readonly id: BossId;
  readonly name: string;
  readonly description: string;
  readonly tactic: BossTactic;
  readonly required: number;
  readonly cashBonus: number;
  readonly expiration: string;
}
export const BOSS_REGISTRY: readonly BossDefinition[] = Object.freeze([
  { id: 'capture-contract', name: 'Capture Contract', description: 'Make at least one legal capture as White; earn +$2 at successful cash-out.', tactic: 'capture', required: 1, cashBonus: 2, expiration: 'This Boss Blind only; expires on match end.' },
  { id: 'castle-dividend', name: 'Castle Dividend', description: 'Castle once as White; earn +$2 at successful cash-out.', tactic: 'castle', required: 1, cashBonus: 2, expiration: 'This Boss Blind only; expires on match end.' },
  { id: 'quiet-study', name: 'Quiet Study', description: 'Make three legal non-checking moves as White; earn +$2 at successful cash-out.', tactic: 'quiet', required: 3, cashBonus: 2, expiration: 'This Boss Blind only; expires on match end.' },
]);
export interface BossState { readonly id: BossId; readonly counters: Readonly<Record<BossTactic, number>>; readonly awarded: boolean }
export function bossById(id: string | null | undefined): BossDefinition | null { return BOSS_REGISTRY.find((boss) => boss.id === id) ?? null; }
/** Seeded round-robin shuffle: no boss repeats until the three-entry registry is exhausted. */
export function bossForOrdinal(seed: string, ordinal: number): BossDefinition {
  if (!Number.isInteger(ordinal) || ordinal < 0) throw new RangeError('Boss ordinal must be non-negative');
  let remaining = [...BOSS_REGISTRY]; let selected = BOSS_REGISTRY[0];
  for (let i = 0; i <= ordinal; i++) {
    if (!remaining.length) remaining = [...BOSS_REGISTRY];
    const index = Math.floor(seededValue(seed, 'boss', Math.floor(ordinal / BOSS_REGISTRY.length) * BOSS_REGISTRY.length + i) * remaining.length);
    selected = remaining.splice(Math.min(index, remaining.length - 1), 1)[0];
    if (i === ordinal) return selected;
  }
  return selected;
}
export function initialBossState(id: BossId): BossState { return { id, counters: { capture: 0, castle: 0, quiet: 0 }, awarded: false }; }
export function advanceBoss(state: BossState | null, tactic: BossTactic | null): BossState | null {
  if (!state || !tactic) return state;
  return { ...state, counters: { ...state.counters, [tactic]: state.counters[tactic] + 1 } };
}
export function bossReward(state: BossState | null): number {
  const definition = state && bossById(state.id);
  return definition && !state.awarded && state.counters[definition.tactic] >= definition.required ? definition.cashBonus : 0;
}
