import { describe, expect, it } from 'vitest';
import {
  BASE_PAYOUTS, CASHOUT_VOUCHER_OFFER, CONSUMABLE_HAND_CAPACITY, eligiblePackConsumables, MATCHES, MOVES_PER_ANTE, PACK_FAMILY_DEFINITIONS, PACK_OFFER, REROLL_START_COST, SHOP_OFFERS, SHOP_TYPE_WEIGHTS, VOUCHER_OFFER, selectHierarchicalOffer,
  beginEncounter, benchRunPiece, buyPack, buyVoucher, buyVoucherOffer, choosePackConsumable, choosePackConsumables, chooseMasterPackCards, choosePiecePackPieces, continueCashOut, createAnteRun, leaveShop, offerRarity, purchaseShopOffer, shopOfferBlockReason, packOfferBlockReason, reorderMasterCard, sellMasterCard, skipBlind,
  recordEngineOutcome, recordPlayerMove, rerollShop, shopRerollCost, scorePlayerCheck, setEngineTurnFailed, resumeFailedEngineTurn, useConsumable, consumableUseReason, repositionRunPiece,
  type AnteRun, type Consumable,
} from '../src/roguelike/anteRun';
import { getAnteEngineConfig } from '../src/engine/anteStrength';
import { encounterAt } from '../src/roguelike/progression';
import { rosterCount } from '../src/roguelike/army';
import { getAnteVoucherOffer } from '../src/roguelike/anteRun';
import { seededValue } from '../src/roguelike/seeded';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const check = (levels: Readonly<Record<string, number>> = {}, rookBonus = 0, knightBonus = 0) => scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, levels, rookBonus, knightBonus)!;
const engineReply = (state: ReturnType<typeof createAnteRun>, outcome: 'live'|'checkmate'|'draw' = 'live', id = `engine:${state.encounterIndex}:${state.processedEventIds.length}`) => recordEngineOutcome({ ...state, turn: 'engine', clock: state.clock ? { ...state.clock, activeSide: 'black', activeSince: Date.now() } : null }, outcome, id);
const clearedSmall = (startingCash = 0, movesLeft = 40) => engineReply({ ...createAnteRun(), cash: startingCash, movesLeft, score: encounterAt(0).goal });
const shopAfterSmall = (startingCash = 0, movesLeft = 40) => continueCashOut(clearedSmall(startingCash, movesLeft));

describe('Small → Big → Boss run and shop transactions', () => {
  it('uses the configured consumable hand capacity in shop purchase checks', () => {
    expect(CONSUMABLE_HAND_CAPACITY).toBe(2);
    const offer = SHOP_OFFERS.find((candidate) => candidate.id === 'chaturanga-princess')!;
    const shop = { ...createAnteRun('shared-consumable-capacity'), phase: 'shop' as const, offers: [offer], cash: 20 };
    const fullHand = {
      ...shop,
      consumables: Array.from({ length: CONSUMABLE_HAND_CAPACITY }, (_, index) => `Cards of Chess: Gold` as Consumable),
      heldConsumableIds: Array.from({ length: CONSUMABLE_HAND_CAPACITY }, (_, index) => `held:${index}`),
    };
    expect(shopOfferBlockReason(fullHand, offer.id)).toContain(`capacity is full (${CONSUMABLE_HAND_CAPACITY}/${CONSUMABLE_HAND_CAPACITY})`);
    const rejected = purchaseShopOffer(fullHand, offer.id);
    expect(rejected.consumables).toEqual(fullHand.consumables);
    expect(rejected.cash).toBe(fullHand.cash);
    expect(rejected.purchasedThisShop).toEqual(fullHand.purchasedThisShop);
  });

  it('keeps Tal committed rolls stable across transport IDs, increments the selected category, and does not impose an unapproved level cap', () => {
    const talId = 'tal:owned';
    const category = check().category;
    const seed = Array.from({ length: 5000 }, (_, index) => `tal-stable-${index}`).find((candidate) => seededValue(`${candidate}:0:1:${talId}`, 'effects', 0) < 0.25)!;
    const start = { ...createAnteRun(seed), masterCards: [{ id: talId, cardId: 'mikhail-tal' as const }], levels: { [category]: 100 } };
    const firstTransport = recordPlayerMove(start, check(), 'live', 'transport:attempt-one');
    const retriedTransport = recordPlayerMove(start, check(), 'live', 'transport:attempt-two');
    expect(firstTransport.levels[category]).toBe(101);
    expect(retriedTransport.levels[category]).toBe(firstTransport.levels[category]);
    expect(MASTER_CARD_REGISTRY['mikhail-tal'].copyEligible).toBe(false);
  });

  it('uses the approved $1 per $5 held interest, capped at $5, without adding held cash twice', () => {
    const expected = new Map([[4, 0], [5, 1], [24, 4], [25, 5]]);
    for (const [cash, interest] of expected) {
      const cleared = clearedSmall(cash, 0);
      expect(cleared.cashOutBreakdown?.interest).toBe(interest);
      expect(cleared.cashOutBreakdown?.prePayoutBankroll).toBe(cash);
      expect(cleared.cashOutBreakdown?.total).toBe(cleared.cashOutBreakdown!.base + cleared.cashOutBreakdown!.unusedMoves + interest);
      expect(continueCashOut(cleared).cash).toBe(cash + cleared.cashOutBreakdown!.total);
    }
  });

  it('keeps new ordinary shop batches distinct and excludes currently held cards and consumables', () => {
    const heldMasterCards = Object.keys(MASTER_CARD_REGISTRY).filter((id) => MASTER_CARD_REGISTRY[id as keyof typeof MASTER_CARD_REGISTRY].packEligible).slice(0, 5).map((cardId, index) => ({ id: `shop-held-master:${index}`, cardId: cardId as keyof typeof MASTER_CARD_REGISTRY }));
    const heldConsumables: Consumable[] = ['Chaturanga: Time', 'Cards of Chess: Gold'];
    const seed = 'ordinary-shop-held-exclusion';
    const started = { ...createAnteRun(seed), masterCards: heldMasterCards, consumables: heldConsumables, heldConsumableIds: ['held:time', 'held:gold'] };
    const shop = continueCashOut(engineReply({ ...started, score: started.goal }));
    const offerIdentity = (offer: typeof shop.offers[number]) => offer.kind === 'master-card' || offer.kind === 'piece-bonus' ? `master:${offer.cardId}` : offer.kind === 'consumable' ? `consumable:${offer.consumable}` : `${offer.kind}:${offer.id}`;
    expect(new Set(shop.offers.map(offerIdentity)).size).toBe(shop.offers.length);
    for (const offer of shop.offers) {
      if (offer.kind === 'master-card' || offer.kind === 'piece-bonus') expect(heldMasterCards.some((held) => held.cardId === offer.cardId)).toBe(false);
      if (offer.kind === 'consumable') expect(heldConsumables).not.toContain(offer.consumable);
    }
    const rerolled = rerollShop(shop);
    expect(new Set(rerolled.offers.map(offerIdentity)).size).toBe(rerolled.offers.length);
    for (const offer of rerolled.offers) {
      if (offer.kind === 'master-card' || offer.kind === 'piece-bonus') expect(heldMasterCards.some((held) => held.cardId === offer.cardId)).toBe(false);
      if (offer.kind === 'consumable') expect(heldConsumables).not.toContain(offer.consumable);
    }
  });

  it('records capture cash once as already held, keeps it on draw, and carries its exact value in the receipt', () => {
    const started = { ...createAnteRun('capture-cash-ledger'), phase: 'playing' as const, turn: 'player' as const, cash: 2 };
    const captured = recordPlayerMove(started, null, 'draw', 'capture-cash:one', null, 3);
    expect(captured.cash).toBe(5);
    expect(captured.captureCashEarned).toBe(3);
    expect(captured.cashOutBreakdown?.captureCashEarned).toBe(3);
    expect(captured.cashOutBreakdown?.total).toBe(captured.cashOutBreakdown!.base + captured.cashOutBreakdown!.unusedMoves + captured.cashOutBreakdown!.interest);
    expect(recordPlayerMove(captured, null, 'draw', 'capture-cash:one', null, 3)).toBe(captured);
  });

  it('pays Purse only in a real cleared-match cash-out line', () => {
    const card = { id: 'pawn-broker:owned', cardId: 'pawn-broker' as never };
    const skipSeed = Array.from({ length: 1000 }, (_, index) => `pawn-broker-win-${index}`).find((seed) => {
      const tag = createAnteRun(seed, 'prep').skipTagOffers[0].tagId;
      return !['fast-track', 'treasury', 'masterclass', 'reinforcements', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge'].includes(tag);
    })!;
    const holding = { ...createAnteRun(skipSeed), masterCards: [card], cash: 4 };
    const won = engineReply({ ...holding, score: holding.goal });
    expect(won).toMatchObject({ phase: 'cashout', cash: 4, cashOutBreakdown: { pawnBrokerBonus: 2, total: 11 } });
    const collected = continueCashOut(won);
    expect(collected.cash).toBe(15);
    expect(continueCashOut(collected)).toBe(collected);

    const draw = recordPlayerMove({ ...holding, turn: 'player' }, null, 'draw', 'pawn-broker:draw');
    expect(draw).toMatchObject({ phase: 'cashout', cash: 4, cashOutBreakdown: { pawnBrokerBonus: 0 } });
    const loss = recordPlayerMove({ ...holding, turn: 'player' }, null, 'checkmate', 'pawn-broker:loss');
    expect(loss).toMatchObject({ phase: 'lost', cash: 4, cashOutBreakdown: null });
    expect(skipBlind({ ...holding, phase: 'prep' })).toMatchObject({ phase: 'prep', cash: 4, cashOutBreakdown: null });
  });

  it('credits Check Tax only for a committed scored check and keeps its separate ledger through draws and reloads', () => {
    const card = { id: 'check-tax:owned', cardId: 'check-tax' as never };
    const start = { ...createAnteRun('check-tax-ledger'), masterCards: [card], cash: 3 };
    const scored = recordPlayerMove(start, check(), 'live', 'check-tax:scored');
    expect(scored).toMatchObject({ cash: 4, checkTaxEarned: 1 });
    expect(recordPlayerMove({ ...scored, turn: 'player' }, check(), 'live', 'check-tax:scored')).toMatchObject({ cash: 4, checkTaxEarned: 1 });
    expect(recordPlayerMove({ ...scored, turn: 'player', processedEventIds: [] }, check(), 'live', 'check-tax:scored')).toMatchObject({ cash: 4, checkTaxEarned: 1 });
    const suppressed = recordPlayerMove({ ...scored, turn: 'player' }, null, 'live', 'check-tax:suppressed', null, 0, true);
    expect(suppressed).toMatchObject({ cash: 4, checkTaxEarned: 1 });
    const drawn = recordPlayerMove({ ...suppressed, turn: 'player' }, null, 'draw', 'check-tax:draw');
    expect(drawn).toMatchObject({ cash: 4, checkTaxEarned: 1, cashOutBreakdown: { total: 0 } });
  });

  it('caps Capture Rebate at five paid Black Pawn captures per encounter and resets the cap next encounter', () => {
    const card = { id: 'capture-rebate:owned', cardId: 'capture-rebate' as never };
    const engineCapture = recordEngineOutcome({ ...createAnteRun('capture-rebate-engine'), masterCards: [card], turn: 'engine' }, 'live', 'capture-rebate:black-capture');
    expect(engineCapture).toMatchObject({ cash: 0, captureRebateEarned: 0 });
    let state: AnteRun = { ...createAnteRun('capture-rebate-cap'), masterCards: [card] };
    const first = recordPlayerMove({ ...state, turn: 'player' }, null, 'live', 'capture-rebate:exact-once', null, 0, false, true);
    expect(recordPlayerMove({ ...first, turn: 'player' }, null, 'live', 'capture-rebate:exact-once', null, 0, false, true)).toMatchObject({ cash: 1, captureRebateEarned: 1 });
    expect(recordPlayerMove({ ...first, turn: 'player', processedEventIds: [] }, null, 'live', 'capture-rebate:exact-once', null, 0, false, true)).toMatchObject({ cash: 1, captureRebateEarned: 1 });
    state = first;
    for (let index = 1; index <= 6; index++) state = recordPlayerMove({ ...state, turn: 'player' }, null, 'live', `capture-rebate:${index}`, null, 0, false, true);
    expect(state).toMatchObject({ cash: 5, captureRebateEarned: 5 });
    const nextEncounter = leaveShop({ ...shopAfterSmall(5), masterCards: [card], captureRebateEarned: 5, lastCheckingWhiteMoveNumber: 2, whiteCheckHistoryComplete: true });
    expect(nextEncounter).toMatchObject({ captureRebateEarned: 0, lastCheckingWhiteMoveNumber: null, whiteCheckHistoryComplete: true });
  });

  it('discounts only a successful first paid shop reroll with Bargain Hunter', () => {
    const card = { id: 'bargain-hunter:owned', cardId: 'bargain-hunter' as never };
    const noCard = { ...shopAfterSmall(10), cash: 10, offers: [], masterCards: [] };
    expect(rerollShop(noCard).cash).toBe(5);
    const holding = { ...shopAfterSmall(3), cash: 3, offers: [], masterCards: [card] };
    expect(rerollShop(holding)).toBe(holding); // Rejection does not consume the first-reroll reduction.
    const paid = rerollShop({ ...holding, cash: 10 });
    expect(paid).toMatchObject({ cash: 6, rerolls: 1 });
    expect(paid.message).toContain('next reroll costs $6');
    expect(shopRerollCost(paid)).toBe(6);
    expect(rerollShop(paid).cash).toBe(0); // Second reroll uses the ordinary $6 price.
  });

  it('never makes a Bargain Hunter reroll free and computes the next price from the updated shop state', () => {
    const card = { id: 'bargain-hunter:owned', cardId: 'bargain-hunter' as never };
    const lowBase = { ...shopAfterSmall(1), cash: 2, rerolls: -5, masterCards: [card] };
    expect(shopRerollCost(lowBase)).toBe(1);
    const paid = rerollShop(lowBase);
    expect(paid.cash).toBe(1);
    expect(paid.message).toContain('next reroll costs $1');
    expect(shopRerollCost(paid)).toBe(1);
  });

  it('grows Shopkeeper’s Favor from paid reroll cash only and persists exact remainder', () => {
    const card = { id: 'shopkeepers-favor:owned', cardId: 'shopkeepers-favor' as const };
    const shop = { ...shopAfterSmall(20), cash: 20, offers: [], masterCards: [card] };
    const first = rerollShop(shop); // $5
    expect(first.masterCards[0].progress).toEqual({ kind: 'shopkeepers-favor', rerollCashSpent: 5 });
    const second = rerollShop({ ...first, cash: 20 }); // $6
    expect(second.masterCards[0].progress).toEqual({ kind: 'shopkeepers-favor', rerollCashSpent: 11 });
    const rejected = rerollShop({ ...second, cash: 0 });
    expect(rejected.masterCards[0].progress).toEqual(second.masterCards[0].progress);
    const disabled = rerollShop({ ...second, cash: 20, boss: { ...second.boss!, disabledMasterCardId: card.id } });
    expect(disabled.masterCards[0].progress).toEqual(second.masterCards[0].progress);
  });

  it('grows Evolutionary Scholar only after a successful Chessvolution use, and Opening Book after the qualifying scored check', () => {
    const scholar = { id: 'evolutionary-scholar:owned', cardId: 'evolutionary-scholar' as const };
    const study = { ...createAnteRun('evolution-use', 'prep'), masterCards: [scholar], consumables: ['Chessvolution: Chaturanji Study' as Consumable], heldConsumableIds: ['study-1'] };
    const used = useConsumable(study, 0);
    expect(used.masterCards[0].progress).toEqual({ kind: 'evolutionary-scholar', chessvolutionUses: 1 });
    expect(useConsumable({ ...study, boss: { ...study.boss!, disabledMasterCardId: scholar.id } }, 0).masterCards[0].progress).toBeUndefined();
    expect(useConsumable({ ...study, consumables: ['Chaturanga: Direct Study' as Consumable] }, 0).masterCards[0].progress).toBeUndefined();

    const book = { id: 'opening-book:owned', cardId: 'opening-book' as const };
    const beforeMoveEight = { ...createAnteRun('opening-book-use'), masterCards: [book], movesLeft: createAnteRun('opening-book-use').moveAllowance - 7 };
    const firstCheck = recordPlayerMove(beforeMoveEight, check(), 'live', 'opening-book:first-check');
    expect(firstCheck.masterCards[0].progress).toEqual({ kind: 'opening-book', growth: 1, lastEncounterIndex: 0 });
    expect(firstCheck.lastScore?.operations.some((operation) => operation.sourceId === book.id && operation.note.includes('+1 multiplier'))).toBe(false);
    const repeated = recordPlayerMove({ ...firstCheck, turn: 'player' }, check(), 'live', 'opening-book:first-check');
    expect(repeated.masterCards[0].progress).toEqual(firstCheck.masterCards[0].progress);
    const lateCheck = recordPlayerMove({ ...beforeMoveEight, movesLeft: beforeMoveEight.moveAllowance - 8 }, check(), 'live', 'opening-book:move-nine');
    expect(lateCheck.masterCards[0].progress).toBeUndefined();
    const suppressed = recordPlayerMove(beforeMoveEight, null, 'live', 'opening-book:suppressed', null, 0, true);
    expect(suppressed.masterCards[0].progress).toBeUndefined();
    const nextEncounter = recordPlayerMove({ ...beforeMoveEight, encounterIndex: 1, masterCards: [{ ...book, progress: { kind: 'opening-book', growth: 1, lastEncounterIndex: 0 } }], movesLeft: beforeMoveEight.moveAllowance }, check(), 'live', 'opening-book:next-encounter');
    expect(nextEncounter.masterCards[0].progress).toEqual({ kind: 'opening-book', growth: 2, lastEncounterIndex: 1 });
    const disabled = recordPlayerMove({ ...beforeMoveEight, boss: { ...beforeMoveEight.boss!, disabledMasterCardId: book.id } }, check(), 'live', 'opening-book:disabled');
    expect(disabled.masterCards[0].progress).toBeUndefined();
  });

  it('grows Checkmate Collector only on a quota-clearing checkmate', () => {
    const card = { id: 'checkmate-collector:owned', cardId: 'checkmate-collector' as const };
    const score = check();
    const win = recordPlayerMove({ ...createAnteRun('collector-win'), masterCards: [card], score: encounterAt(0).goal - score.total * 2 }, score, 'checkmate', 'collector:win');
    expect(win.phase).toBe('cashout');
    expect(win.masterCards[0].progress).toEqual({ kind: 'checkmate-collector', winningMates: 1 });
    const loss = recordPlayerMove({ ...createAnteRun('collector-loss'), masterCards: [card] }, score, 'checkmate', 'collector:loss');
    expect(loss.phase).toBe('lost');
    expect(loss.masterCards[0].progress).toBeUndefined();
    const draw = recordPlayerMove({ ...createAnteRun('collector-draw'), masterCards: [card] }, score, 'draw', 'collector:draw');
    expect(draw.masterCards[0].progress).toBeUndefined();
  });

  it('keeps a legacy Ticket pending flag across draw without applying its unsupported effect', () => {
    const started = { ...createAnteRun('draw-ticket-flag'), phase: 'playing' as const, turn: 'player' as const,
      cashoutVoucherRedeemed: true, cashoutVoucherPending: true, cash: 7 };
    const drawn = recordPlayerMove(started, null, 'draw', 'draw-ticket-flag:once', null, 2);
    expect(drawn).toMatchObject({ cash: 9, cashoutVoucherRedeemed: true, cashoutVoucherPending: true, cashOut: 0 });
    expect(drawn.cashOutBreakdown?.cashoutVoucherBonus).toBe(0);
  });

  it('reports shop offer blockers with the real transaction boundary and makes no purchase mutation', () => {
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable' && item.consumable === 'Chaturanga: The Princess')!;
    const shop = { ...shopAfterSmall(), cash: 0, offers: [offer] };
    expect(shopOfferBlockReason(shop, offer.id)).toContain('Need $4');
    const failed = purchaseShopOffer(shop, offer.id);
    expect(failed).toMatchObject({ cash: shop.cash, consumables: shop.consumables, heldConsumableIds: shop.heldConsumableIds,
      offers: shop.offers, randomCounters: shop.randomCounters });
    expect(failed.message).toContain('Need $4');
    const blocked = { ...shop, phase: 'prep' as const };
    expect(shopOfferBlockReason(blocked, offer.id)).toContain('Shop is not open');
    expect(shopOfferBlockReason(shop, 'stale-offer')).toContain('no longer available');
  });

  it('blocks a legacy True-card offer when the Master Card hand is full without charging or consuming the slot', () => {
    const offer = SHOP_OFFERS.find((item) => item.kind === 'piece-bonus' && item.piece === 'rook')!;
    const base = shopAfterSmall(20);
    const full = { ...base, offers: [offer], masterCards: [
      { id: 'legacy:knight:1', cardId: 'knight-drill' as const },
      { id: 'legacy:file:2', cardId: 'file-scholar' as const },
      { id: 'legacy:capture:3', cardId: 'capture-focus' as const },
      { id: 'legacy:knight:4', cardId: 'knight-drill' as const },
      { id: 'legacy:file:5', cardId: 'file-scholar' as const },
    ] };
    expect(shopOfferBlockReason(full, offer.id)).toContain('Master Card inventory is full (5/5)');
    const rejected = purchaseShopOffer(full, offer.id);
    expect(rejected).toMatchObject({ cash: full.cash, masterCards: full.masterCards, offers: full.offers,
      randomCounters: full.randomCounters, purchasedThisShop: full.purchasedThisShop });
    expect(rejected.message).toContain('Master Card inventory is full (5/5)');
  });

  it('lets a full consumable hand open eligible packs, then enforces capacity at the choice transaction', () => {
    const base = shopAfterSmall(30);
    const cases = [
      { family: 'chessvolution' as const, held: ['Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanga Study'] as const },
      { family: 'chaturanga' as const, held: ['Chaturanga: The Princess', 'Chaturanga: The Copier'] as const },
      { family: 'cards-of-chess' as const, held: ['Cards of Chess: Cassia the God of Chess', 'Cards of Chess: Gold'] as const },
    ];
    for (const { family, held } of cases) {
      const slot = { id: `test:normal-pack:${family}`, family, sizeId: 'normal' as const, price: 4,
        status: 'sealed' as const, offers: [], choice: null, choices: [] };
      const full = { ...base, cash: 30, consumables: [...held] as Consumable[], heldConsumableIds: [`held:${family}:one`, `held:${family}:two`], packSlots: [slot] };
      expect(packOfferBlockReason(full, slot.id)).toBeNull();
      const opened = buyPack(full, slot.id);
      expect(opened).toMatchObject({ phase: 'pack', cash: 26, packSlots: [{ status: 'open', offers: expect.any(Array) }] });
      expect(opened.packSlots[0].offers).toHaveLength(3);
      expect(opened.consumables).toEqual(full.consumables);
      expect(choosePackConsumables(opened, slot.id, [opened.packSlots[0].offers[0]])).toBe(opened);
      const skipped = choosePackConsumables(opened, slot.id, []);
      expect(skipped).toMatchObject({ phase: 'shop', cash: 26, consumables: full.consumables,
        heldConsumableIds: full.heldConsumableIds, packSlots: [{ status: 'sold', choices: [] }] });
    }
    const blocked = { ...base, consumables: ['Chessvolution: Chaturanji Study', 'Chessvolution: Shogi Study'] as Consumable[],
      heldConsumableIds: ['held:one', 'held:two'], packSlots: [{ id: 'test:blocked-pack', family: 'strategy' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] }] };
    expect(packOfferBlockReason(blocked, 'test:blocked-pack')).toContain('provenance');
    const poor = { ...base, cash: 2, consumables: ['Chessvolution: Chaturanji Study', 'Chessvolution: Shogi Study'] as Consumable[], heldConsumableIds: ['held:one', 'held:two'], packSlots: [{ id: 'test:poor-pack', family: 'chessvolution' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] }] };
    expect(packOfferBlockReason(poor, 'test:poor-pack')).toContain('Need $4');
  });
  it('reorders owned Master Cards by instance ID and leaves scoring order unchanged on rejected moves', () => {
    const run = { ...createAnteRun('master-order', 'playing'), masterCards: [
      { id: 'master:rook', cardId: 'rook-tempering' as const },
      { id: 'master:capture', cardId: 'capture-focus' as const },
      { id: 'master:file', cardId: 'file-scholar' as const },
    ] };
    const moved = reorderMasterCard(run, 'master:capture', -1);
    expect(moved.masterCards.map((card) => card.id)).toEqual(['master:capture', 'master:rook', 'master:file']);
    expect(run.masterCards.map((card) => card.id)).toEqual(['master:rook', 'master:capture', 'master:file']);
    expect(reorderMasterCard(moved, 'missing', 1)).toBe(moved);
    expect(reorderMasterCard(moved, 'master:capture', -1)).toBe(moved);
  });

  it('uses two ordinary offers, source default reroll price, and the declared type weights', () => {
    const shop = shopAfterSmall(20);
    expect(shop.offers).toHaveLength(2);
    expect(new Set(shop.offers.map((offer) => offer.id)).size).toBe(2);
    expect(new Set(SHOP_OFFERS.map((offer) => offer.id)).size).toBe(SHOP_OFFERS.length);
    expect(REROLL_START_COST).toBe(5);
    expect(SHOP_TYPE_WEIGHTS).toEqual({ piece: 4, 'master-card': 20, chessvolution: 4, chaturanga: 4 });
    expect(SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')).toMatchObject({ name: 'Master Card · The True Rook', price: 4, bonus: 20 });
    expect(SHOP_OFFERS.find((offer) => offer.id === 'knight-drill')).toMatchObject({ name: 'Master Card · The True Knight', price: 4, bonus: 30 });
    expect(SHOP_OFFERS.some((offer) => offer.name === 'Chessvolution · Chaturanga')).toBe(true);
    expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === 'Cards of Chess: Apocalypse')).toBe(false);
    expect(shopAfterSmall(20).offers).toHaveLength(2);
  });

  it('offers the source-mapped Purple and Blue Head cards and applies them only to valid empty Head slots', () => {
    expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: The Princess')).toBe(true);
    expect(eligiblePackConsumables('cards-of-chess')).toContain('Cards of Chess: Apocalypse');
    expect(eligiblePackConsumables('cards-of-chess')).toContain('Cards of Chess: Sacrifice!');
    expect(eligiblePackConsumables('cards-of-chess')).toContain('Cards of Chess: Talent');
    expect(eligiblePackConsumables('cards-of-chess')).toContain('Cards of Chess: Deja Vu');
    const base = { ...createAnteRun('source-card'), phase: 'shop' as const, consumables: ['Cards of Chess: Sacrifice!'] as Consumable[] };
    const purple = useConsumable(base, 0, 'white:n:b1');
    expect(purple.army.pieces['white:n:b1'].headId).toBe('purple');
    expect(purple.consumables).toEqual([]);
    const blue = useConsumable({ ...base, consumables: ['Cards of Chess: Talent'] }, 0, 'white:n:b1');
    expect(blue.army.pieces['white:n:b1'].headId).toBe('blue');
    const occupied = useConsumable({ ...base, army: { ...base.army, pieces: { ...base.army.pieces, 'white:n:b1': { ...base.army.pieces['white:n:b1'], headId: 'gold' } } } }, 0, 'white:n:b1');
    expect(occupied.army.pieces['white:n:b1'].headId).toBe('gold');
    expect(occupied.consumables).toEqual(['Cards of Chess: Sacrifice!']);
    const king = useConsumable(base, 0, 'white:k:e1');
    expect(king.consumables).toEqual(['Cards of Chess: Sacrifice!']);
    const deja = { ...base, consumables: ['Cards of Chess: Deja Vu'] as Consumable[] };
    const red = useConsumable(deja, 0, 'white:n:b1');
    expect(red.army.pieces['white:n:b1'].headId).toBe('red');
    expect(red.consumables).toEqual([]);
  });

  it('Greed destroys exactly three seeded active non-kings and pays the approved $25 once', () => {
    const base = { ...createAnteRun('owner-greed', 'prep'), phase: 'shop' as const, cash: 4, consumables: ['Cards of Chess: Greed'] as Consumable[], masterCards: [{ id: 'crown:owned', cardId: 'shattered-crown' as never }] };
    const greed = useConsumable(base, 0, undefined, false, 'greed:ante1:use1');
    const destroyed = greed.army.destroyedIds.filter((id) => base.army.pieces[id]?.status !== 'destroyed');
    expect(destroyed).toHaveLength(3);
    expect(destroyed.every((id) => base.army.pieces[id].type !== 'k')).toBe(true);
    expect(greed.cash).toBe(29);
    expect(greed.consumables).toEqual([]);
    expect(greed.randomCounters.effects).toBe(3);
    expect(greed.masterCards[0].progress).toMatchObject({ kind: 'shattered-crown', destroyedWhitePieceIds: destroyed });
    expect(useConsumable(greed, 0, undefined, false, 'greed:ante1:use1')).toBe(greed);
    const tooFew = { ...base, army: { ...base.army, lineup: { a1: 'white:k:e1' }, pieces: { 'white:k:e1': base.army.pieces['white:k:e1'] } } };
    expect(useConsumable(tooFew, 0, undefined, false, 'greed:too-few')).toBe(tooFew);
  });

  it('allows safe consumables on a stable White turn without spending a move and blocks engine-turn or roster effects', () => {
    const playing = { ...createAnteRun('safe-hand'), phase: 'playing' as const, turn: 'player' as const, consumables: ['Chessvolution: Chaturanji Study' as const], movesLeft: 50 };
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
    expect([bishopDirect.total, bishopCapture.total, overlap.total]).toEqual([8, 46, 152]);
    expect([encounterAt(0).goal, encounterAt(1).goal, encounterAt(2).goal]).toEqual([100, 150, 200]);
  });

  it('itemizes cash-out from the pre-payout bankroll and awards it exactly once', () => {
    const cleared = clearedSmall(20, 30);
    expect(cleared).toMatchObject({ phase: 'cashout', cash: 20, cashOut: 12, cashOutBreakdown: { base: BASE_PAYOUTS[0], unusedMoves: 3, interest: 4, prePayoutBankroll: 20, total: 12 } });
    expect(continueCashOut(cleared)).toMatchObject({ phase: 'shop', cash: 32 });
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected)).toBe(collected);
    expect(engineReply({ ...createAnteRun(), score: 20 }, 'checkmate')).toMatchObject({ phase: 'lost', cashOut: 0, cash: 0 });
    expect(createAnteRun()).toMatchObject({ phase: 'playing', turn: 'player', cash: 0, cashOut: 0, movesLeft: MOVES_PER_ANTE });
  });

  it('does not assign, reroll, or purchase unresolved voucher identities', () => {
    const start = createAnteRun('no-voucher-draw');
    expect(start.anteVoucherOfferId).toBe('');
    expect(start.randomCounters.voucher).toBeUndefined();
    expect(getAnteVoucherOffer(start)).toBeNull();
    const shop = continueCashOut(engineReply({ ...start, cash: 20, score: encounterAt(0).goal }));
    const voucher = buyVoucherOffer(shop, VOUCHER_OFFER.id);
    expect(voucher).toBe(shop);
    expect(buyVoucher(voucher)).toBe(voucher);
    const packId = shop.packOfferId;
    const rerolled = rerollShop(shop);
    expect(rerolled.cash).toBe(shop.cash - REROLL_START_COST);
    expect(rerolled.offers.map((offer) => offer.id)).not.toEqual(shop.offers.map((offer) => offer.id));
    expect(rerolled.packOfferId).toBe(packId);
    expect(rerolled.packOfferSold).toBe(false);
    expect(rerolled.message).toContain('Both pack offers stayed in place');
    expect(rerollShop(rerolled).cash).toBe(rerolled.cash - 6);
    const nextMatch = beginEncounter(leaveShop(voucher));
    const cleared = engineReply({ ...nextMatch, cash: 20, score: encounterAt(1).goal, movesLeft: 40 });
    expect(cleared.cashOutBreakdown).toMatchObject({ base: 7, unusedMoves: 4, interest: 4, prePayoutBankroll: 20, total: 15 });
    expect(continueCashOut(cleared).packOfferId).not.toBe(packId);
  });

  it('generates repeatable but seed-varying offers from an isolated shop stream', () => {
    const fromSeed = (seed: string) => continueCashOut(engineReply({ ...createAnteRun(seed), score: encounterAt(0).goal }));
    const alphaA = fromSeed('alpha');
    const alphaB = fromSeed('alpha');
    const beta = fromSeed('beta');
    expect(alphaA.offers).toEqual(alphaB.offers);
    expect(alphaA.randomCounters).toEqual({ 'pack-market': 2, shop: 6, 'pack-size': 2 });
    expect(alphaA.offers.map((offer) => offer.name)).not.toEqual(beta.offers.map((offer) => offer.name));
    expect(alphaA.randomCounters?.pack).toBeUndefined();
  });

  it('marks a stable pack instance sold at payment; skip and reroll cannot reopen or refund it', () => {
    const shop = shopAfterSmall(20);
    const id = shop.packOfferId;
    const price = shop.packSlots[0].price;
    const bought = buyPack(shop, id);
    expect(bought).toMatchObject({ phase: 'pack', packOfferId: id, packOfferSold: true, cash: shop.cash - price });
    const stale = buyPack(shop, 'stale-id');
    expect(stale).toMatchObject({ cash: shop.cash, packSlots: shop.packSlots, randomCounters: shop.randomCounters });
    expect(stale.message).toContain('no longer available');
    expect(choosePackConsumable(bought, 'stale-id', null)).toBe(bought);
    const skipped = bought.packSlots[0].family === 'master-cards'
      ? chooseMasterPackCards(bought, id, [])
      : choosePackConsumable(bought, id, null);
    expect(skipped).toMatchObject({ phase: 'shop', packOfferId: id, packOfferSold: true, cash: bought.cash, consumables: [] });
    expect(buyPack(skipped, id)).toMatchObject({ cash: skipped.cash, packSlots: skipped.packSlots, randomCounters: skipped.randomCounters });
    const rerolled = rerollShop(skipped);
    expect(rerolled).toMatchObject({ packOfferId: id, packOfferSold: true, cash: skipped.cash - REROLL_START_COST });
    expect(buyPack(rerolled, id)).toMatchObject({ cash: rerolled.cash, packSlots: rerolled.packSlots, randomCounters: rerolled.randomCounters });
  });

  it('keeps two independent protected packs stable across reroll, purchase, skip and repeat attempts', () => {
    const shop = shopAfterSmall(25);
    expect(shop.packSlots).toHaveLength(2);
    expect(shop.packSlots).toHaveLength(2);
    const initial = structuredClone(shop.packSlots);
    const rerolled = rerollShop(shop);
    expect(rerolled.packSlots).toEqual(initial);
    const second = rerolled.packSlots[1];
    const opened = buyPack(rerolled, second.id);
    expect(opened.cash).toBe(rerolled.cash - second.price);
    expect(opened.packSlots[1]).toMatchObject(second.family === 'master-cards'
      ? { id: second.id, family: second.family, status: 'open', masterOffers: opened.packMasterOffers }
      : { id: second.id, family: second.family, status: 'open', offers: opened.packOffers });
    expect(opened.activePackId).toBe(second.id);
    expect(buyPack(opened, shop.packSlots[0].id)).toMatchObject({ cash: opened.cash, packSlots: opened.packSlots, randomCounters: opened.randomCounters });
    const skipped = second.family === 'master-cards'
      ? chooseMasterPackCards(opened, second.id, [])
      : choosePackConsumable(opened, second.id, null);
    expect(skipped.cash).toBe(opened.cash);
    expect(skipped.packSlots[1]).toMatchObject({ id: second.id, status: 'sold', choice: null });
    expect(buyPack(skipped, second.id)).toMatchObject({ cash: skipped.cash, packSlots: skipped.packSlots, randomCounters: skipped.randomCounters });
    expect(rerollShop(skipped).packSlots).toEqual(skipped.packSlots);
    const firstOpened = buyPack(skipped, shop.packSlots[0].id);
    expect(firstOpened.phase).toBe('pack');
    expect(firstOpened.activePackId).toBe(shop.packSlots[0].id);
  });

  it('generates only source-named typed pack families and records prototype substitutions as blocked', () => {
    const fromSeed = (seed: string) => continueCashOut(engineReply({ ...createAnteRun(seed), score: encounterAt(0).goal }));
    const allFamilies = new Set(Array.from({ length: 100 }, (_, index) => fromSeed(`family-seed-${index}`).packSlots.map((slot) => slot.family)).flat());
    expect(allFamilies).toEqual(new Set(['chessvolution', 'chaturanga', 'cards-of-chess', 'master-cards', 'piece-pack']));
    expect(fromSeed('same-family-seed').packSlots).toEqual(fromSeed('same-family-seed').packSlots);
    for (const [family, pack] of Object.entries(PACK_FAMILY_DEFINITIONS)) {
      if (family === 'master-cards' || family === 'piece-pack') { expect(pack.reveals).toEqual([]); continue; }
      expect(pack.reveals.length).toBeGreaterThan(0);
      for (const pair of pack.reveals) for (const item of pair) expect(item.startsWith(`${family === 'cards-of-chess' ? 'Cards of Chess' : family[0].toUpperCase() + family.slice(1)}:`)).toBe(true);
    }
  });

  it('does not grant or seed the unresolved Match Purse prototype', () => {
    const start = createAnteRun('no-purse-draw');
    const shop = continueCashOut(engineReply({ ...start, cash: 20, score: encounterAt(0).goal }));
    const purchased = buyVoucherOffer(shop, CASHOUT_VOUCHER_OFFER.id);
    expect(CASHOUT_VOUCHER_OFFER).toMatchObject({ price: 1 });
    expect(purchased).toBe(shop);
    expect(getAnteVoucherOffer(shop)).toBeNull();
    const insufficient = { ...shop, cash: 0 };
    expect(buyVoucherOffer(insufficient, CASHOUT_VOUCHER_OFFER.id).cash).toBe(0);
  });

  it('keeps unresolved voucher prototypes out of payout arithmetic', () => {
    const shop = continueCashOut(engineReply({ ...createAnteRun('no-purse-payout'), cash: 50, score: encounterAt(0).goal }));
    expect(buyVoucherOffer(shop, CASHOUT_VOUCHER_OFFER.id)).toBe(shop);
    expect(shop.cashOutBreakdown?.cashoutVoucherBonus).toBe(0);
  });

  it('blocks unsupported Master Card offers while preserving source True cards', () => {
    const shop = { ...shopAfterSmall(20), offers: SHOP_OFFERS };
    const offer = shop.offers.find((item) => item.kind === 'master-card' && item.cardId === 'file-scholar')!;
    const purchased = purchaseShopOffer(shop, offer.id);
    expect(purchased).toMatchObject({ cash: shop.cash, masterCards: shop.masterCards, offers: shop.offers });
    expect(purchased.message).toContain('provenance');
    expect(offerRarity(offer)).toBeNull();
  });

  it('uses the source-named Chessvolution studies only at their independently mapped targets', () => {
    const start = shopAfterSmall(20);
    const names = [
      ['Chaturanji', 'Direct Check'], ['Courier Chess', 'Double Check'], ['Shatranj', 'Discovered Check'],
      ['Xiangqi', 'Promotion Check'], ['Shogi', 'Castling Check'], ['Makruk', 'Cross Check'], ['Sittuyin', 'En Passant Check'],
    ] as const;
    for (const [title, name] of names) {
      const card = `Chessvolution: ${title} Study` as Consumable;
      const used = useConsumable({ ...start, consumables: [card] }, 0);
      expect(used.levels[name]).toBe(2);
      expect(used.consumables).toEqual([]);
    }
    const chaturanga = useConsumable({ ...start, consumables: ['Chessvolution: Chaturanga Study'] }, 0);
    expect(chaturanga.levels['Capture Bonus']).toBe(2);
  });

  it('holds targeted consumables with one atomic charge and rejects a full-slot purchase', () => {
    const base = { ...shopAfterSmall(20), offers: SHOP_OFFERS };
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable' && item.consumable === 'Chaturanga: The Princess')!;
    const purchased = purchaseShopOffer(base, offer.id);
    expect(purchased).toMatchObject({ cash: base.cash - offer.price, consumables: ['Chaturanga: The Princess'] });
    const full = { ...base, consumables: ['Chaturanga: Direct Study', 'Chaturanga: Capture Study'] as Consumable[] };
    expect(purchaseShopOffer(full, offer.id)).toMatchObject({ cash: full.cash, consumables: full.consumables, offers: full.offers });
  });

  it('retains unsupported Chaturanga modifier wrappers without applying effects', () => {
    const start = { ...shopAfterSmall(20), consumables: ['Chaturanga: Tempered Training'] as Consumable[] };
    expect(useConsumable(start, 0).consumables).toEqual(start.consumables);
    expect(useConsumable(start, 0, 'missing-piece').consumables).toEqual(start.consumables);
    const targetId = 'white:r:a1';
    const used = useConsumable(start, 0, targetId);
    expect(used.consumables).toEqual(start.consumables);
    expect(used.message).toContain('held for compatibility');
    expect(used.army).toBe(start.army);
  });

  it('retains unsupported Laminated aura wrappers without applying effects', () => {
    const start = { ...shopAfterSmall(20), consumables: ['Chaturanga: Laminated Polish'] as Consumable[] };
    expect(useConsumable(start, 0).consumables).toEqual(start.consumables);
    const used = useConsumable(start, 0, 'white:r:a1');
    expect(used.consumables).toEqual(start.consumables);
    expect(used.message).toContain('held for compatibility');
    expect(used.army).toBe(start.army);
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

  it('retains Recruitment and Strategy prototype wrappers without applying effects', () => {
    const start = shopAfterSmall(12);
    const rookCard = { ...start, consumables: ['Recruitment: Tempered Rook'] as Consumable[] };
    const recruited = useConsumable(rookCard, 0, 'a3');
    expect(rosterCount(recruited.army)).toBe(rosterCount(start.army));
    expect(recruited.consumables).toEqual(rookCard.consumables);

    const knightCard = { ...start, consumables: ['Recruitment: Reserve Knight'] as Consumable[] };
    const unavailable = useConsumable(knightCard, 0, 'white:r:a1');
    expect(unavailable.consumables).toEqual(knightCard.consumables);
    expect(unavailable.cash).toBe(knightCard.cash);
    expect(unavailable.army).toBe(knightCard.army);

    const strategy = { ...start, consumables: ['Strategy: File Scholar'] as Consumable[] };
    const mastered = useConsumable(strategy, 0);
    expect(mastered.masterCards).toEqual(start.masterCards);
    expect(mastered.consumables).toEqual(strategy.consumables);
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
    const categories = SHOP_OFFERS.filter((offer) => offer.kind === 'consumable' && offer.consumable.startsWith('Chessvolution:'));
    const common = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: The Princess')!;
    const uncommon = { ...common, id: 'uncommon', consumable: 'Chaturanga: Laminated Polish' as Consumable };
    const rare = { ...common, id: 'rare', consumable: 'Cards of Chess: Apocalypse' as Consumable };
    const consumable = common;
    const pool = [...categories, consumable];
    expect(selectHierarchicalOffer(pool, [0.8, 0.2, 0.1])?.kind).toBe('consumable');
    expect(selectHierarchicalOffer(pool, [0.8, 0.2, 0.9])?.kind).toBe('consumable');
    expect(selectHierarchicalOffer(pool, [0.95, 0.2, 0.9])?.kind).toBe('consumable');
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
    expect(pending).toMatchObject({ turn: 'engine', movesLeft: 99 });
    expect(recordPlayerMove(pending, check(), 'live', 'player:1')).toBe(pending);
    expect(recordPlayerMove(pending, check(), 'live', 'player:2')).toBe(pending);
    const exhausted = { ...start, movesLeft: 0 };
    expect(recordPlayerMove(exhausted, check(), 'live', 'player:exhausted')).toBe(exhausted);
    const failed = setEngineTurnFailed(pending);
    expect(failed.turn).toBe('engine-error');
    expect(recordEngineOutcome(failed, 'live', 'engine:late')).toBe(failed);
    const resumed = resumeFailedEngineTurn(failed);
    const replied = recordEngineOutcome(resumed, 'live', 'engine:1');
    expect(replied).toMatchObject({ turn: 'player', movesLeft: 99 });
    expect(recordEngineOutcome(replied, 'live', 'engine:1')).toBe(replied);
    expect(recordEngineOutcome(replied, 'live', 'engine:2')).toBe(replied);
  });

  it('counts only committed scored categories and ignores duplicate move events', () => {
    const start = createAnteRun('category-play-counts');
    expect(start.categoryPlayCounts).toEqual({});
    expect(start.categoryCountsComplete).toBe(true);
    const quiet = recordPlayerMove(start, null, 'live', 'count:quiet');
    expect(quiet.categoryPlayCounts).toEqual({});
    const firstCheck = recordPlayerMove(start, check(), 'live', 'count:check-1');
    expect(firstCheck.categoryPlayCounts).toEqual({ 'Direct Check': 1 });
    expect(recordPlayerMove(firstCheck, check(), 'live', 'count:check-1')).toBe(firstCheck);
    const secondStart = recordEngineOutcome({ ...firstCheck, turn: 'engine' }, 'live', 'count:black-reply');
    const secondCheck = recordPlayerMove(secondStart, check(), 'live', 'count:check-2');
    expect(secondCheck.categoryPlayCounts).toEqual({ 'Direct Check': 2 });
    expect(quiet.categoryPlayCounts).toEqual({});
  });

  it('holds and uses cards, including seeded pack choose or skip, without reopening the pack', () => {
    const baseShop = shopAfterSmall();
    const shop = { ...baseShop, offers: [
      { ...SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!, id: `${baseShop.seed}:offer:${baseShop.encounterIndex}:${baseShop.rerolls}:0:0` },
      ...baseShop.offers.filter((offer) => offer.kind !== 'piece-bonus' || offer.piece !== 'rook').slice(0, 2),
    ] };
    expect(purchaseShopOffer(shop, 'unknown')).toMatchObject({ cash: shop.cash, offers: shop.offers, randomCounters: shop.randomCounters });
    const rookOffer = shop.offers.find((offer) => offer.kind === 'piece-bonus' && offer.piece === 'rook')!;
    const bought = purchaseShopOffer(shop, rookOffer.id);
    expect(bought.cash).toBe(shop.cash - 4);
    expect(bought.masterCards).toEqual([{ id: 'rook-tempering:0', cardId: 'rook-tempering' }]);
    expect(purchaseShopOffer(bought, rookOffer.id)).toMatchObject({ cash: bought.cash, masterCards: bought.masterCards, randomCounters: bought.randomCounters });
    const noFunds = { ...shop, cash: 0 };
    expect(purchaseShopOffer(noFunds, rookOffer.id)).toMatchObject({ cash: noFunds.cash, masterCards: noFunds.masterCards, randomCounters: noFunds.randomCounters });
    const packed = buyPack(shop, shop.packOfferId);
    expect(packed.phase).toBe('pack');
    expect(packed.cash).toBe(shop.cash - packed.packSlots[0].price);
    const offerCount = ({ normal: 3, jumbo: 5, mega: 5 } as const)[packed.packSlots[0].sizeId as 'normal' | 'jumbo' | 'mega'];
    const chooseCount = ({ normal: 1, jumbo: 1, mega: 2 } as const)[packed.packSlots[0].sizeId as 'normal' | 'jumbo' | 'mega'];
    if (packed.packSlots[0].family === 'master-cards') {
      expect(packed.packMasterOffers).toHaveLength(offerCount);
      const selected = [...packed.packMasterOffers.filter((item, index, all) => all.findIndex((candidate) => candidate.cardId === item.cardId) === index)].slice(0, chooseCount);
      const chosen = chooseMasterPackCards(packed, packed.packOfferId, selected);
      expect(chosen).toMatchObject({ phase: 'shop', packOfferSold: true, masterCards: selected.map((item) => ({ cardId: item.cardId })) });
    } else if (packed.packSlots[0].family === 'piece-pack') {
      expect(packed.packPieceOffers).toHaveLength(offerCount);
      const skipped = choosePiecePackPieces(packed, packed.packOfferId, []);
      expect(skipped).toMatchObject({ phase: 'shop', packOfferSold: true, packPieceOffers: [] });
    } else {
      expect(packed.packOffers).toHaveLength(offerCount);
      const chosenCards = packed.packOffers.slice(0, chooseCount);
      const chosen = choosePackConsumables(packed, packed.packOfferId, chosenCards);
      expect(chosen).toMatchObject({ phase: 'shop', consumables: chosenCards, packOfferSold: true });
      expect(chosen.consumables).toEqual(chosenCards);
      expect(choosePackConsumables(packed, packed.packOfferId, [])).toMatchObject({ phase: 'shop', consumables: [], packOfferSold: true });
    }
    const full = { ...shop, consumables: ['Chaturanga: Direct Study', 'Chaturanga: Capture Study'] as Consumable[] };
    expect(buyPack(full, full.packOfferId).phase).toBe('pack');
  });

  it('progresses only after shop, with fresh match and persistent upgrades', () => {
    const afterSmall = leaveShop(shopAfterSmall());
    expect(afterSmall).toMatchObject({ phase: 'prep', turn: 'done', ante: 1, encounterIndex: 1, match: MATCHES[1], goal: encounterAt(1).goal, score: 0, movesLeft: 100, moveAllowance: 100 });
    const big = beginEncounter(afterSmall);
    expect(big.phase).toBe('playing');
    expect(getAnteEngineConfig(2)).toMatchObject({ tierName: 'Ante 1 · Your Enemy', mode: 'native-elo', targetElo: 550 });
    const afterBigShop = continueCashOut(engineReply({ ...big, turn: 'engine', score: big.goal }));
    const afterBig = beginEncounter(leaveShop(afterBigShop));
    expect(afterBig).toMatchObject({ phase: 'playing', encounterIndex: 2, match: MATCHES[2], cash: afterBigShop.cash });
    expect(getAnteEngineConfig(3)).toMatchObject({ tierName: 'Ante 1 · Boss', mode: 'native-elo', targetElo: 600 });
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
    const quotaMove = recordPlayerMove({ ...run, score: run.goal - 8, movesLeft: 1 }, check(), 'live', 'player:quota');
    expect(quotaMove).toMatchObject({ phase: 'playing', turn: 'engine', score: run.goal + 2, movesLeft: 0 });
    expect(engineReply(quotaMove).phase).toBe('cashout');
    expect(engineReply(quotaMove, 'checkmate').phase).toBe('lost');
    expect(engineReply(quotaMove, 'draw').phase).toBe('cashout');
    expect(recordPlayerMove(run, null, 'checkmate', 'player:mate').phase).toBe('lost');
    expect(recordPlayerMove(run, null, 'draw', 'player:draw').phase).toBe('cashout');
  });

  it('applies Dividend only to a qualifying genuine win and performs the Dagger Boss-select sacrifice once', () => {
    const card = (id: string, cardId: string) => ({ id, cardId: cardId as never });
    const base = { ...beginEncounter(createAnteRun('dividend-25', 'prep')), cash: 25, masterCards: [card('dividend:1', 'dividend')] };
    const win = recordEngineOutcome({ ...base, turn: 'engine', score: base.goal }, 'live', 'dividend:win');
    expect(win.cashOutBreakdown).toMatchObject({ prePayoutBankroll: 25, dividendBonus: 2 });
    const below = recordEngineOutcome({ ...base, cash: 24, turn: 'engine', score: base.goal, processedEventIds: [] }, 'live', 'dividend:below');
    expect(below.cashOutBreakdown?.dividendBonus).toBe(0);
    const draw = recordEngineOutcome({ ...base, turn: 'engine' }, 'draw', 'dividend:draw');
    expect(draw.cashOutBreakdown?.dividendBonus).toBe(0);

    const boss = { ...createAnteRun('dagger-boss', 'prep'), encounterIndex: 2, match: 'Boss' as const,
      masterCards: [card('dagger:1', 'dagger-of-greater-good'), card('pawn:1', 'true-pawn')] };
    const selected = beginEncounter(boss);
    expect(selected.masterCards.map((item) => item.cardId)).toEqual(['dagger-of-greater-good']);
    expect(selected.masterCards[0].progress).toMatchObject({ kind: 'dagger-of-greater-good', sacrificedCardIds: ['pawn:1'], sacrificedSellValue: 2 });
    expect(beginEncounter(selected)).toBe(selected);
    expect(selected.cash).toBe(boss.cash);
  });

  it('pays Gold Edition and Gold Head once per surviving live White piece on genuine wins only', () => {
    const started = beginEncounter(createAnteRun('gold-cashout-live', 'prep'));
    const rook = Object.values(started.army.pieces).find((piece) => piece.type === 'r' && piece.status === 'deployed')!;
    const bishop = Object.values(started.army.pieces).find((piece) => piece.type === 'b' && piece.status === 'deployed')!;
    const excluded = Object.values(started.army.pieces).filter((piece) => ['p', 'n', 'q'].includes(piece.type) && piece.status === 'deployed').slice(0, 3);
    const excludedStatus = ['captured', 'sold', 'destroyed'] as const;
    const pieces = { ...started.army.pieces,
      [rook.id]: { ...rook, editionId: 'gold' as never, headId: 'gold' as never },
      [bishop.id]: { ...bishop, editionId: 'gold' as never },
    } as typeof started.army.pieces;
    const boardIds = { ...started.boardIds };
    excluded.forEach((piece, index) => {
      const square = Object.entries(boardIds).find(([, id]) => id === piece.id)?.[0];
      if (square) delete boardIds[square as keyof typeof boardIds];
      pieces[piece.id] = { ...piece, status: excludedStatus[index], editionId: 'gold' as never, headId: 'gold' as never };
    });
    const ready = { ...started, turn: 'engine' as const, score: started.goal, boardIds, army: { ...started.army, pieces } };
    const won = recordEngineOutcome(ready, 'live', 'gold-cashout:win');
    expect(won.cashOutBreakdown).toMatchObject({ goldEditionBonus: 6, goldHeadBonus: 3 });
    expect(won.cashOutBreakdown?.total).toBe(won.cashOutBreakdown!.base + won.cashOutBreakdown!.unusedMoves + won.cashOutBreakdown!.interest + 9);
    const collected = continueCashOut(won);
    expect(collected.cash).toBe(ready.cash + won.cashOut);
    expect(continueCashOut(collected)).toBe(collected);

    const draw = recordEngineOutcome({ ...ready, score: 0 }, 'draw', 'gold-cashout:draw');
    expect(draw.cashOutBreakdown).toMatchObject({ goldEditionBonus: 0, goldHeadBonus: 0, total: 0 });
    const loss = recordEngineOutcome({ ...ready, score: 0 }, 'checkmate', 'gold-cashout:loss');
    expect(loss).toMatchObject({ phase: 'lost', cashOutBreakdown: null });
  });

  it('awards Purple Head only on an actual Black capture and respects consumable capacity', () => {
    const ascension = 'Cards of Chess: Ascension' as Consumable;
    const pool = eligiblePackConsumables('chaturanga');
    const ascensionIndex = pool.indexOf(ascension);
    const seed = Array.from({ length: 100_000 }, (_, index) => `purple-head-capture:${index}`)
      .find((candidate) => Math.floor(seededValue(candidate, 'head-capture', 0) * pool.length) === ascensionIndex)!;
    expect(seed).toBeDefined();
    const base = createAnteRun(seed, 'playing');
    const rook = base.army.pieces['white:r:h1'];
    const captured = { ...base, turn: 'engine' as const, army: { ...base.army, pieces: { ...base.army.pieces, [rook.id]: { ...rook, status: 'captured' as const, headId: 'purple' as const } } } };
    const eligibleRewards = pool.filter((card) => card !== ascension);
    const expected = eligibleRewards[Math.floor(seededValue(base.seed, 'head-capture', 0) * eligibleRewards.length)];
    const oneSlot = { ...captured, consumables: ['Chaturanga: The Princess' as Consumable], heldConsumableIds: ['old:held'], nextHeldConsumableSerial: 9 };
    const rewarded = recordEngineOutcome(oneSlot, 'live', 'purple-head:captured', rook.id);
    expect(pool[Math.floor(seededValue(base.seed, 'head-capture', 0) * pool.length)]).toBe(ascension);
    expect(rewarded.consumables).toEqual(['Chaturanga: The Princess', expected]);
    expect(rewarded.consumables).not.toContain(ascension);
    expect(rewarded.heldConsumableIds).toEqual(['old:held', `${base.seed}:held:9`]);
    expect(rewarded.randomCounters['head-capture']).toBe(1);
    expect(recordEngineOutcome({ ...rewarded, turn: 'engine' }, 'live', 'purple-head:captured', rook.id).consumables).toEqual(rewarded.consumables);

    const full = { ...captured, consumables: ['Chaturanga: The Princess' as Consumable, 'Chaturanga: Pollution' as Consumable], heldConsumableIds: ['held:1', 'held:2'] };
    const noSpace = recordEngineOutcome(full, 'live', 'purple-head:full', rook.id);
    expect(noSpace.consumables).toEqual(full.consumables);
    expect(noSpace.randomCounters['head-capture']).toBeUndefined();
    const ordinaryMove = recordEngineOutcome({ ...base, turn: 'engine' }, 'live', 'purple-head:no-capture');
    expect(ordinaryMove.consumables).toEqual([]);
  });

  it('awards the final scored category study per surviving live Blue Head, with no fallback on unscored wins', () => {
    const base = createAnteRun('blue-head-win');
    const rook = base.army.pieces['white:r:a1'];
    const knight = base.army.pieces['white:n:b1'];
    const army = { ...base.army, pieces: { ...base.army.pieces,
      [rook.id]: { ...rook, headId: 'blue' as const }, [knight.id]: { ...knight, headId: 'blue' as const },
    } };
    const run = { ...base, turn: 'engine' as const, score: base.goal, army, lastScore: check() };
    const expected = ['Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanji Study'];
    const won = recordEngineOutcome(run, 'live', 'blue-head:win');
    expect(won.phase).toBe('cashout');
    expect(won.consumables).toEqual(expected);
    expect(won.heldConsumableIds).toEqual([`${base.seed}:held:0`, `${base.seed}:held:1`]);
    expect(won.randomCounters['head-win']).toBeUndefined();
    expect(continueCashOut(won).consumables).toEqual(expected);

    const oneSlot = recordEngineOutcome({ ...run, consumables: ['Chaturanga: The Princess' as Consumable], heldConsumableIds: ['existing'] }, 'live', 'blue-head:one-slot');
    expect(oneSlot.consumables).toHaveLength(2);
    expect(oneSlot.randomCounters['head-win']).toBeUndefined();
    const full = recordEngineOutcome({ ...run, consumables: ['Chaturanga: The Princess' as Consumable, 'Chaturanga: Pollution' as Consumable], heldConsumableIds: ['existing:1', 'existing:2'] }, 'live', 'blue-head:full');
    expect(full.consumables).toHaveLength(2);
    expect(full.randomCounters['head-win']).toBeUndefined();
    const draw = recordEngineOutcome({ ...run, score: 0 }, 'draw', 'blue-head:draw');
    expect(draw.consumables).toEqual([]);
    expect(draw.randomCounters['head-win']).toBeUndefined();
    const loss = recordEngineOutcome({ ...run, score: 0 }, 'checkmate', 'blue-head:loss');
    expect(loss.consumables).toEqual([]);
    expect(loss.randomCounters['head-win']).toBeUndefined();
    expect(skipBlind({ ...run, phase: 'prep', turn: 'done' })).toMatchObject({ consumables: [] });
    const unscoredWin = recordEngineOutcome({ ...run, lastScore: null }, 'live', 'blue-head:no-score');
    expect(unscoredWin.consumables).toEqual([]);
    expect(unscoredWin.randomCounters['head-win']).toBeUndefined();
  });
});
