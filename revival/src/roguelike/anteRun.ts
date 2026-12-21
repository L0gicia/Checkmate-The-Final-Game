import { Chess, type Square } from 'chess.js';
import { CHECK_CATEGORIES, scoreCheck, type CheckCategory, type CheckScoreBreakdown } from './checkScore';
import { classifyCheckMove, type CheckTag } from './classifyCheck';

export type RunPhase = 'playing' | 'reward' | 'won' | 'lost';
export type EngineOutcome = 'live' | 'checkmate' | 'draw';
export interface AnteRun {
  ante: 1 | 2;
  phase: RunPhase;
  score: number;
  goal: number;
  movesLeft: number;
  levels: Record<string, number>;
  lastScore: CheckScoreBreakdown | null;
  message: string;
}

export const ANTE_GOALS = { 1: 20, 2: 40 } as const;
export const MOVES_PER_ANTE = 18;
export const PROVISIONAL_PIECE_CHIPS = { p: 2, n: 4, b: 4, r: 6, q: 8 } as const;
const categoryForTag: Partial<Record<CheckTag, string>> = {
  direct: 'Direct Check', capture: 'Capture Check', discovered: 'Discovered Check', double: 'Double Check',
  promotion: 'Promotion Check', castling: 'Castling Check', 'en-passant': 'En Passant Check',
};
export const overlapPolicyDescription = 'Provisional demo policy: if tags overlap, score only the category with the highest base chips × multiplier. Checking piece chips are provisional fixtures (pawn +2, knight/bishop +4, rook +6, queen +8); these are demo balance values, not confirmed legacy values.';

export function scorePlayerCheck(beforeFen: string, move: { from: Square; to: Square; promotion?: 'q'|'r'|'b'|'n' }, levels: Readonly<Record<string, number>>): CheckScoreBreakdown | null {
  const classified = classifyCheckMove(beforeFen, move);
  if (classified.status !== 'check') return null;
  const categories = classified.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoryForTag[tag])).filter((category): category is CheckCategory => !!category);
  if (!categories.length) return null;
  const category = [...categories].sort((a, b) => b.baseChips * b.baseMultiplier - a.baseChips * a.baseMultiplier)[0];
  const after = new Chess(classified.move.after);
  const pieces = classified.checkers.flatMap((square) => {
    const piece = after.get(square);
    if (!piece || piece.type === 'k') return [];
    const chips = PROVISIONAL_PIECE_CHIPS[piece.type];
    return [{ name: `${piece.type.toUpperCase()} on ${square} (provisional)`, chips }];
  });
  return scoreCheck(category, levels[category.name] ?? 1, pieces);
}

export function createAnteRun(): AnteRun {
  return { ante: 1, phase: 'playing', score: 0, goal: ANTE_GOALS[1], movesLeft: MOVES_PER_ANTE, levels: {}, lastScore: null,
    message: 'Score checks before your 18-move allowance runs out.' };
}

export function recordPlayerMove(run: AnteRun, score: CheckScoreBreakdown | null, outcome: 'live' | 'checkmate' | 'draw'): AnteRun {
  if (run.phase !== 'playing') return run;
  const next = { ...run, score: run.score + (score?.total ?? 0), movesLeft: run.movesLeft - 1, lastScore: score ?? run.lastScore };
  if (outcome === 'checkmate') return clearAnte(next, 'You delivered checkmate. Ante cleared!');
  if (outcome === 'draw') return { ...next, phase: 'lost', message: 'The game ended in a draw. This ante is a loss; restart the run.' };
  return { ...next, message: score ? `Check scored ${score.total}. Stockfish is replying.` : 'No check scored. Stockfish is replying.' };
}

export function recordEngineOutcome(run: AnteRun, outcome: EngineOutcome): AnteRun {
  if (run.phase !== 'playing') return run;
  if (outcome === 'checkmate') return { ...run, phase: 'lost', message: 'Stockfish checkmated you. Run lost; restart to try again.' };
  if (outcome === 'draw') return { ...run, phase: 'lost', message: 'The game ended in a draw. This ante is a loss; restart the run.' };
  if (run.score >= run.goal) return clearAnte(run, `Goal reached: ${run.score} / ${run.goal}. Ante cleared!`);
  if (run.movesLeft <= 0) return { ...run, phase: 'lost', message: `Move allowance exhausted at ${run.score} / ${run.goal}. Run lost; restart to try again.` };
  return { ...run, message: `Your move · ${run.score} / ${run.goal} chips · ${run.movesLeft} moves left.` };
}

function clearAnte(run: AnteRun, message: string): AnteRun {
  return { ...run, phase: run.ante === 2 ? 'won' : 'reward', message: run.ante === 2 ? `${message} You won the two-ante run!` : message };
}

export function advanceAnte(run: AnteRun, category: string): AnteRun {
  if (run.phase !== 'reward' || run.ante !== 1 || !CHECK_CATEGORIES.some((candidate) => candidate.name === category)) return run;
  const level = (run.levels[category] ?? 1) + 1;
  return { ante: 2, phase: 'playing', score: 0, goal: ANTE_GOALS[2], movesLeft: MOVES_PER_ANTE,
    levels: { ...run.levels, [category]: level }, lastScore: null,
    message: `${category} upgraded to level ${level}. Ante 2 begins against the stronger configured Stockfish target.` };
}
