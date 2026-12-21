export interface AnteEngineConfig {
  readonly ante: number;
  /** Stockfish UCI_Elo target sent to this engine, not a human/player rating. */
  readonly targetUciElo: number;
  readonly moveTimeMs: number;
}

/** The bundled Stockfish 19 Lite UCI_Elo range begins at 1320. */
export const ANTE_ENGINE_CONFIGS: readonly AnteEngineConfig[] = [
  { ante: 1, targetUciElo: 1320, moveTimeMs: 700 },
  { ante: 2, targetUciElo: 1500, moveTimeMs: 850 },
] as const;

export function getAnteEngineConfig(ante: number): AnteEngineConfig {
  const config = ANTE_ENGINE_CONFIGS.find((candidate) => candidate.ante === ante);
  if (!config) throw new RangeError(`No engine setting is configured for ante ${ante}`);
  return config;
}
