import { describe, expect, it } from 'vitest';
import { Chess, type Square } from 'chess.js';
import { createGame } from '../src/game';
import { applyRunMoveIdentity, beginEncounter, benchRunPiece, buyPack, buyVoucherOffer, CASHOUT_VOUCHER_OFFER, eligiblePackConsumables, PACK_FAMILY_DEFINITIONS, choosePackConsumable, choosePackConsumables, continueCashOut, createAnteRun, deployRunPiece, getAnteVoucherOffer, leaveShop, purchaseRecruitAt, purchaseShopOffer, recordEngineOutcome, repositionRunPiece, SHOP_OFFERS, useConsumable, type AnteRun, type Consumable } from '../src/roguelike/anteRun';
import { armyAtEncounterStart, buildEncounterPosition, recruitTemperedRook } from '../src/roguelike/army';
import { encounterAt } from '../src/roguelike/progression';
import { createSave, readSave, restoreGame, serializeSave, SAVE_VERSION } from '../src/roguelike/save';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { bossForOrdinal, bossOpponentPieces, initialBossState } from '../src/roguelike/bosses';
import { seededValue } from '../src/roguelike/seeded';

function roundTrip(run: AnteRun, game = createGame()) {
  const result = readSave(serializeSave(createSave(run, game)));
  if (result.kind !== 'valid') throw new Error(result.kind === 'invalid' ? result.reason : 'Expected saved value');
  expect(result.kind).toBe('valid');
  return { run: result.value.run, game: restoreGame(result.value) };
}

function legacyChaturangaPack(run: AnteRun): AnteRun {
  const first = run.packSlots[0];
  const forced = { ...first, family: 'chaturanga' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] };
  return { ...run, packSlots: [forced, run.packSlots[1]], packOfferId: forced.id, packOfferSold: false, packOffers: [], packMasterOffers: [], packPieceOffers: [] };
}

describe('versioned local run persistence', () => {
  it('persists Master Card Aura identity and migrates schema 34 cards without one', () => {
    const owned = { ...createAnteRun('master-aura-save', 'prep'), masterCards: [
      { id: 'aura-natural', cardId: 'tempo' as const, auraId: 'natural' as const },
      { id: 'aura-rainbow', cardId: 'sharp-eye' as const, auraId: 'rainbow' as const },
    ] };
    expect(roundTrip(owned).run.masterCards).toEqual(owned.masterCards);

    const previous = createSave({ ...owned, masterCards: [{ id: 'legacy-card', cardId: 'tempo' }] }, createGame());
    (previous as unknown as { schema: number }).schema = 34;
    const prior = readSave(JSON.stringify(previous));
    expect(prior).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { masterCards: [{ id: 'legacy-card', cardId: 'tempo' }] } } });

    const invalid = createSave(owned, createGame());
    (invalid.run.masterCards[0] as unknown as { auraId: string }).auraId = 'glitched';
    expect(readSave(serializeSave(invalid)).kind).toBe('invalid');
  });

  it('migrates schema 17 history fields fail-closed and round-trips new encounter counters', () => {
    const source = createSave(beginEncounter(createAnteRun('rare-history-save', 'prep')), createGame());
    const prior = structuredClone(source) as unknown as Record<string, unknown>;
    prior.schema = 17;
    const oldRun = prior.run as Record<string, unknown>;
    delete oldRun.lastScoredCheckPieceType; delete oldRun.houYifanSwitchCount; delete oldRun.ordinaryQuietWhiteMovesThisEncounter; delete oldRun.whitePieceLossesThisEncounter; delete oldRun.whitePieceLossEventIds;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated.kind, migrated.kind === 'invalid' ? migrated.reason : '').toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run).toMatchObject({ lastScoredCheckPieceType: null, houYifanSwitchCount: null, ordinaryQuietWhiteMovesThisEncounter: null, whitePieceLossesThisEncounter: null, whitePieceLossEventIds: [] });
    const version18 = structuredClone(source) as unknown as Record<string, unknown>; version18.schema = 18; const v18run = version18.run as Record<string, unknown>; delete v18run.encounterStartBoardIds; delete v18run.blackMovedPieceIds;
    const oldMorhpy = readSave(JSON.stringify(version18)); expect(oldMorhpy.kind).toBe('valid'); if (oldMorhpy.kind === 'valid') expect(oldMorhpy.value.run).toMatchObject({ encounterStartBoardIds: null, blackMovedPieceIds: null });
    const live = { ...source.run, encounterStartBoardIds: { ...source.run.encounterStartBoardIds! }, blackMovedPieceIds: ['black:0:back:b8'], lastScoredCheckPieceType: 'n' as const, houYifanSwitchCount: 2, ordinaryQuietWhiteMovesThisEncounter: 5, whitePieceLossesThisEncounter: 3, whitePieceLossEventIds: ['encounter:event:piece'] };
    expect(roundTrip(live).run).toMatchObject({ lastScoredCheckPieceType: 'n', houYifanSwitchCount: 2, ordinaryQuietWhiteMovesThisEncounter: 5, whitePieceLossesThisEncounter: 3, whitePieceLossEventIds: ['encounter:event:piece'], blackMovedPieceIds: ['black:0:back:b8'] });
  });

  it('persists Castle, Promotion and Shatter Insurance event evidence and fails closed on schema 16 migration', () => {
    const run = { ...createAnteRun('event-history-save', 'playing'), castledThisEncounter: true, promotedWhitePieceIds: ['white:p:e2'], shatterInsurancePaidEncounterIndex: 2 };
    expect(roundTrip(run).run).toMatchObject({ castledThisEncounter: true, promotedWhitePieceIds: ['white:p:e2'], shatterInsurancePaidEncounterIndex: 2 });
    const legacy = createSave(createAnteRun('schema-sixteen-history', 'playing'), createGame());
    const legacyRun = legacy.run as unknown as Record<string, unknown>;
    delete legacyRun.castledThisEncounter; delete legacyRun.promotedWhitePieceIds; delete legacyRun.shatterInsurancePaidEncounterIndex;
    const migrated = readSave(JSON.stringify({ ...legacy, schema: 16 }));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { castledThisEncounter: null, promotedWhitePieceIds: null, shatterInsurancePaidEncounterIndex: null } } });
  });

  it('round trips reviewed growth and Dagger sacrifice state on the owning card instances', () => {
    const run = { ...createAnteRun('uncommon-growth-save', 'prep'), masterCards: [
      { id: 'crown:owned', cardId: 'shattered-crown' as const, progress: { kind: 'shattered-crown' as const, destroyedWhitePieceIds: ['white:r:a1'] } },
      { id: 'bounty:owned', cardId: 'bounty-hunter-tally' as const, progress: { kind: 'bounty-hunter-tally' as const, capturedBlackPieceIds: ['0:black:0:back:c6'] } },
      { id: 'dagger:owned', cardId: 'dagger-of-greater-good' as const, progress: { kind: 'dagger-of-greater-good' as const, sacrificedCardIds: ['neighbor:owned'], sacrificedSellValue: 3 } },
    ] };
    const restored = readSave(serializeSave(createSave(run, createGame(run.encounterStartFen))));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(run.masterCards);
  });
  it('round-trips per-instance growth and migrates schema 14 with zero inferred progress', () => {
    const run = { ...createAnteRun('growth-card-save', 'prep'), masterCards: [
      { id: 'evolutionary-scholar:owned', cardId: 'evolutionary-scholar' as const, progress: { kind: 'evolutionary-scholar' as const, chessvolutionUses: 4 } },
      { id: 'checkmate-collector:owned', cardId: 'checkmate-collector' as const, progress: { kind: 'checkmate-collector' as const, winningMates: 3 } },
      { id: 'opening-book:owned', cardId: 'opening-book' as const, progress: { kind: 'opening-book' as const, growth: 3, lastEncounterIndex: 0 } },
      { id: 'shopkeepers-favor:owned', cardId: 'shopkeepers-favor' as const, progress: { kind: 'shopkeepers-favor' as const, rerollCashSpent: 14 } },
    ] };
    expect(roundTrip(run).run.masterCards).toEqual(run.masterCards);
    const invalidProgress = { ...run, masterCards: [{ id: 'evolutionary-scholar:bad', cardId: 'evolutionary-scholar' as const, progress: { kind: 'evolutionary-scholar' as const, chessvolutionUses: 16 } }] };
    expect(readSave(serializeSave(createSave(invalidProgress, createGame()))).kind).toBe('invalid');
    const schemaFourteen = { ...createSave({ ...run, masterCards: [{ id: 'opening-book:legacy', cardId: 'opening-book' as const }] }, createGame()), schema: 14 };
    const migrated = readSave(JSON.stringify(schemaFourteen));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION } });
    if (migrated.kind === 'valid') expect(migrated.value.run.masterCards[0].progress).toBeUndefined();
  });

  it('round-trips Ian Nepomniachtchi scaling independently by owned instance and rejects invalid progress', () => {
    const run = { ...createAnteRun('ian-nepomniatchi-save', 'prep'), masterCards: [
      { id: 'ian:first', cardId: 'ian-nepomniatchi' as const, progress: { kind: 'nepomniatchi-scaling' as const, additiveMultiplier: 8 } },
      { id: 'ian:second', cardId: 'ian-nepomniatchi' as const },
    ] };
    expect(roundTrip(run).run.masterCards).toEqual(run.masterCards);
    const invalid = { ...run, masterCards: [{ ...run.masterCards[0], progress: { kind: 'nepomniatchi-scaling' as const, additiveMultiplier: -1 } }] };
    expect(readSave(serializeSave(createSave(invalid, createGame()))).kind).toBe('invalid');
  });

  it('persists exact scored-category counts and marks older schema 10 history unknown', () => {
    const fresh = { ...createAnteRun('category-guide-save', 'prep'), categoryPlayCounts: { 'Direct Check': 2 }, categoryCountsComplete: true };
    expect(roundTrip(fresh).run).toMatchObject({ categoryPlayCounts: { 'Direct Check': 2 }, categoryCountsComplete: true });
    const prior = { ...createSave(createAnteRun('category-guide-legacy', 'prep'), createGame()), schema: 10 as const } as Record<string, unknown>;
    const priorRun = prior.run as Record<string, unknown>;
    delete priorRun.categoryPlayCounts; delete priorRun.categoryCountsComplete;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { categoryPlayCounts: {}, categoryCountsComplete: false } } });
  });

  it('round-trips the progressed Inquisition Boss snapshot from the reported legal line', () => {
    const seed = 'reported-inquisition-boss-roundtrip';
    const base = createAnteRun(seed, 'prep');
    const bishopId = 'white:b:f1';
    const pieces = { ...base.army.pieces,
      [bishopId]: { ...base.army.pieces[bishopId], editionId: 'glass' as const, modifierIds: ['glass'] },
    };
    const arranged = repositionRunPiece(base, bishopId, 'b3');
    let run: AnteRun = { ...arranged, encounterIndex: 2, ante: 1, match: 'Boss', goal: encounterAt(2).goal, phase: 'prep',
      boss: initialBossState('the-inquisition'), bossHistory: ['the-inquisition'], bossOrdinal: 0, cash: 0,
      army: { ...arranged.army, pieces },
    };
    const started = beginEncounter(run);
    run = { ...started, score: 0, checksLeft: 4, movesLeft: 50,
      processedEventIds: [...started.processedEventIds, 'qa:previous-ordinary-skip'],
      masterCards: [{ id: 'qa:true-rook', cardId: 'rook-tempering' }],
    };
    const game = createGame(run.encounterStartFen);
    const white = (from: string, to: string, id: string) => {
      const result = commitSoloPlayerMove(run, game, from as Square, to as Square, undefined, id);
      if (!result) throw new Error(`Expected legal White move ${from}-${to}; run ${run.phase}/${run.turn}, board ${game.turn()}, ${game.fen()}`);
      run = result.run;
    };
    const black = (from: string, to: string, id: string) => {
      const move = game.move(from, to);
      if (!move) throw new Error(`Expected legal Black move ${from}-${to}`);
      const identified = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: move.from, to: move.to, color: 'b', flags: move.flags });
      if (!identified) throw new Error(`Expected tracked Black move ${from}-${to}`);
      run = recordEngineOutcome({ ...identified, turn: 'engine' }, 'live', id);
    };
    white('b3', 'f7', 'qa:bxf7');
    black('g6', 'f7', 'qa:black-bxf7');
    white('e2', 'e4', 'qa:e4');
    black('d7', 'd6', 'qa:d6');
    white('d1', 'h5', 'qa:qh5');
    black('f7', 'h5', 'qa:bxh5');
    white('g1', 'f3', 'qa:nf3');
    black('c8', 'h3', 'qa:bh3');
    white('d2', 'd3', 'qa:d3');
    black('h6', 'c1', 'qa:bxc1');
    expect(run).toMatchObject({ phase: 'playing', match: 'Boss', score: 138, movesLeft: 45, checksLeft: 3, turn: 'player' });
    expect(run.army.pieces[bishopId]).toMatchObject({ status: 'captured', editionId: 'glass' });
    expect(run.army.capturedIds).toEqual(['white:b:f1', 'white:q:d1', 'white:b:c1']);
    expect(game.history()).toEqual(['Bxf7+', 'Bxf7', 'e4', 'd6', 'Qh5', 'Bxh5', 'Nf3', 'Bh3', 'd3', 'Bxc1']);
    expect(game.fen()).toBe('rn1qkbnr/ppp1p1pp/bb1p4/7b/4P3/3P1N1b/PPP2PPP/RNb1K2R w KQkq - 0 6');
    expect(run.masterCards).toContainEqual({ id: 'qa:true-rook', cardId: 'rook-tempering' });
    const raw = serializeSave(createSave(run, game));
    const read = readSave(raw);
    expect(read.kind).toBe('valid');
    if (read.kind !== 'valid') throw new Error(read.kind === 'invalid' ? read.reason : 'Expected the Boss save to exist.');
    const restored = restoreGame(read.value);
    expect(read.value.run).toMatchObject({ phase: 'playing', match: 'Boss', score: 138, movesLeft: 45, checksLeft: 3, turn: 'player' });
    expect(read.value.run.army.pieces[bishopId]).toMatchObject({ status: 'captured', editionId: 'glass' });
    expect(read.value.run.army.capturedIds).toEqual(['white:b:f1', 'white:q:d1', 'white:b:c1']);
    expect(read.value.run.masterCards).toContainEqual({ id: 'qa:true-rook', cardId: 'rook-tempering' });
    expect(read.value.run.processedEventIds).toContain('qa:previous-ordinary-skip');
    expect(restored.history()).toEqual(game.history());
    expect(restored.history()).toEqual(['Bxf7+', 'Bxf7', 'e4', 'd6', 'Qh5', 'Bxh5', 'Nf3', 'Bh3', 'd3', 'Bxc1']);
    expect(restored.fen()).toBe(game.fen());
    expect(restored.fen()).toBe('rn1qkbnr/ppp1p1pp/bb1p4/7b/4P3/3P1N1b/PPP2PPP/RNb1K2R w KQkq - 0 6');
  });

  it('persists the exact three Greed destructions and one $25 credit across reload', () => {
    const base = { ...createAnteRun('greed-save', 'prep'), phase: 'prep' as const, cash: 7, consumables: ['Cards of Chess: Greed'] as Consumable[] };
    const used = useConsumable(base, 0, undefined, false, 'greed-save:event');
    const ids = used.army.destroyedIds.filter((id) => base.army.pieces[id]?.status !== 'destroyed');
    const restored = roundTrip(used, createGame(used.encounterStartFen)).run;
    expect(restored.cash).toBe(32);
    expect(restored.army.destroyedIds.filter((id) => ids.includes(id))).toEqual(expect.arrayContaining(ids));
    expect(ids).toHaveLength(3);
    expect(restored.consumables).toEqual([]);
    expect(restored.processedEventIds).toContain('greed-save:event');
    expect(useConsumable(restored, 0, undefined, false, 'greed-save:event')).toBe(restored);
  });
  it('round-trips prep, player turn and a pending engine move without duplicating score or move use', () => {
    const prep = { ...createAnteRun('persist-seed'), phase: 'prep' as const, turn: 'done' as const };
    expect(roundTrip(prep).run.phase).toBe('prep');
    const player = beginEncounter(prep);
    expect(roundTrip(player).run.turn).toBe('player');
    const board = createGame();
    const pending = commitSoloPlayerMove(player, board, 'e2', 'e4', undefined, 'persist:e4')!.run;
    const restored = roundTrip(pending, board);
    expect(restored.game.history()).toEqual(['e4']);
    expect(restored.run).toMatchObject({ turn: 'engine', movesLeft: 99, moveAllowance: 100, score: 0, processedEventIds: ['persist:e4'] });
  });

  it('persists an active boss counter and award state without changing the board', () => {
    const playing = { ...beginEncounter(createAnteRun('boss-save', 'prep')), masterCards: [{ id: 'mc:rook', cardId: 'rook-tempering' as const }], randomCounters: { 'boss-effect': 1 }, boss: { ...initialBossState('the-cheater'), counters: { capture: 0, castle: 0, quiet: 2 }, disabledMasterCardId: 'mc:rook' }, bossHistory: ['the-cheater'] as AnteRun['bossHistory'] };
    const restored = roundTrip(playing);
    expect(restored.run.boss).toEqual(playing.boss);
    expect(restored.run.randomCounters['boss-effect']).toBe(1);
    expect(restored.run.movesLeft).toBe(100);
    expect(restored.game.history()).toEqual([]);
    expect(restored.game.turn()).toBe('w');
    expect(restored.run.boardIds).toEqual(playing.boardIds);
  });

  it('preserves current and legacy in-progress move caps through schema migration', () => {
    const current = { ...beginEncounter(createAnteRun('current-cap', 'prep')), movesLeft: 37, moveAllowance: 100 };
    const currentReload = roundTrip(current);
    expect(currentReload.run).toMatchObject({ movesLeft: 37, moveAllowance: 100 });

    const legacy = createSave({ ...current, movesLeft: 37, moveAllowance: 50 }, createGame(current.encounterStartFen));
    legacy.schema = 11 as never;
    legacy.run.moveAllowance = 50;
    const migrated = readSave(serializeSave(legacy));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true });
    if (migrated.kind === 'valid') expect(migrated.value.run).toMatchObject({ movesLeft: 37, moveAllowance: 50 });

    const missing = structuredClone(legacy) as unknown as { schema: number; run: Record<string, unknown>; [key: string]: unknown };
    delete missing.run.moveAllowance;
    delete missing.run.movesLeft;
    missing.run.boss = null;
    missing.pgn = '*';
    const fromPgn = readSave(JSON.stringify(missing));
    expect(fromPgn, fromPgn.kind === 'invalid' ? fromPgn.reason : '').toMatchObject({ kind: 'valid', migrated: true });
    if (fromPgn.kind === 'valid') expect(fromPgn.value.run).toMatchObject({ movesLeft: 50, moveAllowance: 50 });
  });

  it('preserves h1 rook identity and rejects legacy reserve actions without changing setup', () => {
    const prep = { ...createAnteRun('h1-identity', 'prep'), cash: 20 };
    const id = prep.army.lineup.h1!;
    expect(id).toBe('white:r:h1');
    const loaded = roundTrip(prep).run;
    expect(loaded.army.lineup.h1).toBe(id);
    const benched = benchRunPiece(loaded, id);
    expect(benched.army.pieces[id]).toMatchObject({ id, status: 'deployed', type: 'r' });
    expect(benched.army.lineup.h1).toBe(id);
    const afterRefresh = roundTrip(benched).run;
    expect(afterRefresh.army.pieces[id].status).toBe('deployed');
    const started = beginEncounter(afterRefresh);
    expect(started.boardIds.h1).toBe(id);
  });

  it('round-trips cash-out, shop, open pack, win and loss phases with seed counters', () => {
    const active = beginEncounter(createAnteRun('phase-seed', 'prep'));
    const cleared = recordEngineOutcome({ ...active, turn: 'engine', score: active.goal }, 'live', 'clear-event');
    expect(roundTrip(cleared).run.phase).toBe('cashout');
    const shop = continueCashOut(cleared);
    expect(roundTrip(shop).run.offers).toEqual(shop.offers);
    const pack = buyPack(shop, shop.packOfferId);
    const reopenedPack = roundTrip(pack).run;
    expect(reopenedPack).toMatchObject({ phase: 'pack', packOfferId: pack.packOfferId, packOfferSold: true, packOffers: pack.packOffers });
    const secondPack = buyPack(shop, shop.packSlots[1].id);
    const reopenedSecond = roundTrip(secondPack).run;
    expect(reopenedSecond).toMatchObject({ phase: 'pack', activePackId: shop.packSlots[1].id, packSlots: secondPack.packSlots, cash: secondPack.cash });
    const finalDefinition = encounterAt(23);
    const finalArmy = armyAtEncounterStart(active.army);
    const finalPosition = buildEncounterPosition(finalArmy, 23);
    if ('reason' in finalPosition) throw new Error(finalPosition.reason);
    const finalShop = { ...shop, encounterIndex: 23, ante: finalDefinition.ante, match: finalDefinition.name as AnteRun['match'], goal: finalDefinition.goal, army: finalArmy, boardIds: finalPosition.boardIds, encounterStartFen: finalPosition.fen };
    expect(roundTrip(leaveShop(finalShop)).run.phase).toBe('won');
    expect(roundTrip({ ...active, phase: 'lost' }).run.phase).toBe('lost');
  });

  it('integrates a legal capture-check, simulated legal engine reply, cash-out, supported purchase, pack choice, and next encounter', () => {
    const seed = Array.from({ length: 60 }, (_, index) => `integration-cycle-${index}`)
      .find((candidate) => { const value = seededValue(candidate, 'pack-market', 0); return value >= 1 / 3 && value < 2 / 3; })!;
    expect(seed).toBeTruthy();
    const base = createAnteRun(seed, 'prep');
    const bishopId = 'white:b:f1';
    const arranged = repositionRunPiece(base, bishopId, 'b3');
    let run: AnteRun = { ...arranged, encounterIndex: 2, ante: 1, match: 'Boss', phase: 'prep', boss: initialBossState('the-inquisition'), bossOrdinal: 0, cash: 25 };
    run = { ...beginEncounter(run), score: encounterAt(2).goal - 1, cash: 25 };
    const game = createGame(run.encounterStartFen);
    const white = commitSoloPlayerMove(run, game, 'b3', 'f7', undefined, 'cycle:white-capture-check');
    expect(white?.move.flags).toContain('c');
    expect(white?.score?.tags).toEqual(['direct', 'capture']);
    expect(white?.run).toMatchObject({ turn: 'engine', score: expect.any(Number), captureCashEarned: 1 });
    run = white!.run;

    // Exercise the engine-outcome reducer with a legal chess.js Black reply; this is simulated, not a live engine transport result.
    const blackMove = game.move('g6', 'f7');
    expect(blackMove).toBeTruthy();
    const identified = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: blackMove!.from, to: blackMove!.to, color: 'b', flags: blackMove!.flags });
    expect(identified).toBeTruthy();
    const cleared = recordEngineOutcome({ ...identified!, turn: 'engine' }, 'live', 'cycle:simulated-engine-reply');
    expect(cleared).toMatchObject({ phase: 'cashout', cash: 26, captureCashEarned: 1, cashOutCollected: false });
    expect(cleared.cashOutBreakdown).toMatchObject({ prePayoutBankroll: 26, captureCashEarned: 1 });
    const shop = continueCashOut(cleared);
    expect(shop).toMatchObject({ phase: 'shop', cashOutCollected: true, cash: 26 + cleared.cashOutBreakdown!.total });

    const princessOffer = SHOP_OFFERS.find((offer) => offer.id === 'chaturanga-princess')!;
    const rookOffer = SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!;
    const purchasable = { ...shop, offers: [princessOffer, rookOffer] };
    const bought = purchaseShopOffer(purchasable, princessOffer.id);
    expect(bought.cash).toBe(shop.cash - princessOffer.price);
    expect(bought.consumables).toEqual(['Chaturanga: The Princess']);
    const applied = useConsumable(bought, bought.heldConsumableIds[0], 'white:r:a1', false, 'cycle:apply-glass');
    expect(applied.army.pieces['white:r:a1'].editionId).toBe('glass');

    const chaturangaPack = legacyChaturangaPack(applied);
    const packSlot = chaturangaPack.packSlots[0];
    const opened = buyPack(chaturangaPack, packSlot.id);
    expect(opened).toMatchObject({ phase: 'pack', activePackId: packSlot.id, cash: applied.cash - packSlot.price });
    const count = ({ normal: 1, jumbo: 1, mega: 2 } as const)[packSlot.sizeId as 'normal' | 'jumbo' | 'mega'];
    const selected = choosePackConsumables(opened, packSlot.id, opened.packOffers.slice(0, count));
    expect(selected).toMatchObject({ phase: 'shop', packSlots: expect.arrayContaining([expect.objectContaining({ id: packSlot.id, status: 'sold' })]) });
    expect(selected.consumables).toHaveLength(count);
    expect(selected.consumables.every((item) => eligiblePackConsumables('chaturanga').includes(item))).toBe(true);
    const next = leaveShop(selected);
    expect(next).toMatchObject({ phase: 'prep', encounterIndex: 3, ante: 2, match: 'Your Friend', turn: 'done' });
    expect(roundTrip(next, createGame(next.encounterStartFen)).run.encounterIndex).toBe(3);
  });

  it('preserves both prior in-progress quota curves across reload and gives the next encounter the restored target', () => {
    const oldCurves = [[70, 105, 150], [60, 90, 125]] as const;
    for (let index = 0; index < 24; index++) {
      const encounter = encounterAt(index);
      for (const curve of oldCurves) {
        const legacyGoal = Math.round(curve[encounter.slot] * Math.pow(1.45, encounter.ante - 1));
        const candidate = { ...createAnteRun(`legacy-quota-${index}-${curve[0]}`, 'prep'), encounterIndex: index, ante: encounter.ante, match: encounter.name as AnteRun['match'], goal: legacyGoal };
        const loaded = roundTrip(candidate).run;
        expect(loaded.goal, `encounter ${index}, historical base ${curve[0]}`).toBe(legacyGoal);
      }
    }

    const oldActive = { ...createAnteRun('legacy-active-next-target', 'prep'), goal: 70 };
    const preserved = roundTrip(oldActive).run;
    expect(preserved.goal).toBe(70);
    const active = { ...beginEncounter(preserved), score: preserved.goal, turn: 'engine' as const };
    const cleared = recordEngineOutcome(active, 'live', 'legacy-active-clear');
    const next = leaveShop(continueCashOut(cleared));
    expect(next.goal).toBe(encounterAt(1).goal);
    expect(next.goal).toBe(150);
  });

  it('keeps schema-11 saves valid when display labels and capture ledgers predate this change', () => {
    const saved = createSave(createAnteRun('old-label-save', 'prep'), createGame());
    (saved.run as unknown as Record<string, unknown>).match = 'Small Blind';
    delete (saved.run as unknown as Record<string, unknown>).captureCashEarned;
    const restored = readSave(serializeSave(saved));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run).toMatchObject({ match: 'Your Friend', captureCashEarned: null });
  });

  it('reloads an itemized capture receipt and collects its payout exactly once', () => {
    const active = { ...beginEncounter(createAnteRun('capture-receipt-reload', 'prep')), turn: 'engine' as const,
      score: encounterAt(0).goal, cash: 25, captureCashEarned: 3 };
    const cleared = recordEngineOutcome(active, 'live', 'capture-receipt:clear');
    expect(cleared.cashOutBreakdown).toMatchObject({ captureCashEarned: 3, prePayoutBankroll: 25, interest: 5 });
    const reloaded = roundTrip(cleared).run;
    expect(reloaded.cashOutBreakdown?.captureCashEarned).toBe(3);
    const shop = continueCashOut(reloaded);
    expect(shop.cash).toBe(25 + cleared.cashOutBreakdown!.total);
    expect(continueCashOut(shop)).toBe(shop);
  });

  it('preserves but does not apply an unresolved legacy Ticket payout flag', () => {
    const active = { ...beginEncounter(createAnteRun('legacy-ticket-flag', 'prep')), turn: 'engine' as const,
      score: encounterAt(0).goal, cash: 25, cashoutVoucherRedeemed: true, cashoutVoucherPending: true };
    const cleared = recordEngineOutcome(active, 'live', 'legacy-ticket:clear');
    expect(cleared.cashoutVoucherPending).toBe(true);
    expect(cleared.cashOutBreakdown).toMatchObject({ cashoutVoucherBonus: 0, interest: 5 });
    expect(roundTrip(cleared).run.cashoutVoucherPending).toBe(true);
  });

  it('migrates legacy paid-reconstruction state without charging cash or losing captured Glass', () => {
    const base = createAnteRun('glass-ledger-save', 'prep');
    const id = 'white:r:h1';
    const pieces = { ...base.army.pieces, [id]: { ...base.army.pieces[id], editionId: 'glass' as const, status: 'captured' as const } };
    const army = { ...base.army, pieces, capturedIds: [id] };
    const clear = recordEngineOutcome({ ...beginEncounter(base), turn: 'engine', score: base.goal }, 'live', 'glass-save-clear');
    const prior = { ...clear, army, cash: 0 };
    const legacy = createSave(prior, createGame(prior.encounterStartFen)) as unknown as Record<string, unknown>;
    legacy.schema = 6;
    const oldRun = legacy.run as Record<string, unknown>;
    oldRun.glassPendingIds = [id];
    delete oldRun.glassShatterMutations;
    delete oldRun.heldConsumableIds;
    delete oldRun.nextHeldConsumableSerial;
    const result = readSave(JSON.stringify(legacy));
    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.migrated).toBe(true);
    expect(result.value.run.cash).toBe(0);
    expect(result.value.run.army.pieces[id]).toMatchObject({ status: 'captured', editionId: 'glass' });
    expect(result.value.run.army.capturedIds).toContain(id);
    expect('glassPendingIds' in result.value.run).toBe(false);
    expect(continueCashOut(result.value.run).phase).toBe('shop');
  });

  it('saves and reloads an actual safe Glass scoring shatter with the live White/Black move sequence', () => {
    const seed = Array.from({ length: 1000 }, (_, i) => `glass-live-save-${i}`).find((value) => seededValue(value, 'glass', 0) < 0.2)!;
    let run = beginEncounter(createAnteRun(seed, 'prep'));
    const bishopId = 'white:b:f1';
    run = { ...run, army: { ...run.army, pieces: { ...run.army.pieces, [bishopId]: { ...run.army.pieces[bishopId], editionId: 'glass', modifierIds: ['glass'] } } } };
    const game = createGame(run.encounterStartFen);
    const playerMove = commitSoloPlayerMove(run, game, 'e2', 'e4', undefined, 'glass-save:e4')!; run = playerMove.run;
    const e5 = game.move('e7', 'e5')!; run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: e5.from, to: e5.to, color: 'b', flags: e5.flags })!; run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'glass-save:e5');
    run = commitSoloPlayerMove(run, game, 'f1', 'c4', undefined, 'glass-save:bc4')!.run;
    const nc6 = game.move('b8', 'c6')!; run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: nc6.from, to: nc6.to, color: 'b', flags: nc6.flags })!; run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'glass-save:nc6');
    run = commitSoloPlayerMove(run, game, 'c4', 'f7', undefined, 'glass-save:bxf7')!.run;
    expect(run.glassShatterMutations).toHaveLength(1);
    expect(run.army.pieces[bishopId].status).toBe('destroyed');
    const setup = armyAtEncounterStart(run.army);
    const mutation = run.glassShatterMutations[0];
    const pieces = { ...setup.pieces, [mutation.pieceId]: { ...setup.pieces[mutation.pieceId], status: 'deployed' as const } };
    const lineup = { ...setup.lineup, [mutation.startSquare]: mutation.pieceId };
    const rebuilt = buildEncounterPosition({ ...setup, pieces, lineup, destroyedIds: setup.destroyedIds.filter((id) => id !== mutation.pieceId) }, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex));
    expect('reason' in rebuilt ? rebuilt.reason : rebuilt.fen).toBe(run.encounterStartFen);
    const restored = roundTrip(run, game);
    expect(restored.run.boardIds.f7).toBeUndefined();
    expect(restored.run.army.pieces[bishopId].status).toBe('destroyed');
    expect(restored.game.fen()).toBe(game.fen());
    expect(restored.game.history()).toEqual(game.history());
    expect(restored.run.randomCounters.glass).toBe(1);
  });

  it('keeps the completed Glass match replay separate from an edited post-cashout shop army', () => {
    const seed = Array.from({ length: 1000 }, (_, i) => `qa-shatter-${i}`).find((value) => seededValue(value, 'glass', 0) < 0.2)!;
    let run = beginEncounter(createAnteRun(seed, 'prep'));
    const bishopId = 'white:b:f1';
    run = { ...run, army: { ...run.army, pieces: { ...run.army.pieces, [bishopId]: { ...run.army.pieces[bishopId], editionId: 'glass', modifierIds: ['glass'] } } } };
    const game = createGame(run.encounterStartFen);
    for (const [from, to, eventId] of [['e2','e4','qa:e4'], ['f1','c4','qa:bc4']] as const) {
      const result = commitSoloPlayerMove(run, game, from, to, undefined, eventId)!; run = result.run;
      if (game.turn() === 'b') {
        const reply = from === 'e2' ? game.move('e7','e5')! : game.move('b8','c6')!;
        run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: reply.from, to: reply.to, color: 'b', flags: reply.flags })!;
        run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', `${eventId}:reply`);
      }
    }
    run = commitSoloPlayerMove(run, game, 'c4', 'f7', undefined, 'qa:bxf7')!.run;
    expect(run.glassShatterMutations.map((mutation) => mutation.pieceId)).toContain(bishopId);
    const draw = recordEngineOutcome({ ...run, turn: 'engine' }, 'draw', 'qa:draw-after-glass');
    expect(draw.cashOutBreakdown).toMatchObject({ total: 0, base: 0 });
    expect(draw.cash).toBe(run.cash);
    const drawReload = roundTrip(draw, game);
    expect(drawReload.run.cash).toBe(run.cash);
    expect(drawReload.run.cashOutBreakdown?.total).toBe(0);
    expect(drawReload.game.history()).toEqual(game.history());
    const ke7 = game.move('e8','e7')!;
    run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: ke7.from, to: ke7.to, color: 'b', flags: ke7.flags })!;
    run = { ...run, turn: 'player' };
    const cleared = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'qa:ke7');
    const atCashout = roundTrip(cleared, game);
    expect(atCashout.run.phase).toBe('cashout');
    expect(atCashout.run.glassShatterMutations).toEqual(cleared.glassShatterMutations);
    expect(atCashout.game.history()).toEqual(game.history());
    for (const phase of ['won', 'lost'] as const) {
      const terminal = roundTrip({ ...cleared, phase, turn: 'done' }, game);
      expect(terminal.run.phase).toBe(phase);
      expect(terminal.run.glassShatterMutations).toEqual(cleared.glassShatterMutations);
      expect(terminal.game.history()).toEqual(game.history());
    }
    run = continueCashOut(atCashout.run);
    const uneditedShop = roundTrip(run, game);
    expect(uneditedShop.run.phase).toBe('shop');
    expect(uneditedShop.run.army.pieces[bishopId].status).toBe('destroyed');
    expect(uneditedShop.game.history()).toEqual(game.history());
    run = uneditedShop.run;
    run = { ...run, consumables: ['Cards of Chess: Greed'], heldConsumableIds: ['qa:greed'], nextHeldConsumableSerial: 1 };
    const beforeIds = new Set(run.army.destroyedIds);
    run = useConsumable(run, 0, undefined, false, 'qa:greed-use');
    const greedIds = run.army.destroyedIds.filter((id) => !beforeIds.has(id));
    expect(greedIds).toHaveLength(3);
    expect(run.cash).toBeGreaterThan(0);
    const restored = roundTrip(run, game);
    expect(restored.run.phase).toBe('shop');
    expect(restored.run.cash).toBe(run.cash);
    expect(restored.run.army.destroyedIds).toEqual(run.army.destroyedIds);
    expect(restored.run.glassShatterMutations).toEqual(run.glassShatterMutations);
    expect(restored.game.history()).toEqual(game.history());
    expect(restored.game.fen()).toBe(game.fen());
  });

  it('blocks prototype recruitment while round-tripping supported Apocalypse use through prep', () => {
    const seed = 'shop-recruit-apocalypse-boundary';
    const game = createGame();
    const cleared = recordEngineOutcome({ ...beginEncounter(createAnteRun(seed, 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'boundary:clear');
    let shop = continueCashOut(cleared);
    const recruit = SHOP_OFFERS.find((offer) => offer.kind === 'recruit');
    if (!recruit || recruit.kind !== 'recruit') throw new Error('Expected the registered prototype recruit fixture.');
    const staleRecruit = { ...recruit, id: `${shop.seed}:offer:${shop.encounterIndex}:${shop.rerolls}:0:0` };
    const control = SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!;
    const beforeRecruit = { ...shop, cash: Math.max(20, shop.cash), offers: [staleRecruit, { ...control, id: `${shop.seed}:offer:${shop.encounterIndex}:${shop.rerolls}:1:0` }] };
    expect(purchaseRecruitAt(beforeRecruit, staleRecruit.id, 'a3', 'boundary:recruit').army).toEqual(beforeRecruit.army);
    shop = beforeRecruit;
    shop = { ...shop, consumables: ['Cards of Chess: Apocalypse'], heldConsumableIds: ['boundary:apocalypse'], nextHeldConsumableSerial: 1 };
    shop = useConsumable(shop, 0, ['white:n:b1', 'b3', 'c3'], true, 'boundary:apocalypse-use');
    const restoredShop = roundTrip(shop, game);
    expect(restoredShop.run.phase).toBe('shop');
    expect(restoredShop.run.army.lineup.b3).toMatch(/^piece:/);
    expect(restoredShop.run.army.lineup.c3).toMatch(/^piece:/);
    expect(restoredShop.game.history()).toEqual([]);
    const nextPrep = leaveShop(restoredShop.run);
    expect(nextPrep.phase).toBe('prep');
    expect(nextPrep.army.lineup.b3).toMatch(/^piece:/);
    expect(nextPrep.army.lineup.c3).toMatch(/^piece:/);
    expect(roundTrip(nextPrep, restoredShop.game).run.encounterStartFen).toBe(nextPrep.encounterStartFen);
    expect(roundTrip(nextPrep, restoredShop.game).run.army.lineup.a3).toBe(nextPrep.army.lineup.a3);
    const next = beginEncounter(nextPrep);
    const freshGame = createGame(next.encounterStartFen);
    const active = roundTrip(next, freshGame);
    expect(active.run.phase).toBe('playing');
    expect(new Chess(active.game.fen()).fen()).toBe(new Chess(next.encounterStartFen).fen());
  });

  it('preserves a blocked prototype recruit offer through shop reload', () => {
    const seed = 'qa-gate3-recruit';
    const base = createAnteRun(seed, 'prep');
    const cleared = recordEngineOutcome({ ...base, phase: 'playing', turn: 'engine', score: base.goal, cash: 20 }, 'live', `${seed}:fixture-clear`);
    const recruit = SHOP_OFFERS.find((offer) => offer.kind === 'recruit');
    const control = SHOP_OFFERS.find((offer) => offer.kind === 'piece-bonus');
    if (!recruit || recruit.kind !== 'recruit' || !control) throw new Error('Expected source-backed recruit and control offers.');
    const shop = { ...continueCashOut(cleared), cash: 20, offers: [{ ...recruit, id: `${seed}:offer:recruit` }, { ...control, id: `${seed}:offer:control` }] };
    const purchased = purchaseShopOffer(shop, `${seed}:offer:recruit`, 'a3');
    expect(purchased).toMatchObject({ cash: shop.cash, cashoutVoucherRedeemed: false, cashoutVoucherPending: false, anteVoucherSold: false });
    const restoredShop = roundTrip(purchased).run;
    expect(restoredShop.offers).toEqual(shop.offers);
    expect(restoredShop.army).toEqual(shop.army);
  });

  it('replays an immediate Glass shatter mutation at its exact legal move boundary', () => {
    const game = createGame('4k3/8/8/8/8/8/3R4/K7 w - - 0 1');
    expect(game.move('d2', 'e2')?.san).toBe('Re2+');
    const pgn = game.pgn();
    expect(game.removePiece('e2')).toBe(true);
    const run = { ...createAnteRun('glass-replay', 'playing'), encounterStartFen: '4k3/8/8/8/8/8/3R4/K7 w - - 0 1', glassShatterMutations: [{ eventId: 'glass:re2', pieceId: 'white:r:h1', square: 'e2' as const, startSquare: 'h1' as const, ply: 1 }] };
    const saved = { schema: 10, savedAt: 1, run, pgn, pgnStartFen: run.encounterStartFen } as unknown as Parameters<typeof restoreGame>[0];
    const restored = restoreGame(saved);
    expect(restored.fen()).toBe(game.fen());
    expect(restored.history()).toEqual(['Re2+']);
    expect(restored.get('e2')).toBeUndefined();
  });

  it('preserves a legal Glass checkmate replay and mutation in terminal loss persistence', () => {
    const fen = '7k/8/5KQ1/8/8/8/8/8 w - - 0 1';
    const game = createGame(fen);
    expect(game.move('g6', 'g7')?.san).toBe('Qg7#');
    expect(game.outcome()).toBe('checkmate');
    const queenId = 'white:q:d1';
    expect(game.removePiece('g7')).toBe(true);
    const base = createAnteRun('glass-mate-terminal', 'playing');
    const lineup = { ...base.army.lineup }; delete lineup.d1;
    const pieces = { ...base.army.pieces, [queenId]: { ...base.army.pieces[queenId], status: 'destroyed' as const, editionId: 'glass' as const, modifierIds: ['glass'] } };
    const terminal = { ...base, phase: 'lost' as const, turn: 'done' as const, encounterStartFen: fen,
      army: { ...base.army, pieces, lineup, destroyedIds: [...base.army.destroyedIds, queenId] }, boardIds: { h8: 'black:0:back:e8' },
      glassShatterMutations: [{ eventId: 'glass:Qg7#', pieceId: queenId, square: 'g7' as const, startSquare: 'd1' as const, ply: 1 }] };
    const restored = readSave(serializeSave(createSave(terminal, game)));
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restoreGame(restored.value).history()).toEqual(['Qg7#']);
    expect(restored.value.run.glassShatterMutations[0].pieceId).toBe(queenId);
  });

  it('round-trips new Chessvolution, Chaturanga and Cards of Chess inventory without changing the legacy pack transaction', () => {
    const packSeed = Array.from({ length: 100 }, (_, i) => `new-cards-${i}`).find((seed) => Math.floor(seededValue(seed, 'pack-size', 0) * 3) !== 2)!;
    const shop = { ...continueCashOut(recordEngineOutcome({ ...beginEncounter(createAnteRun(packSeed, 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'cards-clear')), consumables: ['Chessvolution: Shogi Study'] as AnteRun['consumables'] };
    const restored = roundTrip(shop).run;
    expect(restored).toMatchObject({ cash: shop.cash, consumables: shop.consumables, packOfferId: shop.packOfferId, packOfferSold: false, offers: shop.offers });
    const fullInventory = { ...shop, consumables: ['Chessvolution: Shogi Study', 'Chaturanga: Tempered Training'] as AnteRun['consumables'] };
    expect(roundTrip(fullInventory).run).toMatchObject({ cash: shop.cash, consumables: fullInventory.consumables, offers: shop.offers, packOfferId: shop.packOfferId });
    const newFamilies = { ...shop, consumables: ['Chaturanga: Laminated Polish', 'Cards of Chess: Sacrifice Pair'] as AnteRun['consumables'] };
    expect(roundTrip(newFamilies).run.consumables).toEqual(newFamilies.consumables);
    const packed = buyPack(restored, restored.packOfferId);
    const afterReload = roundTrip(packed).run;
    expect(afterReload).toMatchObject({ cash: packed.cash, packOfferId: packed.packOfferId, packOfferSold: true, packOffers: packed.packOffers, consumables: packed.consumables });
  });

  it('preserves unsupported, corrupt, and mismatched saves instead of deleting them', () => {
    expect(readSave(null)).toEqual({ kind: 'empty' });
    expect(readSave('{broken').kind).toBe('invalid');
    expect(readSave(JSON.stringify({ schema: 99 })).kind).toBe('invalid');
    const invalid = { ...createAnteRun(), ante: 8 };
    expect(readSave(serializeSave(createSave(invalid, createGame()))).kind).toBe('invalid');
    const wrongTurn = { ...beginEncounter(createAnteRun()), turn: 'engine' as const };
    expect(readSave(serializeSave(createSave(wrongTurn, createGame()))).kind).toBe('invalid');
  });

  it('migrates schema 12 with zeroed state for the new card ledgers and cash-out line', () => {
    const cleared = recordEngineOutcome({ ...beginEncounter(createAnteRun('schema-twelve-ledgers', 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'schema-twelve:clear');
    const prior = { ...createSave(cleared, createGame(cleared.encounterStartFen)), schema: 12 as const } as unknown as Record<string, unknown>;
    const oldRun = prior.run as Record<string, unknown>;
    delete oldRun.checkTaxEarned;
    delete oldRun.captureRebateEarned;
    delete (oldRun.cashOutBreakdown as Record<string, unknown>).pawnBrokerBonus;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: {
      checkTaxEarned: 0, checkTaxEventIds: [], captureRebateEarned: 0, captureRebateEventIds: [], cashOutBreakdown: { pawnBrokerBonus: 0 },
    } } });
    if (migrated.kind === 'valid') expect(migrated.value.run.cashOutBreakdown?.total).toBe(cleared.cashOut);
  });

  it('persists earned Check Tax and Capture Rebate ledgers and the separate Purse payout line', () => {
    const accrued = { ...createAnteRun('economy-ledger-save'), checkTaxEarned: 1, checkTaxEventIds: ['tax:scored'], captureRebateEarned: 3,
      captureRebateEventIds: ['rebate:one', 'rebate:two', 'rebate:three'], cash: 4 };
    const restoredLedgers = roundTrip(accrued).run;
    expect(restoredLedgers).toMatchObject({ checkTaxEarned: 1, captureRebateEarned: 3, cash: 4 });
    const malformed = JSON.parse(serializeSave(createSave(accrued, createGame()))) as { run: Record<string, unknown> };
    malformed.run.captureRebateEarned = 6;
    expect(readSave(JSON.stringify(malformed))).toMatchObject({ kind: 'invalid', reason: expect.stringContaining('cash ledger') });

    const broker = { ...createAnteRun('pawn-broker-receipt'), masterCards: [{ id: 'broker:owned', cardId: 'pawn-broker' as const }] };
    const cleared = recordEngineOutcome({ ...broker, turn: 'engine', score: broker.goal }, 'live', 'pawn-broker:win');
    const receipt = roundTrip(cleared, createGame(cleared.encounterStartFen)).run.cashOutBreakdown;
    expect(receipt).toMatchObject({ pawnBrokerBonus: 2, total: cleared.cashOut });
  });

  it('persists Gold Edition and Gold Head win payouts and collects them only once', () => {
    const started = beginEncounter(createAnteRun('gold-cashout-save', 'prep'));
    const rook = started.army.pieces['white:r:h1'];
    const bishop = started.army.pieces['white:b:c1'];
    const army = { ...started.army, pieces: { ...started.army.pieces,
      [rook.id]: { ...rook, editionId: 'gold' as never, headId: 'gold' as never },
      [bishop.id]: { ...bishop, editionId: 'gold' as never, headId: 'gold' as never },
    } };
    const won = recordEngineOutcome({ ...started, army, turn: 'engine', score: started.goal }, 'live', 'gold-cashout:save');
    const stored = readSave(serializeSave(createSave(won, createGame(won.encounterStartFen))));
    expect(stored.kind).toBe('valid');
    if (stored.kind !== 'valid') return;
    expect(stored.value.run.cashOutBreakdown).toMatchObject({ goldEditionBonus: 6, goldHeadBonus: 6, total: won.cashOut });
    const collected = continueCashOut(stored.value.run);
    expect(continueCashOut(collected)).toBe(collected);

    const legacyWin = recordEngineOutcome({ ...started, turn: 'engine', score: started.goal }, 'live', 'gold-cashout:legacy-save');
    const schema24 = structuredClone(createSave(legacyWin, createGame(legacyWin.encounterStartFen))) as unknown as Record<string, unknown>;
    schema24.schema = 24;
    const legacyRun = schema24.run as Record<string, unknown>;
    delete (legacyRun.cashOutBreakdown as Record<string, unknown>).goldEditionBonus;
    delete (legacyRun.cashOutBreakdown as Record<string, unknown>).goldHeadBonus;
    const migrated = readSave(JSON.stringify(schema24));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { cashOutBreakdown: { goldEditionBonus: 0, goldHeadBonus: 0 } } } });
  });

  it('records Purple Head from a legal Black capture once and persists the reward transaction', () => {
    const game = createGame();
    const initial = createAnteRun('purple-head-legal-capture');
    const pawnId = 'white:p:e2';
    let run: AnteRun = { ...initial, army: { ...initial.army, pieces: { ...initial.army.pieces, [pawnId]: { ...initial.army.pieces[pawnId], headId: 'purple' } } } };
    const firstWhite = commitSoloPlayerMove(run, game, 'e2', 'e4', undefined, 'purple:white-e4')!;
    run = firstWhite.run;
    const blackMove = (from: string, to: string, eventId: string) => {
      const move = game.move(from as Square, to as Square)!;
      const capturedId = move.flags.includes('c') || move.flags.includes('e') ? run.boardIds[move.flags.includes('e') ? `${move.to[0]}${move.from[1]}` : move.to] : undefined;
      const identified = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: move.from, to: move.to, color: 'b', flags: move.flags });
      expect(identified).not.toBeNull();
      run = recordEngineOutcome(identified!, 'live', eventId, capturedId as string | undefined);
    };
    blackMove('d7', 'd5', 'purple:black-d5');
    expect(run.consumables).toEqual([]); // A legal noncapture does not trigger Purple Head.
    const whiteCapture = commitSoloPlayerMove(run, game, 'e4', 'd5', undefined, 'purple:white-exd5')!;
    run = whiteCapture.run;
    expect(run.consumables).toEqual([]); // White capturing a Black piece does not trigger it.
    blackMove('d8', 'd5', 'purple:black-qxd5');
    const pool = eligiblePackConsumables('chaturanga');
    const expected = pool[Math.floor(seededValue(run.seed, 'head-capture', 0) * pool.length)];
    expect(run.consumables).toEqual([expected]);
    expect(run.heldConsumableIds).toEqual([`${run.seed}:held:0`]);
    expect(run.randomCounters['head-capture']).toBe(1);
    const restored = roundTrip(run, game);
    expect(restored.run.consumables).toEqual([expected]);
    expect(restored.run.randomCounters['head-capture']).toBe(1);
    const duplicate = recordEngineOutcome({ ...restored.run, turn: 'engine' }, 'live', 'purple:black-qxd5', pawnId);
    expect(duplicate.consumables).toEqual([expected]);
    expect(duplicate.randomCounters['head-capture']).toBe(1);
  });

  it('does not invent a Blue Head reward or RNG draw when a win has no scored-check category', () => {
    const base = createAnteRun('blue-head-save');
    const piece = base.army.pieces['white:r:a1'];
    const won = recordEngineOutcome({ ...base, turn: 'engine', score: base.goal,
      army: { ...base.army, pieces: { ...base.army.pieces, [piece.id]: { ...piece, headId: 'blue' as const } } },
    }, 'live', 'blue-head-save:win');
    const saved = readSave(serializeSave(createSave(won, createGame(won.encounterStartFen))));
    expect(saved.kind).toBe('valid');
    if (saved.kind !== 'valid') return;
    expect(saved.value.run.consumables).toEqual(won.consumables);
    expect(saved.value.run.heldConsumableIds).toEqual(won.heldConsumableIds);
    expect(saved.value.run.randomCounters['head-win']).toBeUndefined();
    expect(saved.value.run.consumables).toEqual([]);
    const replay = recordEngineOutcome({ ...saved.value.run, turn: 'engine' }, 'live', 'blue-head-save:win');
    expect(replay.consumables).toEqual(won.consumables);
    expect(replay.randomCounters['head-win']).toBeUndefined();
  });

  it('migrates schema 13 check-gap history only from matching actual PGN moves', () => {
    const game = createGame();
    let run = createAnteRun('schema-thirteen-gap-history');
    run = commitSoloPlayerMove(run, game, 'e2', 'e4', undefined, 'gap-migrate:e4')!.run;
    const black = game.move('f7', 'f6')!;
    run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: black.from, to: black.to, color: 'b', flags: black.flags })!;
    run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'gap-migrate:f6');
    const checking = commitSoloPlayerMove(run, game, 'd1', 'h5', undefined, 'gap-migrate:qh5')!;
    expect(checking.score).not.toBeNull();
    expect(checking.run.lastCheckingWhiteMoveNumber).toBe(2);
    const prior = JSON.parse(serializeSave(createSave(checking.run, game))) as { schema: number; run: Record<string, unknown> };
    prior.schema = 13;
    delete prior.run.lastCheckingWhiteMoveNumber;
    delete prior.run.whiteCheckHistoryComplete;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: {
      lastCheckingWhiteMoveNumber: 2, whiteCheckHistoryComplete: true,
    } } });
    const mismatched = JSON.parse(serializeSave(createSave(checking.run, game))) as { schema: number; run: Record<string, unknown> };
    mismatched.schema = 13;
    delete mismatched.run.lastCheckingWhiteMoveNumber;
    delete mismatched.run.whiteCheckHistoryComplete;
    mismatched.run.movesLeft = Number(mismatched.run.moveAllowance) - 1;
    expect(readSave(JSON.stringify(mismatched))).toMatchObject({ kind: 'valid', migrated: true, value: { run: {
      lastCheckingWhiteMoveNumber: null, whiteCheckHistoryComplete: false,
    } } });
  });

  it('migrates schema 7 protected packs without charging, rerolling, or inventing a voucher ID', () => {
    const shop = continueCashOut(recordEngineOutcome({ ...beginEncounter(createAnteRun('schema-seven-market', 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'schema-seven:clear'));
    const oldRun = structuredClone(shop) as unknown as Record<string, unknown>;
    delete oldRun.anteVoucherOfferId; delete oldRun.anteVoucherSold;
    const packSlots = oldRun.packSlots as Array<Record<string, unknown>>;
    for (const slot of packSlots) { slot.price = PACK_FAMILY_DEFINITIONS[slot.family as keyof typeof PACK_FAMILY_DEFINITIONS].price; delete slot.sizeId; delete slot.choices; }
    const result = readSave(JSON.stringify({ schema: 7, savedAt: Date.now(), run: oldRun, pgn: '' }));
    expect(result, result.kind === 'invalid' ? result.reason : '').toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION } });
    if (result.kind !== 'valid') return;
    expect(result.value.run.cash).toBe(shop.cash);
    expect(result.value.run.anteVoucherOfferId).toBe('');
    expect(result.value.run.randomCounters.voucher).toBeUndefined();
    expect(result.value.run.packSlots.every((slot) => slot.sizeId === 'legacy')).toBe(true);
  });

  it('preserves a previously saved voucher identity and flags without making it a new offer', () => {
    const saved = createSave(createAnteRun('legacy-voucher-preservation', 'prep'), createGame());
    saved.run.anteVoucherOfferId = 'match-purse-voucher:ante:1';
    saved.run.anteVoucherSold = true;
    saved.run.cashoutVoucherRedeemed = true;
    const result = readSave(serializeSave(saved));
    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.value.run).toMatchObject({ anteVoucherOfferId: 'match-purse-voucher:ante:1', anteVoucherSold: true, cashoutVoucherRedeemed: true });
    expect(getAnteVoucherOffer(result.value.run)?.id).toBe('match-purse-voucher:ante:1');
    expect(buyVoucherOffer({ ...result.value.run, phase: 'shop' }, 'match-purse-voucher:ante:1').cashoutVoucherRedeemed).toBe(true);
  });

  it('preserves a stale blocked pack across save and rejects wrong-family grants while allowing skip', () => {
    const base = createAnteRun('legacy-blocked-pack', 'prep');
    const blocked = { id: 'legacy:strategy-pack', family: 'strategy' as const, sizeId: 'normal' as const, price: 4, status: 'open' as const,
      offers: ['Strategy: File Scholar', 'Strategy: Capture Focus', 'Strategy: Rook Tempering'] as Consumable[], choice: null, choices: [] };
    const other = { id: 'legacy:chaturanga-pack', family: 'chaturanga' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const,
      offers: [] as Consumable[], choice: null, choices: [] };
    const open: AnteRun = { ...base, phase: 'pack', cash: 9, packSlots: [blocked, other], packOfferId: blocked.id, packOfferSold: true,
      packOffers: [...blocked.offers], activePackId: blocked.id };
    const restored = roundTrip(open).run;
    expect(choosePackConsumables(restored, blocked.id, ['Strategy: File Scholar'])).toBe(restored);
    const skipped = choosePackConsumable(restored, blocked.id, null);
    expect(skipped).toMatchObject({ phase: 'shop', cash: 9, consumables: [], heldConsumableIds: [], packOfferSold: true });

    const wrongFamily: AnteRun = { ...open, packSlots: [{ ...blocked, id: 'saved:wrong-family', family: 'chaturanga', offers: ['Cards of Chess: Greed', 'Cards of Chess: Deja Vu', 'Cards of Chess: Apocalypse'] }, other],
      packOfferId: 'saved:wrong-family', packOfferSold: true, packOffers: ['Cards of Chess: Greed', 'Cards of Chess: Deja Vu', 'Cards of Chess: Apocalypse'], activePackId: 'saved:wrong-family' };
    const wrongRestored = roundTrip(wrongFamily).run;
    expect(choosePackConsumable(wrongRestored, 'saved:wrong-family', 'Cards of Chess: Greed')).toBe(wrongRestored);
  });

  it('migrates schema 9 piece chips to historical bases while preserving identity, modifiers, and replay', () => {
    const base = createAnteRun('schema-nine-piece-bases', 'prep');
    const recruited = recruitTemperedRook(base.army, 'a3');
    if ('error' in recruited) throw new Error(recruited.error);
    const pieces = { ...recruited.army.pieces,
      'white:p:a2': { ...recruited.army.pieces['white:p:a2'], baseChips: 2 },
      'piece:17': { ...recruited.army.pieces['piece:17'], baseChips: 9, editionId: 'tempered' as const },
    };
    const run = { ...base, army: { ...recruited.army, pieces } };
    const game = createGame(run.encounterStartFen);
    const prior = { ...createSave(run, game), schema: 9 as const };
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION } });
    if (migrated.kind !== 'valid') return;
    expect(migrated.value.run.army.pieces['white:p:a2']).toMatchObject({ id: 'white:p:a2', type: 'p', baseChips: 1 });
    expect(migrated.value.run.army.pieces['piece:17']).toMatchObject({ id: 'piece:17', type: 'r', baseChips: 5, editionId: 'tempered', modifierIds: ['tempered'] });
    expect(new Chess(migrated.value.run.encounterStartFen).get('a3')).toEqual({ type: 'r', color: 'w' });
    expect(migrated.value.run.army.lineup).toEqual(run.army.lineup);
    expect(migrated.value.pgn).toBe(game.pgn());
  });

  it('migrates schema 8 replay start without relabeling already-applied Red Heads', () => {
    const base = createAnteRun('schema-eight-head', 'prep');
    const id = 'white:n:b1';
    const run = { ...base, army: { ...base.army, pieces: { ...base.army.pieces, [id]: { ...base.army.pieces[id], headId: 'red' as const } } } };
    const prior = { ...createSave(run, createGame(run.encounterStartFen)), schema: 8 as const } as Record<string, unknown>;
    delete prior.pgnStartFen;
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION } });
    if (migrated.kind === 'valid') expect(migrated.value.run.army.pieces[id].headId).toBe('red');
  });

  it('migrates schema 5 check allowance from legal replay without resetting spent checks', () => {
    const game = createGame();
    const prep = beginEncounter(createAnteRun('schema-five-checks', 'prep'));
    const e4 = commitSoloPlayerMove(prep, game, 'e2', 'e4', undefined, 'migration:e4')!;
    let run = e4.run;
    const blackMove = game.move('e7', 'e5')!;
    run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: blackMove.from, to: blackMove.to, color: 'b', flags: blackMove.flags })!;
    run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'migration:e5');
    run = commitSoloPlayerMove(run, game, 'f1', 'c4', undefined, 'migration:bc4')!.run;
    const blackReply = game.move('b8', 'c6')!;
    run = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: blackReply.from, to: blackReply.to, color: 'b', flags: blackReply.flags })!;
    run = recordEngineOutcome({ ...run, turn: 'engine' }, 'live', 'migration:nc6');
    const bishopCheck = commitSoloPlayerMove(run, game, 'c4', 'f7', undefined, 'migration:bxf7')!;
    const oldRun = { ...bishopCheck.run, turn: 'engine' as const } as Record<string, unknown>;
    oldRun.movesLeft = 49;
    oldRun.moveAllowance = 50;
    delete oldRun.checksLeft;
    const old = JSON.stringify({ schema: 5, savedAt: Date.now(), run: oldRun, pgn: game.pgn() });
    const migrated = readSave(old);
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { checksLeft: 3 } } });
    expect(migrated.kind === 'valid' && migrated.value.pgn).toBe(game.pgn());
    expect(readSave(JSON.stringify({ schema: 5, savedAt: Date.now(), run: { ...oldRun, checksLeft: 99 }, pgn: game.pgn() })).kind).toBe('invalid');
  });

  it('migrates a schema-1 live board by replaying history and retains encounter progress', () => {
    const playing = beginEncounter(createAnteRun('legacy-seed', 'prep'));
    const game = createGame();
    const moved = commitSoloPlayerMove(playing, game, 'e2', 'e4', undefined, 'legacy:e4')!;
    const legacyRun = { ...moved.run, turn: 'engine' as const, matchIndex: moved.run.encounterIndex } as unknown as Record<string, unknown>;
    legacyRun.movesLeft = 49;
    legacyRun.goal = 60; // Historical in-progress quota must survive the new table.
    delete legacyRun.encounterIndex; delete legacyRun.encounterStartFen; delete legacyRun.army; delete legacyRun.boardIds;
    const legacy = JSON.stringify({ schema: 1, savedAt: Date.now(), run: legacyRun, pgn: game.pgn() });
    const restored = readSave(legacy);
    expect(restored, restored.kind === 'invalid' ? restored.reason : '').toMatchObject({ kind: 'valid' });
    if (restored.kind !== 'valid') return;
    expect(restored.migrated).toBe(true);
    expect(restored.value.run.encounterIndex).toBe(0);
    expect(restored.value.run.goal).toBe(60);
    expect(restored.value.run.boardIds.e4).toBe('white:p:e2');
    expect(restoreGame(restored.value).history()).toEqual(['e4']);
  });

  it('migrates schema 2 to schema 5 without losing Master Cards or the Tempered edition slot', () => {
    const run = createAnteRun('v2-migration', 'prep');
    const recruited = recruitTemperedRook(run.army, 'a3');
    if ('error' in recruited) throw new Error(recruited.error);
    const oldRun = { ...run, army: recruited.army, masterCards: [{ id: 'old-rook-card', cardId: 'rook-tempering' as const }] };
    const oldPiece = oldRun.army.pieces['piece:17'] as typeof oldRun.army.pieces[string] & { editionId?: string };
    delete oldPiece.editionId;
    const schemaTwo = JSON.stringify({ schema: 2, savedAt: Date.now(), run: oldRun, pgn: '' });
    const restored = readSave(schemaTwo);
    if (restored.kind === 'invalid') throw new Error(restored.reason);
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.migrated).toBe(true);
    expect(restored.value.schema).toBe(SAVE_VERSION);
    expect(restored.value.run.masterCards).toEqual([{ id: 'old-rook-card', cardId: 'rook-tempering' }]);
    expect(restored.value.run.army.pieces['piece:17'].editionId).toBe('tempered');
  });

  it('migrates a schema-4 prep save with its previous run data intact and assigns the current ante Boss', () => {
    const base = createAnteRun('schema4-boss', 'prep');
    const v4 = { ...base, boss: undefined, bossOrdinal: undefined };
    const restored = readSave(JSON.stringify({ schema: 4, savedAt: Date.now(), run: v4, pgn: '' }));
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.migrated).toBe(true);
    expect(restored.value.run.boss?.id).toBe(bossForOrdinal(base.seed, 0).id);
    expect(restored.value.run.bossOrdinal).toBe(1);
    expect(restored.value.run.cash).toBe(base.cash);
  });

  it('fills a missing current-ante Boss in schema-10 saves without rerolling other run state', () => {
    const run = { ...createAnteRun('old-v10-no-boss', 'prep'), boss: null };
    const saved = createSave(run, createGame(run.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.value.run.boss?.id).toBe(bossForOrdinal(run.seed, 0).id);
    expect(restored.value.run.bossOrdinal).toBe(1);
    expect(restored.value.run.encounterIndex).toBe(0);
    expect(restored.value.run.cash).toBe(run.cash);
  });

  it('migrates a schema-4 cash-out without altering its amount or inventing a boss reward', () => {
    const oldStart = { ...beginEncounter(createAnteRun('schema4-cashout', 'prep')), goal: 60 };
    const oldClear = recordEngineOutcome({ ...oldStart, turn: 'engine', score: oldStart.goal }, 'live', 'schema4-cashout:clear');
    const oldRun = structuredClone(oldClear) as unknown as Record<string, unknown>;
    delete oldRun.boss; delete oldRun.bossOrdinal;
    const breakdown = oldRun.cashOutBreakdown as Record<string, unknown>;
    delete breakdown.bossBonus;
    const restored = readSave(JSON.stringify({ schema: 4, savedAt: Date.now(), run: oldRun, pgn: '' }));
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.value.run.boss?.id).toBe(bossForOrdinal(oldStart.seed, 0).id);
    expect(restored.value.run.goal).toBe(60);
    expect(restored.value.run.cashOutBreakdown).toMatchObject({ total: oldClear.cashOut, bossBonus: 0 });
  });

  it('migrates schema-3 open legacy pack choice to slot one and adds slot two without charging', () => {
    const oldStart = beginEncounter(createAnteRun('schema3-open', 'prep'));
    const shop = continueCashOut(recordEngineOutcome({ ...oldStart, turn: 'engine', score: oldStart.goal }, 'live', 'schema3-open-clear'));
    const opened = buyPack(legacyChaturangaPack(shop), shop.packOfferId);
    const oldRun = structuredClone(opened) as unknown as Record<string, unknown>;
    delete oldRun.packSlots; delete oldRun.activePackId; delete oldRun.cashoutVoucherRedeemed; delete oldRun.cashoutVoucherPending;
    const migrated = readSave(JSON.stringify({ schema: 3, savedAt: Date.now(), run: oldRun, pgn: '' }));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind !== 'valid') return;
    expect(migrated.value.run.cash).toBe(opened.cash);
    expect(migrated.value.run.packSlots).toHaveLength(2);
    expect(migrated.value.run.packSlots[0]).toMatchObject({ id: opened.packOfferId, status: 'open', offers: opened.packOffers });
    expect(migrated.value.run.packSlots[1]).toMatchObject({ family: expect.any(String), status: 'sealed', offers: [] });
    expect(migrated.value.run.activePackId).toBe(opened.packOfferId);
  });

  it('does not round-trip a blocked Match Purse purchase or record a payout', () => {
    const shop = continueCashOut(recordEngineOutcome({ ...beginEncounter(createAnteRun('voucher-save', 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'voucher-save-clear'));
    const purchased = buyVoucherOffer(shop, CASHOUT_VOUCHER_OFFER.id);
    expect(purchased).toMatchObject({ cash: shop.cash, cashoutVoucherRedeemed: false, cashoutVoucherPending: false, anteVoucherSold: false });
    expect(roundTrip(purchased).run).toMatchObject({ cashoutVoucherRedeemed: false, cashoutVoucherPending: false, cash: shop.cash });
  });

  it('migrates legacy schema-3 sealed, sold and open first pack slots without recharging or changing the first reveal', () => {
    const legacy = (run: AnteRun) => {
      const oldRun = structuredClone(run) as unknown as Record<string, unknown>;
      delete oldRun.packSlots; delete oldRun.activePackId; delete oldRun.cashoutVoucherRedeemed; delete oldRun.cashoutVoucherPending;
      if (oldRun.cashOutBreakdown && typeof oldRun.cashOutBreakdown === 'object') delete (oldRun.cashOutBreakdown as Record<string, unknown>).cashoutVoucherBonus;
      return JSON.stringify({ schema: 3, savedAt: Date.now(), run: oldRun, pgn: '' });
    };
    const cleared = recordEngineOutcome({ ...beginEncounter(createAnteRun('schema-three-packs', 'prep')), turn: 'engine', score: encounterAt(0).goal }, 'live', 'schema3-clear');
    const shop = continueCashOut(cleared);
    const opened = buyPack(legacyChaturangaPack(shop), shop.packOfferId);
    const oldOpen = readSave(legacy(opened));
    expect(oldOpen.kind, oldOpen.kind === 'invalid' ? oldOpen.reason : '').toBe('valid');
    if (oldOpen.kind !== 'valid') return;
    expect(oldOpen.migrated).toBe(true);
    expect(oldOpen.value.run.cash).toBe(opened.cash);
    expect(oldOpen.value.run.packSlots).toHaveLength(2);
    expect(oldOpen.value.run.packSlots[0]).toMatchObject({ id: opened.packOfferId, family: 'chaturanga', status: 'open', offers: opened.packOffers });
    expect(oldOpen.value.run.activePackId).toBe(opened.packOfferId);
    const skipped = choosePackConsumable(opened, opened.activePackId!, null);
    const oldSold = readSave(legacy(skipped));
    expect(oldSold.kind).toBe('valid');
    if (oldSold.kind !== 'valid') return;
    expect(oldSold.value.run.packSlots[0]).toMatchObject({ id: skipped.packOfferId, status: 'sold', offers: [], choice: null });
    expect(oldSold.value.run.cash).toBe(skipped.cash);
    expect(buyPack(oldSold.value.run, skipped.packOfferId)).toMatchObject({
      cash: oldSold.value.run.cash, packSlots: oldSold.value.run.packSlots, randomCounters: oldSold.value.run.randomCounters,
    });
  });

  it('round-trips a tracked White capture and rejects identity that disagrees with legal history', () => {
    const first = beginEncounter(createAnteRun('capture-save', 'prep'));
    const game = createGame();
    let run = commitSoloPlayerMove(first, game, 'd2', 'd4', undefined, 'save:d4')!.run;
    const d5 = game.move('d7', 'd5')!;
    run = applyRunMoveIdentity(run, { from: d5.from, to: d5.to, color: 'b', flags: d5.flags })!;
    run = recordEngineOutcome(run, 'live', 'save:d5');
    run = commitSoloPlayerMove(run, game, 'c2', 'c4', undefined, 'save:c4')!.run;
    const capture = game.move('d5', 'c4')!;
    run = applyRunMoveIdentity(run, { from: capture.from, to: capture.to, color: 'b', flags: capture.flags })!;
    run = recordEngineOutcome(run, 'live', 'save:dxc4');
    expect(run.army.pieces['white:p:c2'].status).toBe('captured');
    const restored = roundTrip(run, game).run;
    expect(restored.army.capturedIds).toContain('white:p:c2');
    expect(restored.boardIds.c4).toBe('black:0:pawn:d7');
    const tampered = { ...run, boardIds: { ...run.boardIds, c4: 'white:p:c2' } };
    expect(readSave(serializeSave(createSave(tampered, game)))).toMatchObject({ kind: 'invalid', reason: expect.stringContaining('identities disagree') });
  });

  it('persists a rearranged legal prep FEN with its stable custom piece identity', () => {
    let run = createAnteRun('prep-identity', 'prep');
    const rook = recruitTemperedRook(run.army, 'b3');
    if ('error' in rook) throw new Error(rook.error);
    run = { ...run, army: rook.army };
    run = repositionRunPiece(run, rook.piece.id, 'a3');
    const prepared = beginEncounter(run);
    expect(prepared.encounterStartFen).not.toBe(beginEncounter(createAnteRun('plain-setup', 'prep')).encounterStartFen);
    const restored = roundTrip(prepared, createGame(prepared.encounterStartFen)).run;
    expect(restored.boardIds.a3).toBe(rook.piece.id);
    expect(restored.encounterStartFen).toBe(prepared.encounterStartFen);
  });
});
