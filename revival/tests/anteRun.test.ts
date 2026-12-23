import { describe, expect, it } from 'vitest';
import {
  BASE_PAYOUTS, CASHOUT_VOUCHER_OFFER, MATCHES, MATCH_GOALS, MOVES_PER_ANTE, PACK_FAMILY_DEFINITIONS, PACK_OFFER, REROLL_START_COST, SHOP_OFFERS, VOUCHER_OFFER, selectHierarchicalOffer,
  beginEncounter, benchRunPiece, buyPack, buyVoucher, buyVoucherOffer, choosePackConsumable, choosePackConsumables, continueCashOut, createAnteRun, leaveShop, offerRarity, pieceChipBonus, purchaseShopOffer, sellMasterCard,
  recordEngineOutcome, recordPlayerMove, rerollShop, scorePlayerCheck, setEngineTurnFailed, resumeFailedEngineTurn, useConsumable, consumableUseReason, repositionRunPiece,
  type Consumable,
} from '../src/roguelike/anteRun';
import { getAnteEngineConfig } from '../src/engine/anteStrength';
import { encounterAt } from '../src/roguelike/progression';
import { rosterCount } from '../src/roguelike/army';
import { seededValue } from '../src/roguelike/seeded';
import { getAnteVoucherOffer } from '../src/roguelike/anteRun';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const check = (levels: Readonly<Record<string, number>> = {}, rookBonus = 0, knightBonus = 0) => scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, levels, rookBonus, knightBonus)!;
const engineReply = (state: ReturnType<typeof createAnteRun>, outcome: 'live'|'checkmate'|'draw' = 'live', id = `engine:${state.encounterIndex}:${state.processedEventIds.length}`) => recordEngineOutcome({ ...state, turn: 'engine' }, outcome, id);
const clearedSmall = (startingCash = 0, movesLeft = 40) => engineReply({ ...createAnteRun(), cash: startingCash, movesLeft, score: MATCH_GOALS[0] });
const shopAfterSmall = (startingCash = 0, movesLeft = 40) => continueCashOut(clearedSmall(startingCash, movesLeft));

describe('Small → Big → Boss run and shop transactions', () => {
  it('allows safe consumables on a stable White turn without spending a move and blocks engine-turn or roster effects', () => {
    const playing = { ...createAnteRun('safe-hand'), phase: 'playing' as const, turn: 'player' as const, consumables: ['Chessvolution: Direct Check Study' as const], movesLeft: 50 };
    expect(consumableUseReason(playing, playing.consumables[0])).toBeNull();
    const used = useConsumable(playing, 0);
    expect(used.levels['Direct Check']).toBe(2);
    expect(used.movesLeft).toBe(50);
    expect(used.turn).toBe('player');
    expect(consumableUseReason({ ...playing, turn: 'engine' }, playing.consumables[0])).toContain('safe White turn');
    expect(useConsumable({ ...playing, turn: 'engine' }, 0)).toMatchObject({ levels: {}, consumables: playing.consumables, movesLeft: 50 });
    const destructive = { ...playing, consumables: ['Cards of Chess: Sacrifice Pair' as const] };
    expect(consumableUseReason(destructive, destructive.consumables[0])).toContain('prep or in the market');
    expect(useConsumable(destructive, 0, ['white:p:a2', 'white:p:b2'], true)).toBe(destructive);
  });

  it('keeps prep reposition transactions inside the same persistent piece IDs and rejects reserve actions', () => {
    const prep = createAnteRun('prep-reposition', 'prep');
    expect(repositionRunPiece(prep, 'white:r:h1', 'h1')).toMatchObject({ phase: 'prep', army: prep.army, cash: prep.cash, movesLeft: prep.movesLeft });
    const swapped = repositionRunPiece(prep, 'white:r:h1', 'a1');
    expect(swapped.army.lineup.a1).toBe('white:r:h1');
    expect(swapped.army.lineup.h1).toBe('white:r:a1');
    expect(swapped.movesLeft).toBe(prep.movesLeft);
    expect(benchRunPiece(prep, 'white:p:a2').army.lineup.a2).toBe('white:p:a2');
  });

  it('preserves score examples and quota baseline', () => {
    const bishopDirect = scorePlayerCheck('4k3/8/8/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const bishopCapture = scorePlayerCheck('4k3/8/2n5/1B6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'c6' }, {}, 0)!;
    const overlap = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {}, 0)!;
    expect([bishopDirect.total, bishopCapture.total, overlap.total]).toEqual([9, 48, 160]);
    expect(MATCH_GOALS).toEqual([70, 105, 150]);
  });

  it('itemizes cash-out from the pre-payout bankroll and awards it exactly once', () => {
    const cleared = clearedSmall(20, 30);
    expect(cleared).toMatchObject({ phase: 'cashout', cash: 20, cashOut: 11, cashOutBreakdown: { base: BASE_PAYOUTS[0], unusedMoves: 3, interest: 3, prePayoutBankroll: 20, total: 11 } });
    expect(continueCashOut(cleared)).toMatchObject({ phase: 'shop', cash: 31 });
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected)).toBe(collected);
    expect(engineReply({ ...createAnteRun(), score: 20 }, 'checkmate')).toMatchObject({ phase: 'lost', cashOut: 0, cash: 0 });
    expect(createAnteRun()).toMatchObject({ phase: 'playing', turn: 'player', cash: 0, cashOut: 0, movesLeft: MOVES_PER_ANTE });
  });

  it('applies voucher to later capped interest and keeps protected offer identity across rerolls', () => {
    const seed = Array.from({ length: 100 }, (_, i) => `savings-seed-${i}`).find((value) => seededValue(value, 'voucher', 0) < 0.5)!;
    const shop = continueCashOut(engineReply({ ...createAnteRun(seed), cash: 20, score: MATCH_GOALS[0] }));
    const voucher = buyVoucherOffer(shop, getAnteVoucherOffer(shop)!.id);
    expect(voucher).toMatchObject({ cash: 26, voucherRedeemed: true });
    expect(buyVoucher(voucher)).toBe(voucher);
    const packId = shop.packOfferId;
    const rerolled = rerollShop(shop);
    expect(rerolled.cash).toBe(shop.cash - REROLL_START_COST);
    expect(rerolled.offers.map((offer) => offer.id)).not.toEqual(shop.offers.map((offer) => offer.id));
    expect(rerolled.packOfferId).toBe(packId);
    expect(rerolled.packOfferSold).toBe(false);
    expect(rerolled.message).toContain('The seeded voucher and both protected pack slots stayed in place');
    expect(rerollShop(rerolled).cash).toBe(rerolled.cash - 3);
    const nextMatch = beginEncounter(leaveShop(voucher));
    const cleared = engineReply({ ...nextMatch, cash: 20, score: MATCH_GOALS[1], movesLeft: 40 });
    expect(cleared.cashOutBreakdown).toMatchObject({ base: 7, unusedMoves: 4, interest: 4, prePayoutBankroll: 20, total: 15 });
    expect(continueCashOut(cleared).packOfferId).not.toBe(packId);
  });

  it('generates repeatable but seed-varying offers from an isolated shop stream', () => {
    const fromSeed = (seed: string) => continueCashOut(engineReply({ ...createAnteRun(seed), score: MATCH_GOALS[0] }));
    const alphaA = fromSeed('alpha');
    const alphaB = fromSeed('alpha');
    const beta = fromSeed('beta');
    expect(alphaA.offers).toEqual(alphaB.offers);
    expect(alphaA.randomCounters).toEqual({ 'pack-market': 1, shop: 9, voucher: 1, 'pack-size': 2 });
    expect(alphaA.offers.map((offer) => offer.name)).not.toEqual(beta.offers.map((offer) => offer.name));
    expect(alphaA.randomCounters?.pack).toBeUndefined();
  });

  it('marks a stable pack instance sold at payment; skip and reroll cannot reopen or refund it', () => {
    const shop = shopAfterSmall(20);
    const id = shop.packOfferId;
    const bought = buyPack(shop, id);
    expect(bought).toMatchObject({ phase: 'pack', packOfferId: id, packOfferSold: true, cash: shop.cash - PACK_OFFER.price });
    expect(buyPack(shop, 'stale-id')).toBe(shop);
    expect(choosePackConsumable(bought, 'stale-id', null)).toBe(bought);
    const skipped = choosePackConsumable(bought, id, null);
    expect(skipped).toMatchObject({ phase: 'shop', packOfferId: id, packOfferSold: true, cash: bought.cash, consumables: [] });
    expect(buyPack(skipped, id)).toBe(skipped);
    const rerolled = rerollShop(skipped);
    expect(rerolled).toMatchObject({ packOfferId: id, packOfferSold: true, cash: skipped.cash - REROLL_START_COST });
    expect(buyPack(rerolled, id)).toBe(rerolled);
  });

  it('keeps two independent protected packs stable across reroll, purchase, skip and repeat attempts', () => {
    const shop = shopAfterSmall(25);
    expect(shop.packSlots).toHaveLength(2);
    expect(shop.packSlots.map((slot) => slot.family)).toContain('chaturanga');
    const initial = structuredClone(shop.packSlots);
    const rerolled = rerollShop(shop);
    expect(rerolled.packSlots).toEqual(initial);
    const second = rerolled.packSlots[1];
    const opened = buyPack(rerolled, second.id);
    expect(opened.cash).toBe(rerolled.cash - second.price);
    expect(opened.packSlots[1]).toMatchObject({ id: second.id, family: second.family, status: 'open', offers: opened.packOffers });
    expect(opened.activePackId).toBe(second.id);
    expect(buyPack(opened, shop.packSlots[0].id)).toBe(opened);
    const skipped = choosePackConsumable(opened, second.id, null);
    expect(skipped.cash).toBe(opened.cash);
    expect(skipped.packSlots[1]).toMatchObject({ id: second.id, status: 'sold', choice: null });
    expect(buyPack(skipped, second.id)).toBe(skipped);
    expect(rerollShop(skipped).packSlots).toEqual(skipped.packSlots);
    const firstOpened = buyPack(skipped, shop.packSlots[0].id);
    expect(firstOpened.phase).toBe('pack');
    expect(firstOpened.activePackId).toBe(shop.packSlots[0].id);
  });

  it('offers seeded type-specific choices for all five protected pack families', () => {
    const fromSeed = (seed: string) => continueCashOut(engineReply({ ...createAnteRun(seed), score: MATCH_GOALS[0] }));
    const secondFamilies = new Set(Array.from({ length: 100 }, (_, index) => fromSeed(`family-seed-${index}`).packSlots[1].family));
    expect(secondFamilies).toEqual(new Set(['recruitment', 'strategy', 'chessvolution', 'cards-of-chess']));
    expect(fromSeed('same-family-seed').packSlots).toEqual(fromSeed('same-family-seed').packSlots);
    for (const [family, pack] of Object.entries(PACK_FAMILY_DEFINITIONS)) {
      expect(pack.reveals.length).toBeGreaterThan(0);
      for (const pair of pack.reveals) for (const item of pair) expect(item.startsWith(`${family === 'cards-of-chess' ? 'Cards of Chess' : family[0].toUpperCase() + family.slice(1)}:`)).toBe(true);
    }
  });

  it('grants the Match Purse voucher only once at the next successful cash-out', () => {
    const seed = Array.from({ length: 100 }, (_, i) => `purse-seed-${i}`).find((value) => seededValue(value, 'voucher', 0) >= 0.5)!;
    const shop = continueCashOut(engineReply({ ...createAnteRun(seed), cash: 20, score: MATCH_GOALS[0] }));
    const purchased = buyVoucherOffer(shop, getAnteVoucherOffer(shop)!.id);
    expect(CASHOUT_VOUCHER_OFFER).toMatchObject({ price: 1 });
    expect(purchased).toMatchObject({ cash: shop.cash - CASHOUT_VOUCHER_OFFER.price, cashoutVoucherRedeemed: true, cashoutVoucherPending: true });
    expect(buyVoucherOffer(purchased, CASHOUT_VOUCHER_OFFER.id)).toBe(purchased);
    expect(rerollShop(purchased)).toMatchObject({ cashoutVoucherRedeemed: true, cashoutVoucherPending: true });
    const next = beginEncounter(leaveShop(purchased));
    const cleared = engineReply({ ...next, cash: next.cash + 20, score: next.goal });
    expect(cleared.cashOutBreakdown?.cashoutVoucherBonus).toBe(3);
    expect(cleared.cashoutVoucherPending).toBe(false);
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected)).toBe(collected);
    const laterStart = beginEncounter(leaveShop(collected));
    const later = engineReply({ ...laterStart, cash: collected.cash, score: laterStart.goal });
    expect(later.cashOutBreakdown?.cashoutVoucherBonus).toBe(0);
    const insufficient = { ...shop, cash: 0 };
    expect(buyVoucherOffer(insufficient, CASHOUT_VOUCHER_OFFER.id)).toBe(insufficient);
  });

  it('keeps Match Purse net-positive after the worst one-dollar interest step when the next match clears', () => {
    for (let startingCash = 0; startingCash <= 100; startingCash++) {
      const seed = Array.from({ length: 100 }, (_, i) => `purse-check-${i}`).find((value) => seededValue(value, 'voucher', 0) >= 0.5)!;
      const shop = continueCashOut(engineReply({ ...createAnteRun(seed), cash: startingCash, score: MATCH_GOALS[0] }));
      const withPurse = buyVoucherOffer(shop, getAnteVoucherOffer(shop)!.id);
      const purseStart = beginEncounter(leaveShop(withPurse));
      const plainStart = beginEncounter(leaveShop(shop));
      const purseClear = continueCashOut(engineReply({ ...purseStart, score: purseStart.goal, movesLeft: 40 }));
      const plainClear = continueCashOut(engineReply({ ...plainStart, score: plainStart.goal, movesLeft: 40 }));
      expect(purseClear.cash - plainClear.cash).toBeGreaterThan(0);
      expect(purseClear.cash - plainClear.cash).toBeLessThanOrEqual(2);
    }
  });

  it('keeps Master Card inventory separate from permanent consumable modifiers and derived score', () => {
    const shop = { ...shopAfterSmall(20), offers: SHOP_OFFERS };
    const drilled = useConsumable({ ...shop, consumables: ['Chaturanga: Knight Drill'] }, 0);
    expect(drilled.masterCards).toEqual([]);
    expect(pieceChipBonus(drilled, 'knight')).toBe(2);
    const knightOffer = drilled.offers.find((offer) => offer.kind === 'piece-bonus' && offer.piece === 'knight')!;
    const purchased = purchaseShopOffer(drilled, knightOffer.id);
    expect(purchased.masterCards).toEqual([{ id: 'knight-drill:0', cardId: 'knight-drill' }]);
    expect(pieceChipBonus(purchased, 'knight')).toBe(4);
    expect(purchaseShopOffer(purchased, knightOffer.id)).toBe(purchased);
  });

  it('sells one exact owned Master Card for its distinct refund and disables its score effect', () => {
    const shop = { ...shopAfterSmall(20), offers: SHOP_OFFERS };
    const offer = shop.offers.find((item) => item.kind === 'master-card' && item.cardId === 'file-scholar')!;
    const purchased = purchaseShopOffer(shop, offer.id);
    const instanceId = purchased.masterCards[0].id;
    expect(purchased.cash).toBe(shop.cash - offer.price);
    const sold = sellMasterCard(purchased, instanceId);
    expect(sold.masterCards).toEqual([]);
    expect(sold.cash).toBe(purchased.cash + 3);
    expect(sellMasterCard(sold, instanceId)).toBe(sold);
    expect(sellMasterCard({ ...purchased, phase: 'prep' }, instanceId)).toEqual({ ...purchased, phase: 'prep' });
  });

  it('uses the seven primary Chessvolution studies plus Chaturanga Capture bonus upgrade', () => {
    const start = shopAfterSmall(20);
    const names = ['Direct Check', 'Double Check', 'Discovered Check', 'Promotion Check', 'Castling Check', 'Cross Check', 'En Passant Check'];
    for (const name of names) {
      const card = `Chessvolution: ${name} Study` as Consumable;
      const used = useConsumable({ ...start, consumables: [card] }, 0);
      expect(used.levels[name]).toBe(2);
      expect(used.consumables).toEqual([]);
    }
    const chaturanga = useConsumable({ ...start, consumables: ['Chessvolution: Chaturanga'] }, 0);
    expect(chaturanga.levels['Capture Bonus']).toBe(2);
  });

  it('holds targeted consumables with one atomic charge and rejects a full-slot purchase', () => {
    const base = { ...shopAfterSmall(20), offers: SHOP_OFFERS };
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable' && item.consumable === 'Chaturanga: Tempered Training')!;
    const purchased = purchaseShopOffer(base, offer.id);
    expect(purchased).toMatchObject({ cash: base.cash - offer.price, consumables: ['Chaturanga: Tempered Training'] });
    const full = { ...base, consumables: ['Chaturanga: Direct Study', 'Chaturanga: Capture Study'] as Consumable[] };
    expect(purchaseShopOffer(full, offer.id)).toBe(full);
  });

  it('applies a Chaturanga modifier to one piece ID only after a valid target; invalid and canceled targets cost nothing', () => {
    const start = { ...shopAfterSmall(20), consumables: ['Chaturanga: Tempered Training'] as Consumable[] };
    expect(useConsumable(start, 0)).toBe(start);
    expect(useConsumable(start, 0, 'missing-piece')).toBe(start);
    const targetId = 'white:r:a1';
    const used = useConsumable(start, 0, targetId);
    expect(used.army.pieces[targetId].editionId).toBe('tempered');
    expect(used.army.pieces['white:r:h1'].editionId).toBeUndefined();
    expect(used.consumables).toEqual([]);
    expect(useConsumable({ ...used, consumables: ['Chaturanga: Tempered Training'] }, 0, targetId).consumables).toEqual(['Chaturanga: Tempered Training']);
  });

  it('applies Laminated aura to one chosen non-king ID and keeps invalid use atomic', () => {
    const start = { ...shopAfterSmall(20), consumables: ['Chaturanga: Laminated Polish'] as Consumable[] };
    expect(useConsumable(start, 0)).toBe(start);
    const used = useConsumable(start, 0, 'white:r:a1');
    expect(used.army.pieces['white:r:a1'].auraId).toBe('laminated');
    expect(used.army.pieces['white:r:h1'].auraId).toBeUndefined();
    expect(used.consumables).toEqual([]);
    expect(useConsumable(used, 0, 'white:r:a1')).toBe(used);
  });

  it('retains historical Sacrifice Pair when its reserve-only target is unavailable', () => {
    const prep = createAnteRun('sacrifice', 'prep');
    const shop = { ...prep, phase: 'shop' as const, cash: 3, consumables: ['Cards of Chess: Sacrifice Pair'] as Consumable[] };
    for (const targets of [['white:p:a2', 'white:p:b2'], ['white:p:a2', 'white:p:a2'], ['white:k:e1', 'white:p:b2']]) {
      const retained = useConsumable(shop, 0, targets, true);
      expect(retained.consumables).toEqual(shop.consumables);
      expect(retained.cash).toBe(shop.cash);
      expect(retained.army).toBe(shop.army);
    }
  });

  it('applies Recruitment and Strategy pack choices with capacity and duplicate protection', () => {
    const start = shopAfterSmall(12);
    const rookCard = { ...start, consumables: ['Recruitment: Tempered Rook'] as Consumable[] };
    const recruited = useConsumable(rookCard, 0, 'a3');
    expect(rosterCount(recruited.army)).toBe(rosterCount(start.army) + 1);
    expect(recruited.army.lineup.a3).toBeDefined();
    expect(recruited.cash).toBe(start.cash);
    expect(recruited.consumables).toEqual([]);

    const knightCard = { ...start, consumables: ['Recruitment: Reserve Knight'] as Consumable[] };
    const unavailable = useConsumable(knightCard, 0, 'white:r:a1');
    expect(unavailable.consumables).toEqual(knightCard.consumables);
    expect(unavailable.cash).toBe(knightCard.cash);
    expect(unavailable.army).toBe(knightCard.army);

    const strategy = { ...start, consumables: ['Strategy: File Scholar'] as Consumable[] };
    const mastered = useConsumable(strategy, 0);
    expect(mastered.masterCards.map((card) => card.cardId)).toEqual(['file-scholar']);
    expect(mastered.consumables).toEqual([]);
    const duplicate = useConsumable({ ...mastered, consumables: ['Strategy: File Scholar'] }, 0);
    expect(duplicate.consumables).toEqual(['Strategy: File Scholar']);
  });

  it('retains historical Sacrifice Trio because its reserve-only target is unavailable', () => {
    const prep = createAnteRun('trio', 'prep');
    const shop = { ...prep, phase: 'shop' as const, cash: 4, consumables: ['Cards of Chess: Sacrifice Trio'] as Consumable[] };
    const used = useConsumable(shop, 0, ['white:p:a2', 'white:p:b2', 'white:p:c2'], true);
    expect(used.consumables).toEqual(shop.consumables);
    expect(used.cash).toBe(shop.cash);
    expect(used.army).toBe(shop.army);
  });

  it('uses hierarchical type, conditional rarity, then uniform eligible-item sampling', () => {
    const categories = [SHOP_OFFERS.find((offer) => offer.kind === 'category')!];
    categories.push({ ...categories[0], id: 'second-category-offer' });
    const common = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offerRarity(offer) === 'common')!;
    const uncommon = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offerRarity(offer) === 'uncommon')!;
    const rare = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offerRarity(offer) === 'rare')!;
    const consumable = common;
    const pool = [...categories, consumable];
    expect(selectHierarchicalOffer(pool, [0.39, 0.2, 0.1])?.kind).toBe('category');
    expect(selectHierarchicalOffer(pool, [0.39, 0.2, 0.9])?.kind).toBe('category');
    expect(selectHierarchicalOffer(pool, [0.7, 0.2, 0.9])?.kind).toBe('consumable');
    const expandedCategoryPool = [...categories, { ...categories[0], id: 'extra-common-category' }, common, uncommon, rare];
    expect(selectHierarchicalOffer(expandedCategoryPool, [0.39, 0.2, 0.2])?.kind).toBe('category');
    expect(selectHierarchicalOffer([common, uncommon, rare], [0.2, 0.1, 0.5])?.id).toBe(common.id);
    expect(selectHierarchicalOffer([common, uncommon, rare], [0.2, 0.6, 0.5])?.id).toBe(uncommon.id);
    expect(selectHierarchicalOffer([common, uncommon, rare], [0.2, 0.9, 0.5])?.id).toBe(rare.id);
    expect(selectHierarchicalOffer([categories[0], categories[1]], [0, 0, 0.1])?.id).toBe(categories[0].id);
    expect(selectHierarchicalOffer([categories[0], categories[1]], [0, 0, 0.9])?.id).toBe(categories[1].id);
    expect(selectHierarchicalOffer([categories[0], categories[1], { ...categories[0], id: 'extra-common' }], [0, 0, 0.5])?.id).toBe(categories[1].id);
    expect(selectHierarchicalOffer([consumable], [0.99, 0.99, 0.99])?.id).toBe(consumable.id);
  });

  it('guards player/engine phase, stable event IDs and explicit engine failure recovery', () => {
    const start = createAnteRun();
    const pending = recordPlayerMove(start, null, 'live', 'player:1');
    expect(pending).toMatchObject({ turn: 'engine', movesLeft: 49 });
    expect(recordPlayerMove(pending, check(), 'live', 'player:1')).toBe(pending);
    expect(recordPlayerMove(pending, check(), 'live', 'player:2')).toBe(pending);
    const exhausted = { ...start, movesLeft: 0 };
    expect(recordPlayerMove(exhausted, check(), 'live', 'player:exhausted')).toBe(exhausted);
    const failed = setEngineTurnFailed(pending);
    expect(failed.turn).toBe('engine-error');
    expect(recordEngineOutcome(failed, 'live', 'engine:late')).toBe(failed);
    const resumed = resumeFailedEngineTurn(failed);
    const replied = recordEngineOutcome(resumed, 'live', 'engine:1');
    expect(replied).toMatchObject({ turn: 'player', movesLeft: 49 });
    expect(recordEngineOutcome(replied, 'live', 'engine:1')).toBe(replied);
    expect(recordEngineOutcome(replied, 'live', 'engine:2')).toBe(replied);
  });

  it('holds and uses cards, including seeded pack choose or skip, without reopening the pack', () => {
    const baseShop = shopAfterSmall();
    const shop = { ...baseShop, offers: [
      { id: 'test:rook-card', name: 'Rook Tempering', price: 5, description: 'Test card.', kind: 'piece-bonus' as const, piece: 'rook' as const, bonus: 2 },
      ...baseShop.offers.filter((offer) => offer.kind !== 'piece-bonus' || offer.piece !== 'rook').slice(0, 2),
    ] };
    expect(purchaseShopOffer(shop, 'unknown')).toBe(shop);
    const rookOffer = shop.offers.find((offer) => offer.kind === 'piece-bonus' && offer.piece === 'rook')!;
    const bought = purchaseShopOffer(shop, rookOffer.id);
    expect(bought).toMatchObject({ cash: shop.cash - 5, masterCards: [{ id: 'rook-tempering:0', cardId: 'rook-tempering' }] });
    expect(purchaseShopOffer(bought, rookOffer.id)).toBe(bought);
    const noFunds = { ...shop, cash: 0 };
    expect(purchaseShopOffer(noFunds, rookOffer.id)).toBe(noFunds);
    const packed = buyPack(shop, shop.packOfferId);
    expect(packed.phase).toBe('pack');
    expect(packed.cash).toBe(shop.cash - packed.packSlots[0].price);
    expect(packed.packOffers).toHaveLength(({ normal: 3, jumbo: 5, mega: 5 } as const)[packed.packSlots[0].sizeId as 'normal' | 'jumbo' | 'mega']);
    const chooseCount = ({ normal: 1, jumbo: 1, mega: 2 } as const)[packed.packSlots[0].sizeId as 'normal' | 'jumbo' | 'mega'];
    const chosenCards = packed.packOffers.slice(0, chooseCount);
    const chosen = choosePackConsumables(packed, packed.packOfferId, chosenCards);
    expect(chosen).toMatchObject({ phase: 'shop', consumables: chosenCards, packOfferSold: true });
    expect(useConsumable(chosen, 0).consumables).toEqual([]);
    expect(choosePackConsumables(packed, packed.packOfferId, [])).toMatchObject({ phase: 'shop', consumables: [], packOfferSold: true });
    const full = { ...shop, consumables: ['Chaturanga: Direct Study', 'Chaturanga: Capture Study'] as Consumable[] };
    expect(buyPack(full, full.packOfferId).phase).toBe('shop');
  });

  it('progresses only after shop, with fresh match and persistent upgrades', () => {
    const afterSmall = leaveShop(shopAfterSmall());
    expect(afterSmall).toMatchObject({ phase: 'prep', turn: 'done', ante: 1, encounterIndex: 1, match: MATCHES[1], goal: 105, score: 0, movesLeft: 50 });
    const big = beginEncounter(afterSmall);
    expect(big.phase).toBe('playing');
    expect(getAnteEngineConfig(2)).toMatchObject({ tierName: 'Rising Rival', mode: 'native-elo', targetElo: 1500 });
    const afterBigShop = continueCashOut(engineReply({ ...big, turn: 'engine', score: big.goal }));
    const afterBig = beginEncounter(leaveShop(afterBigShop));
    expect(afterBig).toMatchObject({ phase: 'playing', encounterIndex: 2, match: MATCHES[2], cash: afterBigShop.cash });
    expect(getAnteEngineConfig(3)).toMatchObject({ tierName: 'Boss Board', mode: 'native-elo', targetElo: 1900 });
    const bossCashOut = engineReply({ ...afterBig, turn: 'engine', score: afterBig.goal });
    expect(bossCashOut.phase).toBe('cashout');
    expect(leaveShop(bossCashOut)).toBe(bossCashOut);
    let state = continueCashOut(bossCashOut);
    state = leaveShop(state);
    expect(state).toMatchObject({ phase: 'prep', ante: 2, encounterIndex: 3, goal: expect.any(Number) });
    for (let index = 3; index < 24; index++) {
      if (state.phase === 'prep') state = beginEncounter(state);
      const definition = encounterAt(index);
      state = engineReply({ ...state, turn: 'engine', score: definition.goal, goal: definition.goal });
      expect(state.phase).toBe('cashout');
      state = leaveShop(continueCashOut(state));
      expect(state.phase).toBe(index === 23 ? 'won' : 'prep');
    }
    expect(state.ante).toBe(8);
  });

  it('preserves mate/draw precedence and checks quota after an engine reply', () => {
    const run = createAnteRun();
    expect(engineReply({ ...run, score: run.goal }, 'checkmate').phase).toBe('lost');
    expect(engineReply({ ...run, score: run.goal }, 'draw').phase).toBe('cashout');
    expect(engineReply({ ...run, turn: 'engine', movesLeft: 0, score: run.goal - 1 }).phase).toBe('lost');
    expect(engineReply({ ...run, turn: 'engine', movesLeft: 0, score: run.goal }).phase).toBe('cashout');
    const quotaMove = recordPlayerMove({ ...run, score: run.goal - 9, movesLeft: 1 }, check(), 'live', 'player:quota');
    expect(quotaMove).toMatchObject({ phase: 'playing', turn: 'engine', score: run.goal + 2, movesLeft: 0 });
    expect(engineReply(quotaMove).phase).toBe('cashout');
    expect(engineReply(quotaMove, 'checkmate').phase).toBe('lost');
    expect(engineReply(quotaMove, 'draw').phase).toBe('cashout');
    expect(recordPlayerMove(run, null, 'checkmate', 'player:mate').phase).toBe('lost');
    expect(recordPlayerMove(run, null, 'draw', 'player:draw').phase).toBe('cashout');
  });
});
