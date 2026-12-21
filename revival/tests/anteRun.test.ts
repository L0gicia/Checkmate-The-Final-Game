import { describe, expect, it } from 'vitest';
import {
  BASE_PAYOUTS, MATCHES, MATCH_GOALS, MOVES_PER_ANTE, PACK_OFFER, REROLL_START_COST, VOUCHER_OFFER,
  buyPack, buyVoucher, choosePackConsumable, continueCashOut, createAnteRun, leaveShop, purchaseShopOffer,
  recordEngineOutcome, recordPlayerMove, rerollShop, scorePlayerCheck, useConsumable,
  type Consumable,
} from '../src/roguelike/anteRun';
import { getAnteEngineConfig } from '../src/engine/anteStrength';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const check = (levels: Readonly<Record<string, number>> = {}, rookBonus = 0, knightBonus = 0) => scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, levels, rookBonus, knightBonus)!;
const clearedSmall = (startingCash = 0, movesLeft = 40) => {
  const state = { ...createAnteRun(), cash: startingCash, movesLeft };
  return recordEngineOutcome({ ...state, score: MATCH_GOALS[0] }, 'live');
};
const shopAfterSmall = (startingCash = 0, movesLeft = 40) => continueCashOut(clearedSmall(startingCash, movesLeft));

describe('Small → Big → Boss run and full shop loop', () => {
  it('keeps the basic bishop checks below Small while the overlap example can clear Boss', () => {
    const bishopDirect = scorePlayerCheck('4k3/8/8/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const bishopCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const overlap = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {}, 0)!;
    expect(bishopDirect.total).toBe(9);
    expect(bishopCapture.total).toBe(48);
    expect(overlap.total).toBe(160);
    expect(MATCH_GOALS).toEqual([60, 90, 125]);
    expect(bishopDirect.total).toBeLessThan(MATCH_GOALS[0]);
    expect(bishopCapture.total).toBeLessThan(MATCH_GOALS[0]);
    expect(overlap.total).toBeGreaterThan(MATCH_GOALS[2]);
  });

  it('scores rook and knight plans, including the provisional Knight Drill effect', () => {
    expect(check()).toMatchObject({ category: 'Direct Check', pieceChipTotal: 6, total: 11 });
    expect(check({}, 2)).toMatchObject({ pieceChipTotal: 8, total: 13 });
    const knightFen = '4k3/8/8/8/6N1/8/8/K7 w - - 0 1';
    expect(scorePlayerCheck(knightFen, { from: 'g4', to: 'f6' }, {}, 0, 0)).toMatchObject({ category: 'Direct Check', pieceChipTotal: 4, total: 9 });
    expect(scorePlayerCheck(knightFen, { from: 'g4', to: 'f6' }, {}, 0, 2)).toMatchObject({ pieceChipTotal: 6, total: 11 });
  });

  it('itemizes cash-out from the pre-payout bankroll and awards it exactly once on Continue', () => {
    const cleared = clearedSmall(20, 30);
    expect(cleared).toMatchObject({ phase: 'cashout', cash: 20, cashOut: 11, cashOutBreakdown: { base: BASE_PAYOUTS[0], unusedMoves: 3, interest: 3, prePayoutBankroll: 20, total: 11 } });
    expect(continueCashOut(cleared)).toMatchObject({ phase: 'shop', cash: 31 });
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected)).toBe(collected);
    expect(recordEngineOutcome({ ...createAnteRun(), score: 20 }, 'checkmate')).toMatchObject({ phase: 'lost', cashOut: 0, cash: 0 });
    expect(createAnteRun()).toMatchObject({ phase: 'playing', cash: 0, cashOut: 0, movesLeft: MOVES_PER_ANTE });
  });

  it('applies the redeemed Savings Mark to capped interest on a later match', () => {
    const shop = shopAfterSmall(20);
    const voucher = buyVoucher(shop);
    expect(voucher).toMatchObject({ cash: 26, voucherRedeemed: true });
    expect(buyVoucher(voucher)).toBe(voucher);
    const nextMatch = leaveShop(voucher);
    const cleared = recordEngineOutcome({ ...nextMatch, cash: 20, score: MATCH_GOALS[1], movesLeft: 40 }, 'live');
    expect(cleared.cashOutBreakdown).toMatchObject({ base: 7, unusedMoves: 4, interest: 4, prePayoutBankroll: 20, total: 15 });
  });

  it('escalates regular rerolls while fixed voucher and pack offers stay stable', () => {
    const shop = shopAfterSmall(20);
    const initialIds = shop.offers.map((offer) => offer.id);
    const voucherIdentity = VOUCHER_OFFER.id;
    const packIdentity = PACK_OFFER.id;
    const rerolled = rerollShop(shop);
    expect(rerolled.cash).toBe(shop.cash - REROLL_START_COST);
    expect(rerolled.offers.map((offer) => offer.id)).not.toEqual(initialIds);
    expect(rerolled.message).toContain('Voucher and sealed pack stayed in place');
    expect(rerolledShopCost(rerolled)).toBe(3);
    const twice = rerollShop(rerolled);
    expect(twice.cash).toBe(rerolled.cash - 3);
    expect(rerolledShopCost(twice)).toBe(4);
    expect(VOUCHER_OFFER.id).toBe(voucherIdentity);
    expect(PACK_OFFER.id).toBe(packIdentity);
    expect(rerolled.voucherRedeemed).toBe(shop.voucherRedeemed);
    expect(buyPack(rerolled).packOffers).toEqual(buyPack(shop).packOffers);
    const poor = { ...shop, cash: 1 };
    expect(rerollShop(poor)).toBe(poor);
    expect(buyPack(rerolled).phase).toBe('pack');
  });

  it('guards purchases, holds/uses consumables, and runs the seeded pack choose or skip flow', () => {
    const shop = shopAfterSmall();
    expect(purchaseShopOffer(shop, 'unknown')).toBe(shop);
    const bought = purchaseShopOffer(shop, 'rook-tempering');
    expect(bought).toMatchObject({ cash: shop.cash - 5, rookChipBonus: 2 });
    expect(purchaseShopOffer(bought, 'rook-tempering')).toBe(bought);
    expect(purchaseShopOffer({ ...shop, cash: 0 }, 'rook-tempering')).toMatchObject({ cash: 0, rookChipBonus: 0 });
    const packed = buyPack(shop);
    expect(packed.phase).toBe('pack');
    expect(packed.cash).toBe(shop.cash - PACK_OFFER.price);
    expect(packed.packOffers).toHaveLength(2);
    const chosen = choosePackConsumable(packed, packed.packOffers[0]);
    expect(chosen).toMatchObject({ phase: 'shop', consumables: [packed.packOffers[0]] });
    expect(useConsumable(chosen, 0).consumables).toEqual([]);
    expect(choosePackConsumable(packed, null)).toMatchObject({ phase: 'shop', consumables: [] });
    expect(choosePackConsumable(packed, 'Chaturanga: Knight Drill')).toMatchObject({ phase: 'shop', consumables: ['Chaturanga: Knight Drill'] });
    const full = { ...shop, consumables: ['Chaturanga: Direct Study', 'Chaturanga: Capture Study'] as Consumable[] };
    expect(buyPack(full).phase).toBe('shop');
    const used = useConsumable({ ...shop, consumables: ['Chaturanga: Knight Drill'] }, 0);
    expect(used).toMatchObject({ knightChipBonus: 2, consumables: [] });
  });

  it('progresses only after shop, uses a fresh match with persistent upgrades and gets harder at Big/Boss', () => {
    const afterSmall = leaveShop(shopAfterSmall());
    expect(afterSmall).toMatchObject({ phase: 'playing', matchIndex: 1, match: MATCHES[1], goal: 90, score: 0, movesLeft: 50 });
    expect(getAnteEngineConfig(2)).toMatchObject({ tierName: 'Rising Rival', skillLevel: 5 });
    const afterBigShop = continueCashOut(recordEngineOutcome({ ...afterSmall, score: 90 }, 'live'));
    const afterBig = leaveShop(afterBigShop);
    expect(afterBig).toMatchObject({ phase: 'playing', matchIndex: 2, match: MATCHES[2], goal: 125, cash: afterBigShop.cash });
    expect(getAnteEngineConfig(3)).toMatchObject({ tierName: 'Boss Board', skillLevel: 8 });
    const bossCashOut = recordEngineOutcome({ ...afterBig, score: 125 }, 'live');
    expect(bossCashOut.phase).toBe('cashout');
    expect(leaveShop(bossCashOut)).toBe(bossCashOut);
    expect(leaveShop(continueCashOut(bossCashOut))).toMatchObject({ phase: 'won', matchIndex: 2 });
  });

  it('keeps engine mate/draw before quota and quota before exhaustion after live reply', () => {
    const run = createAnteRun();
    expect(recordEngineOutcome({ ...run, score: 60 }, 'checkmate').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, score: 60 }, 'draw').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 59 }, 'live').phase).toBe('lost');
    expect(recordEngineOutcome({ ...run, movesLeft: 0, score: 60 }, 'live').phase).toBe('cashout');
    const quotaMove = recordPlayerMove({ ...run, score: 51, movesLeft: 1 }, check(), 'live');
    expect(quotaMove).toMatchObject({ phase: 'playing', score: 62, movesLeft: 0 });
    expect(quotaMove.message).toContain('Waiting for Stockfish’s reply');
    expect(recordEngineOutcome(quotaMove, 'live').phase).toBe('cashout');
    expect(recordEngineOutcome(quotaMove, 'checkmate').phase).toBe('lost');
    expect(recordEngineOutcome(quotaMove, 'draw').phase).toBe('lost');
    expect(recordPlayerMove(run, null, 'checkmate').phase).toBe('cashout');
    expect(recordPlayerMove(run, null, 'draw').phase).toBe('lost');
  });
});

function rerolledShopCost(run: ReturnType<typeof createAnteRun>) { return REROLL_START_COST + run.rerolls; }
