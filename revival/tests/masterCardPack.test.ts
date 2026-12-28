import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import {
  buyPack, chooseMasterPackCards, createAnteRun, eligibleMasterPackCards, PACK_FAMILY_DEFINITIONS,
  PACK_SIZE_DEFINITIONS, packOfferBlockReason, rerollShop, seededPackFamily, SHOP_RARITY_WEIGHTS, offerRarity, selectHierarchicalOffer,
  type AnteRun, type MasterCardPackOffer, type PackFamily, type ProtectedPackSlot,
} from '../src/roguelike/anteRun';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { SHOP_OFFERS } from '../src/roguelike/anteRun';
import { createSave, readSave, serializeSave, SAVE_KEY, SAVE_VERSION } from '../src/roguelike/save';
import { consumeSeed } from '../src/roguelike/seeded';

function masterShop(seed: string, sizeId: 'normal' | 'jumbo' | 'mega', masterCards: AnteRun['masterCards'] = []): AnteRun {
  const size = PACK_SIZE_DEFINITIONS.find((item) => item.id === sizeId)!;
  const first: ProtectedPackSlot = { id: `${seed}:pack:master`, family: 'master-cards', sizeId, price: size.price, status: 'sealed', offers: [], choice: null, choices: [], masterOffers: [], masterChoice: null, masterChoices: [] };
  const second: ProtectedPackSlot = { id: `${seed}:pack:second`, family: 'chaturanga', sizeId: 'normal', price: 4, status: 'sealed', offers: [], choice: null, choices: [] };
  return { ...createAnteRun(seed, 'prep'), phase: 'shop', cash: 30, offers: SHOP_OFFERS.slice(0, 2).map((offer, index) => ({ ...offer, id: `${seed}:shop:${index}` })), masterCards, packSlots: [first, second], packOfferId: first.id, packOfferSold: false, packOffers: [], packMasterOffers: [], activePackId: null };
}

function openWithOffers(seedPrefix: string, sizeId: 'normal' | 'jumbo' | 'mega', predicate: (offers: readonly MasterCardPackOffer[]) => boolean, masterCards: AnteRun['masterCards'] = []) {
  for (let index = 0; index < 10000; index++) {
    const shop = masterShop(`${seedPrefix}:${index}`, sizeId, masterCards);
    const opened = buyPack(shop, shop.packSlots[0].id);
    if (predicate(opened.packMasterOffers)) return { shop, opened };
  }
  throw new Error('No seed matched the requested Master Pack offer pattern.');
}

describe('source-backed typed Master Pack', () => {
  it('enables only implemented eligible Master Cards and selects the four current source families uniformly', () => {
    expect(eligibleMasterPackCards()).toEqual(Object.entries(MASTER_CARD_REGISTRY).filter(([, definition]) => definition.packEligible && definition.status === 'eligible').map(([id]) => id));
    expect(eligibleMasterPackCards().length).toBeGreaterThan(100);
    for (const [, definition] of Object.entries(MASTER_CARD_REGISTRY)) {
      if (definition.rarity === 'legendary' || definition.status === 'blocked') expect(definition.packEligible).toBe(false);
    }
    const families = new Set(Array.from({ length: 300 }, (_, index) => seededPackFamily(`master-family:${index}`, {}).family));
    expect(families).toEqual(new Set<PackFamily>(['chessvolution', 'chaturanga', 'cards-of-chess', 'master-cards', 'piece-pack']));
    expect(PACK_FAMILY_DEFINITIONS['master-cards'].name).toBe('Master Pack');
  });

  it('uses the approved rarity-first 70/25/5 weighting for ordinary Master Card selection', () => {
    expect(SHOP_RARITY_WEIGHTS['master-card']).toEqual({ common: 70, uncommon: 25, rare: 5 });
    const masterPool = SHOP_OFFERS.filter((offer) => offer.kind === 'master-card' || offer.kind === 'piece-bonus');
    expect(offerRarity(selectHierarchicalOffer(masterPool, [0.5, 0.6999, 0])!)).toBe('common');
    expect(offerRarity(selectHierarchicalOffer(masterPool, [0.5, 0.7, 0])!)).toBe('uncommon');
    expect(offerRarity(selectHierarchicalOffer(masterPool, [0.5, 0.95, 0])!)).toBe('rare');
    expect(offerRarity(selectHierarchicalOffer(masterPool, [0.5, 0.999, 0])!)).not.toBe('legendary');
    for (const [min, max, expected] of [[0, 0.7, 'common'], [0.7, 0.95, 'uncommon'], [0.95, 1, 'rare']] as const) {
      const seed = Array.from({ length: 5000 }, (_, index) => `master-pack-tier:${expected}:${index}`).find((candidate) => {
        const draw = consumeSeed(candidate, {}, 'pack').value;
        return draw >= min && draw < max;
      })!;
      const shop = masterShop(seed, 'normal');
      const opened = buyPack(shop, shop.packSlots[0].id);
      expect(MASTER_CARD_REGISTRY[opened.packMasterOffers[0].cardId].rarity).toBe(expected);
    }
  });

  it('reveals distinct size-correct offers, excluding held IDs while capacity is full', () => {
    const eligible = eligibleMasterPackCards();
    const fullInventory = eligible.slice(0, 5).map((cardId, index) => ({ id: `owned:${index}`, cardId }));
    const ownedIds = new Set(fullInventory.map((card) => card.cardId));
    const { shop, opened } = openWithOffers('master-duplicate-offer', 'mega', (offers) => offers.length === 5 && offers.every((offer) => !ownedIds.has(offer.cardId)), fullInventory);
    expect(packOfferBlockReason(shop, shop.packSlots[0].id)).toBeNull();
    expect(opened.cash).toBe(shop.cash - 8);
    expect(opened.packMasterOffers).toHaveLength(5);
    expect(new Set(opened.packMasterOffers.map((offer) => offer.id)).size).toBe(5);
    expect(new Set(opened.packMasterOffers.map((offer) => offer.cardId)).size).toBe(5);
    expect(opened.packMasterOffers.some((offer) => ownedIds.has(offer.cardId))).toBe(false);
    const sameSeed = masterShop(shop.seed, 'mega', fullInventory);
    expect(buyPack(sameSeed, sameSeed.packSlots[0].id).packMasterOffers).toEqual(opened.packMasterOffers);
    expect(opened.packMasterOffers.map((offer) => offer.id)).toEqual(opened.packSlots[0].masterOffers?.map((offer) => offer.id));
  });

  it('adds selected cards as fresh owned instances without charging again and saves an open Master Pack', () => {
    const eligible = eligibleMasterPackCards();
    const { shop, opened } = openWithOffers('master-success', 'mega', (offers) => new Set(offers.map((offer) => offer.cardId)).size >= 2);
    const pair: MasterCardPackOffer[] = [];
    for (const offer of opened.packMasterOffers) if (!pair.some((selected) => selected.cardId === offer.cardId)) pair.push(offer);
    pair.splice(2);
    expect(pair).toHaveLength(2);
    expect(pair.every((offer) => eligible.includes(offer.cardId))).toBe(true);
    const savedOpen = readSave(serializeSave(createSave(opened, createGame(opened.encounterStartFen))));
    expect(savedOpen.kind, savedOpen.kind === 'invalid' ? savedOpen.reason : '').toBe('valid');
    if (savedOpen.kind === 'valid') expect(savedOpen.value.run.packMasterOffers).toEqual(opened.packMasterOffers);
    const heldAfterReveal = { ...opened, masterCards: [{ id: 'owned-after-reveal', cardId: opened.packMasterOffers[0].cardId }] };
    const savedAfterHeld = readSave(serializeSave(createSave(heldAfterReveal, createGame(heldAfterReveal.encounterStartFen))));
    expect(savedAfterHeld.kind).toBe('valid');
    if (savedAfterHeld.kind === 'valid') expect(savedAfterHeld.value.run.packMasterOffers).toEqual(opened.packMasterOffers);
    const selected = chooseMasterPackCards(opened, opened.packSlots[0].id, pair);
    expect(selected.cash).toBe(opened.cash);
    expect(selected.masterCards).toHaveLength(2);
    expect(selected.masterCards.map((card) => card.cardId)).toEqual(pair.map((offer) => offer.cardId));
    expect(new Set(selected.masterCards.map((card) => card.id)).size).toBe(2);
    expect(selected.packSlots[0]).toMatchObject({ status: 'sold', masterChoices: pair });
    const restored = readSave(serializeSave(createSave(selected, createGame(selected.encounterStartFen))));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(selected.masterCards);
    expect(rerollShop(opened).packSlots).toEqual(opened.packSlots);
    expect(shop.cash - opened.cash).toBe(PACK_SIZE_DEFINITIONS.find((size) => size.id === 'mega')!.price);
  });

  it('rejects unoffered, duplicate, already-owned, and over-cap choices atomically, while allowing skip at capacity', () => {
    const eligible = eligibleMasterPackCards();
    const owned = eligible.slice(0, 5).map((cardId, index) => ({ id: `full:${index}`, cardId }));
    const { shop, opened } = openWithOffers('master-full-inventory', 'mega', (offers) => offers.length === 5, owned);
    const moneyAfterPurchase = opened.cash;
    const unownedOffer = opened.packMasterOffers[0];
    const pair = [unownedOffer, opened.packMasterOffers[1]];
    const alreadyOwned = chooseMasterPackCards({ ...opened, masterCards: [...owned, { id: 'became-owned', cardId: unownedOffer.cardId }] }, opened.packSlots[0].id, pair);
    expect(alreadyOwned.message).toContain('already owned');
    expect(alreadyOwned.masterCards).toEqual([...owned, { id: 'became-owned', cardId: unownedOffer.cardId }]);
    expect(alreadyOwned.packSlots[0].status).toBe('open');
    const invalid = chooseMasterPackCards(opened, opened.packSlots[0].id, [{ id: 'not-offered', cardId: eligible[6] }, unownedOffer]);
    expect(invalid.message).toContain('not in this pack');
    expect(invalid.masterCards).toEqual(owned);
    const duplicate = chooseMasterPackCards(opened, opened.packSlots[0].id, [unownedOffer, unownedOffer]);
    expect(duplicate.message).toContain('same Master Card cannot be selected twice');
    const tooMany = chooseMasterPackCards(opened, opened.packSlots[0].id, [unownedOffer, opened.packMasterOffers[1]]);
    expect(tooMany.masterCards).toEqual(owned);
    expect(tooMany.message).toContain('capacity is 5/5');
    expect(tooMany.cash).toBe(moneyAfterPurchase);
    const skipped = chooseMasterPackCards(opened, opened.packSlots[0].id, []);
    expect(skipped).toMatchObject({ phase: 'shop', cash: moneyAfterPurchase, masterCards: owned, packSlots: [expect.objectContaining({ status: 'sold', masterChoice: null, masterChoices: [] }), expect.objectContaining({ status: 'sealed' })] });
    expect(shop.cash - moneyAfterPurchase).toBe(8);
  });

  it('checks the five-card boundary atomically and grants two distinct offers when space exists', () => {
    const eligible = eligibleMasterPackCards();
    const atThree = eligible.slice(0, 3).map((cardId, index) => ({ id: `three:${index}`, cardId }));
    const { opened } = openWithOffers('master-two-slots', 'mega', (offers) => {
      const nonOwned = [...new Set(offers.map((offer) => offer.cardId).filter((cardId) => !atThree.some((card) => card.cardId === cardId)))];
      return nonOwned.length >= 2;
    }, atThree);
    const pair: MasterCardPackOffer[] = [];
    for (const offer of opened.packMasterOffers) if (!atThree.some((card) => card.cardId === offer.cardId) && !pair.some((card) => card.cardId === offer.cardId)) pair.push(offer);
    pair.splice(2);
    const fourthCardId = eligible.find((cardId) => !atThree.some((card) => card.cardId === cardId) && !pair.some((offer) => offer.cardId === cardId))!;
    const atFour = [...atThree, { id: 'fourth:owned', cardId: fourthCardId }];
    const tooFullAtFour = chooseMasterPackCards({ ...opened, masterCards: atFour }, opened.packSlots[0].id, pair);
    expect(tooFullAtFour.message).toContain('capacity is 4/5');
    expect(tooFullAtFour.masterCards).toHaveLength(4);
    expect(tooFullAtFour.packSlots[0].status).toBe('open');
    const fifthCardId = eligible.find((cardId) => !atFour.some((card) => card.cardId === cardId) && !pair.some((offer) => offer.cardId === cardId))!;
    const atFive = [...atFour, { id: 'fifth:owned', cardId: fifthCardId }];
    const tooFullAtFive = chooseMasterPackCards({ ...opened, masterCards: atFive }, opened.packSlots[0].id, pair);
    expect(tooFullAtFive.message).toContain('capacity is 5/5');
    expect(tooFullAtFive.masterCards).toHaveLength(5);
    const accepted = chooseMasterPackCards(opened, opened.packSlots[0].id, pair);
    expect(accepted.masterCards).toHaveLength(5);
    expect(accepted.masterCards.slice(3).map((card) => card.cardId)).toEqual(pair.map((offer) => offer.cardId));
    expect(new Set(accepted.masterCards.map((card) => card.id)).size).toBe(5);
  });

  it('migrates schema 21 while preserving an existing consumable pack and initializes typed Master offers empty', () => {
    const run = createAnteRun('schema-21-pack-migration', 'prep');
    const saved = createSave(run, createGame(run.encounterStartFen));
    const legacy = JSON.parse(serializeSave(saved)) as { schema: number; run: Record<string, unknown> };
    legacy.schema = 21;
    delete legacy.run.packMasterOffers;
    const restored = readSave(JSON.stringify(legacy));
    expect(SAVE_VERSION).toBe(36);
    expect(SAVE_KEY).toBe('checkmate.ante-run.v36');
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.packMasterOffers).toEqual([]);
  });
});
