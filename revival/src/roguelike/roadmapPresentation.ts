import type { RoadmapEntry } from './roadmap';

export const ROADMAP_LEGEND = 'Score quotas: Your Friend 1×, Your Enemy 1.5×, Boss 2×. Engine Elo targets separately use Your Enemy base ×1.1 and Boss base ×1.2; these are approximate settings, not measured human ratings. The bundled engine caps UCI_Elo at 2850.';

export function roadmapPositionText(currentAnte: number | null, currentMatch: string, nextAnte: number | null): string {
  return currentAnte === null
    ? 'Run complete · no next ante.'
    : `Current: Ante ${currentAnte} · ${currentMatch}. Next ante: ${nextAnte ?? 'none'}.`;
}

/** Minimal visible row copy: current ante base values only. */
export function roadmapRowText(entry: RoadmapEntry): string {
  return `Ante ${entry.ante} · Friend quota ${entry.baseQuota} points · Base engine target ${entry.baseTargetElo}${entry.status === 'placeholder' ? ' · engine provisional' : ''}`;
}

export function roadmapBossCatalogueText(name: string, description: string): string {
  return `${name}: ${description}`;
}
