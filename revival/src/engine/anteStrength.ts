import type { EngineStrengthSetting } from './uciEngine';
import { bossById } from '../roguelike/bosses';

type ConfigBase = { readonly encounter: number; readonly tierName: string; readonly moveTimeMs: number; readonly status: 'configured' | 'provisional' | 'placeholder'; readonly baseRating: number; readonly approximateTargetElo: number | null };
export type NativeEncounterEngineConfig = ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'native-elo' }>;
export type EncounterEngineConfig = NativeEncounterEngineConfig | (ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'full-strength' }>);

/** Historical per-ante base array from Tournament.cs; only the first eight antes are in the approved standard run. */
export const HISTORICAL_ANTE_BASE_ELO = [500, 700, 900, 1100, 1400, 1700, 2100, 2500, 3000] as const;
export const STANDARD_ANTE_COUNT = 8;
export const PINNED_ENGINE_MAX_ELO = 2850;
const BLIND_MULTIPLIERS = [1, 1.1, 1.2] as const;
const BLIND_NAMES = ['Your Friend', 'Your Enemy', 'Boss'] as const;

/** Configured target figures are approximate desired strengths, never measured human Elo. */
export const ANTE_ENGINE_CONFIGS: readonly NativeEncounterEngineConfig[] = Array.from({ length: STANDARD_ANTE_COUNT * 3 }, (_, index) => {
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

export function getAnteEngineConfig(encounter: number): NativeEncounterEngineConfig {
  const config = ENCOUNTER_ENGINE_CONFIGS.find((candidate) => candidate.encounter === encounter);
  if (!config) throw new RangeError(`No encounter engine setting is configured for index ${encounter}`);
  return config;
}

/** Encounter index is zero-based. */
export function getEncounterEngineConfig(encounterIndex: number): NativeEncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers?: boolean): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId?: string | null, suppressBossModifiers = false): EncounterEngineConfig {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0) throw new RangeError(`Invalid encounter index ${encounterIndex}`);
  const ordinary = getAnteEngineConfig(encounterIndex + 1);
  if (encounterIndex % 3 !== 2 || !bossId || suppressBossModifiers) return ordinary;
  const boss = bossById(bossId);
  if (boss?.engineMultiplier) {
    // Multiply the rounded, already-clamped ordinary Boss target.
    const approximateTargetElo = Math.round(ordinary.targetElo * boss.engineMultiplier);
    return { ...ordinary, approximateTargetElo, targetElo: Math.min(PINNED_ENGINE_MAX_ELO, approximateTargetElo) };
  }
  if (encounterIndex === 23 && boss?.fullStrength) return { ...ordinary, mode: 'full-strength', approximateTargetElo: null };
  return ordinary;
}

export function opponentSettingLabel(config: EncounterEngineConfig): string {
  if (config.mode === 'full-strength') return `Fairy-Stockfish full strength · no artificial Elo target · ${config.moveTimeMs} ms search`;
  return `Approximate target ${config.approximateTargetElo}; local engine UCI_Elo ${config.targetElo}${config.targetElo < (config.approximateTargetElo ?? 0) ? ` (engine cap ${PINNED_ENGINE_MAX_ELO})` : ''} · not a measured human rating · ${config.moveTimeMs} ms search`;
}
