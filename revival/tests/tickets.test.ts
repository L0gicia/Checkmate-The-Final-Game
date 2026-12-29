import { describe, expect, it } from 'vitest';
import { createAnteRun, continueCashOut, buyAnteTicket, getAnteTicketOffer, rerollShop, shopRerollCost, runCheckAllowance, shopOfferBlockReason, purchaseShopOffer, SHOP_OFFERS, shopOfferPrice, packOfferPrice, leaveShop } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { checkAllowanceBonusFor, consumableCapacityFor, eligibleTicketIds, interestCapFor, masterCardCapacityFor, ordinaryShopSlotsFor, rerollBaseCostFor, ticketMerchandisePrice, ticketOfferFor, type TicketId } from '../src/roguelike/tickets';
import { initialBossState } from '../src/roguelike/bosses';

describe('owner-approved Ticket alpha trial', () => {
  it('offers one seeded eligible Ticket before the next ante Friend and keeps it stable through rerolls', () => {
    const base = createAnteRun('ticket-seed', 'prep');
    const beforeFriend = continueCashOut({ ...base, phase: 'cashout', match: 'Boss', cash: 30, cashOut: 0,
      cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: 0, prePayoutBankroll: 30, captureCashEarned: 0, total: 0 } });
    const offer = getAnteTicketOffer(beforeFriend);
    expect(offer?.ante).toBe(2);
    expect(ticketOfferFor('ticket-seed', 2, [])).toBe(offer?.id);
    const next = rerollShop({ ...beforeFriend, cash: 30 });
    expect(getAnteTicketOffer(next)).toEqual(offer);
    const bought = buyAnteTicket({ ...beforeFriend, cash: 20 }, offer!.id);
    expect(bought).toMatchObject({ cash: 10, anteTicketOfferSold: true, ticketsOwned: [offer!.id] });
    expect(buyAnteTicket(bought, offer!.id)).toBe(bought);
    const nextAnteShop = continueCashOut({ ...bought, phase: 'cashout', ante: 2, match: 'Boss', cashOutBreakdown: { ...bought.cashOutBreakdown!, total: 0 }, cashOut: 0 });
    expect(getAnteTicketOffer(nextAnteShop)?.ante).toBe(3);
    expect(getAnteTicketOffer(nextAnteShop)?.id).not.toBe(offer!.id);
  });

  it('offers upgrades only after the base and never offers a currently owned identity', () => {
    expect(eligibleTicketIds([])).not.toContain('mate-thusiast');
    const owned: TicketId[] = ['check-thusiast'];
    expect(eligibleTicketIds(owned)).toContain('mate-thusiast');
    expect(eligibleTicketIds(owned)).not.toContain('check-thusiast');
    expect(eligibleTicketIds(['check-thusiast', 'mate-thusiast'])).not.toContain('mate-thusiast');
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
});
