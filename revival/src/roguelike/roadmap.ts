import { getEncounterEngineConfig, HISTORICAL_ANTE_BASE_ELO, opponentSettingLabel, PINNED_ENGINE_MAX_ELO, STANDARD_ANTE_COUNT, type EncounterEngineConfig } from '../engine/anteStrength';
import { encounterAt } from './progression';

export interface RoadmapEntry {
  readonly index: number;
  readonly ante: number;
  readonly baseQuota: number;
  readonly baseTargetElo: number;
  readonly bigBlindTargetElo: number;
  readonly bossBlindTargetElo: number;
  readonly effectiveBossEngineElo: number | null;
  readonly unrestrictedAtEngineCeiling: boolean;
  readonly engineStatus: EncounterEngineConfig['status'];
  readonly strengthLabel: string;
}

/** One public summary row per ante; boss assignments are intentionally absent. */
export function buildAnteRoadmap(currentEncounterIndex: number): readonly RoadmapEntry[] {
  return Array.from({ length: STANDARD_ANTE_COUNT }, (_, offset) => {
    const ante = offset + 1;
    const small = getEncounterEngineConfig((ante - 1) * 3);
    const big = getEncounterEngineConfig((ante - 1) * 3 + 1);
    const boss = getEncounterEngineConfig((ante - 1) * 3 + 2);
    return Object.freeze({ index: offset, ante, baseQuota: encounterAt((ante - 1) * 3).goal,
      baseTargetElo: small.baseRating, bigBlindTargetElo: big.approximateTargetElo,
      bossBlindTargetElo: boss.approximateTargetElo, effectiveBossEngineElo: boss.mode === 'native-elo' ? boss.targetElo : null,
      unrestrictedAtEngineCeiling: boss.mode === 'engine-ceiling',
      engineStatus: boss.status, strengthLabel: opponentSettingLabel(boss) });
  });
}
export function roadmapPosition(currentEncounterIndex: number): {
  current: RoadmapEntry | null; next: RoadmapEntry | null; entries: readonly RoadmapEntry[];
} {
  const entries = buildAnteRoadmap(currentEncounterIndex);
  const anteIndex = Math.floor(currentEncounterIndex / 3);
  return { current: entries[anteIndex] ?? null, next: entries[anteIndex + 1] ?? null, entries };
}

/** Historical base values not currently assigned to the eight-ante standard run. */
export const UNASSIGNED_HISTORICAL_ELO_VALUES = HISTORICAL_ANTE_BASE_ELO.slice(STANDARD_ANTE_COUNT);
export const ROADMAP_ENGINE_CAP = PINNED_ENGINE_MAX_ELO;
