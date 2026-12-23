import type { EngineStrengthSetting } from './uciEngine';

type ConfigBase = { readonly encounter: number; readonly tierName: string; readonly moveTimeMs: number; readonly status: 'configured' | 'provisional' | 'placeholder' };
export type EncounterEngineConfig = ConfigBase & EngineStrengthSetting;

/**
 * The opening tier intentionally retains Skill Level 0: the below-floor weakening pilot
 * did not produce completed evidence that it is weaker. Ante 1's Big/Boss targets are
 * retained. Later targets are provisional native UCI_Elo settings, not measured ratings.
 */
const FIRST_ANTE: readonly EncounterEngineConfig[] = [
  { encounter: 1, tierName: 'Opening Lessons', status: 'configured', mode: 'skill', skillLevel: 0, moveTimeMs: 200 },
  { encounter: 2, tierName: 'Rising Rival', status: 'configured', mode: 'native-elo', targetElo: 1500, moveTimeMs: 400 },
  { encounter: 3, tierName: 'Boss Board', status: 'configured', mode: 'native-elo', targetElo: 1900, moveTimeMs: 600 },
];

const NATIVE_TARGETS_AT_ANTE_TWO = [1320, 1650, 2050] as const;
const NATIVE_TARGET_STEP_PER_ANTE = 150;
const ENCOUNTERS_PER_ANTE = 3;
const LATER_ANTES: readonly EncounterEngineConfig[] = Array.from({ length: 7 * ENCOUNTERS_PER_ANTE }, (_, offset) => {
  const encounter = offset + ENCOUNTERS_PER_ANTE + 1;
  const ante = Math.floor(offset / ENCOUNTERS_PER_ANTE) + 2;
  const blindIndex = offset % ENCOUNTERS_PER_ANTE;
  return {
    encounter,
    tierName: `Ante ${ante} · ${['Small Blind', 'Big Blind', 'Boss Blind'][blindIndex]}`,
    status: 'provisional',
    mode: 'native-elo',
    // The pinned Fairy-Stockfish UCI build advertises a maximum of 2850.
    targetElo: Math.min(2850, NATIVE_TARGETS_AT_ANTE_TWO[blindIndex] + (ante - 2) * NATIVE_TARGET_STEP_PER_ANTE),
    // Keep the previously established increasing search budget as a separate tuning axis.
    moveTimeMs: 650 + offset * 50,
  };
});

export const ENCOUNTER_ENGINE_CONFIGS: readonly EncounterEngineConfig[] = [...FIRST_ANTE, ...LATER_ANTES];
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
  if (config.mode === 'native-elo') return `Stockfish native UCI_Elo target ${config.targetElo} (provisional engine setting; not a measured human rating) · ${config.moveTimeMs} ms search`;
  if (config.status === 'placeholder') return `Placeholder Skill Level ${config.skillLevel}/20 · ${config.moveTimeMs} ms search · not calibrated`;
  return `Skill Level ${config.skillLevel}/20 · ${config.moveTimeMs} ms search · rating uncalibrated`;
}
