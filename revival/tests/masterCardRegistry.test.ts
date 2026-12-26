import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { createAnteRun, purchaseShopOffer, SHOP_OFFERS } from '../src/roguelike/anteRun';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';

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
});
