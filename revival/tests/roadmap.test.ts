import { describe, expect, it } from 'vitest';
import { roadmapPosition } from '../src/roguelike/roadmap';
import { encounterAt } from '../src/roguelike/progression';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';

describe('read-only Ante Roadmap projection', () => {
  it('lists all 24 authoritative encounters and exact configured opponent settings without claiming Elo', () => {
    const { entries } = roadmapPosition(0);
    expect(entries).toHaveLength(24);
    for (const entry of entries) {
      expect(entry).toMatchObject({ index: entry.index, ante: encounterAt(entry.index).ante, name: encounterAt(entry.index).name, goal: encounterAt(entry.index).goal, tierName: getEncounterEngineConfig(entry.index).tierName, skillLevel: getEncounterEngineConfig(entry.index).skillLevel, moveTimeMs: getEncounterEngineConfig(entry.index).moveTimeMs });
      expect(entry.bossRule).toBeNull();
      expect(entry.status).toBe(encounterAt(entry.index).tier);
    }
    expect(entries[0]).toMatchObject({ skillLevel: 0, status: 'configured' });
    expect(entries[23]).toMatchObject({ skillLevel: 20, status: 'placeholder', name: 'Boss Blind' });
  });

  it('reports current and next, and safely handles a finished run index', () => {
    expect(roadmapPosition(3)).toMatchObject({ current: { index: 3, ante: 2 }, next: { index: 4, ante: 2 } });
    expect(roadmapPosition(23)).toMatchObject({ current: { index: 23 }, next: null });
  });
});
