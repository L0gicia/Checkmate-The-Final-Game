import { createGame } from '../game';
import { CHECK_CATEGORIES, scoreCheck, type CheckScoreBreakdown } from './checkScore';

export const SCORING_LAB_FEN = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
export const PROVISIONAL_DIRECT_ROOK_CHIPS = 6;
const directCheck = CHECK_CATEGORIES.find((category) => category.name === 'Direct Check')!;

/** Standalone demonstration adapter; never used by the ordinary chess mode. */
export function createScoringLab() {
  let game = createGame(SCORING_LAB_FEN);
  let level = 1;
  let upgraded = false;
  let breakdown: CheckScoreBreakdown | null = null;
  return {
    get game() { return game; },
    get level() { return level; },
    get upgraded() { return upgraded; },
    get breakdown() { return breakdown; },
    move(from: string, to: string) {
      const move = game.move(from, to);
      if (!move) return null;
      if (!breakdown && move.piece === 'r' && move.from === 'a1' && move.to === 'e1' && game.inCheck()) {
        breakdown = scoreCheck(directCheck, level, [
          { name: 'Rook (provisional fixture)', chips: PROVISIONAL_DIRECT_ROOK_CHIPS },
        ]);
      }
      return move;
    },
    upgradeWithChaturanji() {
      if (!breakdown || upgraded) return false;
      level += 1;
      upgraded = true;
      breakdown = null;
      return true;
    },
    replay() {
      game = createGame(SCORING_LAB_FEN);
      breakdown = null;
    },
  };
}
