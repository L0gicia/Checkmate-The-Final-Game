import { getEncounterEngineConfig, HISTORICAL_ANTE_BASE_ELO, opponentSettingLabel, PINNED_ENGINE_MAX_ELO, STANDARD_ANTE_COUNT } from '../engine/anteStrength';
import { encounterAt } from './progression';
import { PLAYABLE_BOSS_REGISTRY } from './bosses';

export interface RoadmapEntry {
  readonly index: number;
  readonly ante: number;
  readonly baseQuota: number;
  readonly baseTargetElo: number;
  readonly bigBlindTargetElo: number;
  readonly bossBlindTargetElo: number;
  readonly effectiveBossEngineElo: number;
  readonly status: 'configured' | 'placeholder';
  readonly strengthLabel: string;
}
export interface BossCatalogueEntry { readonly name: string; readonly description: string }

/** One public summary row per ante; boss assignments are intentionally absent. */
export function buildAnteRoadmap(currentEncounterIndex: number): readonly RoadmapEntry[] {
  return Array.from({ length: STANDARD_ANTE_COUNT }, (_, offset) => {
    const ante = offset + 1;
    const small = getEncounterEngineConfig((ante - 1) * 3);
    const big = getEncounterEngineConfig((ante - 1) * 3 + 1);
    const boss = getEncounterEngineConfig((ante - 1) * 3 + 2);
    return Object.freeze({ index: offset, ante, baseQuota: encounterAt((ante - 1) * 3).goal,
      baseTargetElo: small.baseRating, bigBlindTargetElo: big.approximateTargetElo,
      bossBlindTargetElo: boss.approximateTargetElo, effectiveBossEngineElo: boss.targetElo,
      status: ante === 1 ? 'configured' : 'placeholder', strengthLabel: opponentSettingLabel(boss) });
  });
}
export function roadmapPosition(currentEncounterIndex: number): {
  current: RoadmapEntry | null; next: RoadmapEntry | null; entries: readonly RoadmapEntry[]; bossCatalogue: readonly BossCatalogueEntry[];
} {
  const entries = buildAnteRoadmap(currentEncounterIndex);
  const anteIndex = Math.floor(currentEncounterIndex / 3);
  return { current: entries[anteIndex] ?? null, next: entries[anteIndex + 1] ?? null, entries,
    bossCatalogue: PLAYABLE_BOSS_REGISTRY.map(({ name, description }) => ({ name, description })) };
}

/** Historical base values not currently assigned to the eight-ante standard run. */
export const UNASSIGNED_HISTORICAL_ELO_VALUES = HISTORICAL_ANTE_BASE_ELO.slice(STANDARD_ANTE_COUNT);
export const ROADMAP_ENGINE_CAP = PINNED_ENGINE_MAX_ELO;
