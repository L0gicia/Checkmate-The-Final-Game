import type { EngineStrengthSetting } from './uciEngine';

type ConfigBase = { readonly encounter: number; readonly tierName: string; readonly moveTimeMs: number; readonly status: 'configured' | 'placeholder' };
export type EncounterEngineConfig = ConfigBase & EngineStrengthSetting;

/**
 * The opening tier intentionally retains Skill Level 0: the below-floor weakening pilot
 * did not produce completed evidence that it is weaker. Big/Boss use Stockfish's native
 * UCI_Elo controller targets. Those are engine settings, not measured player ratings.
 */
export const ENCOUNTER_ENGINE_CONFIGS: readonly EncounterEngineConfig[] = [
  { encounter: 1, tierName: 'Opening Lessons', status: 'configured', mode: 'skill', skillLevel: 0, moveTimeMs: 200 },
  { encounter: 2, tierName: 'Rising Rival', status: 'configured', mode: 'native-elo', targetElo: 1500, moveTimeMs: 400 },
  { encounter: 3, tierName: 'Boss Board', status: 'configured', mode: 'native-elo', targetElo: 1900, moveTimeMs: 600 },
  { encounter: 4, tierName: 'Encounter 4 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 9, moveTimeMs: 650 },
  { encounter: 5, tierName: 'Encounter 5 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 10, moveTimeMs: 700 },
  { encounter: 6, tierName: 'Encounter 6 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 11, moveTimeMs: 750 },
  { encounter: 7, tierName: 'Encounter 7 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 12, moveTimeMs: 800 },
  { encounter: 8, tierName: 'Encounter 8 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 13, moveTimeMs: 850 },
  { encounter: 9, tierName: 'Encounter 9 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 14, moveTimeMs: 900 },
  { encounter: 10, tierName: 'Encounter 10 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 15, moveTimeMs: 950 },
  { encounter: 11, tierName: 'Encounter 11 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 16, moveTimeMs: 1000 },
  { encounter: 12, tierName: 'Encounter 12 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 17, moveTimeMs: 1050 },
  { encounter: 13, tierName: 'Encounter 13 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 18, moveTimeMs: 1100 },
  { encounter: 14, tierName: 'Encounter 14 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 19, moveTimeMs: 1150 },
  { encounter: 15, tierName: 'Encounter 15 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1200 },
  { encounter: 16, tierName: 'Encounter 16 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1250 },
  { encounter: 17, tierName: 'Encounter 17 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1300 },
  { encounter: 18, tierName: 'Encounter 18 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1350 },
  { encounter: 19, tierName: 'Encounter 19 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1400 },
  { encounter: 20, tierName: 'Encounter 20 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1450 },
  { encounter: 21, tierName: 'Encounter 21 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1500 },
  { encounter: 22, tierName: 'Encounter 22 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1550 },
  { encounter: 23, tierName: 'Encounter 23 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1600 },
  { encounter: 24, tierName: 'Encounter 24 · Placeholder', status: 'placeholder', mode: 'skill', skillLevel: 20, moveTimeMs: 1650 },
] as const;

export const ANTE_ENGINE_CONFIGS = ENCOUNTER_ENGINE_CONFIGS;

export function getAnteEngineConfig(ante: number): EncounterEngineConfig {
  const config = ENCOUNTER_ENGINE_CONFIGS.find((candidate) => candidate.encounter === ante);
  if (!config) throw new RangeError(`No encounter engine setting is configured for index ${ante}`);
  return config;
}

/** Encounter index is zero-based. */
export function getEncounterEngineConfig(encounterIndex: number): EncounterEngineConfig {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0) throw new RangeError(`Invalid encounter index ${encounterIndex}`);
  return getAnteEngineConfig(encounterIndex + 1);
}

export function opponentSettingLabel(config: EncounterEngineConfig): string {
  if (config.mode === 'native-elo') return `Stockfish native UCI_Elo target ${config.targetElo} (provisional) · not a measured human rating · ${config.moveTimeMs} ms search`;
  if (config.status === 'placeholder') return `Placeholder Skill Level ${config.skillLevel}/20 · ${config.moveTimeMs} ms search · not calibrated`;
  return `Skill Level ${config.skillLevel}/20 · ${config.moveTimeMs} ms search · rating uncalibrated`;
}
