export interface AnteEngineConfig {
  readonly encounter: number;
  readonly tierName: string;
  /** Stockfish's supported Skill Level option; lower settings produce weaker play. */
  readonly skillLevel: number;
  readonly moveTimeMs: number;
}

/** UCI_LimitStrength is disabled so UCI_Elo cannot override these Skill Level settings. */
export const ENCOUNTER_ENGINE_CONFIGS: readonly AnteEngineConfig[] = [
  { encounter: 1, tierName: 'Opening Lessons', skillLevel: 0, moveTimeMs: 200 },
  { encounter: 2, tierName: 'Rising Rival', skillLevel: 5, moveTimeMs: 400 },
  { encounter: 3, tierName: 'Boss Board', skillLevel: 8, moveTimeMs: 600 },
  { encounter: 4, tierName: 'Encounter 4 · Placeholder', skillLevel: 9, moveTimeMs: 650 },
  { encounter: 5, tierName: 'Encounter 5 · Placeholder', skillLevel: 10, moveTimeMs: 700 },
  { encounter: 6, tierName: 'Encounter 6 · Placeholder', skillLevel: 11, moveTimeMs: 750 },
  { encounter: 7, tierName: 'Encounter 7 · Placeholder', skillLevel: 12, moveTimeMs: 800 },
  { encounter: 8, tierName: 'Encounter 8 · Placeholder', skillLevel: 13, moveTimeMs: 850 },
  { encounter: 9, tierName: 'Encounter 9 · Placeholder', skillLevel: 14, moveTimeMs: 900 },
  { encounter: 10, tierName: 'Encounter 10 · Placeholder', skillLevel: 15, moveTimeMs: 950 },
  { encounter: 11, tierName: 'Encounter 11 · Placeholder', skillLevel: 16, moveTimeMs: 1000 },
  { encounter: 12, tierName: 'Encounter 12 · Placeholder', skillLevel: 17, moveTimeMs: 1050 },
  { encounter: 13, tierName: 'Encounter 13 · Placeholder', skillLevel: 18, moveTimeMs: 1100 },
  { encounter: 14, tierName: 'Encounter 14 · Placeholder', skillLevel: 19, moveTimeMs: 1150 },
  { encounter: 15, tierName: 'Encounter 15 · Placeholder', skillLevel: 20, moveTimeMs: 1200 },
  { encounter: 16, tierName: 'Encounter 16 · Placeholder', skillLevel: 20, moveTimeMs: 1250 },
  { encounter: 17, tierName: 'Encounter 17 · Placeholder', skillLevel: 20, moveTimeMs: 1300 },
  { encounter: 18, tierName: 'Encounter 18 · Placeholder', skillLevel: 20, moveTimeMs: 1350 },
  { encounter: 19, tierName: 'Encounter 19 · Placeholder', skillLevel: 20, moveTimeMs: 1400 },
  { encounter: 20, tierName: 'Encounter 20 · Placeholder', skillLevel: 20, moveTimeMs: 1450 },
  { encounter: 21, tierName: 'Encounter 21 · Placeholder', skillLevel: 20, moveTimeMs: 1500 },
  { encounter: 22, tierName: 'Encounter 22 · Placeholder', skillLevel: 20, moveTimeMs: 1550 },
  { encounter: 23, tierName: 'Encounter 23 · Placeholder', skillLevel: 20, moveTimeMs: 1600 },
  { encounter: 24, tierName: 'Encounter 24 · Placeholder', skillLevel: 20, moveTimeMs: 1650 },
] as const;

export function getAnteEngineConfig(ante: number): AnteEngineConfig {
  const config = ENCOUNTER_ENGINE_CONFIGS.find((candidate) => candidate.encounter === ante);
  if (!config) throw new RangeError(`No encounter engine setting is configured for index ${ante}`);
  return config;
}

/** Encounter index is zero-based; the first three retain their reviewed settings. */
export function getEncounterEngineConfig(encounterIndex: number): AnteEngineConfig {
  if (!Number.isInteger(encounterIndex) || encounterIndex < 0) throw new RangeError(`Invalid encounter index ${encounterIndex}`);
  return getAnteEngineConfig(encounterIndex + 1);
}

/** Compatibility export for existing tests and callers during the staged refactor. */
export const ANTE_ENGINE_CONFIGS = ENCOUNTER_ENGINE_CONFIGS;
