import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { createAnteRun, purchaseShopOffer, SHOP_OFFERS } from '../src/roguelike/anteRun';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';

describe('typed Master Card registry integration', () => {
  it('drives eligible shop offers and saves purchased Common and Rare identities across reload', () => {
    const commonOffer = SHOP_OFFERS.find((offer) => offer.id === 'true-pawn')!;
    const rareOffer = SHOP_OFFERS.find((offer) => offer.id === 'praggnanandhaa-r')!;
    expect(commonOffer).toMatchObject({ kind: 'master-card', price: MASTER_CARD_REGISTRY['true-pawn'].price, description: MASTER_CARD_REGISTRY['true-pawn'].description });
    expect(rareOffer).toMatchObject({ kind: 'master-card', price: MASTER_CARD_REGISTRY['praggnanandhaa-r'].price, description: MASTER_CARD_REGISTRY['praggnanandhaa-r'].description });
    const shop = { ...createAnteRun('mc-registry-shop', 'prep'), phase: 'shop' as const, cash: 20, offers: [commonOffer, rareOffer] };
    const commonPurchased = purchaseShopOffer(shop, commonOffer.id);
    const rarePurchased = purchaseShopOffer(commonPurchased, rareOffer.id);
    expect(rarePurchased).toMatchObject({ cash: 6, masterCards: [
      { cardId: 'true-pawn', id: expect.stringContaining('true-pawn') },
      { cardId: 'praggnanandhaa-r', id: expect.stringContaining('praggnanandhaa-r') },
    ] });
    const saveRun = { ...rarePurchased, phase: 'prep' as const, offers: [] };
    const saved = createSave(saveRun, createGame(saveRun.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(rarePurchased.masterCards);
  });

  it('integrates the seven owner-reviewed whole-check cards through registry, shop, save and guide', () => {
    const cards = [
      ['tempo', 'Tempo', 'Adds 3 multiplier once per scored check.'],
      ['sharp-eye', 'Sharp Eye', 'Adds 30 chips once per scored check.'],
      ['direct-pressure', 'Direct Pressure', 'Adds 3 multiplier when Direct Check is the primary category.'],
      ['hidden-blade', 'Hidden Blade', 'Adds 4 multiplier when Discovered Check is the primary category.'],
      ['twin-strike', 'Twin Strike', 'Adds 5 multiplier when Double Check is the primary category.'],
      ['captured-spoils', 'Captured Spoils', 'Adds 20 chips on a checking capture. Capture bonus and capture cash are unchanged.'],
      ['quiet-check', 'Quiet Check', 'Adds 20 chips and 2 multiplier on a noncapture check.'],
    ] as const;
    const guide = buildFieldGuideEntries();
    for (const [id, name, description] of cards) {
      const definition = MASTER_CARD_REGISTRY[id];
      expect(definition).toMatchObject({ name, description, rarity: 'common', price: 4, sellPrice: 2, status: 'eligible', provenance: 'owner-approved', eligibilityConfidence: 'owner', packEligible: false, copyEligible: true });
      const offer = SHOP_OFFERS.find((item) => item.kind === 'master-card' && item.cardId === id)!;
      expect(offer).toMatchObject({ name: `Master Card · ${name}`, price: 4, description });
      const purchased = purchaseShopOffer({ ...createAnteRun(`whole-check:${id}`, 'prep'), phase: 'shop', cash: 4, offers: [offer] }, offer.id);
      expect(purchased).toMatchObject({ cash: 0, masterCards: [{ cardId: id }] });
      const restored = readSave(serializeSave(createSave({ ...purchased, phase: 'prep', offers: [] }, createGame(purchased.encounterStartFen))));
      expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
      if (restored.kind === 'valid') expect(restored.value.run.masterCards[0].cardId).toBe(id);
      expect(guide.find((entry) => entry.id === `master-${id}`)).toMatchObject({ name, effect: description, timing: expect.stringContaining('once per scored check'), risk: expect.stringContaining('Rarity: common. Buy $4; sell exact instance for $2.'), status: 'live' });
    }
  });
});
