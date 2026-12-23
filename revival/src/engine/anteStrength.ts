import type { EngineStrengthSetting } from './uciEngine';

type ConfigBase = { readonly encounter: number; readonly tierName: string; readonly moveTimeMs: number; readonly status: 'configured' | 'provisional' | 'placeholder'; readonly baseRating: number; readonly approximateTargetElo: number };
export type EncounterEngineConfig = ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'native-elo' }>;

/** Historical per-ante base array from Tournament.cs; only the first eight antes are in the approved standard run. */
export const HISTORICAL_ANTE_BASE_ELO = [500, 700, 900, 1100, 1400, 1700, 2100, 2500, 3000] as const;
export const STANDARD_ANTE_COUNT = 8;
export const PINNED_ENGINE_MAX_ELO = 2850;
const BLIND_MULTIPLIERS = [1, 1.1, 1.2] as const;
const BLIND_NAMES = ['Small Blind', 'Big Blind', 'Boss Blind'] as const;

/** Configured target figures are approximate desired strengths, never measured human Elo. */
export const ANTE_ENGINE_CONFIGS: readonly EncounterEngineConfig[] = Array.from({ length: STANDARD_ANTE_COUNT * 3 }, (_, index) => {
  const ante = Math.floor(index / 3) + 1;
  const blind = index % 3;
  const baseRating = HISTORICAL_ANTE_BASE_ELO[ante - 1];
  const approximateTargetElo = Math.round(baseRating * BLIND_MULTIPLIERS[blind]);
  const targetElo = Math.min(PINNED_ENGINE_MAX_ELO, approximateTargetElo);
  return {
    encounter: index + 1,
    tierName: `Ante ${ante} · ${BLIND_NAMES[blind]}`,
    status: ante === 1 ? 'configured' : 'provisional',
    mode: 'native-elo',
    baseRating,
    approximateTargetElo,
    targetElo,
    moveTimeMs: ante === 1 ? [200, 400, 600][blind] : 650 + (index - 3) * 50,
  };
});
export const ENCOUNTER_ENGINE_CONFIGS = ANTE_ENGINE_CONFIGS;

export function getAnteEngineConfig(encounter: number): EncounterEngineConfig {
  const config = ENCOUNTER_ENGINE_CONFIGS.find((candidate) => candidate.encounter === encounter);
  if (!config) throw new RangeError(`No encounter engine setting is configured for index ${encounter}`);
  return config;
}

/** Encounter index is zero-based. */
export function getEncounterEngineConfig(encounterIndex: number): EncounterEngineConfig {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0) throw new RangeError(`Invalid encounter index ${encounterIndex}`);
  return getAnteEngineConfig(encounterIndex + 1);
}

export function opponentSettingLabel(config: EncounterEngineConfig): string {
  return `Approximate target ${config.approximateTargetElo}; local engine UCI_Elo ${config.targetElo}${config.targetElo < config.approximateTargetElo ? ` (engine cap ${PINNED_ENGINE_MAX_ELO})` : ''} · not a measured human rating · ${config.moveTimeMs} ms search`;
}
