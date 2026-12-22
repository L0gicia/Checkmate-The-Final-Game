import { getEncounterEngineConfig, opponentSettingLabel } from '../engine/anteStrength';
import { encounterAt, CONFIGURED_ENCOUNTER_COUNT } from './progression';

export interface RoadmapEntry {
  readonly index: number;
  readonly ante: number;
  readonly name: string;
  readonly goal: number;
  readonly status: 'configured' | 'placeholder';
  readonly tierName: string;
  readonly strengthMode: 'skill' | 'native-elo';
  readonly strengthSetting: number;
  readonly strengthLabel: string;
  readonly moveTimeMs: number;
  readonly bossRule: string | null;
}

/** Read-only projection of authoritative encounter and bundled-engine configuration. */
export function buildAnteRoadmap(currentIndex: number): readonly RoadmapEntry[] {
  return Array.from({ length: CONFIGURED_ENCOUNTER_COUNT }, (_, index) => {
    const encounter = encounterAt(index);
    const engine = getEncounterEngineConfig(index);
    const strengthSetting = engine.mode === 'skill' ? engine.skillLevel : engine.targetElo;
    return Object.freeze({ index, ante: encounter.ante, name: encounter.name, goal: encounter.goal,
      status: encounter.tier, tierName: engine.tierName, strengthMode: engine.mode, strengthSetting,
      strengthLabel: opponentSettingLabel(engine),
      moveTimeMs: engine.moveTimeMs, bossRule: encounter.slot === 2 ? null : null });
  });
}

export function roadmapPosition(currentIndex: number): { current: RoadmapEntry | null; next: RoadmapEntry | null; entries: readonly RoadmapEntry[] } {
  const entries = buildAnteRoadmap(currentIndex);
  return { current: entries[currentIndex] ?? null, next: entries[currentIndex + 1] ?? null, entries };
}
