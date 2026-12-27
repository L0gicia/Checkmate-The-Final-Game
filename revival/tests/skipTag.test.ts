import { describe, expect, it } from 'vitest';
import { createAnteRun, beginEncounter, continueCashOut, createSkipTagOffers, leaveShop, skipBlind, skipTagOfferFor, skipTagRewardPreview, recordEngineOutcome, SKIP_TAG_VISIBLE_CATEGORIES, shopOfferPrice, packOfferPrice, packOfferBlockReason, shopRerollCost, rerollShop, purchaseShopOffer, buyPack, type SkipTagId } from '../src/roguelike/anteRun';
import { bossCheckAllowance, bossForOrdinal, bossForRunOrdinal, bossGoalForEncounter, bossOpponentPieces, bossPoolForOrdinal, initialBossState } from '../src/roguelike/bosses';
import { createGame } from '../src/game';
import { buildEncounterPosition } from '../src/roguelike/army';
import { encounterAt } from '../src/roguelike/progression';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';

function seedFor(tagId: SkipTagId, encounterIndex = 0): string {
  for (let i = 0; i < 10_000; i++) {
    const seed = `skip-tag-${encounterIndex}-${i}`;
    if (createSkipTagOffers(seed, 3).find((offer) => offer.encounterIndex === encounterIndex)?.tagId === tagId) return seed;
  }
  throw new Error(`No deterministic seed found for ${tagId}.`);
}

function seedForSequence(expected: Partial<Record<number, SkipTagId>>): string {
  for (let i = 0; i < 100_000; i++) {
    const seed = `skip-tag-sequence-${i}`;
    const offers = createSkipTagOffers(seed, 3);
    if (Object.entries(expected).every(([index, tagId]) => offers.find((offer) => offer.encounterIndex === Number(index))?.tagId === tagId)) return seed;
  }
  throw new Error('No deterministic seed found for requested Skip Tag sequence.');
}

describe('owner-approved ordinary Skip Tags', () => {
  it('persists one deterministic, unfiltered tag for every ordinary encounter offer', () => {
    const first = createAnteRun('skip-tags-stable', 'prep');
    const reloaded = readSave(serializeSave(createSave(first, createGame(first.encounterStartFen))));
    expect(first.skipTagOfferVersion).toBe(3);
    expect(first.skipTagOffers).toHaveLength(16);
    expect(first.skipTagOffers.map((offer) => offer.encounterIndex)).not.toContain(2);
    expect(first.skipTagOffers).toEqual(createAnteRun('skip-tags-stable', 'prep').skipTagOffers);
    expect(reloaded).toMatchObject({ kind: 'valid', value: { run: { skipTagOffers: first.skipTagOffers } } });
    expect(first.randomCounters).toEqual({});
    expect(createAnteRun('dev-skip-check-scholar-12', 'prep').skipTagOffers[0].tagId).toBe('check-scholar');
    expect(createAnteRun('dev-skip-change-opponent-6', 'prep').skipTagOffers[0].tagId).toBe('change-opponent');
    expect(createAnteRun('dev-skip-royal-favor-1', 'prep').skipTagOffers[0].tagId).toBe('royal-favor');
    expect(createAnteRun('dev-skip-fresh-market-3', 'prep').skipTagOffers[0].tagId).toBe('fresh-market');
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

  it('migrates a schema 28 save into fixed tag offers without advancing gameplay RNG', () => {
    const current = createSave(createAnteRun('skip-tag-v28', 'prep'), createGame());
    const old = { ...current, schema: 28, run: { ...current.run } } as unknown as Record<string, unknown>;
    delete (old.run as Record<string, unknown>).skipTagOfferVersion;
    delete (old.run as Record<string, unknown>).skipTagOffers;
    delete (old.run as Record<string, unknown>).skipTagReceipts;
    delete (old.run as Record<string, unknown>).pendingSkipBountyOfferIds;
    delete (old.run as Record<string, unknown>).skippedEncounters;
    const migrated = readSave(JSON.stringify(old));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 31, run: { skipTagOfferVersion: 1, skippedEncounters: 0, skipTagReceipts: [], pendingSkipBountyOfferIds: [] } } });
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
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 31, run: { skipTagOfferVersion: 1, skipTagOffers: run.skipTagOffers } } });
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
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 31, run: { skipTagOfferVersion: 2, skipTagOffers: legacy.skipTagOffers, pendingRoyalFavorOfferIds: [], pendingFreshMarketOfferIds: [], paidRerollsThisShop: 0 } } });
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
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 31, run: { skipTagOfferVersion: 1, skipTagOffers: legacy.skipTagOffers, skipTagReceipts: [expect.anything(), expect.objectContaining({ cashDelta: 10 })] } } });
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
    const run = createAnteRun(seedFor('bounty'), 'prep');
    const skipped = skipBlind(run);
    const atBoss = skipBlind(skipped);
    const bossPrep = { ...atBoss, boss: initialBossState('the-crusader') };
    expect(skipBlind(bossPrep)).toMatchObject({ encounterIndex: 2, match: 'Boss', cash: skipped.cash, message: expect.stringContaining('cannot be skipped') });
    const drawn = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine' }, 'draw', 'boss-draw', undefined, undefined, 200);
    expect(drawn).toMatchObject({ phase: 'cashout', cashOut: 0, cashOutBreakdown: { skipTagBountyBonus: 0 }, pendingSkipBountyOfferIds: [] });
    const lost = recordEngineOutcome({ ...beginEncounter(bossPrep, 100), turn: 'engine', score: 0 }, 'checkmate', 'boss-loss', undefined, undefined, 200);
    expect(lost).toMatchObject({ phase: 'lost', cash: skipped.cash, pendingSkipBountyOfferIds: expect.any(Array) });
  });
});
