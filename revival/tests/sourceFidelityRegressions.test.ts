import { describe, expect, it } from 'vitest';
import {
  createAnteRun,
  offerRarity,
  purchaseShopOffer,
  scorePlayerCheck,
  SHOP_OFFERS,
  useConsumable,
} from '../src/roguelike/anteRun';
import { createInitialArmy, repositionDeployedPiece } from '../src/roguelike/army';

describe('source and owner fidelity regressions', () => {
  it('scores a moved King in a legal discovered check and keeps ordinary King play legal', () => {
    // Owner-approved moved-piece participation; original Score.cs:100–102 adds the moved piece.
    // Piece bases: original Pieces.cs; approved level-1 Discovered Check: 30 × 3.
    const fen = '4k3/8/8/8/8/8/4K3/4R3 w - - 0 1';
    const result = scorePlayerCheck(fen, { from: 'e2', to: 'd2' }, {}, 0, 0, createInitialArmy(), {
      e1: 'white:r:e1', e2: 'white:k:e1',
    });
    expect.soft(result?.category).toBe('Discovered Check');
    expect.soft(result?.pieceChips).toEqual(expect.arrayContaining([
      expect.objectContaining({ pieceId: 'white:k:e1', chips: 4 }),
      expect.objectContaining({ pieceId: 'white:r:e1', chips: 5 }),
    ]));
    expect.soft(result?.pieceChips.filter((piece) => piece.pieceId === 'white:k:e1')).toHaveLength(1);
    expect.soft(result?.pieceChips.filter((piece) => piece.pieceId === 'white:r:e1')).toHaveLength(1);
    expect.soft(result?.points).toBe(117);

    // The King remains selectable/movable by ordinary legal setup movement; only destructive
    // or unauthorized consumable targeting is prohibited (owner contract, King protections).
    const run = createAnteRun('king-ordinary-move', 'prep');
    const movedKing = repositionDeployedPiece(run.army, 'white:k:e1', 'e3');
    expect('error' in movedKing).toBe(false);
    if (!('error' in movedKing)) expect(movedKing.army.lineup.e3).toBe('white:k:e1');
    const targeted = { ...run, phase: 'shop' as const, consumables: ['Chaturanga: The Princess' as const] };
    expect(useConsumable(targeted, 0, 'white:k:e1')).toBe(targeted);
  });

  it('keeps True Rook and True Knight source price, rarity and scoring effects distinct from +2 aliases', () => {
    // Original MasterCard.cs:75,78 and constructor establish Common/$4; original MasterCard.cs
    // effects are checked against scoreEngine.ts definitions: +20 Rook, +30 Knight.
    const rook = SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!;
    const knight = SHOP_OFFERS.find((offer) => offer.id === 'knight-drill')!;
    expect(rook).toMatchObject({ kind: 'piece-bonus', name: 'Master Card · The True Rook', price: 4, bonus: 20 });
    expect(knight).toMatchObject({ kind: 'piece-bonus', name: 'Master Card · The True Knight', price: 4, bonus: 30 });
    expect.soft(offerRarity(rook)).toBe('common');
    expect.soft(offerRarity(knight)).toBe('common');

    const shop = { ...createAnteRun('true-card-fidelity', 'prep'), phase: 'shop' as const, cash: 20, offers: SHOP_OFFERS };
    const withRook = purchaseShopOffer(shop, rook.id);
    const rookScore = scorePlayerCheck(
      '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0,
      createInitialArmy(), { a1: 'white:r:a1' }, withRook.masterCards,
    );
    expect.soft(withRook.permanentPieceChipBonus.rook).toBe(0);
    expect.soft(rookScore?.points).toBe(30); // Direct Check 5 × 1, Rook 5, True Rook 20.

    const withKnight = purchaseShopOffer(shop, knight.id);
    expect(withKnight.cash).toBe(shop.cash - 4);
    expect(withKnight.masterCards).toEqual([{ id: 'knight-drill:0', cardId: 'knight-drill' }]);
    expect(purchaseShopOffer(withKnight, knight.id)).toBe(withKnight);
    const knightScore = scorePlayerCheck(
      '4k3/8/8/1N6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'd6' }, {}, 0, 0,
      createInitialArmy(), { b5: 'white:n:b1' }, withKnight.masterCards,
    );
    expect.soft(withKnight.permanentPieceChipBonus.knight).toBe(0);
    expect.soft(knightScore?.points).toBe(38); // Direct Check 5 × 1, Knight 3, True Knight 30.
  });
});
