import type { RoadmapEntry } from './roadmap';

export const ROADMAP_LEGEND = 'Score quotas: Your Friend 1×, Your Enemy 1.5×, Boss 2×. Engine strength requests separately use Your Enemy base ×1.1 and Boss base ×1.2; these are approximate settings, not measured human ratings. Requests through UCI_Elo 2850 use the native limited profile; higher requests use unrestricted Skill Level 20 for the same bounded search time. The final AI Boss remains full strength.';

export function roadmapPositionText(currentAnte: number | null, currentMatch: string, nextAnte: number | null): string {
  return currentAnte === null
    ? 'Run complete · no next ante.'
    : `Current: Ante ${currentAnte} · ${currentMatch}. Next ante: ${nextAnte ?? 'none'}.`;
}

/** Minimal visible row copy: current ante base values only. */
export function roadmapRowText(entry: RoadmapEntry): string {
  const engineStatus = entry.engineStatus === 'configured' ? '' : entry.engineStatus === 'provisional' ? ' · engine strength provisional' : ' · engine strength placeholder';
  return `Ante ${entry.ante} · Friend quota ${entry.baseQuota} points · Base engine target ${entry.baseTargetElo}${engineStatus}`;
}
