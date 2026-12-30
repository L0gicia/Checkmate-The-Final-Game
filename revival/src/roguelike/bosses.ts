import { seededValue } from './seeded';
import type { OpponentSetupPiece } from './army';
import { ENCOUNTER_BASE_POINT_TARGETS, ENCOUNTER_POINT_MULTIPLIERS, MAX_PHYSICAL_ENCOUNTER_COUNT } from './progression';

export type BossId = 'capture-contract' | 'castle-dividend' | 'quiet-study' | 'the-crusader' | 'the-inquisition' | 'the-fifty-move-rule' | 'the-stubborn' | 'the-various' | 'the-wise' | 'the-one-check' | 'viva-la-revolution' | 'royal-coup' | 'botez-gambit' | 'the-taunter' | 'the-punisher' | 'the-clock' | 'the-press' | 'the-cheater' | 'the-force-of-the-jedi' | 'the-ai';
export type BossTactic = 'capture' | 'castle' | 'quiet';
export interface BossDefinition {
  readonly id: BossId;
  readonly name: string;
  readonly description: string;
  readonly tactic?: BossTactic;
  readonly required?: number;
  readonly cashBonus?: number;
  readonly expiration: string;
  readonly sourceGrounded?: boolean;
  readonly ownerApproved?: boolean;
  readonly pool?: 'regular' | 'final';
  readonly moveLimit?: number;
  readonly goalMultiplier?: number;
  readonly engineMultiplier?: number;
  readonly fullStrength?: boolean;
  readonly checkLimit?: number;
  readonly modifierSuppression?: 'major-piece' | 'minor-piece';
}
export const BOSS_REGISTRY: readonly BossDefinition[] = Object.freeze([
  { id: 'capture-contract', name: 'Capture Contract', description: 'Make at least one legal capture as White; prototype reward not applied.', tactic: 'capture', required: 1, cashBonus: 2, expiration: 'Prototype only; legacy state may retain counters.' },
  { id: 'castle-dividend', name: 'Castle Dividend', description: 'Castle once as White; prototype reward not applied.', tactic: 'castle', required: 1, cashBonus: 2, expiration: 'Prototype only; legacy state may retain counters.' },
  { id: 'quiet-study', name: 'Quiet Study', description: 'Prototype challenge; effect not applied.', tactic: 'quiet', required: 3, cashBonus: 2, expiration: 'Prototype only; not a source-grounded Boss.' },
  { id: 'the-crusader', name: 'The Crusader', description: 'Source-grounded Boss setup: four Black knights are added on a6, b6, g6 and h6.', tactic: 'capture', required: 1, cashBonus: 0, expiration: 'Current Boss encounter only.', sourceGrounded: true },
  { id: 'the-inquisition', name: 'The Inquisition', description: 'Source-grounded Boss setup: four Black bishops are added on a6, b6, g6 and h6.', tactic: 'capture', required: 1, cashBonus: 0, expiration: 'Current Boss encounter only.', sourceGrounded: true },
  { id: 'the-fifty-move-rule', name: 'The Fifty-Move Rule', description: 'This Boss encounter has a hard cap of 50 White moves; it is not an orthodox halfmove draw.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular', moveLimit: 50 },
  { id: 'the-stubborn', name: 'The Stubborn', description: 'The first scored primary check category is the only category that can score in this Boss encounter.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'the-various', name: 'The Various', description: 'Each selected primary check category can score once in this Boss encounter.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'the-wise', name: 'The Wise', description: 'The local engine requests 1.5× the ordinary Boss target; requests above the bundled 2850 UCI_Elo ceiling use unrestricted Skill Level 20.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular', engineMultiplier: 1.5 },
  { id: 'the-one-check', name: 'One-Check', description: 'Exactly one legal White checking move can score; its quota is 1× the ante base.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular', goalMultiplier: 1, checkLimit: 1 },
  { id: 'viva-la-revolution', name: 'Viva la Revolution', description: 'Suppresses Rook and Queen Edition/Aura scoring and Red Head retriggers for this Boss encounter. Kings, base piece chips, Master Card effects, and non-scoring capture/win rewards (including Gold Head cashout) are unaffected.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular', modifierSuppression: 'major-piece' },
  { id: 'royal-coup', name: 'Royal Coup', description: 'Suppresses Pawn, Knight, and Bishop Edition/Aura scoring and Red Head retriggers for this Boss encounter. Kings, base piece chips, Master Card effects, and non-scoring capture/win rewards (including Gold Head cashout) are unaffected.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular', modifierSuppression: 'minor-piece' },
  { id: 'the-clock', name: 'The Clock', description: 'Each side starts with 3 minutes. A side’s clock runs only on its turn; each completed legal move adds 2 seconds. A timeout loses for White; Black timeout clears only if the score quota is met.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'botez-gambit', name: 'Botez Gambit', description: 'By Black’s reply to White move 10, every White Queen must be gone from the live board. Promoted Queens count. If any remain, the run is lost before White move 11; earlier terminal outcomes keep their normal precedence. This is a one-time deadline; later Queen promotions are not prohibited.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'the-taunter', name: 'The Taunter', description: 'Before scoring each actual White check, lower its selected primary check category by one level, to a floor of 1. The saved level loss is committed once with that checking move.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'the-punisher', name: 'The Punisher', description: 'In this Boss encounter, Black uses unrestricted Skill Level 20 for three legal turns, then ordinary encounter strength for two legal turns, repeating. The 3200 request is above the engine ceiling, not a claimed Elo rating.', required: 0, cashBonus: 0, expiration: 'Current Boss encounter only.', ownerApproved: true, pool: 'regular' },
  { id: 'the-press', name: 'The Press', description: 'The Ante 8 Boss quota is 6× its ante base: 750,000 points.', required: 0, cashBonus: 0, expiration: 'Ante 8 final-tier Boss only.', ownerApproved: true, pool: 'final', goalMultiplier: 6 },
  { id: 'the-cheater', name: 'The Cheater', description: 'After each scored check, one seeded-random owned Master Card is disabled through the next check, then recovers.', required: 0, cashBonus: 0, expiration: 'Final-tier Boss only.', ownerApproved: true, pool: 'final' },
  { id: 'the-force-of-the-jedi', name: 'The Force of the Jedi', description: 'After each scored check, seeded-shuffle the ordered Master Card instances. Manual ordering remains available.', required: 0, cashBonus: 0, expiration: 'Final-tier Boss only.', ownerApproved: true, pool: 'final' },
  { id: 'the-ai', name: 'AI', description: 'Final Boss: Fairy-Stockfish searches at native full strength; quota is 3× the ante base.', required: 0, cashBonus: 0, expiration: 'Ante 8 final-tier Boss only.', ownerApproved: true, pool: 'final', goalMultiplier: 3, fullStrength: true },
]);
export interface BossState {
  readonly id: BossId;
  readonly counters: Readonly<Record<BossTactic, number>>;
  readonly awarded: boolean;
  readonly stubbornCategory: string | null;
  readonly scoredCategories: readonly string[];
  readonly disabledMasterCardId: string | null;
}
export function bossById(id: string | null | undefined): BossDefinition | null { return BOSS_REGISTRY.find((boss) => boss.id === id) ?? null; }
/** A saved/revealed Boss remains run state, but its rule is displayed only in a Boss encounter. */
export function activeBossForMatch(match: string, id: string | null | undefined, encounterIndex: number): BossDefinition | null {
  return match === 'Boss' && encounterIndex % 3 === 2 ? bossById(id) : null;
}
export function bossOpponentPieces(id: string | null | undefined, encounterIndex: number, suppressBossModifiers = false): OpponentSetupPiece[] {
  if (suppressBossModifiers || encounterIndex % 3 !== 2) return [];
  const type = id === 'the-crusader' ? 'n' : id === 'the-inquisition' ? 'b' : null;
  if (!type) return [];
  return (['a6', 'b6', 'g6', 'h6'] as const).map((square) => ({ square, type, id: `black:${encounterIndex}:boss:${id}:${square}` }));
}
export const REGULAR_BOSS_REGISTRY = BOSS_REGISTRY.filter((boss) => (boss.sourceGrounded || boss.ownerApproved) && boss.pool !== 'final');
export const FINAL_BOSS_REGISTRY = BOSS_REGISTRY.filter((boss) => (boss.sourceGrounded || boss.ownerApproved) && boss.pool === 'final');
export const PLAYABLE_BOSS_REGISTRY = [...REGULAR_BOSS_REGISTRY, ...FINAL_BOSS_REGISTRY];
export interface BossOrderOverride { readonly ordinal: number; readonly bossId: BossId }
export function bossPoolForOrdinal(ordinal: number): readonly BossDefinition[] { return ordinal === 7 ? FINAL_BOSS_REGISTRY : REGULAR_BOSS_REGISTRY; }
/** Seeded no-repeat cycles for regular Bosses; Ante 8 uses its separate approved final pool. */
export function bossForOrdinal(seed: string, ordinal: number): BossDefinition {
  if (!Number.isInteger(ordinal) || ordinal < 0) throw new RangeError('Boss ordinal must be non-negative');
  const pool = ordinal === 7 ? FINAL_BOSS_REGISTRY : REGULAR_BOSS_REGISTRY;
  if (!pool.length) throw new Error('No playable Boss is configured for this pool.');
  if (ordinal === 7) return pool[Math.floor(seededValue(seed, 'boss', ordinal) * pool.length)] ?? pool[0];
  const regularOrdinal = ordinal > 7 ? ordinal - 1 : ordinal;
  const cycle = Math.floor(regularOrdinal / pool.length);
  const position = regularOrdinal % pool.length;
  const remaining = [...pool];
  for (let i = 0; i <= position; i++) {
    const index = Math.floor(seededValue(seed, 'boss', cycle * pool.length + i) * remaining.length);
    const selected = remaining.splice(Math.min(index, remaining.length - 1), 1)[0];
    if (i === position) return selected;
  }
  return pool[0];
}
/** Applies saved within-tier swaps without changing the seeded no-repeat schedule. */
export function bossForRunOrdinal(seed: string, ordinal: number, overrides: readonly BossOrderOverride[] = []): BossDefinition {
  const override = overrides.find((entry) => entry.ordinal === ordinal);
  return override ? bossById(override.bossId) ?? bossForOrdinal(seed, ordinal) : bossForOrdinal(seed, ordinal);
}
/** Select a Boss by effective tier while keeping each physical Boss visit ordinal monotonic. */
export function bossForEffectiveVisit(seed: string, visitOrdinal: number, effectiveAnte: number, history: readonly BossId[] = [], overrides: readonly BossOrderOverride[] = []): BossDefinition {
  if (!Number.isInteger(visitOrdinal) || visitOrdinal < 0 || !Number.isInteger(effectiveAnte) || effectiveAnte < 1 || effectiveAnte > 8) throw new RangeError('Invalid effective Boss visit.');
  const finalTier = effectiveAnte === 8;
  const pool = finalTier ? FINAL_BOSS_REGISTRY : REGULAR_BOSS_REGISTRY;
  const scheduledOrdinal = finalTier ? 7 : visitOrdinal < 7 ? visitOrdinal : visitOrdinal + 1;
  const override = overrides.find((entry) => entry.ordinal === scheduledOrdinal);
  const used = new Set(history.filter((id) => pool.some((boss) => boss.id === id)));
  if (override) {
    const definition = bossById(override.bossId);
    if (definition && pool.some((candidate) => candidate.id === definition.id) && !used.has(definition.id)) return definition;
  }
  const scheduled = bossForOrdinal(seed, scheduledOrdinal);
  if (!used.has(scheduled.id)) return scheduled;
  const candidates = pool.filter((boss) => !used.has(boss.id));
  if (!candidates.length) throw new Error(`The ${finalTier ? 'final' : 'regular'} Boss pool is exhausted.`);
  const selected = Math.floor(seededValue(seed, finalTier ? 'boss-effective-final' : 'boss-effective-regular', visitOrdinal) * candidates.length);
  return candidates[Math.min(candidates.length - 1, selected)];
}
export function initialBossState(id: BossId): BossState { return { id, counters: { capture: 0, castle: 0, quiet: 0 }, awarded: false, stubbornCategory: null, scoredCategories: [], disabledMasterCardId: null }; }
export function advanceBoss(state: BossState | null, tactic: BossTactic | null): BossState | null {
  if (!state || !tactic) return state;
  return { ...state, counters: { ...state.counters, [tactic]: state.counters[tactic] + 1 } };
}
export function bossReward(state: BossState | null): number {
  const definition = state && bossById(state.id);
  return definition?.tactic && definition.required !== undefined && definition.cashBonus !== undefined && !state?.awarded && state!.counters[definition.tactic] >= definition.required ? definition.cashBonus : 0;
}

export function bossMoveAllowance(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers = false): number {
  return !suppressBossModifiers && encounterIndex % 3 === 2 && bossById(bossId)?.moveLimit ? bossById(bossId)!.moveLimit! : 100;
}

export function bossCheckAllowance(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers = false, extraChecks = 0): number {
  const boss = !suppressBossModifiers && encounterIndex % 3 === 2 ? bossById(bossId) : null;
  if (boss?.id === 'the-one-check') return 1;
  return (boss?.checkLimit ?? 4) + extraChecks;
}

export function bossGoalForEncounter(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers = false, effectiveAnte?: number): number {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0 || encounterIndex >= MAX_PHYSICAL_ENCOUNTER_COUNT) throw new RangeError(`Invalid Boss encounter index ${encounterIndex}`);
  const physicalAnte = Math.floor(encounterIndex / 3) + 1;
  const slot = encounterIndex % 3;
  const ante = effectiveAnte ?? physicalAnte;
  if (!Number.isInteger(ante) || ante < 1 || ante > ENCOUNTER_BASE_POINT_TARGETS.length) throw new RangeError(`Invalid effective Boss Ante ${ante}`);
  const goal = Math.round(ENCOUNTER_BASE_POINT_TARGETS[ante - 1] * ENCOUNTER_POINT_MULTIPLIERS[slot]);
  if (suppressBossModifiers) return goal;
  const definition = bossById(bossId);
  const finalQuotaBoss = slot === 2 && ante === 8 && definition?.pool === 'final' && definition.goalMultiplier !== undefined;
  const oneCheckBoss = slot === 2 && definition?.id === 'the-one-check';
  if (!definition?.goalMultiplier || (!finalQuotaBoss && !oneCheckBoss)) return goal;
  const anteBase = ENCOUNTER_BASE_POINT_TARGETS[ante - 1];
  return Math.round(anteBase * definition.goalMultiplier);
}
