import { describe, expect, it } from 'vitest';
import { roadmapPosition } from '../src/roguelike/roadmap';
import { encounterAt } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('read-only Ante Roadmap projection', () => {
  it('lists all 24 authoritative encounters and exact configured opponent settings without claiming Elo', () => {
    const { entries } = roadmapPosition(0);
    expect(entries).toHaveLength(24);
    for (const entry of entries) {
      const config = getEncounterEngineConfig(entry.index);
      expect(entry).toMatchObject({ index: entry.index, ante: encounterAt(entry.index).ante, name: encounterAt(entry.index).name, goal: encounterAt(entry.index).goal, tierName: config.tierName, strengthMode: config.mode, strengthSetting: config.mode === 'skill' ? config.skillLevel : config.targetElo, moveTimeMs: config.moveTimeMs });
      if (entry.name === 'Boss Blind') { expect(entry.bossRule).toContain('revealed only when this encounter is reached'); expect(entry.bossRule).not.toContain('Crusader'); expect(entry.bossRule).not.toContain('Inquisition'); }
      else expect(entry.bossRule).toBeNull();
      expect(entry.status).toBe(encounterAt(entry.index).tier);
    }
    expect(entries[0]).toMatchObject({ strengthMode: 'skill', strengthSetting: 0, status: 'configured' });
    expect(entries[1]).toMatchObject({ strengthMode: 'native-elo', strengthSetting: 1500 });
    expect(entries[2]).toMatchObject({ strengthMode: 'native-elo', strengthSetting: 1900 });
    expect(entries[1].strengthLabel).toContain('provisional');
    expect(entries[1].strengthLabel).toContain('not a measured human rating');
    expect(entries[23]).toMatchObject({ strengthMode: 'native-elo', strengthSetting: 2950, status: 'placeholder', name: 'Boss Blind' });
    expect(entries[23].strengthLabel).toContain('native UCI_Elo target 2950');
    expect(entries[23].strengthLabel).toContain('not a measured human rating');
  });

  it('reports current and next, and safely handles a finished run index', () => {
    expect(roadmapPosition(3)).toMatchObject({ current: { index: 3, ante: 2 }, next: { index: 4, ante: 2 } });
    expect(roadmapPosition(23)).toMatchObject({ current: { index: 23 }, next: null });
  });
});
