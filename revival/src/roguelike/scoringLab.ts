import { Chess, type Square } from 'chess.js';
import { createGame } from '../game';
import { CHECK_CATEGORIES, scoreCheck, type CheckCategory, type CheckScoreBreakdown } from './checkScore';
import { classifyCheckMove, type CheckTag } from './classifyCheck';
import { highestUnupgradedBaseProduct } from './anteRun';
import { PIECE_BASE_CHIPS } from './army';

export const SCORING_LAB_PIECE_CHIPS = { r: PIECE_BASE_CHIPS.r } as const;
export type OverlapPolicy = (categories: readonly CheckCategory[]) => CheckCategory;

/** Demo policy: use only the tagged category with the highest base chips × multiplier. */
export const highestBaseTotal: OverlapPolicy = (categories) => {
  if (!categories.length) throw new Error('A scoring category is required');
  return highestUnupgradedBaseProduct(categories)!;
};

const stages = [
  { title: 'Direct check', cue: 'Move the rook from a1 to e1 for a direct check.', fen: '4k3/8/8/8/8/8/8/R6K w - - 0 1', from: 'a1', to: 'e1' },
  { title: 'Capture check', cue: 'Capture the black rook on e2 with your rook to check the king.', fen: '4k3/8/8/8/8/8/4r3/4R2K w - - 0 1', from: 'e1', to: 'e2' },
  { title: 'Discovered double check', cue: 'Move the bishop e2–h5. The bishop checks directly as the rook discovers a second check.', fen: '4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', from: 'e2', to: 'h5' },
] as const;
const categoriesByTag: Partial<Record<CheckTag, string>> = {
  direct: 'Direct Check', capture: 'Direct Check', discovered: 'Discovered Check', double: 'Double Check',
};

export function createScoringChallenge(options: { pieceChipTable?: Partial<Record<'r'|'n'|'b'|'q'|'p', number>>; overlapPolicy?: OverlapPolicy } = {}) {
  const pieceChipTable = options.pieceChipTable ?? SCORING_LAB_PIECE_CHIPS;
  const overlapPolicy = options.overlapPolicy ?? highestBaseTotal;
  let roundIndex = 0;
  let game = createGame(stages[0].fen);
  let result: CheckScoreBreakdown | null = null;
  let total = 0;
  let upgradedCategory: string | null = null;
  let results: CheckScoreBreakdown[] = [];
  let message: string | null = null;

  const state = () => ({ round: roundIndex + 1, rounds: stages.length, title: stages[roundIndex].title, cue: stages[roundIndex].cue,
    expectedFrom: stages[roundIndex].from as Square, expectedTo: stages[roundIndex].to as Square, message,
    game, result, total, finished: roundIndex === stages.length - 1 && result !== null, upgradedCategory,
    upgradeCategories: stages.slice(roundIndex + 1).map((stage) => {
      const categoryNames = classifyCheckMove(stage.fen, { from: stage.from as Square, to: stage.to as Square });
      if (categoryNames.status !== 'check') return null;
      return overlapPolicy(categoryNames.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoriesByTag[tag])).filter((value): value is CheckCategory => !!value)).name;
    }).filter((name): name is string => !!name).filter((name) => name !== upgradedCategory),
    policyDescription: 'Overlapping tags use the single category with the largest base chips × multiplier; categories do not stack. The sample checking rook uses its approved 5-chip base value.',
  });

  return {
    get state() { return state(); },
    get game() { return game; },
    move(from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') {
      if (result) return null;
      const stage = stages[roundIndex];
      if (from !== stage.from || to !== stage.to) {
        message = `This practice round accepts only the cue move ${stage.from}–${stage.to}. Other moves are ignored so the sample position stays intact.`;
        return null;
      }
      const classified = classifyCheckMove(game.fen(), { from, to, promotion });
      const move = game.move(from, to, promotion);
      if (!move) return null;
      message = null;
      if (classified.status === 'check') {
        const tagged = classified.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoriesByTag[tag])).filter((value): value is CheckCategory => !!value);
        const category = overlapPolicy(tagged);
        const after = new Chess(classified.move.after);
        const checkingTypes = classified.checkers.map((square) => after.get(square)?.type).filter((type): type is 'r'|'n'|'b'|'q'|'p' => !!type);
        const pieces = checkingTypes.flatMap((type) => pieceChipTable[type] === undefined ? [] : [{ name: `${type.toUpperCase()} (Scoring Lab sample)`, chips: pieceChipTable[type]! }]);
        result = scoreCheck(category, category.name === upgradedCategory ? 2 : 1, pieces, classified.tags);
        total += result.total;
        results = [...results, result];
      }
      return move;
    },
    upgradeCategory(name: string) {
      if (result === null || upgradedCategory !== null || !state().upgradeCategories.includes(name)) return false;
      upgradedCategory = name;
      return true;
    },
    nextRound() {
      if (!result || roundIndex >= stages.length - 1) return false;
      roundIndex += 1;
      game = createGame(stages[roundIndex].fen);
      result = null;
      message = null;
      return true;
    },
    reset() {
      roundIndex = 0;
      game = createGame(stages[0].fen);
      result = null;
      total = 0;
      upgradedCategory = null;
      results = [];
      message = null;
    },
    history() { return [...results]; },
  };
}
