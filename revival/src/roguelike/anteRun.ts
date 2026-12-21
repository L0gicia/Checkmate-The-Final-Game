import { Chess, type Square } from 'chess.js';
import { CHECK_CATEGORIES, scoreCheck, type CheckCategory, type CheckScoreBreakdown } from './checkScore';
import { classifyCheckMove, type CheckTag } from './classifyCheck';

export const MATCHES = ['Small Blind', 'Big Blind', 'Boss Blind'] as const;
export type MatchName = typeof MATCHES[number];
export type RunPhase = 'playing' | 'cashout' | 'shop' | 'pack' | 'won' | 'lost';
export type EngineOutcome = 'live' | 'checkmate' | 'draw';
export type Consumable = 'Chaturanga: Direct Study' | 'Chaturanga: Capture Study' | 'Chaturanga: Knight Drill';
export type ShopOffer =
  | { id: string; name: string; price: number; description: string; kind: 'category'; category: 'Direct Check' | 'Capture Check' }
  | { id: string; name: string; price: number; description: string; kind: 'piece-bonus'; piece: 'rook' | 'knight'; bonus: number }
  | { id: string; name: string; price: number; description: string; kind: 'consumable'; consumable: Consumable };

export interface CashOutBreakdown { base: number; unusedMoves: number; interest: number; prePayoutBankroll: number; total: number }
export interface AnteRun {
  ante: 1;
  matchIndex: number;
  match: MatchName;
  phase: RunPhase;
  score: number;
  goal: number;
  movesLeft: number;
  cash: number;
  cashOut: number;
  cashOutBreakdown: CashOutBreakdown | null;
  levels: Record<string, number>;
  rookChipBonus: number;
  knightChipBonus: number;
  voucherRedeemed: boolean;
  consumables: Consumable[];
  purchasedThisShop: string[];
  offers: readonly ShopOffer[];
  rerolls: number;
  packOffers: readonly Consumable[];
  lastScore: CheckScoreBreakdown | null;
  message: string;
}

export const MATCH_GOALS = [60, 90, 125] as const;
export const MOVES_PER_ANTE = 50;
export const PROVISIONAL_PIECE_CHIPS = { p: 2, n: 4, b: 4, r: 6, q: 8 } as const;
export const BASE_PAYOUTS = [5, 7, 9] as const;
export const UNUSED_MOVE_DIVISOR = 10;
export const UNUSED_MOVE_CAP = 4;
export const INTEREST_PER_FIVE_CASH = 1;
export const INTEREST_CAP = 3;
export const VOUCHER_INTEREST_CAP_BONUS = 1;
export const INTEREST_CASH_STEP = 5;
export const REROLL_START_COST = 2;
export const SHOP_OFFERS: readonly ShopOffer[] = [
  { id: 'direct-study', name: 'Chessvolution · Direct Study', price: 4, description: 'Upgrade Direct Check one category level for future scoring.', kind: 'category', category: 'Direct Check' },
  { id: 'capture-study', name: 'Chessvolution · Capture Study', price: 4, description: 'Upgrade Capture Check one category level for future scoring.', kind: 'category', category: 'Capture Check' },
  { id: 'rook-tempering', name: 'Master Card · Rook Tempering', price: 5, description: 'Checking rooks add +2 provisional chips.', kind: 'piece-bonus', piece: 'rook', bonus: 2 },
  { id: 'knight-drill', name: 'Master Card · Knight Drill', price: 5, description: 'Checking knights add +2 provisional chips.', kind: 'piece-bonus', piece: 'knight', bonus: 2 },
  { id: 'direct-consumable', name: 'Chaturanga · Direct Study', price: 3, description: 'Hold a one-use Direct Check category upgrade.', kind: 'consumable', consumable: 'Chaturanga: Direct Study' },
  { id: 'capture-consumable', name: 'Chaturanga · Capture Study', price: 3, description: 'Hold a one-use Capture Check category upgrade.', kind: 'consumable', consumable: 'Chaturanga: Capture Study' },
];
export const VOUCHER_OFFER = { id: 'savings-voucher', name: 'Voucher · Savings Mark', price: 6, description: 'Permanently raises the capped cash interest by $1 per match.' } as const;
export const PACK_OFFER = { id: 'chaturanga-pack', name: 'Sealed Chaturanga Pack', price: 4, description: 'Reveal two study cards; choose one to hold, or skip.' } as const;
const PACK_REVEALS: readonly (readonly [Consumable, Consumable])[] = [
  ['Chaturanga: Direct Study', 'Chaturanga: Knight Drill'],
  ['Chaturanga: Capture Study', 'Chaturanga: Direct Study'],
  ['Chaturanga: Knight Drill', 'Chaturanga: Capture Study'],
];

const categoryForTag: Partial<Record<CheckTag, string>> = {
  direct: 'Direct Check', capture: 'Capture Check', discovered: 'Discovered Check', double: 'Double Check',
  promotion: 'Promotion Check', castling: 'Castling Check', 'en-passant': 'En Passant Check',
};
export const overlapPolicyDescription = 'Provisional balance: overlapping tags select the category with the highest level-1 (unupgraded) base chips × multiplier; only after selection does its purchased level apply. Piece chips and the new Knight bonus remain provisional.';

export function scorePlayerCheck(beforeFen: string, move: { from: Square; to: Square; promotion?: 'q'|'r'|'b'|'n' }, levels: Readonly<Record<string, number>>, rookBonus = 0, knightBonus = 0): CheckScoreBreakdown | null {
  const classified = classifyCheckMove(beforeFen, move);
  if (classified.status !== 'check') return null;
  const categories = classified.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoryForTag[tag])).filter((category): category is CheckCategory => !!category);
  if (!categories.length) return null;
  const category = [...categories].sort((a, b) => b.baseChips * b.baseMultiplier - a.baseChips * a.baseMultiplier)[0];
  const after = new Chess(classified.move.after);
  const pieces = classified.checkers.flatMap((square) => {
    const piece = after.get(square);
    if (!piece || piece.type === 'k') return [];
    const chips = PROVISIONAL_PIECE_CHIPS[piece.type] + (piece.type === 'r' ? rookBonus : 0) + (piece.type === 'n' ? knightBonus : 0);
    return [{ name: `${piece.type.toUpperCase()} on ${square} (provisional)`, chips }];
  });
  return scoreCheck(category, levels[category.name] ?? 1, pieces);
}

function offersForShop(rerolls: number): readonly ShopOffer[] {
  const start = (rerolls * 2) % SHOP_OFFERS.length;
  return [0, 1, 2].map((offset) => ({ ...SHOP_OFFERS[(start + offset) % SHOP_OFFERS.length] }));
}
function currentGoal(matchIndex: number): number { return MATCH_GOALS[matchIndex]; }

export function createAnteRun(): AnteRun {
  return { ante: 1, matchIndex: 0, match: MATCHES[0], phase: 'playing', score: 0, goal: currentGoal(0), movesLeft: MOVES_PER_ANTE,
    cash: 0, cashOut: 0, cashOutBreakdown: null, levels: {}, rookChipBonus: 0, knightChipBonus: 0, voucherRedeemed: false,
    consumables: [], purchasedThisShop: [], offers: [], rerolls: 0, packOffers: [], lastScore: null,
    message: 'Score checks to reach the Small Blind quota before the move allowance runs out.' };
}

export function recordPlayerMove(run: AnteRun, score: CheckScoreBreakdown | null, outcome: 'live' | 'checkmate' | 'draw'): AnteRun {
  if (run.phase !== 'playing') return run;
  const next = { ...run, score: run.score + (score?.total ?? 0), movesLeft: run.movesLeft - 1, lastScore: score ?? run.lastScore };
  if (outcome === 'checkmate') return clearMatch(next, 'You delivered checkmate. Match cleared!');
  if (outcome === 'draw') return { ...next, phase: 'lost', message: 'The game ended in a draw. This run is a loss; restart to try again.' };
  return next.score >= next.goal
    ? { ...next, message: `Quota reached: ${next.score} / ${next.goal}. Waiting for Stockfish’s reply before the match is cleared.` }
    : { ...next, message: score ? `Check scored ${score.total}. Stockfish is replying.` : 'No check scored. Stockfish is replying.' };
}

export function recordEngineOutcome(run: AnteRun, outcome: EngineOutcome): AnteRun {
  if (run.phase !== 'playing') return run;
  if (outcome === 'checkmate') return { ...run, phase: 'lost', message: 'Stockfish checkmated you. Run lost; restart to try again.' };
  if (outcome === 'draw') return { ...run, phase: 'lost', message: 'The game ended in a draw. Run lost; restart to try again.' };
  if (run.score >= run.goal) return clearMatch(run, `Goal reached: ${run.score} / ${run.goal}. Match cleared!`);
  if (run.movesLeft <= 0) return { ...run, phase: 'lost', message: `Move allowance exhausted at ${run.score} / ${run.goal}. Run lost; restart to try again.` };
  return { ...run, message: `Your move · ${run.score} / ${run.goal} chips · ${run.movesLeft} moves left.` };
}

function calculateCashOut(run: AnteRun): CashOutBreakdown {
  const base = BASE_PAYOUTS[run.matchIndex];
  const unusedMoves = Math.min(UNUSED_MOVE_CAP, Math.floor(run.movesLeft / UNUSED_MOVE_DIVISOR));
  const prePayoutBankroll = run.cash;
  const interestCap = INTEREST_CAP + (run.voucherRedeemed ? VOUCHER_INTEREST_CAP_BONUS : 0);
  const interest = Math.min(interestCap, Math.floor(prePayoutBankroll * INTEREST_PER_FIVE_CASH / INTEREST_CASH_STEP));
  return { base, unusedMoves, interest, prePayoutBankroll, total: base + unusedMoves + interest };
}
function clearMatch(run: AnteRun, message: string): AnteRun {
  const cashOutBreakdown = calculateCashOut(run);
  return { ...run, phase: 'cashout', cashOutBreakdown, cashOut: cashOutBreakdown.total, purchasedThisShop: [], offers: [], rerolls: 0,
    message: `${message} Cash-out is ready; continue to collect $${cashOutBreakdown.total}.` };
}

export function continueCashOut(run: AnteRun): AnteRun {
  if (run.phase !== 'cashout' || !run.cashOutBreakdown) return run;
  const cash = run.cash + run.cashOutBreakdown.total;
  return { ...run, phase: 'shop', cash, offers: offersForShop(0), rerolls: 0,
    message: `${run.match} payout of $${run.cashOutBreakdown.total} collected. Shop is open with $${cash}.` };
}

export function rerollShop(run: AnteRun): AnteRun {
  const cost = REROLL_START_COST + run.rerolls;
  if (run.phase !== 'shop' || run.cash < cost) return run;
  const rerolls = run.rerolls + 1;
  return { ...run, cash: run.cash - cost, rerolls, offers: offersForShop(rerolls), purchasedThisShop: [],
    message: `Regular offers rerolled for $${cost}. Voucher and sealed pack stayed in place; next reroll costs $${cost + 1}.` };
}

export function buyVoucher(run: AnteRun): AnteRun {
  if (run.phase !== 'shop' || run.voucherRedeemed || run.cash < VOUCHER_OFFER.price) return run;
  return { ...run, cash: run.cash - VOUCHER_OFFER.price, voucherRedeemed: true, message: 'Savings Mark redeemed. Future match interest cap is $4.' };
}

export function buyPack(run: AnteRun): AnteRun {
  if (run.phase !== 'shop' || run.cash < PACK_OFFER.price || run.consumables.length >= 2) return run;
  const reveal = PACK_REVEALS[run.matchIndex % PACK_REVEALS.length];
  return { ...run, phase: 'pack', cash: run.cash - PACK_OFFER.price, packOffers: reveal,
    message: 'Pack opened. Choose one Chaturanga study card or skip the reveal.' };
}
export function choosePackConsumable(run: AnteRun, consumable: Consumable | null): AnteRun {
  if (run.phase !== 'pack') return run;
  if (consumable && (!run.packOffers.includes(consumable) || run.consumables.length >= 2)) return run;
  const inventory = consumable ? [...run.consumables, consumable] : run.consumables;
  return { ...run, phase: 'shop', packOffers: [], consumables: inventory,
    message: consumable ? `${consumable} added to held consumables.` : 'Pack skipped; no consumable was added.' };
}
export function useConsumable(run: AnteRun, index: number): AnteRun {
  if (run.phase !== 'shop' || !Number.isInteger(index) || !run.consumables[index]) return run;
  const consumable = run.consumables[index];
  const category = consumable === 'Chaturanga: Capture Study' ? 'Capture Check' : 'Direct Check';
  if (consumable === 'Chaturanga: Knight Drill') return { ...run, knightChipBonus: run.knightChipBonus + 2,
    consumables: run.consumables.filter((_, i) => i !== index), message: 'Knight Drill used. Checking knights gain +2 provisional chips.' };
  const level = (run.levels[category] ?? 1) + 1;
  return { ...run, levels: { ...run.levels, [category]: level }, consumables: run.consumables.filter((_, i) => i !== index),
    message: `${consumable} used. ${category} is now level ${level}.` };
}

export function purchaseShopOffer(run: AnteRun, offerId: string): AnteRun {
  if (run.phase !== 'shop' || run.purchasedThisShop.includes(offerId)) return run;
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer || run.cash < offer.price) return run;
  if (offer.kind === 'piece-bonus' && ((offer.piece === 'rook' && run.rookChipBonus > 0) || (offer.piece === 'knight' && run.knightChipBonus > 0))) return run;
  if (offer.kind === 'category' && !CHECK_CATEGORIES.some((category) => category.name === offer.category)) return run;
  if (offer.kind === 'consumable' && run.consumables.length >= 2) return run;
  const purchasedThisShop = [...run.purchasedThisShop, offer.id];
  if (offer.kind === 'category') {
    const level = (run.levels[offer.category] ?? 1) + 1;
    return { ...run, cash: run.cash - offer.price, levels: { ...run.levels, [offer.category]: level }, purchasedThisShop,
      message: `${offer.name} purchased for $${offer.price}. ${offer.category} is now level ${level}.` };
  }
  if (offer.kind === 'consumable') return { ...run, cash: run.cash - offer.price, consumables: [...run.consumables, offer.consumable], purchasedThisShop,
    message: `${offer.name} purchased for $${offer.price} and added to held consumables.` };
  const bonusField = offer.piece === 'rook' ? { rookChipBonus: offer.bonus } : { knightChipBonus: offer.bonus };
  return { ...run, cash: run.cash - offer.price, ...bonusField, purchasedThisShop,
    message: `${offer.name} purchased for $${offer.price}. Checking ${offer.piece}s gain +${offer.bonus} provisional chips.` };
}

export function leaveShop(run: AnteRun): AnteRun {
  if (run.phase !== 'shop') return run;
  if (run.matchIndex === MATCHES.length - 1) return { ...run, phase: 'won', message: `Run complete! Final cash: $${run.cash}. You cleared the Small, Big and Boss matches.` };
  const nextIndex = run.matchIndex + 1;
  return { ...run, matchIndex: nextIndex, match: MATCHES[nextIndex], phase: 'playing', score: 0, goal: currentGoal(nextIndex), movesLeft: MOVES_PER_ANTE,
    cashOut: 0, cashOutBreakdown: null, offers: [], purchasedThisShop: [], rerolls: 0, packOffers: [], lastScore: null,
    message: `${MATCHES[nextIndex]} begins against the next configured Stockfish tier.` };
}
