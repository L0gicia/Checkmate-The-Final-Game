import { describe, expect, it } from 'vitest';
import { createAnteRun, leaveShop, MOVES_PER_ANTE, purchaseShopOffer, recordEngineOutcome, recordPlayerMove, scorePlayerCheck } from '../src/roguelike/anteRun';
import { getAnteEngineConfig } from '../src/engine/anteStrength';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const check = (levels: Readonly<Record<string, number>> = {}, rookBonus = 0) => scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, levels, rookBonus)!;
const clearAnte1 = () => recordEngineOutcome(recordPlayerMove(recordPlayerMove(createAnteRun(), check(), 'live'), check(), 'live'), 'live');

describe('finishable two-ante shop run', () => {
  it('scores checks and opens a cash shop only after a live engine reply reaches quota', () => {
    const run = createAnteRun();
    expect(check()).toMatchObject({ category: 'Direct Check', pieceChipTotal: 6, chips: 11, multiplier: 1, total: 11 });
    const afterPlayer = recordPlayerMove(run, check(), 'live');
    expect(afterPlayer).toMatchObject({ phase: 'playing', score: 11, movesLeft: MOVES_PER_ANTE - 1, cash: 0 });
    expect(recordEngineOutcome(afterPlayer, 'live').phase).toBe('playing');
    const shop = clearAnte1();
    expect(shop).toMatchObject({ phase: 'shop', ante: 1, score: 22, goal: 16, cash: 5, cashOut: 5 });
    expect(shop.offers.map((offer) => offer.id)).toEqual(['chessvolution-direct', 'chessvolution-capture', 'master-rook-tempering']);
    expect(leaveShop(shop)).toMatchObject({ ante: 2, cash: 5, levels: {}, phase: 'playing' });
  });

  it('uses highest unupgraded overlap category and includes every checking piece', () => {
    const overlap = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, { 'Double Check': 20 });
    expect(overlap).toMatchObject({ category: 'Discovered Check', pieceChipTotal: 10, chips: 40, multiplier: 4, total: 160 });
    expect(overlap?.pieceChips.map((piece) => piece.name)).toEqual(['B on h5 (provisional)', 'R on e1 (provisional)']);
  });

  it('guards affordability and duplicate buys, carries category purchase and cash after leaving without another buy', () => {
    const shop = clearAnte1();
    expect(purchaseShopOffer(createAnteRun(), 'chessvolution-direct')).toMatchObject({ cash: 0 });
    expect(purchaseShopOffer(shop, 'unknown')).toBe(shop);
    const bought = purchaseShopOffer(shop, 'chessvolution-direct');
    expect(bought).toMatchObject({ cash: 1, levels: { 'Direct Check': 2 }, purchasedThisShop: ['chessvolution-direct'] });
    expect(purchaseShopOffer(bought, 'chessvolution-direct')).toBe(bought);
    expect(purchaseShopOffer(bought, 'master-rook-tempering')).toBe(bought);
    const next = leaveShop(bought);
    expect(next).toMatchObject({ ante: 2, phase: 'playing', cash: 1, levels: { 'Direct Check': 2 }, goal: 32, movesLeft: MOVES_PER_ANTE });
    expect(next.offers).toEqual([]);
    expect(check(next.levels).total).toBe(42);
    expect(getAnteEngineConfig(next.ante)).toMatchObject({ tierName: 'Rising Rival', skillLevel: 6 });
    expect(leaveShop(next)).toBe(next);
  });

  it('buys a durable Master Card effect, applies it to checking rook chips and blocks duplicates', () => {
    const bought = purchaseShopOffer(clearAnte1(), 'master-rook-tempering');
    expect(bought).toMatchObject({ cash: 0, rookChipBonus: 2 });
    expect(purchaseShopOffer(bought, 'master-rook-tempering')).toBe(bought);
    expect(check({}, bought.rookChipBonus)).toMatchObject({ pieceChipTotal: 8, total: 13 });
    const next = leaveShop(bought);
    expect(check(next.levels, next.rookChipBonus).total).toBe(13);
  });

  it('requires each clear, offers a final shop, and then finishes the run', () => {
    const clear2 = recordEngineOutcome({ ...leaveShop(clearAnte1()), score: 32 }, 'live');
    expect(clear2).toMatchObject({ phase: 'shop', ante: 2, cash: 12, cashOut: 7 });
    expect(leaveShop(clear2)).toMatchObject({ phase: 'won', cash: 12 });
    expect(leaveShop(createAnteRun()).phase).toBe('playing');
    expect(createAnteRun()).toMatchObject({ ante: 1, phase: 'playing', score: 0, cash: 0, movesLeft: MOVES_PER_ANTE });
  });

  it('loses on engine mate/draw or exhausted moves; terminal engine outcome precedes quota', () => {
    const run = createAnteRun();
    expect(recordEngineOutcome({ ...run, score: 16 }, 'checkmate').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, score: 16 }, 'draw').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 15 }, 'live').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 16 }, 'live').phase).toBe('shop');
    expect(recordPlayerMove(run, null, 'checkmate').phase).toBe('shop');
    expect(recordPlayerMove({ ...run, ante: 2, goal: 32 }, null, 'checkmate').phase).toBe('shop');
    expect(recordPlayerMove(run, null, 'draw').phase).toBe('lost');
  });
});
