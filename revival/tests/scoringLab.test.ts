import { describe, expect, it } from 'vitest';
import { createScoringChallenge } from '../src/roguelike/scoringLab';

const finishRound = (challenge: ReturnType<typeof createScoringChallenge>, from: 'a1'|'e1'|'e2', to: 'e1'|'e2'|'h5') => challenge.move(from, to);

describe('opt-in three-round Scoring Lab challenge', () => {
  it('keeps the rook fixture intact after an off-cue legal move and accepts the cue move', () => {
    const challenge = createScoringChallenge();
    expect(challenge.state.expectedFrom).toBe('a1');
    expect(challenge.state.expectedTo).toBe('e1');
    expect(challenge.move('a1', 'a2')).toBeNull();
    expect(challenge.game.history()).toEqual([]);
    expect(challenge.state.message).toContain('only the cue move a1–e1');
    expect(challenge.move('a1', 'e1')).not.toBeNull();
    expect(challenge.state.result?.total).toBe(10);
  });

  it('scores direct, capture, then the overlap using one highest-base category', () => {
    const challenge = createScoringChallenge();
    expect(challenge.state.upgradeCategories).toEqual(['Direct Check', 'Double Check']);
    expect(finishRound(challenge, 'a1', 'e1')).not.toBeNull();
    expect(challenge.state.result).toMatchObject({ category:'Direct Check', chips:10, multiplier:1, total:10 });
    expect(challenge.state.total).toBe(10);
    expect(challenge.state.policyDescription).toContain('single category');
    expect(challenge.nextRound()).toBe(true);
    expect(finishRound(challenge, 'e1', 'e2')).not.toBeNull();
    expect(challenge.state.result).toMatchObject({ category:'Direct Check', chips:25, multiplier:2, total:50 });
    expect(challenge.nextRound()).toBe(true);
    expect(challenge.state.upgradeCategories).toEqual([]);
    expect(finishRound(challenge, 'e2', 'h5')).not.toBeNull();
    expect(challenge.state.result).toMatchObject({ category:'Double Check', chips:35, multiplier:4, total:140 });
    expect(challenge.state.total).toBe(200);
    expect(challenge.state.finished).toBe(true);
    expect(challenge.state.result?.pieceChips).toEqual([{ name:'R (Scoring Lab sample)', chips:5 }]);
  });

  it('applies one Chaturanji category upgrade to a later challenge round', () => {
    const challenge = createScoringChallenge();
    finishRound(challenge, 'a1', 'e1');
    expect(challenge.upgradeCategory('Double Check')).toBe(true);
    expect(challenge.upgradeCategory('Capture Check')).toBe(false);
    challenge.nextRound();
    finishRound(challenge, 'e1', 'e2');
    challenge.nextRound();
    finishRound(challenge, 'e2', 'h5');
    expect(challenge.state.result).toMatchObject({ category:'Double Check', level:2, categoryBaseChips:30, categoryLevelChips:30, chips:65, multiplier:7, total:455 });
    expect(challenge.state.total).toBe(515);
  });

  it('rejects illegal moves and resets the full run and upgrade', () => {
    const challenge = createScoringChallenge();
    expect(challenge.move('a1', 'b2')).toBeNull();
    expect(challenge.state.result).toBeNull();
    finishRound(challenge, 'a1', 'e1');
    challenge.upgradeCategory('Double Check');
    challenge.reset();
    expect(challenge.state).toMatchObject({ round:1, total:0, result:null, upgradedCategory:null, finished:false });
    expect(challenge.state.upgradeCategories).toContain('Double Check');
  });
});
