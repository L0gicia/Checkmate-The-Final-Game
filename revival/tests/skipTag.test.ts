import { describe, expect, it } from 'vitest';
import { createAnteRun, beginEncounter, continueCashOut, createSkipTagOffers, eligibleMasterPackCards, legalPiecePackSquares, chooseMasterPackCards, choosePackConsumables, choosePiecePackPieces, leaveShop, skipBlind, skipTagOfferFor, skipTagRewardPreview, skipTagMasterCardReward, recordEngineOutcome, SKIP_TAG_VISIBLE_CATEGORIES, shopOfferPrice, packOfferPrice, packOfferBlockReason, shopRerollCost, rerollShop, purchaseShopOffer, buyPack, type AnteRun, type SkipTagId } from '../src/roguelike/anteRun';
import { bossCheckAllowance, bossForOrdinal, bossForRunOrdinal, bossGoalForEncounter, bossOpponentPieces, bossPoolForOrdinal, initialBossState } from '../src/roguelike/bosses';
import { createGame } from '../src/game';
import { buildEncounterPosition } from '../src/roguelike/army';
import { encounterAt } from '../src/roguelike/progression';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';

function awaitImportName(cardId: ReturnType<typeof skipTagMasterCardReward> extends infer T ? Exclude<T, null> : never): string { return MASTER_CARD_REGISTRY[cardId].name; }

function seedFor(tagId: SkipTagId, encounterIndex = 0): string {
  for (let i = 0; i < 10_000; i++) {
    const seed = `skip-tag-${encounterIndex}-${i}`;
    const offers = createSkipTagOffers(seed, 7);
    if (offers.find((offer) => offer.encounterIndex === encounterIndex)?.tagId === tagId &&
      bossForRunOrdinal(seed, 0).id !== 'the-clock' &&
      Array.from({ length: encounterIndex }, (_, index) => offers.find((offer) => offer.encounterIndex === index)?.tagId).every((prior) => !['masterclass', 'reinforcements', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge'].includes(prior ?? '')) &&
      !['masterclass', 'reinforcements', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge'].includes(offers.find((offer) => offer.encounterIndex === encounterIndex + 1)?.tagId ?? '') &&
      (offers.find((offer) => offer.encounterIndex === encounterIndex + 1)?.tagId !== 'fast-track') &&
      (offers.find((offer) => offer.encounterIndex === encounterIndex + 1)?.tagId !== 'enchanted-master') &&
      (offers.find((offer) => offer.encounterIndex === encounterIndex + 1)?.tagId !== 'treasury')) return seed;
  }
  throw new Error(`No deterministic seed found for ${tagId}.`);
}

function seedForSequence(expected: Partial<Record<number, SkipTagId>>): string {
  for (let i = 0; i < 100_000; i++) {
    const seed = `skip-tag-sequence-${i}`;
    const offers = createSkipTagOffers(seed, 7);
    const assignments = Object.entries(expected).map(([index, tagId]) => [Number(index), tagId] as const);
    const last = Math.max(...assignments.map(([index]) => index));
    const matches = assignments.every(([index, tagId]) => offers.find((offer) => offer.encounterIndex === index)?.tagId === tagId);
    const assignedTagIds = new Set(assignments.map(([, tagId]) => tagId));
    const interveningTagsAreSafe = last > 1 || Array.from({ length: last + 2 }, (_, index) => [index, offers.find((offer) => offer.encounterIndex === index)?.tagId] as const)
      .every(([index, tagId]) => expected[index] === tagId || (!['masterclass', 'reinforcements', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge', 'enchanted-master', 'fast-track', 'treasury'].includes(tagId ?? '') && (last !== 0 || !assignedTagIds.has(tagId))));
    if (matches && interveningTagsAreSafe && bossForRunOrdinal(seed, 0).id !== 'the-clock') return seed;
  }
  throw new Error('No deterministic seed found for requested Skip Tag sequence.');
}

describe('owner-approved ordinary Skip Tags', () => {
  it('previews each enabled pack reward with its free size, family, selection and return path', () => {
    const expected = [
      ['reinforcements', 'Mega', 'Piece Pack', 'choose 2 eligible piece offer(s) with distinct legal setup placements'],
      ['masterclass', 'Mega', 'Master Pack', 'choose 2 of 5 eligible Master offer(s)'],
      ['chaturanga-pack', 'Mega', 'Chaturanga Pack', 'choose 2 of 5 eligible Chaturanga offer(s)'],
      ['evolution-pack', 'Mega', 'Evolution Pack', 'choose 2 of 5 eligible Evolution offer(s)'],
      ['ancient-knowledge', 'Normal', 'Cards of Chess Pack', 'choose 1 of 3 eligible Cards of Chess offer(s)'],
    ] as const;
    for (const [tagId, size, family, selection] of expected) {
      const seed = seedFor(tagId);
      const run = createAnteRun(seed, 'prep');
      const offer = run.skipTagOffers[0];
      const preview = skipTagRewardPreview(run, { ...offer, tagId });
      expect(preview).toContain(`free ${size} ${family}`);
      expect(preview).toContain(selection);
      expect(preview).toContain('Then return to prep.');
      expect(preview.toLowerCase()).not.toContain('gated');
    }
  });

  it('persists one deterministic, unfiltered tag for every ordinary encounter offer', () => {
    const first = createAnteRun('skip-tags-stable', 'prep');
    const reloaded = readSave(serializeSave(createSave(first, createGame(first.encounterStartFen))));
    expect(first.skipTagOfferVersion).toBe(7);
    expect(first.skipTagOffers).toHaveLength(16);
    expect(first.skipTagOffers.map((offer) => offer.encounterIndex)).not.toContain(2);
    expect(first.skipTagOffers).toEqual(createAnteRun('skip-tags-stable', 'prep').skipTagOffers);
    expect(reloaded).toMatchObject({ kind: 'valid', value: { run: { skipTagOffers: first.skipTagOffers } } });
    expect(first.randomCounters).toEqual({});
    expect(createSkipTagOffers('dev-skip-v5-check-scholar-5', 5)[0].tagId).toBe('check-scholar');
    expect(createSkipTagOffers('dev-skip-v5-change-opponent-10', 5)[0].tagId).toBe('change-opponent');
    expect(createSkipTagOffers('dev-skip-v5-royal-favor-74', 5)[0].tagId).toBe('royal-favor');
    expect(createSkipTagOffers('dev-skip-v5-fresh-market-6', 5)[0].tagId).toBe('fresh-market');
    expect(createSkipTagOffers('dev-skip-v5-masterclass-25', 5)[0].tagId).toBe('masterclass');
    expect(createSkipTagOffers('dev-skip-v5-reinforcements-10', 5)[0].tagId).toBe('reinforcements');
    expect(createSkipTagOffers('dev-skip-v5-chaturanga-pack-8', 5)[0].tagId).toBe('chaturanga-pack');
    expect(createSkipTagOffers('dev-skip-v5-evolution-pack-4', 5)[0].tagId).toBe('evolution-pack');
    expect(createSkipTagOffers('dev-skip-v5-ancient-knowledge-0', 5)[0].tagId).toBe('ancient-knowledge');
  });

  it('migrates schema 35 without changing its version-6 saved offer identities', () => {
    const seed = 'skip-tag-v35-migration';
    const current = createSave(createAnteRun(seed, 'prep'), createGame());
    const legacy = { ...current, schema: 35, run: { ...current.run, skipTagOfferVersion: 6 as const, skipTagOffers: createSkipTagOffers(seed, 6) } };
    delete (legacy.run as unknown as Record<string, unknown>).pendingEnchantedMasterOfferIds;
    delete (legacy.run as unknown as Record<string, unknown>).consumedEnchantedMasterOfferIds;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated, migrated.kind === 'invalid' ? migrated.reason : '').toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 6, skipTagOffers: legacy.run.skipTagOffers, pendingEnchantedMasterOfferIds: [], consumedEnchantedMasterOfferIds: [] } } });
  });

  it('binds Enchanted Master to the first ordinary eligible Master Card offer and preserves the Aura on reload and rejection', () => {
    const seed = seedFor('enchanted-master');
    const start = createAnteRun(seed, 'prep');
    const skipped = skipBlind(start, 'enchanted-master-skip');
    const receipt = skipped.skipTagReceipts[0];
    expect(receipt).toMatchObject({ tagId: 'enchanted-master' });
    expect(['natural', 'laminated', 'rainbow']).toContain(receipt.auraId);
    expect(receipt.masterCardRewardId).toBeUndefined();
    expect(receipt.assignedShopOfferId).toBeUndefined();
    expect(skipped.pendingEnchantedMasterOfferIds).toEqual([receipt.offerId]);

    const beforeBoss = skipBlind(skipped, 'enchanted-master-next-ordinary-skip');
    const boss = beginEncounter({ ...beforeBoss, score: beforeBoss.goal }, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'enchanted-master-boss-clear', undefined, undefined, 200);
    const shop = continueCashOut(cleared);
    const ordinaryShop = continueCashOut({ ...cleared, pendingEnchantedMasterOfferIds: [] });
    const assigned = shop.offers.find((offer) => 'skipTagAuraRewardOfferId' in offer && offer.skipTagAuraRewardOfferId === receipt.offerId);
    expect(assigned).toBeDefined();
    if (!assigned) return;
    const firstOrdinaryMaster = ordinaryShop.offers.find((offer) => (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && !!offer.cardId && !('skipTagRewardOfferId' in offer && offer.skipTagRewardOfferId));
    expect(assigned.id).toBe(firstOrdinaryMaster?.id);
    expect(assigned.price).toBe(0);
    expect('auraId' in assigned ? assigned.auraId : undefined).toBe(receipt.auraId);
    expect(shop.skipTagReceipts[0].assignedShopOfferId).toBe(assigned.id);
    const restored = readSave(serializeSave(createSave(shop, createGame(shop.encounterStartFen))));
    expect(restored, restored.kind === 'invalid' ? restored.reason : '').toMatchObject({ kind: 'valid', value: { run: { pendingEnchantedMasterOfferIds: [receipt.offerId], skipTagReceipts: expect.arrayContaining([expect.objectContaining({ offerId: receipt.offerId, auraId: receipt.auraId, assignedShopOfferId: assigned.id })]) } } });
    const rejected = { ...shop, masterCards: eligibleMasterPackCards().slice(0, 5).map((cardId, index) => ({ id: `enchanted-full:${index}`, cardId })) };
    const blocked = purchaseShopOffer(rejected, assigned.id);
    expect(blocked.cash).toBe(rejected.cash);
    expect(blocked.pendingEnchantedMasterOfferIds).toEqual([receipt.offerId]);
    expect(blocked.consumedEnchantedMasterOfferIds).toEqual([]);
    const bought = purchaseShopOffer(shop, assigned.id);
    expect(bought.cash).toBe(shop.cash);
    expect(bought.masterCards.at(-1)).toMatchObject({ cardId: 'cardId' in assigned ? assigned.cardId : undefined, auraId: receipt.auraId });
    expect(bought.pendingEnchantedMasterOfferIds).toEqual([]);
    expect(bought.consumedEnchantedMasterOfferIds).toEqual([receipt.offerId]);
    expect(purchaseShopOffer(bought, assigned.id).masterCards).toEqual(bought.masterCards);
    const boughtSave = readSave(serializeSave(createSave(bought, createGame(bought.encounterStartFen))));
    expect(boughtSave, boughtSave.kind === 'invalid' ? boughtSave.reason : '').toMatchObject({ kind: 'valid' });
    const rerolled = rerollShop(shop);
    expect(rerolled.pendingEnchantedMasterOfferIds).toEqual([receipt.offerId]);
    expect(rerolled.skipTagReceipts.find((item) => item.offerId === receipt.offerId)?.auraId).toBe(receipt.auraId);
    expect(rerolled.offers.filter((offer) => 'skipTagAuraRewardOfferId' in offer && offer.skipTagAuraRewardOfferId === receipt.offerId)).toHaveLength(rerolled.skipTagReceipts.find((item) => item.offerId === receipt.offerId)?.assignedShopOfferId ? 1 : 0);
  });

  it('queues two Enchanted Master receipts through failure, reload and reroll, then claims each in order', () => {
    let scenario: { shop: AnteRun; firstId: string; secondId: string; rerollOneId: string; rerollTwoId: string } | undefined;
    const auraOfferFor = (run: AnteRun, receiptId: string) => run.offers.find((offer) => 'skipTagAuraRewardOfferId' in offer && offer.skipTagAuraRewardOfferId === receiptId);
    for (let i = 0; i < 30_000 && !scenario; i++) {
      const seed = `double-enchanted-queue-${i}`;
      const tagOffers = createSkipTagOffers(seed, 7);
      if (tagOffers.find((offer) => offer.encounterIndex === 0)?.tagId !== 'enchanted-master' || tagOffers.find((offer) => offer.encounterIndex === 1)?.tagId !== 'enchanted-master') continue;
      const start = { ...createAnteRun(seed, 'prep'), cash: 40 };
      const firstSkip = skipBlind(start, `${seed}:first-skip`);
      const secondSkip = skipBlind(firstSkip, `${seed}:second-skip`);
      const [firstId, secondId] = secondSkip.pendingEnchantedMasterOfferIds;
      const boss = beginEncounter({ ...secondSkip, score: secondSkip.goal }, 100);
      const shop = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', `${seed}:boss-clear`, undefined, undefined, 200));
      const initialReward = auraOfferFor(shop, firstId);
      if (!initialReward) continue;
      const full = { ...shop, masterCards: eligibleMasterPackCards().slice(0, 5).map((cardId, index) => ({ id: `${seed}:full:${index}`, cardId })) };
      const rejected = purchaseShopOffer(full, initialReward.id);
      if (rejected.cash !== full.cash || rejected.pendingEnchantedMasterOfferIds.length !== 2) continue;
      const rerollOne = rerollShop(rejected);
      const rerollOneReward = auraOfferFor(rerollOne, firstId);
      if (!rerollOneReward) continue;
      const firstClaim = purchaseShopOffer({ ...rerollOne, masterCards: [] }, rerollOneReward.id);
      if (firstClaim.pendingEnchantedMasterOfferIds.join(',') !== secondId) continue;
      const rerollTwo = rerollShop(firstClaim);
      const rerollTwoReward = auraOfferFor(rerollTwo, secondId);
      if (!rerollTwoReward || !('cardId' in rerollOneReward) || !('cardId' in rerollTwoReward) || rerollOneReward.cardId === rerollTwoReward.cardId) continue;
      scenario = { shop, firstId, secondId, rerollOneId: rerollOneReward.id, rerollTwoId: rerollTwoReward.id };
    }
    expect(scenario).toBeDefined();
    if (!scenario) return;
    const { shop, firstId, secondId, rerollOneId, rerollTwoId } = scenario;
    expect(shop.pendingEnchantedMasterOfferIds).toEqual([firstId, secondId]);
    const assigned = auraOfferFor(shop, firstId);
    expect(assigned).toBeDefined();
    if (!assigned) return;
    expect(auraOfferFor(shop, secondId)).toBeUndefined();
    const full = { ...shop, masterCards: eligibleMasterPackCards().slice(0, 5).map((cardId, index) => ({ id: `queue-full:${index}`, cardId })) };
    const rejected = purchaseShopOffer(full, assigned.id);
    expect(rejected.pendingEnchantedMasterOfferIds).toEqual([firstId, secondId]);
    const failedReload = readSave(serializeSave(createSave(rejected, createGame(rejected.encounterStartFen))));
    expect(failedReload, failedReload.kind === 'invalid' ? failedReload.reason : '').toMatchObject({ kind: 'valid', value: { run: { pendingEnchantedMasterOfferIds: [firstId, secondId] } } });
    const rerolled = rerollShop(rejected);
    expect(auraOfferFor(rerolled, firstId)?.id).toBe(rerollOneId);
    expect(auraOfferFor(rerolled, secondId)).toBeUndefined();
    const firstBuy = purchaseShopOffer({ ...rerolled, masterCards: [] }, rerollOneId);
    expect(firstBuy.pendingEnchantedMasterOfferIds).toEqual([secondId]);
    expect(firstBuy.consumedEnchantedMasterOfferIds).toEqual([firstId]);
    const secondShop = rerollShop(firstBuy);
    expect(auraOfferFor(secondShop, secondId)?.id).toBe(rerollTwoId);
    const secondReload = readSave(serializeSave(createSave(secondShop, createGame(secondShop.encounterStartFen))));
    expect(secondReload).toMatchObject({ kind: 'valid', value: { run: { pendingEnchantedMasterOfferIds: [secondId], skipTagReceipts: expect.arrayContaining([expect.objectContaining({ offerId: secondId, assignedShopOfferId: rerollTwoId })]) } } });
    const secondBuy = purchaseShopOffer(secondReload.kind === 'valid' ? secondReload.value.run : secondShop, rerollTwoId);
    expect(secondBuy.pendingEnchantedMasterOfferIds).toEqual([]);
    expect(secondBuy.consumedEnchantedMasterOfferIds).toEqual([firstId, secondId]);
    expect(secondBuy.masterCards).toHaveLength(2);
    expect(secondBuy.masterCards.every((card) => card.auraId === 'natural' || card.auraId === 'laminated' || card.auraId === 'rainbow')).toBe(true);
  });

  it('keeps one Enchanted Master receipt pending when the generated shop has no eligible ordinary Master Card', () => {
    let found: { run: AnteRun; receiptId: string } | undefined;
    for (let i = 0; i < 20_000 && !found; i++) {
      const start = createAnteRun(`skip-tag-no-master-offer-${i}`, 'prep');
      if (start.skipTagOffers[0].tagId !== 'enchanted-master') continue;
      const skipped = skipBlind(start, `no-master-offer-skip-${i}`);
      const shopReady: AnteRun = { ...skipped, phase: 'cashout', cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: 0, prePayoutBankroll: skipped.cash, captureCashEarned: null, total: 0 } };
      const shop = continueCashOut(shopReady);
      if (!shop.offers.some((offer) => (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && !!offer.cardId && !('skipTagRewardOfferId' in offer && offer.skipTagRewardOfferId))) found = { run: shop, receiptId: skipped.skipTagReceipts[0].offerId };
    }
    expect(found).toBeDefined();
    if (!found) return;
    expect(found.run.pendingEnchantedMasterOfferIds).toEqual([found.receiptId]);
    expect(found.run.skipTagReceipts.find((receipt) => receipt.offerId === found!.receiptId)?.assignedShopOfferId).toBeUndefined();
    expect(found.run.offers.some((offer) => 'skipTagAuraRewardOfferId' in offer)).toBe(false);
  });

  it('keeps Royal Favor pending until the next actual shop, then waives initial offers and sealed pack prices once', () => {
    const seed = seedForSequence({ 0: 'royal-favor' });
    const start = createAnteRun(seed, 'prep');
    const skipped = skipBlind(start, 'royal-favor-skip');
    expect(skipped.pendingRoyalFavorOfferIds).toEqual([start.skipTagOffers[0].id]);
    expect(skipped.phase).toBe('prep');
    const second = skipBlind(skipped, 'second-ordinary-skip');
    const boss = beginEncounter({ ...second, score: second.goal }, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'royal-favor-boss-clear', undefined, undefined, 200);
    const shop = continueCashOut(cleared);
    expect(shop.pendingRoyalFavorOfferIds).toEqual([]);
    expect(shop.shopRoyalFavorOfferIds).toEqual([start.skipTagOffers[0].id]);
    expect(shop.offers.every((offer) => shopOfferPrice(shop, offer.id) === 0)).toBe(true);
    expect(shop.packSlots.filter((slot) => slot.status === 'sealed').every((slot) => packOfferPrice(shop, slot.id) === 0)).toBe(true);
    expect(continueCashOut(shop)).toBe(shop);
    expect(readSave(serializeSave(createSave(shop, createGame(shop.encounterStartFen))))).toMatchObject({ kind: 'valid', value: { run: { shopRoyalFavorOfferIds: [start.skipTagOffers[0].id], shopRoyalFavorApplicationCount: 1, shopInitialOfferIds: shop.offers.map((offer) => offer.id) } } });
    const pricedOffer = shop.offers[0];
    const free = { ...shop, cash: 0 };
    expect(purchaseShopOffer(free, pricedOffer.id).purchasedThisShop).toContain(pricedOffer.id);
    expect(purchaseShopOffer(free, pricedOffer.id).cash).toBe(0);
    const packSlot = free.packSlots.find((slot) => slot.status === 'sealed')!;
    expect(packOfferBlockReason(free, packSlot.id)).toBeNull();
    const opened = buyPack(free, packSlot.id);
    expect(opened.cash).toBe(0);
    expect(opened.packSlots.find((slot) => slot.id === packSlot.id)?.status).toBe('open');
    const next = rerollShop({ ...shop, cash: 100 });
    expect(next.offers.every((offer) => shopOfferPrice(next, offer.id) === offer.price)).toBe(true);
    expect(next.packSlots.filter((slot) => slot.status === 'sealed').every((slot) => packOfferPrice(next, slot.id) === 0)).toBe(true);
    const nextPrep = leaveShop(shop);
    expect(nextPrep.shopRoyalFavorOfferIds).toEqual([]);
    const nextPlaying = beginEncounter({ ...nextPrep, score: nextPrep.goal }, 300);
    const nextShop = continueCashOut(recordEngineOutcome({ ...nextPlaying, turn: 'engine' }, 'live', 'royal-favor-next-shop-clear', undefined, undefined, 400));
    expect(nextShop.shopRoyalFavorOfferIds).toEqual([]);
    expect(nextShop.offers.every((offer) => shopOfferPrice(nextShop, offer.id) === offer.price)).toBe(true);
  });

  it('keeps duplicate Royal Favor receipts visible but applies one initial-shop effect without stacking', () => {
    const seed = seedForSequence({ 0: 'royal-favor', 1: 'royal-favor' });
    const start = createAnteRun(seed, 'prep');
    const first = skipBlind(start, 'royal-favor-first');
    const second = skipBlind(first, 'royal-favor-second');
    expect(second.pendingRoyalFavorOfferIds).toEqual([start.skipTagOffers[0].id, start.skipTagOffers[1].id]);
    const boss = beginEncounter({ ...second, score: second.goal }, 100);
    const shop = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'royal-favor-double-boss', undefined, undefined, 200));
    expect(shop.shopRoyalFavorOfferIds).toEqual(second.pendingRoyalFavorOfferIds);
    expect(shop.shopRoyalFavorApplicationCount).toBe(1);
  });

  it('uses Fresh Market for exactly the first ordinary reroll and keeps the first paid reroll discount unspent', () => {
    const seed = seedForSequence({ 0: 'fresh-market' });
    const start = createAnteRun(seed, 'prep');
    const skipped = skipBlind(start, 'fresh-market-skip');
    const second = skipBlind(skipped, 'fresh-market-second-skip');
    const boss = beginEncounter({ ...second, score: second.goal }, 100);
    const shop = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'fresh-market-boss-clear', undefined, undefined, 200));
    const free = rerollShop(shop);
    expect(free).not.toBe(shop);
    expect(free.cash).toBe(shop.cash);
    expect(free.rerolls).toBe(1);
    expect(free.freshMarketRerollAvailable).toBe(false);
    expect(free.packSlots).toEqual(shop.packSlots);
    expect(readSave(serializeSave(createSave(free, createGame(free.encounterStartFen))))).toMatchObject({ kind: 'valid', value: { run: { freshMarketRerollAvailable: false, shopFreshMarketOfferIds: [start.skipTagOffers[0].id], rerolls: 1, paidRerollsThisShop: 0 } } });
    expect(shopRerollCost(free)).toBe(6);
    const ordinary = rerollShop({ ...free, cash: 30 });
    expect(ordinary.cash).toBe(24);
    expect(ordinary.rerolls).toBe(2);
    expect(rerollShop({ ...free, cash: 0 })).toMatchObject({ cash: 0, rerolls: 1, freshMarketRerollAvailable: false });
    const withBargain = { ...free, masterCards: [{ id: 'bargain:owned', cardId: 'bargain-hunter' as const }] };
    expect(shopRerollCost(withBargain)).toBe(5);
  });

  it('opens deterministic free Masterclass and Reinforcements Mega rewards before next prep, with persisted reveal and one-time completion', () => {
    for (const [tagId, family] of [['masterclass', 'master-cards'], ['reinforcements', 'piece-pack']] as const) {
      const seed = seedFor(tagId);
      const start = createAnteRun(seed, 'prep');
      const cash = start.cash;
      const reward = skipBlind(start, `skip-pack:${tagId}`);
      expect(reward).toMatchObject({ phase: 'pack', encounterIndex: 1, cash, cashOutBreakdown: null, cashOutCollected: false, offers: [], packReturnPhase: 'prep', skipPackRewardOfferId: start.skipTagOffers[0].id });
      expect(reward.packSlots).toHaveLength(1);
      expect(reward.packSlots[0]).toMatchObject({ family, sizeId: 'mega', status: 'open', price: 8 });
      expect(reward.skipTagReceipts[0]).toMatchObject({ tagId, cashDelta: 0, offerId: start.skipTagOffers[0].id });
      expect(skipBlind(reward, `skip-pack:${tagId}`)).toBe(reward);
      const restored = readSave(serializeSave(createSave(reward, createGame(reward.encounterStartFen))));
      expect(restored).toMatchObject({ kind: 'valid', value: { run: { phase: 'pack', packReturnPhase: 'prep', skipPackRewardOfferId: start.skipTagOffers[0].id, packSlots: reward.packSlots } } });
      if (restored.kind !== 'valid') continue;
      if (family === 'master-cards') {
        const offers = reward.packMasterOffers;
        const unique = [...new Map(offers.map((offer) => [offer.cardId, offer])).values()].slice(0, 2);
        expect(unique).toHaveLength(2);
        const claimed = chooseMasterPackCards(restored.value.run, reward.activePackId!, unique);
        expect(claimed).toMatchObject({ phase: 'prep', packReturnPhase: 'prep', cash, masterCards: unique.map((offer) => ({ id: `${offer.cardId}:pack:${offer.id}`, cardId: offer.cardId })) });
        expect(claimed.packSlots[0].masterChoices).toEqual(unique);
        expect(chooseMasterPackCards(claimed, reward.activePackId!, unique).masterCards).toEqual(claimed.masterCards);
        expect(readSave(serializeSave(createSave(claimed, createGame(claimed.encounterStartFen)))).kind).toBe('valid');
      } else {
        let selected: Array<{ offer: (typeof reward.packPieceOffers)[number]; square: import('chess.js').Square }> = [];
        for (const offer of reward.packPieceOffers) {
          if (selected.length === 2) break;
          const placements = selected.map(({ offer: prior, square }) => ({ pieceType: prior.pieceType, square }));
          const square = legalPiecePackSquares(reward, offer.pieceType, placements)[0];
          if (square) selected = [...selected, { offer, square }];
        }
        expect(selected).toHaveLength(2);
        const claimed = choosePiecePackPieces(restored.value.run, reward.activePackId!, selected);
        expect(claimed).toMatchObject({ phase: 'prep', packReturnPhase: 'prep', cash, encounterIndex: 1 });
        expect(Object.keys(claimed.army.pieces).length).toBe(Object.keys(reward.army.pieces).length + 2);
        expect(claimed.packSlots[0].pieceChoices).toEqual(selected);
        expect(readSave(serializeSave(createSave(claimed, createGame(claimed.encounterStartFen)))).kind).toBe('valid');
      }
    }
  });

  it('preserves capacity-blocked reward choices and lets a full Master inventory or army skip the reward', () => {
    const masterSeed = seedFor('masterclass');
    const masterStart = createAnteRun(masterSeed, 'prep');
    const fiveCards = eligibleMasterPackCards().slice(0, 5).map((cardId, index) => ({ id: `full-inventory:${index}`, cardId }));
    const fullMaster = skipBlind({ ...masterStart, masterCards: fiveCards }, 'full-masterclass-skip');
    const originalOffers = fullMaster.packMasterOffers;
    const unique = [...new Map(originalOffers.map((offer) => [offer.cardId, offer])).values()].slice(0, 2);
    expect(chooseMasterPackCards(fullMaster, fullMaster.activePackId!, unique)).toMatchObject({ phase: 'pack', masterCards: fiveCards, packMasterOffers: originalOffers });
    const skippedMaster = chooseMasterPackCards(fullMaster, fullMaster.activePackId!, []);
    expect(skippedMaster).toMatchObject({ phase: 'prep', masterCards: fiveCards, cash: masterStart.cash, skipPackRewardOfferId: masterStart.skipTagOffers[0].id });

    const pieceSeed = seedFor('reinforcements');
    const pieceStart = createAnteRun(pieceSeed, 'prep');
    const fullArmy = { ...pieceStart.army, rosterCapacity: Object.keys(pieceStart.army.pieces).length };
    const fullPiece = skipBlind({ ...pieceStart, army: fullArmy }, 'full-reinforcements-skip');
    const selectedOffers = fullPiece.packPieceOffers.slice(0, 2);
    const beforeArmy = fullPiece.army;
    const blocked = choosePiecePackPieces(fullPiece, fullPiece.activePackId!, [{ offer: selectedOffers[0], square: 'a3' }, { offer: selectedOffers[1], square: 'b3' }]);
    expect(blocked).toMatchObject({ phase: 'pack', army: beforeArmy, packPieceOffers: fullPiece.packPieceOffers, cash: pieceStart.cash });
    const skippedPiece = choosePiecePackPieces(blocked, fullPiece.activePackId!, []);
    expect(skippedPiece).toMatchObject({ phase: 'prep', army: beforeArmy, cash: pieceStart.cash, skipPackRewardOfferId: pieceStart.skipTagOffers[0].id });
  });

  it('opens and persists each remaining family reward, then claims or skips through its real family reducer', () => {
    const rewards = [
      { tag: 'chaturanga-pack', family: 'chaturanga', sizeId: 'mega', chooseCount: 2 },
      { tag: 'evolution-pack', family: 'chessvolution', sizeId: 'mega', chooseCount: 2 },
      { tag: 'ancient-knowledge', family: 'cards-of-chess', sizeId: 'normal', chooseCount: 1 },
    ] as const;
    for (const { tag, family, sizeId, chooseCount } of rewards) {
      const start = createAnteRun(seedFor(tag), 'prep');
      const reward = skipBlind(start, `skip-pack:${tag}`);
      expect(reward).toMatchObject({ phase: 'pack', encounterIndex: 1, cash: start.cash, cashOutBreakdown: null, offers: [], packReturnPhase: 'prep', skipPackRewardOfferId: start.skipTagOffers[0].id });
      expect(reward.packSlots).toHaveLength(1);
      expect(reward.packSlots[0]).toMatchObject({ family, sizeId, status: 'open', price: sizeId === 'mega' ? 8 : 4 });
      expect(reward.packOffers).toHaveLength(sizeId === 'mega' ? 5 : 3);
      expect(reward.skipTagReceipts[0]).toMatchObject({ tagId: tag, offerId: start.skipTagOffers[0].id, cashDelta: 0 });
      expect(skipBlind(reward, `skip-pack:${tag}`)).toBe(reward);
      expect(buyPack(reward, reward.activePackId!)).toBe(reward);
      expect(leaveShop(reward)).toBe(reward);
      const restored = readSave(serializeSave(createSave(reward, createGame(reward.encounterStartFen))));
      expect(restored).toMatchObject({ kind: 'valid', value: { run: { phase: 'pack', packReturnPhase: 'prep', skipPackRewardOfferId: start.skipTagOffers[0].id, packSlots: reward.packSlots } } });
      if (restored.kind !== 'valid') continue;
      const selected = reward.packOffers.slice(0, chooseCount);
      const claimed = choosePackConsumables(restored.value.run, reward.activePackId!, selected);
      expect(claimed).toMatchObject({ phase: 'prep', packReturnPhase: 'prep', cash: start.cash, consumables: selected, skipPackRewardOfferId: start.skipTagOffers[0].id });
      expect(choosePackConsumables(claimed, reward.activePackId!, selected)).toBe(claimed);
      expect(readSave(serializeSave(createSave(claimed, createGame(claimed.encounterStartFen)))).kind).toBe('valid');
      const skipped = choosePackConsumables(reward, reward.activePackId!, []);
      expect(skipped).toMatchObject({ phase: 'prep', cash: start.cash, consumables: [], packSlots: [{ status: 'sold', choices: [] }], skipPackRewardOfferId: start.skipTagOffers[0].id });
    }
  });

  it('reveals remaining family rewards at full or one-empty hand capacity without permitting over-capacity claims', () => {
    const rewards = [
      { tag: 'chaturanga-pack', chooseCount: 2 },
      { tag: 'evolution-pack', chooseCount: 2 },
      { tag: 'ancient-knowledge', chooseCount: 1 },
    ] as const;
    for (const { tag, chooseCount } of rewards) {
      const empty = createAnteRun(seedFor(tag), 'prep');
      const fullStart: AnteRun = { ...empty, consumables: ['Chaturanga: The Princess', 'Chessvolution: Chaturanga Study'], heldConsumableIds: ['held-full-1', 'held-full-2'] };
      const full = skipBlind(fullStart, `full:${tag}`);
      expect(full.phase).toBe('pack');
      expect(full.packOffers.length).toBeGreaterThan(0);
      expect(readSave(serializeSave(createSave(full, createGame(full.encounterStartFen))))).toMatchObject({ kind: 'valid', value: { run: { phase: 'pack', consumables: fullStart.consumables, packSlots: full.packSlots } } });
      expect(choosePackConsumables(full, full.activePackId!, full.packOffers.slice(0, chooseCount))).toBe(full);
      expect(full.consumables).toEqual(fullStart.consumables);
      const fullSkipped = choosePackConsumables(full, full.activePackId!, []);
      expect(fullSkipped).toMatchObject({ phase: 'prep', consumables: fullStart.consumables, heldConsumableIds: fullStart.heldConsumableIds, cash: fullStart.cash });

      const oneEmptyStart: AnteRun = { ...empty, consumables: ['Chaturanga: The Princess'], heldConsumableIds: ['held-one'] };
      const oneEmpty = skipBlind(oneEmptyStart, `one-empty:${tag}`);
      expect(oneEmpty.phase).toBe('pack');
      expect(readSave(serializeSave(createSave(oneEmpty, createGame(oneEmpty.encounterStartFen))))).toMatchObject({ kind: 'valid', value: { run: { phase: 'pack', consumables: oneEmptyStart.consumables, packSlots: oneEmpty.packSlots } } });
      const single = choosePackConsumables(oneEmpty, oneEmpty.activePackId!, oneEmpty.packOffers.slice(0, 1));
      if (chooseCount === 1) {
        expect(single).toMatchObject({ phase: 'prep', consumables: [oneEmptyStart.consumables[0], oneEmpty.packOffers[0]], cash: oneEmptyStart.cash });
      } else {
        expect(choosePackConsumables(oneEmpty, oneEmpty.activePackId!, oneEmpty.packOffers.slice(0, chooseCount))).toBe(oneEmpty);
        expect(oneEmpty.consumables).toHaveLength(1);
        expect(choosePackConsumables(oneEmpty, oneEmpty.activePackId!, [])).toMatchObject({ phase: 'prep', consumables: oneEmptyStart.consumables, cash: oneEmptyStart.cash });
      }
    }
  });

  it('migrates a schema 28 save into fixed tag offers without advancing gameplay RNG', () => {
    const current = createSave(createAnteRun('skip-tag-v28', 'prep'), createGame());
    const old = { ...current, schema: 28, run: { ...current.run } } as unknown as Record<string, unknown>;
    delete (old.run as Record<string, unknown>).skipTagOfferVersion;
    delete (old.run as Record<string, unknown>).skipTagOffers;
    delete (old.run as Record<string, unknown>).skipTagReceipts;
    delete (old.run as Record<string, unknown>).pendingSkipBountyOfferIds;
    delete (old.run as Record<string, unknown>).skippedEncounters;
    const migrated = readSave(JSON.stringify(old));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 1, skippedEncounters: 0, skipTagReceipts: [], pendingSkipBountyOfferIds: [] } } });
    if (migrated.kind === 'valid') expect(migrated.value.run.skipTagOffers).toEqual(createSkipTagOffers('skip-tag-v28', 1));
  });

  it('skips an ordinary encounter once, advances directly, and preserves run assets', () => {
    const base = createAnteRun(seedFor('fast-track'), 'prep');
    const run = { ...base, cash: 11, levels: { Direct: 3 }, score: 17, masterCards: [{ id: 'mc-1', cardId: 'sharp-eye' as const }] };
    const skipped = skipBlind(run, 'skip:ordinary-0');
    expect(skipped).toMatchObject({ encounterIndex: 1, match: 'Your Enemy', phase: 'prep', cash: 16, score: 0, levels: { Direct: 3 }, skippedEncounters: 1 });
    expect(skipped.army).toEqual(run.army);
    expect(skipped.masterCards).toEqual(run.masterCards);
    expect(skipped.skipTagReceipts[0]).toMatchObject({ cashBefore: 11, cashDelta: 5, bountyEarned: false });
    expect(skipped.cashOutBreakdown).toBeNull();
    expect(skipBlind(skipped, 'skip:ordinary-0')).toBe(skipped);
    const persisted = readSave(serializeSave(createSave(skipped, createGame(skipped.encounterStartFen))));
    expect(persisted.kind).toBe('valid');
    if (persisted.kind === 'valid') expect(skipBlind(persisted.value.run, 'skip:ordinary-0')).toBe(persisted.value.run);
  });

  it('preserves schema 29 cash-tag offers verbatim while migrating them', () => {
    const seed = 'skip-tag-schema29-preserved';
    const run = { ...createAnteRun(seed, 'prep'), skipTagOfferVersion: 1 as const, skipTagOffers: createSkipTagOffers(seed, 1) };
    const prior = { ...createSave(run, createGame(run.encounterStartFen)), schema: 29 } as unknown as Record<string, unknown>;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 1, skipTagOffers: run.skipTagOffers } } });
  });

  it('migrates schema 30 shop state without changing existing v2 Skip Tag offers', () => {
    const seed = 'skip-tag-schema30-preserved';
    const legacy = { ...createAnteRun(seed, 'prep'), skipTagOfferVersion: 2 as const, skipTagOffers: createSkipTagOffers(seed, 2) };
    const priorRun = { ...legacy } as unknown as Record<string, unknown>;
    delete priorRun.pendingRoyalFavorOfferIds; delete priorRun.pendingFreshMarketOfferIds;
    delete priorRun.shopRoyalFavorOfferIds; delete priorRun.shopFreshMarketOfferIds;
    delete priorRun.shopInitialOfferIds; delete priorRun.shopFreePackSlotIds;
    delete priorRun.shopRoyalFavorApplicationCount; delete priorRun.freshMarketRerollAvailable; delete priorRun.paidRerollsThisShop;
    const prior = { ...createSave(legacy, createGame(legacy.encounterStartFen)), schema: 30, run: priorRun } as unknown as Record<string, unknown>;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 2, skipTagOffers: legacy.skipTagOffers, pendingRoyalFavorOfferIds: [], pendingFreshMarketOfferIds: [], paidRerollsThisShop: 0 } } });
  });

  it('preserves schema 31 v3 offers while defaulting only the new pack-return metadata', () => {
    const seed = 'skip-tag-schema-31';
    const current = createSave(createAnteRun(seed, 'prep'), createGame());
    const legacy = { ...current, schema: 31, run: { ...current.run, skipTagOfferVersion: 3 as const, skipTagOffers: createSkipTagOffers(seed, 3) } };
    delete (legacy.run as Partial<typeof legacy.run>).packReturnPhase;
    delete (legacy.run as Partial<typeof legacy.run>).skipPackRewardOfferId;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 3, skipTagOffers: createSkipTagOffers(seed, 3), packReturnPhase: null, skipPackRewardOfferId: null } } });
  });

  it('migrates schema 33 without changing its v5 Skip Tag offers and initializes new reward receipts empty', () => {
    const seed = 'skip-tag-schema-33';
    const base = createSave(createAnteRun(seed, 'prep'), createGame(createAnteRun(seed, 'prep').encounterStartFen));
    const legacy = { ...base, schema: 33, run: { ...base.run, skipTagOfferVersion: 5 as const, skipTagOffers: createSkipTagOffers(seed, 5) } } as unknown as typeof base;
    delete (legacy.run as unknown as Record<string, unknown>).pendingSkipMasterCardOfferIds;
    delete (legacy.run as unknown as Record<string, unknown>).shopSkipMasterCardOfferIds;
    delete (legacy.run as unknown as Record<string, unknown>).consumedSkipMasterCardOfferIds;
    const restored = readSave(JSON.stringify(legacy));
    expect(restored).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 5, skipTagOffers: createSkipTagOffers(seed, 5), pendingSkipMasterCardOfferIds: [], shopSkipMasterCardOfferIds: [], consumedSkipMasterCardOfferIds: [] } } });
  });

  it('preserves schema 32 v4 offer identities and an already-open reward reveal', () => {
    const seed = 'dev-skip-v4-masterclass-3';
    const opened = skipBlind({ ...createAnteRun(seed, 'prep'), skipTagOfferVersion: 4, skipTagOffers: createSkipTagOffers(seed, 4) }, 'schema-32-masterclass');
    const saved = createSave(opened, createGame(opened.encounterStartFen));
    const migrated = readSave(JSON.stringify({ ...saved, schema: 32 }));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 4, skipTagOffers: createSkipTagOffers(seed, 4), packReturnPhase: 'prep', skipPackRewardOfferId: opened.skipPackRewardOfferId, packSlots: opened.packSlots } } });
  });

  it('keeps ordinary shop and sealed-pack prices unchanged for a prior v2 offer set', () => {
    const seed = 'skip-tag-v2-price-control';
    const base = createAnteRun(seed, 'prep');
    const legacy = { ...base, skipTagOfferVersion: 2 as const, skipTagOffers: createSkipTagOffers(seed, 2), phase: 'playing' as const, turn: 'engine' as const, score: base.goal };
    const cleared = recordEngineOutcome(legacy, 'live', 'v2-price-control-clear');
    const shop = continueCashOut(cleared);
    expect(shop.shopRoyalFavorOfferIds).toEqual([]);
    expect(shop.shopFreshMarketOfferIds).toEqual([]);
    expect(shop.offers.every((offer) => shopOfferPrice(shop, offer.id) === offer.price)).toBe(true);
    expect(shop.packSlots.filter((slot) => slot.status === 'sealed').every((slot) => packOfferPrice(shop, slot.id) === slot.price)).toBe(true);
  });

  it('corrects Fast Track payout on an unchanged schema 29 offer and migrates its receipt safely', () => {
    let seed = '';
    for (let i = 0; i < 100_000; i++) {
      const candidate = `legacy-fast-track-${i}`;
      const offers = createSkipTagOffers(candidate, 1);
      if (offers[0].tagId === 'bounty' && offers[1].tagId === 'fast-track') { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const base = createAnteRun(seed, 'prep');
    const legacy = { ...base, skipTagOfferVersion: 1 as const, skipTagOffers: createSkipTagOffers(seed, 1) };
    const first = skipBlind(legacy, 'legacy-first-skip');
    const second = skipBlind(first, 'legacy-fast-track');
    expect(second.cash).toBe(10);
    expect(second.skipTagOffers).toEqual(legacy.skipTagOffers);
    const schema29 = { ...createSave(second, createGame(second.encounterStartFen)), schema: 29 };
    const migrated = readSave(JSON.stringify(schema29));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 40, run: { skipTagOfferVersion: 1, skipTagOffers: legacy.skipTagOffers, skipTagReceipts: [expect.anything(), expect.objectContaining({ cashDelta: 10 })] } } });
  });

  it('scales each Fast Track payout by all prior skips, including skips using other tags', () => {
    const seed = seedForSequence({ 0: 'treasury', 1: 'fast-track', 3: 'fast-track' });
    const start = { ...createAnteRun(seed, 'prep'), cash: 12 };
    const first = skipBlind(start);
    expect(first.cash).toBe(24);
    expect(skipTagRewardPreview(first, first.skipTagOffers[1])).toContain('+$10 now');
    const second = skipBlind(first);
    expect(second.cash).toBe(34);
    expect(second.skipTagReceipts[1].cashDelta).toBe(10);
    const boss = beginEncounter({ ...second, score: second.goal }, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'skip-sequence-boss-clear', undefined, undefined, 200);
    const nextAnte = leaveShop(continueCashOut(cleared));
    expect(nextAnte).toMatchObject({ encounterIndex: 3, skippedEncounters: 2 });
    const beforeThird = nextAnte.cash;
    expect(skipTagRewardPreview(nextAnte, skipTagOfferFor(nextAnte, 3)!)).toContain('+$15 now');
    const third = skipBlind(nextAnte, 'third-fast-track-skip');
    expect(third.cash - beforeThird).toBe(15);
    expect(third.skipTagReceipts[2].cashDelta).toBe(15);
    expect(skipBlind(third, 'third-fast-track-skip')).toBe(third);
    const reloaded = readSave(serializeSave(createSave(third, createGame(third.encounterStartFen))));
    expect(reloaded).toMatchObject({ kind: 'valid', value: { run: { skippedEncounters: 3, skipTagReceipts: [expect.anything(), expect.anything(), expect.objectContaining({ cashDelta: 15 })] } } });
  });

  it('applies the saved Check Scholar category exactly once and excludes hidden/Capture Bonus categories', () => {
    const base = createAnteRun(seedFor('check-scholar'), 'prep');
    const run = { ...base, masterCards: [{ id: 'evolutionary-scholar:owned', cardId: 'evolutionary-scholar' as const, progress: { kind: 'evolutionary-scholar' as const, chessvolutionUses: 4 } }] };
    const offer = run.skipTagOffers[0];
    expect(offer.category).toBeDefined();
    expect(SKIP_TAG_VISIBLE_CATEGORIES.map((category) => category.name)).toContain(offer.category);
    expect(offer.category).not.toBe('Doubly Disambiguated Bishop Capture Mate');
    expect(offer.category).not.toBe('Capture Bonus');
    const before = run.levels[offer.category!] ?? 1;
    expect(skipTagRewardPreview(run, offer)).toContain(`+3 levels to ${offer.category}`);
    const skipped = skipBlind(run, 'check-scholar-skip');
    expect(skipped.levels[offer.category!]).toBe(before + 3);
    expect(skipped.skipTagReceipts[0]).toMatchObject({ tagId: 'check-scholar', category: offer.category, cashDelta: 0 });
    expect(skipped.masterCards).toEqual(run.masterCards);
    expect(skipped.lastUsedConsumable).toBe(run.lastUsedConsumable);
    expect(skipBlind(skipped, 'check-scholar-skip')).toBe(skipped);
    expect(readSave(serializeSave(createSave(skipped, createGame(skipped.encounterStartFen)))).kind).toBe('valid');
  });

  it('changes the revealed Boss within its tier and preserves the saved no-repeat order', () => {
    const run = createAnteRun(seedFor('change-opponent'), 'prep');
    const offer = run.skipTagOffers[0];
    const currentId = run.boss!.id;
    expect(offer.replacementBossId).toBeDefined();
    expect(offer.replacementBossId).not.toBe(currentId);
    expect(skipTagRewardPreview(run, offer)).toContain('replace the revealed Boss with');
    expect(bossPoolForOrdinal(run.bossOrdinal - 1).some((boss) => boss.id === offer.replacementBossId)).toBe(true);
    const changed = skipBlind(run, 'change-opponent-skip');
    expect(changed.boss?.id).toBe(offer.replacementBossId);
    expect(changed.boss?.id).not.toBe(currentId);
    const schedule = Array.from({ length: 7 }, (_, ordinal) => bossForRunOrdinal(changed.seed, ordinal, changed.bossOrderOverrides).id);
    expect(new Set(schedule).size).toBe(7);
    const restored = readSave(serializeSave(createSave(changed, createGame(changed.encounterStartFen))));
    expect(restored).toMatchObject({ kind: 'valid', value: { run: { boss: { id: offer.replacementBossId }, bossOrderOverrides: changed.bossOrderOverrides, skipTagOffers: changed.skipTagOffers } } });
    const toBoss = skipBlind(changed, 'change-opponent-following-ordinary-skip');
    const bossRun = beginEncounter({ ...toBoss, score: toBoss.goal }, 300);
    const cleared = recordEngineOutcome({ ...bossRun, turn: 'engine' }, 'live', 'changed-boss-clear', undefined, undefined, 400);
    const nextAnte = leaveShop(continueCashOut(cleared));
    expect(nextAnte.encounterIndex).toBe(3);
    expect(nextAnte.boss?.id).toBe(bossForRunOrdinal(nextAnte.seed, 1, nextAnte.bossOrderOverrides).id);
    expect(nextAnte.boss?.id).not.toBe(changed.boss?.id);
  });

  it('refreshes a second Change of Opponent preview and keeps Boss quota and allowance aligned', () => {
    const run = createAnteRun(seedForSequence({ 0: 'change-opponent', 1: 'change-opponent' }), 'prep');
    const initialId = run.boss!.id;
    const first = skipBlind(run, 'change-opponent-first');
    const firstId = first.boss!.id;
    const secondOffer = skipTagOfferFor(first, 1)!;
    expect(firstId).not.toBe(initialId);
    expect(secondOffer.replacementBossId).toBeDefined();
    expect(secondOffer.replacementBossId).not.toBe(firstId);
    expect(skipTagRewardPreview(first, secondOffer)).toContain('replace the revealed Boss with');
    const boss = skipBlind(first, 'change-opponent-second');
    expect(boss.encounterIndex).toBe(2);
    expect(boss.boss?.id).toBe(secondOffer.replacementBossId);
    expect(boss.goal).toBe(bossGoalForEncounter(2, boss.boss?.id));
    expect(boss.checksLeft).toBe(bossCheckAllowance(2, boss.boss?.id));
    expect(new Set(Array.from({ length: 7 }, (_, ordinal) => bossForRunOrdinal(boss.seed, ordinal, boss.bossOrderOverrides).id)).size).toBe(7);
    expect(readSave(serializeSave(createSave(boss, createGame(boss.encounterStartFen)))).kind).toBe('valid');
  });

  it('keeps the final-tier Change of Opponent replacement inside the final pool', () => {
    const seed = seedForSequence({ 21: 'change-opponent' });
    const base = createAnteRun(seed, 'prep');
    const currentBoss = bossForOrdinal(seed, 7).id;
    const position = buildEncounterPosition(base.army, 21, bossOpponentPieces(currentBoss, 21));
    if ('reason' in position) throw new Error(position.reason);
    const finalAnte = { ...base, ante: 8, encounterIndex: 21, match: 'Your Friend' as const, goal: encounterAt(21).goal, boss: initialBossState(currentBoss), bossOrdinal: 8, encounterStartFen: position.fen, encounterStartBoardIds: position.boardIds, boardIds: position.boardIds };
    const offer = skipTagOfferFor(finalAnte, 21)!;
    expect(bossPoolForOrdinal(7).some((boss) => boss.id === offer.replacementBossId)).toBe(true);
    expect(offer.replacementBossId).not.toBe(currentBoss);
    const changed = skipBlind(finalAnte, 'final-tier-change-opponent');
    expect(changed.boss?.id).toBe(offer.replacementBossId);
    expect(changed.bossOrdinal).toBe(8);
    expect(readSave(serializeSave(createSave(changed, createGame(changed.encounterStartFen)))).kind).toBe('valid');
  });

  it('applies Treasury from the pre-skip bankroll and caps the addition at $40', () => {
    const low = { ...createAnteRun(seedFor('treasury'), 'prep'), cash: 18 };
    expect(skipBlind(low).cash).toBe(36);
    const high = { ...low, cash: 125 };
    expect(skipBlind(high).cash).toBe(165);
  });

  it('keeps Bounty pending through ordinary skips and pays $25 only on a genuine Boss clear', () => {
    const first = createAnteRun(seedFor('bounty'), 'prep');
    const skippedSmall = skipBlind(first);
    const skippedBig = skipBlind(skippedSmall);
    expect(skippedSmall).toMatchObject({ cash: 0, pendingSkipBountyOfferIds: [first.skipTagOffers[0].id], skippedEncounters: 1 });
    const secondTagDelta = first.skipTagOffers[1].tagId === 'fast-track' ? 10 : first.skipTagOffers[1].tagId === 'treasury' ? 0 : 0;
    expect(skippedBig).toMatchObject({ encounterIndex: 2, match: 'Boss', cash: secondTagDelta, pendingSkipBountyOfferIds: [first.skipTagOffers[0].id], skippedEncounters: 2 });
    const bossPrep = { ...skippedBig, boss: initialBossState('the-crusader'), score: skippedBig.goal };
    const boss = beginEncounter(bossPrep, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'boss-clear', undefined, undefined, 200);
    expect(cleared).toMatchObject({ phase: 'cashout', cashOutBreakdown: { skipTagBountyBonus: 25, total: expect.any(Number) }, pendingSkipBountyOfferIds: [] });
    expect(cleared.cash).toBe(skippedBig.cash);
    const saved = readSave(serializeSave(createSave(cleared, createGame(cleared.encounterStartFen))));
    expect(saved).toMatchObject({ kind: 'valid', value: { run: { cashOutBreakdown: { skipTagBountyBonus: 25 } } } });
    const collected = continueCashOut(cleared);
    expect(continueCashOut(collected).cash).toBe(collected.cash);
  });

  it('pays each distinct Bounty offer once when both ordinary encounter tags are Bounty', () => {
    let seed = '';
    for (let i = 0; i < 10_000; i++) {
      const candidate = `skip-double-bounty-${i}`;
      const offers = createAnteRun(candidate, 'prep').skipTagOffers;
      if (offers[0].tagId === 'bounty' && offers[1].tagId === 'bounty') { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const start = createAnteRun(seed, 'prep');
    const one = skipBlind(start);
    const two = skipBlind(one);
    expect(two.pendingSkipBountyOfferIds).toEqual([start.skipTagOffers[0].id, start.skipTagOffers[1].id]);
    const boss = beginEncounter({ ...two, boss: initialBossState('the-crusader'), score: two.goal }, 100);
    const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'double-bounty-clear', undefined, undefined, 200);
    expect(cleared.cashOutBreakdown?.skipTagBountyBonus).toBe(50);
    expect(cleared.pendingSkipBountyOfferIds).toEqual([]);
  });

  it('does not pay a pending Bounty on a drawn Boss and rejects Boss skips', () => {
    const run = createAnteRun(seedForSequence({ 0: 'bounty' }), 'prep');
    const skipped = skipBlind(run);
    const atBoss = skipBlind(skipped);
    const bossPrep = { ...atBoss, boss: initialBossState('the-crusader') };
    expect(skipBlind(bossPrep)).toMatchObject({ encounterIndex: 2, match: 'Boss', cash: skipped.cash, message: expect.stringContaining('cannot be skipped') });
    const drawn = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine' }, 'draw', 'boss-draw', undefined, undefined, 200);
    expect(drawn).toMatchObject({ phase: 'cashout', cashOut: 0, cashOutBreakdown: { skipTagBountyBonus: 0 }, pendingSkipBountyOfferIds: [] });
    const lost = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine', score: 0 }, 'checkmate', 'boss-loss', undefined, undefined, 200);
    expect(lost).toMatchObject({ phase: 'lost', cash: skipped.cash, pendingSkipBountyOfferIds: expect.any(Array) });
  });

  it('awards deterministic Uncommon and Rare Master Card offers in existing next-shop slots with explicit free purchase', () => {
    const findSeed = (tagId: 'rising-star' | 'grandmaster') => {
      for (let i = 0; i < 20_000; i++) {
        const candidate = `skip-master-${tagId}-${i}`;
        const offers = createSkipTagOffers(candidate, 6);
        const first = offers.find((offer) => offer.encounterIndex === 0)?.tagId;
        const second = offers.find((offer) => offer.encounterIndex === 1)?.tagId;
        if (first === tagId && !['fast-track', 'treasury', 'reinforcements', 'masterclass', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge', 'rising-star', 'grandmaster', 'enchanted-master'].includes(second ?? '') && bossForRunOrdinal(candidate, 0).id !== 'the-clock') return candidate;
      }
      throw new Error(`No seed for ${tagId}`);
    };
    for (const tagId of ['rising-star', 'grandmaster'] as const) {
      const seed = findSeed(tagId);
      const baseStart = createAnteRun(seed, 'prep');
      const start = { ...baseStart, skipTagOfferVersion: 6 as const, skipTagOffers: createSkipTagOffers(seed, 6) };
      const offer = start.skipTagOffers[0];
      const rewardId = skipTagMasterCardReward(seed, offer.id, tagId);
      expect(rewardId).not.toBeNull();
      expect(eligibleMasterPackCards()).toContain(rewardId);
      expect(skipTagRewardPreview(start, offer)).toContain(rewardId ? (awaitImportName(rewardId)) : '');
      const alreadyOwned = skipBlind({ ...start, masterCards: [{ id: 'already-owned-before-skip', cardId: rewardId! }] }, `${tagId}:owned-skip`);
      expect(alreadyOwned.skipTagReceipts.at(-1)?.masterCardRewardId).toBe(rewardId);
      const filledCards = [rewardId!, ...eligibleMasterPackCards().filter((id) => id !== rewardId).slice(0, 4)].map((cardId, index) => ({ id: `full-before-skip:${index}`, cardId }));
      const fullAtSkip = skipBlind({ ...start, masterCards: filledCards }, `${tagId}:capacity-skip`);
      expect(fullAtSkip.skipTagReceipts.at(-1)?.masterCardRewardId).toBe(rewardId);
      const skipped = skipBlind(start, `${tagId}:skip`);
      expect(skipped.skipTagReceipts.at(-1)).toMatchObject({ tagId, masterCardRewardId: rewardId, cashDelta: 0 });
      expect(skipped.pendingSkipMasterCardOfferIds).toEqual([offer.id]);
      // A receipt is authoritative once committed. Simulate a catalog whose eligibility
      // ordering changed after the skip and verify it keeps the saved identity.
      const expectedRarity = tagId === 'rising-star' ? 'uncommon' : 'rare';
      const committedRewardId = eligibleMasterPackCards().find((id) => id !== rewardId && MASTER_CARD_REGISTRY[id].rarity === expectedRarity)!;
      const committed = { ...skipped, skipTagReceipts: skipped.skipTagReceipts.map((receipt) => receipt.offerId === offer.id ? { ...receipt, masterCardRewardId: committedRewardId } : receipt) };
      expect(readSave(serializeSave(createSave(committed, createGame(committed.encounterStartFen)))).kind).toBe('valid');
      const atBoss = skipBlind(committed, `${tagId}:second-skip`);
      const boss = beginEncounter({ ...atBoss, boss: initialBossState('the-crusader'), score: atBoss.goal }, 100);
      const cleared = recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', `${tagId}:boss-clear`, undefined, undefined, 200);
      const shop = continueCashOut(cleared);
      const regularOnlyShop = continueCashOut({ ...cleared, pendingSkipMasterCardOfferIds: [] });
      const cardOffer = shop.offers.find((candidate) => candidate.kind === 'master-card' && candidate.skipTagRewardOfferId === offer.id);
      expect(shop.offers).toHaveLength(2);
      expect(cardOffer).toMatchObject({ kind: 'master-card', cardId: committedRewardId, price: 0 });
      expect(shopOfferPrice(shop, cardOffer!.id)).toBe(0);
      expect(shop.randomCounters.shop).toBe((start.randomCounters.shop ?? 0) + 6);
      expect(shop.randomCounters).toEqual(regularOnlyShop.randomCounters);
      expect(shop.offers.filter((candidate) => candidate.id !== cardOffer!.id)).toEqual(regularOnlyShop.offers.slice(1));
      const reloaded = readSave(serializeSave(createSave(shop, createGame(shop.encounterStartFen))));
      expect(reloaded, reloaded.kind === 'invalid' ? reloaded.reason : '').toMatchObject({ kind: 'valid', value: { run: { shopSkipMasterCardOfferIds: [offer.id], pendingSkipMasterCardOfferIds: [offer.id] } } });
      const restored = reloaded.kind === 'valid' ? reloaded.value.run : shop;
      const bought = purchaseShopOffer(restored, cardOffer!.id);
      expect(bought.masterCards.at(-1)?.cardId).toBe(committedRewardId);
      expect(bought.cash).toBe(shop.cash);
      expect(bought.pendingSkipMasterCardOfferIds).toEqual([]);
      expect(bought.consumedSkipMasterCardOfferIds).toEqual([offer.id]);
      expect(readSave(serializeSave(createSave(bought, createGame(bought.encounterStartFen)))).kind).toBe('valid');
    }
  });

  it('keeps failed free-card purchases pending and warns before voluntary reroll discards only visible rewards', () => {
    const seed = (() => { for (let i = 0; i < 20_000; i++) { const candidate = `skip-master-full-${i}`; if (createSkipTagOffers(candidate, 6)[0].tagId === 'rising-star' && !['fast-track', 'treasury', 'reinforcements', 'masterclass', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge', 'rising-star', 'grandmaster'].includes(createSkipTagOffers(candidate, 6)[1].tagId)) return candidate; } throw new Error('No Rising Star seed'); })();
    const baseStart = createAnteRun(seed, 'prep');
    const start = { ...baseStart, skipTagOfferVersion: 6 as const, skipTagOffers: createSkipTagOffers(seed, 6) };
    const skipped = skipBlind(start, 'full-master-skip');
    const cardId = skipTagMasterCardReward(seed, start.skipTagOffers[0].id, 'rising-star')!;
    const atBoss = skipBlind(skipped, 'full-master-second-skip');
    const boss = beginEncounter({ ...atBoss, boss: initialBossState('the-crusader'), score: atBoss.goal }, 100);
    const shop = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'full-master-boss-clear', undefined, undefined, 200));
    const offer = shop.offers.find((candidate) => candidate.kind === 'master-card' && candidate.skipTagRewardOfferId)!;
    const full = { ...shop, masterCards: [...shop.masterCards, ...eligibleMasterPackCards().filter((id) => id !== cardId).slice(0, 5).map((id, index) => ({ id: `owned:${index}`, cardId: id }))] };
    const rejected = purchaseShopOffer(full, offer.id);
    expect(rejected.pendingSkipMasterCardOfferIds).toEqual([start.skipTagOffers[0].id]);
      expect(rejected.masterCards).toEqual(full.masterCards);
    const rerolled = rerollShop(shop);
    expect(rerolled.pendingSkipMasterCardOfferIds).toEqual([]);
    expect(rerolled.consumedSkipMasterCardOfferIds).toEqual([start.skipTagOffers[0].id]);
    expect(rerolled.message).toContain('discarded and will not regenerate');
    expect(rerolled.shopSkipMasterCardOfferIds).toEqual([]);
    expect(rerolled.randomCounters.shop).toBe((shop.randomCounters.shop ?? 0) + 6);
    expect(readSave(serializeSave(createSave(rerolled, createGame(rerolled.encounterStartFen)))).kind).toBe('valid');
  });

  it('preserves Master Card rewards beyond two existing shop slots and leaves them pending after visible claims or rerolls', () => {
    let seed = '';
    for (let i = 0; i < 100_000; i++) {
      const candidate = `skip-master-three-${i}`;
      const offers = createSkipTagOffers(candidate, 6);
      const tags = [0, 1, 3].map((index) => offers.find((offer) => offer.encounterIndex === index)?.tagId);
      const fifth = offers.find((offer) => offer.encounterIndex === 4)?.tagId;
      if (tags.every((tag) => tag === 'rising-star' || tag === 'grandmaster') && !['reinforcements', 'masterclass', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge', 'enchanted-master'].includes(fifth ?? '') && bossForRunOrdinal(candidate, 0).id !== 'the-clock') { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const baseRun = createAnteRun(seed, 'prep');
    let run: AnteRun = { ...baseRun, skipTagOfferVersion: 6, skipTagOffers: createSkipTagOffers(seed, 6) };
    const rewardIds = [0, 1, 3].map((index) => run.skipTagOffers.find((offer) => offer.encounterIndex === index)!.id);
    run = skipBlind(run, 'three-rewards-skip-0');
    run = skipBlind(run, 'three-rewards-skip-1');
    let boss = beginEncounter({ ...run, score: run.goal }, 100);
    run = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'three-rewards-boss-0', undefined, undefined, 200));
    expect(run.shopSkipMasterCardOfferIds).toEqual(rewardIds.slice(0, 2));
    run = leaveShop(run);
    run = skipBlind(run, 'three-rewards-skip-3');
    run = skipBlind(run, 'three-rewards-skip-4');
    boss = beginEncounter({ ...run, score: run.goal }, 300);
    run = continueCashOut(recordEngineOutcome({ ...boss, turn: 'engine' }, 'live', 'three-rewards-boss-1', undefined, undefined, 400));
    expect(run.offers.filter((offer) => offer.kind === 'master-card' && offer.skipTagRewardOfferId)).toHaveLength(2);
    expect(run.pendingSkipMasterCardOfferIds).toEqual(rewardIds);
    expect(readSave(serializeSave(createSave(run, createGame(run.encounterStartFen)))).kind).toBe('valid');
    const visible = run.offers.find((offer) => offer.kind === 'master-card' && offer.skipTagRewardOfferId)!;
    const duplicate = { ...run, masterCards: [...run.masterCards, { id: 'already-owned', cardId: (visible as Extract<typeof visible, { kind: 'master-card' }>).cardId }] };
    expect(purchaseShopOffer(duplicate, visible.id).pendingSkipMasterCardOfferIds).toEqual(rewardIds);
    const claimed = purchaseShopOffer(run, visible.id);
    expect(claimed.pendingSkipMasterCardOfferIds).toHaveLength(2);
    const rerolled = rerollShop(claimed);
    expect(rerolled.pendingSkipMasterCardOfferIds).toEqual([rewardIds[2]]);
    expect(rerolled.consumedSkipMasterCardOfferIds).toContain(rewardIds[1]);
    expect(rerolled.shopSkipMasterCardOfferIds).toEqual([]);
    expect(readSave(serializeSave(createSave(rerolled, createGame(rerolled.encounterStartFen)))).kind).toBe('valid');
  });

});
