import type { EngineStrengthSetting } from './uciEngine';
import { bossById } from '../roguelike/bosses';
import { MAX_PHYSICAL_ENCOUNTER_COUNT } from '../roguelike/progression';

type ConfigBase = { readonly encounter: number; readonly tierName: string; readonly moveTimeMs: number; readonly status: 'configured' | 'provisional' | 'placeholder'; readonly baseRating: number; readonly approximateTargetElo: number | null };
export type NativeEncounterEngineConfig = ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'native-elo' }>;
export type CeilingEncounterEngineConfig = ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'engine-ceiling' }>;
export type EncounterEngineConfig = NativeEncounterEngineConfig | CeilingEncounterEngineConfig | (ConfigBase & Extract<EngineStrengthSetting, { readonly mode: 'full-strength' }>);

/** Historical per-ante base array from Tournament.cs; only the first eight antes are in the approved standard run. */
export const HISTORICAL_ANTE_BASE_ELO = [500, 700, 900, 1100, 1400, 1700, 2100, 2500, 3000] as const;
export const STANDARD_ANTE_COUNT = 8;
export const PINNED_ENGINE_MAX_ELO = 2850;
const BLIND_MULTIPLIERS = [1, 1.1, 1.2] as const;
const BLIND_NAMES = ['Your Friend', 'Your Enemy', 'Boss'] as const;

/** Keep UCI_Elo enabled through its exact maximum; higher requests use unrestricted Skill Level 20. */
export function engineStrengthForRequestedElo(requestedTargetElo: number): EngineStrengthSetting {
  if (!Number.isSafeInteger(requestedTargetElo) || requestedTargetElo <= 0) throw new RangeError(`Invalid requested engine target ${requestedTargetElo}`);
  return requestedTargetElo <= PINNED_ENGINE_MAX_ELO
    ? { mode: 'native-elo', targetElo: requestedTargetElo }
    : { mode: 'engine-ceiling', requestedTargetElo, ceilingElo: PINNED_ENGINE_MAX_ELO, skillLevel: 20 };
}

function configuredTarget(base: Omit<ConfigBase, 'approximateTargetElo'>, requestedTargetElo: number): EncounterEngineConfig {
  return { ...base, approximateTargetElo: requestedTargetElo, ...engineStrengthForRequestedElo(requestedTargetElo) } as EncounterEngineConfig;
}

/** Configured target figures are approximate desired strengths, never measured human Elo. */
export const ANTE_ENGINE_CONFIGS: readonly EncounterEngineConfig[] = Array.from({ length: STANDARD_ANTE_COUNT * 3 }, (_, index) => {
  const ante = Math.floor(index / 3) + 1;
  const blind = index % 3;
  const baseRating = HISTORICAL_ANTE_BASE_ELO[ante - 1];
  const requestedTargetElo = Math.round(baseRating * BLIND_MULTIPLIERS[blind]);
  return configuredTarget({
    encounter: index + 1,
    tierName: `Ante ${ante} · ${BLIND_NAMES[blind]}`,
    status: ante === 1 ? 'configured' : 'provisional',
    baseRating,
    moveTimeMs: ante === 1 ? [200, 400, 600][blind] : 650 + (index - 3) * 50,
  }, requestedTargetElo);
});
export const ENCOUNTER_ENGINE_CONFIGS = ANTE_ENGINE_CONFIGS;

export function getAnteEngineConfig(encounter: number): EncounterEngineConfig {
  const config = ENCOUNTER_ENGINE_CONFIGS.find((candidate) => candidate.encounter === encounter);
  if (!config) throw new RangeError(`No encounter engine setting is configured for index ${encounter}`);
  return config;
}

/** Encounter index is zero-based. */
export function getEncounterEngineConfig(encounterIndex: number): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers?: boolean): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers: boolean | undefined, punisherCyclePosition: number): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId: string | null | undefined, suppressBossModifiers: boolean | undefined, punisherCyclePosition: number, effectiveAnte: number): EncounterEngineConfig;
export function getEncounterEngineConfig(encounterIndex: number, bossId?: string | null, suppressBossModifiers = false, punisherCyclePosition = 0, effectiveAnte = Math.floor(encounterIndex / 3) + 1): EncounterEngineConfig {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0 || encounterIndex >= MAX_PHYSICAL_ENCOUNTER_COUNT) throw new RangeError(`Invalid encounter index ${encounterIndex}`);
  if (!Number.isInteger(punisherCyclePosition) || punisherCyclePosition < 0 || punisherCyclePosition > 4) throw new RangeError(`Invalid Punisher cycle position ${punisherCyclePosition}`);
  if (!Number.isInteger(effectiveAnte) || effectiveAnte < 1 || effectiveAnte > STANDARD_ANTE_COUNT) throw new RangeError(`Invalid effective engine Ante ${effectiveAnte}`);
  const role = encounterIndex % 3;
  const ordinary = getAnteEngineConfig((effectiveAnte - 1) * 3 + role + 1);
  if (encounterIndex % 3 !== 2 || !bossId || suppressBossModifiers) return ordinary;
  const boss = bossById(bossId);
  if (boss?.id === 'the-punisher' && punisherCyclePosition < 3) {
    return configuredTarget({ encounter: ordinary.encounter, tierName: ordinary.tierName, moveTimeMs: ordinary.moveTimeMs, status: ordinary.status, baseRating: ordinary.baseRating }, 3200);
  }
  if (boss?.engineMultiplier) {
    // Compose from the un-clamped ordinary requested target, then choose one engine mode.
    const requestedTargetElo = Math.round((ordinary.approximateTargetElo ?? ordinary.baseRating * BLIND_MULTIPLIERS[encounterIndex % 3]) * boss.engineMultiplier);
    return configuredTarget({ encounter: ordinary.encounter, tierName: ordinary.tierName, moveTimeMs: ordinary.moveTimeMs, status: ordinary.status, baseRating: ordinary.baseRating }, requestedTargetElo);
  }
  if (effectiveAnte === 8 && boss?.pool === 'final' && boss.fullStrength) {
    return { encounter: ordinary.encounter, tierName: ordinary.tierName, moveTimeMs: ordinary.moveTimeMs, status: ordinary.status,
      baseRating: ordinary.baseRating, mode: 'full-strength', approximateTargetElo: null };
  }
  return ordinary;
}

export function opponentSettingLabel(config: EncounterEngineConfig): string {
  if (config.mode === 'full-strength') return `Fairy-Stockfish full strength · no artificial Elo target · ${config.moveTimeMs} ms search`;
  if (config.mode === 'engine-ceiling') return `Requested target ${config.requestedTargetElo} exceeds the bundled UCI_Elo ceiling ${config.ceilingElo}; unrestricted search at Skill Level ${config.skillLevel} · not an Elo rating · ${config.moveTimeMs} ms search`;
  return `Approximate target ${config.approximateTargetElo}; local engine UCI_Elo ${config.targetElo} · not a measured human rating · ${config.moveTimeMs} ms search`;
}
