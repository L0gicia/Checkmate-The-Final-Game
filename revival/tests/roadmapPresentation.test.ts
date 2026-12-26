import { describe, expect, it } from 'vitest';
import { roadmapPosition } from '../src/roguelike/roadmap';
import { ROADMAP_LEGEND, roadmapBossCatalogueText, roadmapPositionText, roadmapRowText } from '../src/roguelike/roadmapPresentation';

describe('visible Ante Guide copy', () => {
  it('renders only one base quota and target per ante row with one shared scaling legend', () => {
    const { entries, bossCatalogue } = roadmapPosition(0);
    const renderedRows = entries.map(roadmapRowText);
    expect(renderedRows).toHaveLength(8);
    expect(renderedRows[0]).toBe('Ante 1 · Friend quota 100 points · Base engine target 500');
    expect(renderedRows[1]).toBe('Ante 2 · Friend quota 250 points · Base engine target 700 · engine provisional');
    expect(renderedRows[7]).toBe('Ante 8 · Friend quota 125000 points · Base engine target 2500 · engine provisional');
    expect(renderedRows.join('\n')).not.toMatch(/Big Blind|Boss Blind|UCI_Elo|Crusader|Inquisition/);
    expect(ROADMAP_LEGEND).toContain('×1.1');
    expect(ROADMAP_LEGEND).toContain('×1.2');
    expect(ROADMAP_LEGEND).toContain('not measured human ratings');
    expect(ROADMAP_LEGEND).toContain('2850');
    expect(ROADMAP_LEGEND).toContain('Your Friend 1×, Your Enemy 1.5×, Boss 2×');
    expect(bossCatalogue.map((boss) => roadmapBossCatalogueText(boss.name, boss.description))).toEqual([
      'The Crusader: Source-grounded Boss setup: four Black knights are added on a6, b6, g6 and h6.',
      'The Inquisition: Source-grounded Boss setup: four Black bishops are added on a6, b6, g6 and h6.',
    ]);
  });

  it('keeps the position line free of selected Boss identity and effect', () => {
    const text = roadmapPositionText(1, 'Your Friend', 2);
    expect(text).toBe('Current: Ante 1 · Your Friend. Next ante: 2.');
    expect(text).not.toMatch(/Crusader|Inquisition|Boss rule/);
    expect(roadmapPositionText(null, 'Boss', null)).toBe('Run complete · no next ante.');
  });
});
