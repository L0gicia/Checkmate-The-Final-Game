export interface AnteEngineConfig {
  readonly ante: number;
  readonly tierName: string;
  /** Stockfish UCI_Elo setting, not a human rating. */
  readonly targetUciElo: number;
  /** Stockfish's supported Skill Level option; lower settings produce weaker play. */
  readonly skillLevel: number;
  readonly moveTimeMs: number;
}

/** UCI_Elo bottoms out at 1320, so Skill Level 0 makes the opening genuinely easier. */
export const ANTE_ENGINE_CONFIGS: readonly AnteEngineConfig[] = [
  { ante: 1, tierName: 'Opening Lessons', targetUciElo: 1320, skillLevel: 0, moveTimeMs: 300 },
  { ante: 2, tierName: 'Rising Rival', targetUciElo: 1500, skillLevel: 6, moveTimeMs: 500 },
] as const;

export function getAnteEngineConfig(ante: number): AnteEngineConfig {
  const config = ANTE_ENGINE_CONFIGS.find((candidate) => candidate.ante === ante);
  if (!config) throw new RangeError(`No engine setting is configured for ante ${ante}`);
  return config;
}
