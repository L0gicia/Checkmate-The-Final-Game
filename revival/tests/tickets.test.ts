import { describe, expect, it } from 'vitest';
import { createAnteRun, createSkipTagOffers, beginEncounter, continueCashOut, recordEngineOutcome, recordPlayerMove, buyAnteTicket, getAnteTicketOffer, anteTicketOfferAppliesToShop, rerollShop, shopRerollCost, runCheckAllowance, runMoveAllowance, rerollBossWithTicket, mostPlayedEligibleChessvolutionStudy, buyPack, scorePlayerCheck, shopOfferBlockReason, purchaseShopOffer, SHOP_OFFERS, shopOfferPrice, packOfferPrice, leaveShop, skipBlind, type AnteRun } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { checkAllowanceBonusFor, consumableCapacityFor, effectiveAnteReductionFor, eligibleTicketIds, interestCapFor, masterCardCapacityFor, ordinaryShopSlotsFor, rerollBaseCostFor, skynetMovePenaltyFor, ticketMerchandisePrice, ticketOfferFor, timeMachineCheckPenaltyFor, type TicketId } from '../src/roguelike/tickets';
import { bossForEffectiveVisit, bossForOrdinal, initialBossState, PLAYABLE_BOSS_REGISTRY, bossOpponentPieces } from '../src/roguelike/bosses';
import { buildEncounterPosition } from '../src/roguelike/army';
import { encounterAt, MAX_PHYSICAL_ENCOUNTER_COUNT } from '../src/roguelike/progression';

function openedShop(run: AnteRun, match: AnteRun['match'], cash = run.cash): AnteRun {
  return continueCashOut({ ...run, phase: 'cashout', match, cash, cashOut: 0, cashOutCollected: false,
    cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: 0, prePayoutBankroll: cash, captureCashEarned: 0, total: 0 } });
}

describe('owner-approved Ticket alpha trial', () => {
  it('offers one seeded eligible Ticket before the next ante Friend and keeps it stable through rerolls', () => {
    const base = { ...createAnteRun('ticket-seed', 'prep'), encounterIndex: 2, ante: 1 };
    const beforeFriend = openedShop({ ...base, cash: 30 }, 'Boss');
    const offer = getAnteTicketOffer(beforeFriend);
    expect(offer?.ante).toBe(2);
    expect(anteTicketOfferAppliesToShop(beforeFriend)).toBe(true);
    expect(ticketOfferFor('ticket-seed', 2, [])).toBe(offer?.id);
    const next = rerollShop({ ...beforeFriend, cash: 30 });
    expect(getAnteTicketOffer(next)).toEqual(offer);
    const bought = buyAnteTicket({ ...beforeFriend, cash: 20 }, offer!.id);
    expect(bought).toMatchObject({ cash: 10, anteTicketOfferSold: true, ticketsOwned: [offer!.id] });
    expect(buyAnteTicket(bought, offer!.id)).toBe(bought);
    const friendShop = openedShop(leaveShop(bought), 'Your Friend', 10);
    expect(anteTicketOfferAppliesToShop(friendShop)).toBe(true);
    expect(friendShop.anteTicketOfferSold).toBe(true);
    const enemyShop = openedShop(leaveShop(friendShop), 'Your Enemy', 10);
    expect(anteTicketOfferAppliesToShop(enemyShop)).toBe(true);
    expect(getAnteTicketOffer(enemyShop)?.id).toBe(offer?.id);
    expect(enemyShop.anteTicketOfferSold).toBe(true);
    expect(buyAnteTicket(enemyShop, offer!.id)).toBe(enemyShop);
    const nextAnteShop = openedShop(leaveShop(enemyShop), 'Boss', 10);
    expect(getAnteTicketOffer(nextAnteShop)?.ante).toBe(3);
    expect(getAnteTicketOffer(nextAnteShop)?.id).not.toBe(offer!.id);
    expect(anteTicketOfferAppliesToShop(nextAnteShop)).toBe(true);
    expect(buyAnteTicket(nextAnteShop, offer!.id)).toBe(nextAnteShop);
  });

  it('keeps an unsold Ticket after skipping the Friend and into the Enemy shop', () => {
    const base = { ...createAnteRun('ticket-skip-retained', 'prep'), encounterIndex: 2, ante: 1, cash: 30 };
    const preFriend = openedShop(base, 'Boss');
    const ticket = getAnteTicketOffer(preFriend)!;
    const friendPrep = leaveShop(preFriend);
    const skipped = skipBlind(friendPrep, 'ticket-skip-friend');
    expect(skipped).toMatchObject({ encounterIndex: 4, match: 'Your Enemy', anteTicketOfferId: ticket.id, anteTicketOfferAnte: 2, anteTicketOfferSold: false });
    const enemyShop = openedShop(skipped, 'Your Enemy');
    expect(anteTicketOfferAppliesToShop(enemyShop)).toBe(true);
    expect(buyAnteTicket(enemyShop, ticket.id)).toMatchObject({ cash: 20, anteTicketOfferSold: true, ticketsOwned: [ticket.id] });
  });

  it('offers upgrades only after the base and never offers a currently owned identity', () => {
    expect(eligibleTicketIds([])).not.toContain('mate-thusiast');
    const owned: TicketId[] = ['check-thusiast'];
    expect(eligibleTicketIds(owned)).toContain('mate-thusiast');
    expect(eligibleTicketIds(owned)).not.toContain('check-thusiast');
    expect(eligibleTicketIds(['check-thusiast', 'mate-thusiast'])).not.toContain('mate-thusiast');
  });

  it('applies Time Machine and Skynet penalties through owned Ticket state and rejects a floor violation atomically', () => {
    expect(eligibleTicketIds([])).toContain('time-machine');
    expect(eligibleTicketIds([])).not.toContain('skynets-time-displacement-equipment');
    expect(eligibleTicketIds(['time-machine'])).toContain('skynets-time-displacement-equipment');
    expect(effectiveAnteReductionFor(['time-machine'])).toBe(1);
    expect(effectiveAnteReductionFor(['time-machine', 'skynets-time-displacement-equipment'])).toBe(2);
    expect(timeMachineCheckPenaltyFor(['time-machine'])).toBe(1);
    expect(timeMachineCheckPenaltyFor(['time-machine', 'skynets-time-displacement-equipment'])).toBe(1);
    expect(timeMachineCheckPenaltyFor(['skynets-time-displacement-equipment'])).toBe(0);
    expect(skynetMovePenaltyFor(['skynets-time-displacement-equipment'])).toBe(10);
    const ordinary = createAnteRun('time-ticket-check-allowance');
    expect(runCheckAllowance({ ...ordinary, ticketsOwned: ['time-machine'] })).toBe(3);
    expect(runCheckAllowance({ ...ordinary, ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment'] })).toBe(3);
    expect(runCheckAllowance({ ...ordinary, ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment', 'check-thusiast'] })).toBe(4);
    expect(runMoveAllowance({ ...ordinary, ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment'] }, ordinary.encounterIndex, null)).toBe(90);
    const skynetSeed = Array.from({ length: 10_000 }, (_, index) => `skynet-effective-message-${index}`)
      .find((seed) => ticketOfferFor(seed, 3, ['time-machine']) === 'skynets-time-displacement-equipment');
    expect(skynetSeed).toBeTruthy();
    const skynetShop = { ...createAnteRun(skynetSeed!, 'prep'), phase: 'shop' as const, match: 'Your Friend' as const, encounterIndex: 6, ante: 3, cash: 30,
      ticketsOwned: ['time-machine'] as TicketId[], anteTicketOfferId: 'skynets-time-displacement-equipment' as const,
      anteTicketOfferAnte: 3, anteTicketOfferSold: false };
    const skynetPurchase = buyAnteTicket(skynetShop, 'skynets-time-displacement-equipment');
    expect(skynetPurchase.message).toContain('Effective difficulty');
    expect(skynetPurchase).toMatchObject({ cash: 20, ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment'], anteTicketOfferSold: true });

    const base = { ...createAnteRun('time-ticket-floor', 'prep'), phase: 'shop' as const, match: 'Your Friend' as const,
      encounterIndex: 0, ante: 1, cash: 50, anteTicketOfferId: 'time-machine' as const, anteTicketOfferAnte: 1, anteTicketOfferSold: false };
    expect(anteTicketOfferAppliesToShop(base)).toBe(true);
    expect(buyAnteTicket(base, 'time-machine')).toBe(base);
    expect(base).toMatchObject({ cash: 50, ticketsOwned: [], anteTicketOfferSold: false });
  });

  it('preserves the active encounter and sold offer while a Ticket lowers only later unstarted difficulty', () => {
    const base = { ...createAnteRun('time-ticket-current-set', 'prep'), phase: 'shop' as const, match: 'Your Friend' as const,
      encounterIndex: 3, ante: 2, goal: encounterAt(3).goal, cash: 30, anteTicketOfferId: 'time-machine' as const,
      anteTicketOfferAnte: 2, anteTicketOfferSold: false };
    const bought = buyAnteTicket(base, 'time-machine');
    expect(bought).toMatchObject({ cash: 20, ticketsOwned: ['time-machine'], anteTicketOfferSold: true, goal: base.goal, encounterIndex: 3 });
    expect(bought.message).toContain('Effective difficulty');
    const next = leaveShop(bought);
    expect(next).toMatchObject({ encounterIndex: 4, ante: 2, match: 'Your Enemy', goal: 150, movesLeft: 100, moveAllowance: 100, checksLeft: 3,
      anteTicketOfferId: 'time-machine', anteTicketOfferAnte: 2, anteTicketOfferSold: true });
  });

  it('keeps physical visits monotonic, moves final Boss timing to effective Ante 8, and keeps Boss history unique', () => {
    const collisionSeed = 'rewind-preserves-rerolled-boss-history';
    const priorReroll = bossForOrdinal(collisionSeed, 1).id;
    const nextVisit = bossForEffectiveVisit(collisionSeed, 1, 2, [priorReroll]);
    expect(nextVisit.id).not.toBe(priorReroll);
    expect(PLAYABLE_BOSS_REGISTRY.find((boss) => boss.id === nextVisit.id)?.pool).toBe('regular');

    const ids = PLAYABLE_BOSS_REGISTRY.filter((boss) => boss.pool !== 'final').slice(0, 9).map((boss) => boss.id);
    const current = createAnteRun('rewind-delayed-final', 'prep');
    const physicalBoss = { ...current, encounterIndex: 26, ante: 9, match: 'Boss' as const, phase: 'shop' as const,
      ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment'] as TicketId[], bossOrdinal: 9,
      bossHistory: ids, boss: initialBossState(ids.at(-1)!), goal: 40000, cash: 12 };
    const next = leaveShop(physicalBoss);
    expect(next).toMatchObject({ encounterIndex: 27, ante: 10, match: 'Your Friend', bossOrdinal: 10,
      checksLeft: 3, movesLeft: 90 });
    expect(PLAYABLE_BOSS_REGISTRY.find((boss) => boss.id === next.boss?.id)?.pool).toBe('final');
    expect(next.goal).toBe(125000);
    expect(next.bossHistory).toHaveLength(10);
    expect(new Set(next.bossHistory).size).toBe(10);
    const latePosition = buildEncounterPosition(next.army, next.encounterIndex, bossOpponentPieces(next.boss?.id, next.encounterIndex));
    expect('reason' in latePosition).toBe(false);
    if (!('reason' in latePosition)) {
      const lateSaved = { ...next, encounterStartFen: latePosition.fen, currentBoardFen: latePosition.fen,
        encounterStartBoardIds: latePosition.boardIds, boardIds: latePosition.boardIds };
      const restoredLate = readSave(serializeSave(createSave(lateSaved, createGame(latePosition.fen))));
      expect(restoredLate.kind, restoredLate.kind === 'invalid' ? restoredLate.reason : '').toBe('valid');
      if (restoredLate.kind === 'valid') expect(restoredLate.value.run).toMatchObject({ encounterIndex: 27, ante: 10, ticketsOwned: physicalBoss.ticketsOwned, boss: next.boss });
    }

    const beforeOldPhysicalEnd = { ...physicalBoss, encounterIndex: 23, ante: 8, match: 'Boss' as const, bossOrdinal: 8,
      bossHistory: ids.slice(0, 8), boss: initialBossState(ids[7]), goal: 30000 };
    const continued = leaveShop(beforeOldPhysicalEnd);
    expect(continued).toMatchObject({ phase: 'prep', encounterIndex: 24, ante: 9, match: 'Your Friend' });
    expect(continued.bossHistory).toHaveLength(9);

    const finalBoss = { ...next, encounterIndex: MAX_PHYSICAL_ENCOUNTER_COUNT - 1, ante: 10, match: 'Boss' as const, phase: 'shop' as const };
    expect(leaveShop(finalBoss).phase).toBe('won');
  });

  it('uses ticket limits in actual market generation and purchase reducers', () => {
    const base = createAnteRun('ticket-market', 'prep');
    const expanded = continueCashOut({ ...base, phase: 'cashout', match: 'Your Friend', ticketsOwned: ['distributor','manufacturer'], cashOut: 0,
      cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: 0, prePayoutBankroll: 30, captureCashEarned: 0, total: 0 } });
    expect(expanded.offers).toHaveLength(4);
    const consumableOffer = SHOP_OFFERS.find((item) => item.kind === 'consumable')!;
    const heldThree = { ...expanded, ticketsOwned: ['collector','commissioner'] as TicketId[], cash: 25,
      consumables: ['Cards of Chess: Gold', 'Cards of Chess: Deja Vu', 'Chaturanga: The Princess'] as import('../src/roguelike/anteRun').Consumable[], heldConsumableIds: ['a','b','c'], offers: [consumableOffer] };
    expect(shopOfferBlockReason(heldThree, consumableOffer.id)).toBeNull();
    const heldFour = { ...heldThree, consumables: [...heldThree.consumables, 'Cards of Chess: Talent' as const], heldConsumableIds: ['a','b','c','d'] };
    expect(shopOfferBlockReason(heldFour, consumableOffer.id)).toContain('4/4');
    const fiveCards = SHOP_OFFERS.filter((item) => item.kind === 'master-card').slice(0, 5).map((item) => ({ id: `${item.id}:owned`, cardId: item.cardId }));
    const nextMasterOffer = SHOP_OFFERS.find((item) => item.kind === 'master-card' && !fiveCards.some((card) => card.cardId === item.cardId));
    if (!nextMasterOffer || nextMasterOffer.kind !== 'master-card') throw new Error('Expected another eligible Master Card shop offer.');
    const expandedMaster = { ...expanded, phase: 'shop' as const, cash: 100, ticketsOwned: ['prodigy-from-the-ashes'] as TicketId[], masterCards: fiveCards, offers: [nextMasterOffer] };
    expect(shopOfferBlockReason(expandedMaster, nextMasterOffer.id)).toBeNull();
    expect(purchaseShopOffer(expandedMaster, nextMasterOffer.id).masterCards).toHaveLength(6);
  });

  it.each([
    ['distributor', [] as TicketId[], 2, 3],
    ['manufacturer', ['distributor'] as TicketId[], 3, 4],
  ] as const)('round-trips %s shop offers before and after purchase, reroll, and next shop', (ticketId, alreadyOwned, priorCapacity, upgradedCapacity) => {
    const seed = Array.from({ length: 10_000 }, (_, index) => `ticket-save-${ticketId}-${index}`)
      .find((candidate) => ticketOfferFor(candidate, 2, alreadyOwned) === ticketId);
    expect(seed, `A deterministic seed should reveal ${ticketId}.`).toBeTruthy();
    const base = { ...createAnteRun(seed!, 'playing'), encounterIndex: 2, ante: 1, match: 'Boss' as const, goal: encounterAt(2).goal, cash: 80, ticketsOwned: [...alreadyOwned] as TicketId[] };
    const cleared = recordEngineOutcome({ ...base, phase: 'playing', turn: 'engine', score: base.goal }, 'live', `${seed}:boss-cleared`);
    const bossShop = continueCashOut(cleared);
    expect(bossShop.offers).toHaveLength(priorCapacity);
    expect(getAnteTicketOffer(bossShop)?.id).toBe(ticketId);
    const roundTrip = (run: AnteRun) => {
      const saved = createSave(run, createGame(run.encounterStartFen));
      const restored = readSave(serializeSave(saved));
      expect(restored.kind, `${ticketId} phase=${run.phase} offers=${run.offers.length}${restored.kind === 'invalid' ? ` · ${restored.reason}` : ''}`).toBe('valid');
      if (restored.kind !== 'valid') throw new Error(restored.kind === 'invalid' ? restored.reason : 'Save unexpectedly had no data.');
      expect(restored.value.run.cash).toBe(saved.run.cash);
      return restored.value.run;
    };

    expect(roundTrip(bossShop)).toMatchObject({ offers: bossShop.offers, ticketsOwned: alreadyOwned });
    const bought = buyAnteTicket(bossShop, ticketId);
    expect(bought.offers).toHaveLength(priorCapacity);
    expect(bought.message).not.toContain('Effective difficulty');
    const afterPurchase = roundTrip(bought);
    expect(afterPurchase).toMatchObject({ offers: bought.offers, ticketsOwned: [...alreadyOwned, ticketId], anteTicketOfferSold: true, purchasedThisShop: [ticketId] });
    expect(afterPurchase.cash).toBe(bought.cash);
    if (ticketId === 'distributor') {
      const legacy = JSON.parse(serializeSave(createSave(bought, createGame(bought.encounterStartFen)))) as { schema: number; run: AnteRun };
      legacy.schema = 40;
      legacy.run.purchasedThisShop = [];
      const migrated = readSave(JSON.stringify(legacy));
      expect(migrated.kind).toBe('valid');
      if (migrated.kind !== 'valid') throw new Error(migrated.kind === 'invalid' ? migrated.reason : 'Legacy Ticket shop save unexpectedly had no data.');
      expect(migrated.migrated).toBe(true);
      expect(migrated.value.schema).toBe(45);
      expect(migrated.value.run.purchasedThisShop).toContain('distributor');
      expect(migrated.value.run.offers).toEqual(bought.offers);
    }

    const rerolled = rerollShop(afterPurchase);
    expect(rerolled.offers).toHaveLength(upgradedCapacity);
    const afterReroll = roundTrip(rerolled);
    expect(afterReroll).toMatchObject({ offers: rerolled.offers, ticketsOwned: [...alreadyOwned, ticketId], anteTicketOfferSold: true });
    expect(afterReroll.cash).toBe(rerolled.cash);

    const nextAnte = leaveShop(afterReroll);
    expect(nextAnte).toMatchObject({ phase: 'prep', encounterIndex: 3, ante: 2, ticketsOwned: [...alreadyOwned, ticketId] });
    const nextStarted = beginEncounter(nextAnte);
    const nextCleared = recordEngineOutcome({ ...nextStarted, turn: 'engine', score: nextStarted.goal }, 'live', `${seed}:friend-cleared`);
    const nextShop = continueCashOut(nextCleared);
    expect(nextShop.offers).toHaveLength(upgradedCapacity);
    const restoredNextShop = roundTrip(nextShop);
    expect(restoredNextShop).toMatchObject({ offers: nextShop.offers, ticketsOwned: [...alreadyOwned, ticketId] });
    expect(restoredNextShop.cash).toBe(nextShop.cash);
    const tamperedPriorCapacity = { ...nextShop, offers: nextShop.offers.slice(0, priorCapacity) };
    expect(readSave(serializeSave(createSave(tamperedPriorCapacity, createGame(tamperedPriorCapacity.encounterStartFen)))).kind)
      .toBe('invalid');
    const duplicateOffers = { ...nextShop, offers: nextShop.offers.map((offer, index) => index === 1 ? { ...offer, id: nextShop.offers[0].id } : offer) };
    expect(readSave(serializeSave(createSave(duplicateOffers, createGame(duplicateOffers.encounterStartFen)))).kind).toBe('invalid');
  });

  it('applies merchandise discount to actual ordinary and pack price reducers while preserving free prices', () => {
    const base = createAnteRun('ticket-discount', 'prep');
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable')!;
    const run = { ...base, phase: 'shop' as const, cash: 20, ticketsOwned: ['trader'] as TicketId[], offers: [offer] };
    expect(shopOfferPrice(run, offer.id)).toBe(Math.max(1, Math.floor(offer.price * 0.75)));
    const pack = { ...run, packSlots: [{ id: 'pack:test', family: 'chaturanga' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] }], shopFreePackSlotIds: [] };
    expect(packOfferPrice(pack, 'pack:test')).toBe(3);
    expect(packOfferPrice({ ...pack, shopFreePackSlotIds: ['pack:test'] }, 'pack:test')).toBe(0);
  });

  it('applies cumulative derived limits and exact price policies without mutating base values', () => {
    const full: TicketId[] = ['check-thusiast','mate-thusiast','collector','commissioner','distributor','manufacturer','trader','corporate','glutton','stasher','backend','hacker','empty-score-sheet','prodigy-from-the-ashes'];
    expect(checkAllowanceBonusFor(full)).toBe(2);
    expect(consumableCapacityFor(full)).toBe(4);
    expect(masterCardCapacityFor(full)).toBe(6);
    expect(ordinaryShopSlotsFor(full)).toBe(4);
    expect(interestCapFor(full)).toBe(20);
    expect(rerollBaseCostFor(full)).toBe(1);
    expect(ticketMerchandisePrice(0, full)).toBe(0);
    expect(ticketMerchandisePrice(4, ['trader'])).toBe(3);
    expect(ticketMerchandisePrice(4, ['trader','corporate'])).toBe(2);
    expect(ticketMerchandisePrice(1, ['trader'])).toBe(1);
    expect(shopRerollCost({ ...createAnteRun('ticket-cost'), ticketsOwned: ['backend','hacker'], rerolls: 0, paidRerollsThisShop: 0 })).toBe(1);
  });

  it('keeps One-Check at one while Carlsen suppression restores the upgraded ordinary allowance', () => {
    const base = createAnteRun('ticket-checks');
    expect(runCheckAllowance(base)).toBe(4);
    expect(runCheckAllowance({ ...base, ticketsOwned: ['check-thusiast'] })).toBe(5);
    expect(runCheckAllowance({ ...base, ticketsOwned: ['check-thusiast','mate-thusiast'] })).toBe(6);
    const run = { ...base, encounterIndex: 2, boss: initialBossState('the-one-check'), ticketsOwned: ['check-thusiast','mate-thusiast'] as TicketId[] };
    expect(runCheckAllowance(run)).toBe(1);
    expect(runCheckAllowance({ ...run, bossModifiersSuppressed: true })).toBe(6);
    expect(runCheckAllowance({ ...run, ticketsOwned: ['time-machine'] })).toBe(1);
    expect(runCheckAllowance({ ...run, ticketsOwned: ['time-machine', 'skynets-time-displacement-equipment'] })).toBe(1);
    const afterTicketAnte = leaveShop({ ...run, phase: 'shop', match: 'Boss', ante: 1, anteTicketOfferId: 'check-thusiast', anteTicketOfferAnte: 2, anteTicketOfferSold: true });
    expect(afterTicketAnte).toMatchObject({ encounterIndex: 3, match: 'Your Friend', checksLeft: 6 });
  });

  it('migrates old saves without inventing Ticket ownership/offers and round-trips acquired Tickets', () => {
    const original = createAnteRun('ticket-save', 'prep');
    const old = JSON.parse(serializeSave(createSave(original, createGame(original.encounterStartFen)))) as Record<string, unknown>;
    old.schema = 39;
    const oldRun = old.run as Record<string, unknown>;
    delete oldRun.ticketsOwned; delete oldRun.anteTicketOfferId; delete oldRun.anteTicketOfferAnte; delete oldRun.anteTicketOfferSold;
    const migrated = readSave(JSON.stringify(old));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run).toMatchObject({ ticketsOwned: [], anteTicketOfferId: null, anteTicketOfferAnte: null, anteTicketOfferSold: false });
    const saved = createSave({ ...original, ticketsOwned: ['collector'], anteTicketOfferId: 'commissioner', anteTicketOfferAnte: 2, anteTicketOfferSold: true }, createGame(original.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run).toMatchObject({ ticketsOwned: ['collector'], anteTicketOfferId: 'commissioner', anteTicketOfferAnte: 2, anteTicketOfferSold: true });
  });

  it('applies Move-thusiast Tickets only to future encounters and preserves the Fifty-Move Rule cap', () => {
    const base = createAnteRun('ticket-moves', 'prep');
    const owned: TicketId[] = ['move-thusiast', 'pawn-thusiast'];
    expect(runMoveAllowance({ ticketsOwned: owned }, 0, null)).toBe(120);
    expect(runMoveAllowance({ ticketsOwned: owned }, 2, 'the-fifty-move-rule')).toBe(50);
    expect(runMoveAllowance({ ticketsOwned: owned }, 2, 'the-fifty-move-rule', true)).toBe(120);
    const active = { ...base, phase: 'playing' as const, turn: 'player' as const, moveAllowance: 100, movesLeft: 73, ticketsOwned: owned };
    expect(beginEncounter(active)).toMatchObject({ moveAllowance: 100, movesLeft: 73 });
    const nextFriend = leaveShop({ ...openedShop(base, 'Your Friend'), ticketsOwned: owned });
    expect(nextFriend).toMatchObject({ encounterIndex: 1, moveAllowance: 120, movesLeft: 120 });
    const savedFuture = readSave(serializeSave(createSave(nextFriend, createGame(nextFriend.encounterStartFen))));
    expect(savedFuture.kind).toBe('valid');
    if (savedFuture.kind === 'valid') expect(savedFuture.value.run).toMatchObject({ moveAllowance: 120, movesLeft: 120, ticketsOwned: owned });
  });

  it('charges only valid within-tier Boss rerolls, applies base/upgraded limits, and exhausts without repeats', () => {
    const original = createAnteRun('ticket-boss-reroll', 'prep');
    let run: AnteRun = { ...original, encounterIndex: 2, ante: 1, match: 'Boss', phase: 'prep', boss: initialBossState('the-crusader'), bossOrdinal: 1,
      ticketsOwned: ['disabler'], cash: 100, bossRerollsUsedThisAnte: 0, bossRerollSeenThisAnte: [] };
    const invalidRun = { ...run, cash: 9 };
    const invalid = rerollBossWithTicket(invalidRun);
    expect(invalid).toBe(invalidRun);
    const first = rerollBossWithTicket(run);
    expect(first.boss?.id).not.toBe(run.boss?.id);
    expect(first.cash).toBe(90);
    expect(first.bossRerollsUsedThisAnte).toBe(1);
    expect(new Set(first.bossRerollSeenThisAnte).size).toBe(2);
    expect(rerollBossWithTicket(first)).toBe(first);
    const explicit = rerollBossWithTicket({ ...run, ticketsOwned: ['disabler', 'crippler'] }, 'ticket-reroll-click-1');
    const idempotent = rerollBossWithTicket(explicit, 'ticket-reroll-click-1');
    expect(idempotent).toBe(explicit);

    run = { ...run, ticketsOwned: ['disabler', 'crippler'] };
    const visited = new Set([run.boss!.id]);
    for (let index = 0; index < 20; index++) {
      const next = rerollBossWithTicket(run);
      if (next === run) break;
      expect(next.cash).toBe(run.cash - 10);
      expect(next.boss!.id).not.toBe(run.boss!.id);
      expect(visited.has(next.boss!.id)).toBe(false);
      visited.add(next.boss!.id);
      run = next;
    }
    const exhausted = rerollBossWithTicket(run);
    expect(exhausted).toBe(run);
    expect(exhausted.cash).toBe(run.cash);
    expect(exhausted.bossRerollsUsedThisAnte).toBe(run.bossRerollsUsedThisAnte);
  });

  it('guarantees the most-played available Chessvolution study without changing pack size or revealing secrets', () => {
    const base = createAnteRun('ticket-psychic', 'prep');
    const run = { ...base, phase: 'shop' as const, cash: 20, ticketsOwned: ['chess-psychic'] as TicketId[],
      categoryPlayCounts: { 'Double Check': 4, 'Direct Check': 2 }, consumables: [],
      packSlots: [{ id: 'evolution:psychic', family: 'chessvolution' as const, sizeId: 'normal' as const, price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] }] };
    const expected = mostPlayedEligibleChessvolutionStudy(run);
    expect(expected).toBe('Chessvolution: Courier Chess Study');
    const opened = buyPack(run, 'evolution:psychic');
    const slot = opened.packSlots[0];
    expect(slot.status).toBe('open');
    expect(slot.offers).toHaveLength(3);
    expect(slot.offers).toContain(expected);
    expect(new Set(slot.offers).size).toBe(slot.offers.length);
    expect(slot.offers.some((card) => ['Chessvolution: Grant Acedrex Study', 'Chessvolution: Short Assize Study', 'Chessvolution: Tamerlane Study'].includes(card))).toBe(false);

    const heldMostPlayed = { ...run, consumables: ['Chessvolution: Courier Chess Study' as const] };
    expect(mostPlayedEligibleChessvolutionStudy(heldMostPlayed)).not.toBe('Chessvolution: Courier Chess Study');
  });

  it('applies Check Theorist once as a pure scoring factor for held matching studies', () => {
    const fen = '4k3/8/8/8/8/8/4R3/7K w - - 0 1';
    const move = { from: 'e2' as const, to: 'e7' as const };
    const noTicket = scorePlayerCheck(fen, move, {})!;
    const matching = scorePlayerCheck(fen, move, {}, 0, 0, undefined, undefined, [], undefined, undefined, undefined, undefined, undefined, undefined, undefined, false, undefined, false, undefined,
      { castledEarlier: null, promotedWhitePieceIds: null, ticketsOwned: ['check-theorist'], heldStudies: ['Chessvolution: Chaturanji Study'] })!;
    expect(matching.category).toBe('Direct Check');
    expect(matching.multiplier).toBe(noTicket.multiplier * 1.5);
    expect(matching.operations.some((operation) => operation.sourceId === 'ticket:check-theorist')).toBe(true);
    expect(scorePlayerCheck(fen, move, {}, 0, 0, undefined, undefined, [], undefined, undefined, undefined, undefined, undefined, undefined, undefined, false, undefined, false, undefined,
      { castledEarlier: null, promotedWhitePieceIds: null, ticketsOwned: ['check-theorist'], heldStudies: ['Chessvolution: Shatranj Study'] })!.multiplier).toBe(noTicket.multiplier);
    const committed = recordPlayerMove({ ...createAnteRun('ticket-theorist-commit'), phase: 'playing', turn: 'player', ticketsOwned: ['check-theorist'], consumables: ['Chessvolution: Chaturanji Study'] }, matching, 'live', 'ticket-theorist-check');
    expect(committed.consumables).toEqual(['Chessvolution: Chaturanji Study']);
    expect(committed.categoryPlayCounts['Direct Check']).toBe(1);
  });

  it('migrates schema 42 without fabricating new Ticket history and preserves schema 43 reroll history', () => {
    const base = createAnteRun('ticket-schema-43', 'prep');
    const old = JSON.parse(serializeSave(createSave(base, createGame(base.encounterStartFen)))) as { schema: number; run: Record<string, unknown> };
    old.schema = 42;
    delete old.run.bossRerollsUsedThisAnte;
    delete old.run.bossRerollSeenThisAnte;
    delete old.run.scoredCaptureChecks;
    delete old.run.scoredCaptureChecksComplete;
    const migrated = readSave(JSON.stringify(old));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run).toMatchObject({ bossRerollsUsedThisAnte: 0, bossRerollSeenThisAnte: [], scoredCaptureChecks: 0, scoredCaptureChecksComplete: false });

    const rerolled: AnteRun = { ...base, bossRerollsUsedThisAnte: 2, bossRerollSeenThisAnte: ['the-crusader', 'the-inquisition'], scoredCaptureChecks: 3, scoredCaptureChecksComplete: true };
    const restored = readSave(serializeSave(createSave(rerolled, createGame(rerolled.encounterStartFen))));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run).toMatchObject({ bossRerollsUsedThisAnte: 2, bossRerollSeenThisAnte: ['the-crusader', 'the-inquisition'], scoredCaptureChecks: 3, scoredCaptureChecksComplete: true });
  });

  it('migrates schema 44 without losing Ticket ownership or inventing Boss history', () => {
    const run = { ...createAnteRun('rewind-schema-44', 'prep'), ticketsOwned: ['time-machine'] as TicketId[] };
    const legacy = JSON.parse(serializeSave(createSave(run, createGame(run.encounterStartFen)))) as { schema: number; run: AnteRun };
    legacy.schema = 44;
    legacy.run.skipTagOfferVersion = 7;
    legacy.run.skipTagOffers = createSkipTagOffers(run.seed, 7);
    delete (legacy.run as Partial<AnteRun>).bossHistory;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated.kind, migrated.kind === 'invalid' ? migrated.reason : '').toBe('valid');
    if (migrated.kind !== 'valid') return;
    expect(migrated.value.schema).toBe(45);
    expect(migrated.value.run.ticketsOwned).toEqual(['time-machine']);
    expect(migrated.value.run.bossHistory).toEqual([migrated.value.run.boss?.id]);
    expect(migrated.value.run.skipTagOffers).toHaveLength(16);
  });
});
