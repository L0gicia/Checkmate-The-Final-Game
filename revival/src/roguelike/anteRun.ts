import { Chess, type Square } from 'chess.js';
import { CHECK_CATEGORIES, scoreCheck, type CheckCategory, type CheckScoreBreakdown } from './checkScore';
import { classifyCheckMove, type CheckTag } from './classifyCheck';

export type RunPhase = 'playing' | 'shop' | 'won' | 'lost';
export type EngineOutcome = 'live' | 'checkmate' | 'draw';
export type ShopOffer =
  | { id: 'chessvolution-direct'; name: string; price: number; description: string; kind: 'category'; category: 'Direct Check' }
  | { id: 'chessvolution-capture'; name: string; price: number; description: string; kind: 'category'; category: 'Capture Check' }
  | { id: 'master-rook-tempering'; name: string; price: number; description: string; kind: 'rook-bonus'; bonus: number };

export interface AnteRun {
  ante: 1 | 2;
  phase: RunPhase;
  score: number;
  goal: number;
  movesLeft: number;
  cash: number;
  cashOut: number;
  levels: Record<string, number>;
  rookChipBonus: number;
  purchasedThisShop: string[];
  offers: readonly ShopOffer[];
  lastScore: CheckScoreBreakdown | null;
  message: string;
}

export const ANTE_GOALS = { 1: 60, 2: 100 } as const;
export const MOVES_PER_ANTE = 50;
export const PROVISIONAL_PIECE_CHIPS = { p: 2, n: 4, b: 4, r: 6, q: 8 } as const;
export const SHOP_PAYOUTS = { 1: 5, 2: 7 } as const;
export const SHOP_OFFERS: readonly ShopOffer[] = [
  { id: 'chessvolution-direct', name: 'Chessvolution · Direct Check', price: 4, description: 'Upgrade Direct Check one category level for future scoring.', kind: 'category', category: 'Direct Check' },
  { id: 'chessvolution-capture', name: 'Chessvolution · Capture Check', price: 4, description: 'Upgrade Capture Check one category level for future scoring.', kind: 'category', category: 'Capture Check' },
  { id: 'master-rook-tempering', name: 'Master Card · Rook Tempering', price: 5, description: 'Checking rooks add +2 extra provisional chips in later antes.', kind: 'rook-bonus', bonus: 2 },
];

const categoryForTag: Partial<Record<CheckTag, string>> = {
  direct: 'Direct Check', capture: 'Capture Check', discovered: 'Discovered Check', double: 'Double Check',
  promotion: 'Promotion Check', castling: 'Castling Check', 'en-passant': 'En Passant Check',
};
export const overlapPolicyDescription = 'Provisional balance: overlapping tags select the category with the highest level-1 (unupgraded) base chips × multiplier; only after selection does its purchased level apply. Piece chips are provisional fixtures (pawn +2, knight/bishop +4, rook +6, queen +8), before any purchased Master Card effect.';

export function scorePlayerCheck(beforeFen: string, move: { from: Square; to: Square; promotion?: 'q'|'r'|'b'|'n' }, levels: Readonly<Record<string, number>>, rookBonus = 0): CheckScoreBreakdown | null {
  const classified = classifyCheckMove(beforeFen, move);
  if (classified.status !== 'check') return null;
  const categories = classified.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoryForTag[tag])).filter((category): category is CheckCategory => !!category);
  if (!categories.length) return null;
  const category = [...categories].sort((a, b) => b.baseChips * b.baseMultiplier - a.baseChips * a.baseMultiplier)[0];
  const after = new Chess(classified.move.after);
  const pieces = classified.checkers.flatMap((square) => {
    const piece = after.get(square);
    if (!piece || piece.type === 'k') return [];
    const chips = PROVISIONAL_PIECE_CHIPS[piece.type] + (piece.type === 'r' ? rookBonus : 0);
    return [{ name: `${piece.type.toUpperCase()} on ${square} (provisional)`, chips }];
  });
  return scoreCheck(category, levels[category.name] ?? 1, pieces);
}

function offersForShop(): readonly ShopOffer[] { return SHOP_OFFERS.map((offer) => ({ ...offer })); }

export function createAnteRun(): AnteRun {
  return { ante: 1, phase: 'playing', score: 0, goal: ANTE_GOALS[1], movesLeft: MOVES_PER_ANTE, cash: 0, cashOut: 0,
    levels: {}, rookChipBonus: 0, purchasedThisShop: [], offers: [], lastScore: null,
    message: 'Score checks to reach the ante quota before the move allowance runs out.' };
}

export function recordPlayerMove(run: AnteRun, score: CheckScoreBreakdown | null, outcome: 'live' | 'checkmate' | 'draw'): AnteRun {
  if (run.phase !== 'playing') return run;
  const next = { ...run, score: run.score + (score?.total ?? 0), movesLeft: run.movesLeft - 1, lastScore: score ?? run.lastScore };
  if (outcome === 'checkmate') return clearAnte(next, 'You delivered checkmate. Ante cleared!');
  if (outcome === 'draw') return { ...next, phase: 'lost', message: 'The game ended in a draw. This ante is a loss; restart the run.' };
  return next.score >= next.goal
    ? { ...next, message: `Quota reached: ${next.score} / ${next.goal}. Waiting for Stockfish’s reply before the ante is cleared.` }
    : { ...next, message: score ? `Check scored ${score.total}. Stockfish is replying.` : 'No check scored. Stockfish is replying.' };
}

export function recordEngineOutcome(run: AnteRun, outcome: EngineOutcome): AnteRun {
  if (run.phase !== 'playing') return run;
  if (outcome === 'checkmate') return { ...run, phase: 'lost', message: 'Stockfish checkmated you. Run lost; restart to try again.' };
  if (outcome === 'draw') return { ...run, phase: 'lost', message: 'The game ended in a draw. This ante is a loss; restart to try again.' };
  if (run.score >= run.goal) return clearAnte(run, `Goal reached: ${run.score} / ${run.goal}. Ante cleared!`);
  if (run.movesLeft <= 0) return { ...run, phase: 'lost', message: `Move allowance exhausted at ${run.score} / ${run.goal}. Run lost; restart to try again.` };
  return { ...run, message: `Your move · ${run.score} / ${run.goal} chips · ${run.movesLeft} moves left.` };
}

function clearAnte(run: AnteRun, message: string): AnteRun {
  const payout = SHOP_PAYOUTS[run.ante];
  return { ...run, phase: 'shop', cash: run.cash + payout, cashOut: payout, offers: offersForShop(), purchasedThisShop: [],
    message: `${message} Cash-out: $${payout}. Shop is open; cash is separate from score.` };
}

export function purchaseShopOffer(run: AnteRun, offerId: string): AnteRun {
  if (run.phase !== 'shop' || run.purchasedThisShop.includes(offerId)) return run;
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer || run.cash < offer.price) return run;
  if (offer.kind === 'rook-bonus' && run.rookChipBonus > 0) return run;
  if (offer.kind === 'category' && !CHECK_CATEGORIES.some((category) => category.name === offer.category)) return run;
  const purchasedThisShop = [...run.purchasedThisShop, offer.id];
  if (offer.kind === 'category') {
    const level = (run.levels[offer.category] ?? 1) + 1;
    return { ...run, cash: run.cash - offer.price, levels: { ...run.levels, [offer.category]: level }, purchasedThisShop,
      message: `${offer.name} purchased for $${offer.price}. ${offer.category} is now level ${level}.` };
  }
  return { ...run, cash: run.cash - offer.price, rookChipBonus: run.rookChipBonus + offer.bonus, purchasedThisShop,
    message: `${offer.name} purchased for $${offer.price}. Checking rooks now add +${run.rookChipBonus + offer.bonus} bonus chips.` };
}

export function leaveShop(run: AnteRun): AnteRun {
  if (run.phase !== 'shop') return run;
  if (run.ante === 2) return { ...run, phase: 'won', message: `Run complete! Final cash: $${run.cash}. You won the two-ante run.` };
  return { ...run, ante: 2, phase: 'playing', score: 0, goal: ANTE_GOALS[2], movesLeft: MOVES_PER_ANTE, cashOut: 0,
    offers: [], purchasedThisShop: [], lastScore: null,
    message: `Ante 1 shop closed with $${run.cash} carried forward. Ante 2 begins against the stronger configured Stockfish tier.` };
}
