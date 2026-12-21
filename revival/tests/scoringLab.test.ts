import { describe, expect, it } from 'vitest';
import { createScoringLab, PROVISIONAL_DIRECT_ROOK_CHIPS } from '../src/roguelike/scoringLab';

describe('opt-in Scoring Lab adapter', () => {
  it('scores only the sample direct rook check with the labeled fixture', () => {
    const lab = createScoringLab();
    expect(lab.game.move('a1','e1')).not.toBeNull();
    const played = createScoringLab();
    expect(played.move('a1','e1')).not.toBeNull();
    expect(played.game.inCheck()).toBe(true);
    expect(played.breakdown).toMatchObject({category:'Direct Check',level:1,categoryBaseChips:5,pieceChipTotal:PROVISIONAL_DIRECT_ROOK_CHIPS,chips:11,multiplier:1,total:11});
  });

  it('keeps the Chaturanji level upgrade through replay and recalculates the raised score', () => {
    const lab = createScoringLab();
    lab.move('a1','e1');
    expect(lab.breakdown?.total).toBe(11);
    expect(lab.upgradeWithChaturanji()).toBe(true);
    expect(lab.level).toBe(2);
    expect(lab.breakdown).toBeNull();
    expect(lab.upgradeWithChaturanji()).toBe(false);
    lab.replay();
    expect(lab.game.turn()).toBe('w');
    expect(lab.move('a1','e1')).not.toBeNull();
    expect(lab.breakdown).toMatchObject({category:'Direct Check',level:2,categoryBaseChips:5,categoryLevelChips:10,pieceChipTotal:6,chips:21,multiplier:2,total:42});
  });

  it('leaves illegal moves and non-sample checks unscored', () => {
    const lab = createScoringLab();
    expect(lab.move('a1','b2')).toBeNull();
    expect(lab.breakdown).toBeNull();
    expect(lab.move('h1','h2')).not.toBeNull();
    expect(lab.breakdown).toBeNull();
  });
});
