import type { RoadmapEntry } from './roadmap';

export const ROADMAP_LEGEND = 'Big Blind target = base ×1.1; Boss Blind target = base ×1.2. Targets are approximate engine settings, not measured human ratings. The bundled engine caps UCI_Elo at 2850.';

export function roadmapPositionText(currentAnte: number | null, currentMatch: string, nextAnte: number | null): string {
  return currentAnte === null
    ? 'Run complete · no next ante.'
    : `Current: Ante ${currentAnte} · ${currentMatch}. Next ante: ${nextAnte ?? 'none'}.`;
}

/** Minimal visible row copy: current ante base values only. */
export function roadmapRowText(entry: RoadmapEntry): string {
  return `Ante ${entry.ante} · Base quota ${entry.baseQuota} points · Base target ${entry.baseTargetElo}${entry.status === 'placeholder' ? ' · provisional' : ''}`;
}

export function roadmapBossCatalogueText(name: string, description: string): string {
  return `${name}: ${description}`;
}
