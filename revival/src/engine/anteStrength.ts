export interface AnteEngineConfig {
  readonly ante: number;
  readonly tierName: string;
  /** Stockfish's supported Skill Level option; lower settings produce weaker play. */
  readonly skillLevel: number;
  readonly moveTimeMs: number;
}

/** UCI_LimitStrength is disabled so UCI_Elo cannot override these Skill Level settings. */
export const ANTE_ENGINE_CONFIGS: readonly AnteEngineConfig[] = [
  { ante: 1, tierName: 'Opening Lessons', skillLevel: 0, moveTimeMs: 200 },
  { ante: 2, tierName: 'Rising Rival', skillLevel: 5, moveTimeMs: 400 },
  { ante: 3, tierName: 'Boss Board', skillLevel: 8, moveTimeMs: 600 },
] as const;

export function getAnteEngineConfig(ante: number): AnteEngineConfig {
  const config = ANTE_ENGINE_CONFIGS.find((candidate) => candidate.ante === ante);
  if (!config) throw new RangeError(`No engine setting is configured for ante ${ante}`);
  return config;
}
