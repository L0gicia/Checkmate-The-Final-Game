import { describe, expect, it } from 'vitest';
import { roadmapPosition } from '../src/roguelike/roadmap';
import { encounterAt } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';
import { UNASSIGNED_HISTORICAL_ELO_VALUES } from '../src/roguelike/roadmap';

describe('read-only Ante Roadmap projection', () => {
  it('shows one base-rating and Small Blind quota row per standard ante with a generic boss catalogue', () => {
    const { entries } = roadmapPosition(0);
    expect(entries).toHaveLength(8);
    for (const entry of entries) {
      const index = (entry.ante - 1) * 3;
      const config = getEncounterEngineConfig(index);
      expect(entry).toMatchObject({ ante: encounterAt(index).ante, baseQuota: encounterAt(index).goal, baseTargetElo: config.baseRating });
      expect(entry).not.toHaveProperty('bossId');
    }
    expect(entries.map((entry) => entry.baseTargetElo)).toEqual([500, 700, 900, 1100, 1400, 1700, 2100, 2500]);
    expect(entries[7]).toMatchObject({ ante: 8, baseTargetElo: 2500 });
    expect(UNASSIGNED_HISTORICAL_ELO_VALUES).toEqual([3000]);
    const catalogue = roadmapPosition(0).bossCatalogue;
    expect(catalogue.map((boss) => boss.name)).toEqual(['The Crusader', 'The Inquisition']);
    expect(catalogue.some((boss) => 'selected' in boss)).toBe(false);
  });

  it('reports current and next, and safely handles a finished run index', () => {
    expect(roadmapPosition(3)).toMatchObject({ current: { ante: 2 }, next: { ante: 3 } });
    expect(roadmapPosition(23)).toMatchObject({ current: { ante: 8 }, next: null });
  });
});
