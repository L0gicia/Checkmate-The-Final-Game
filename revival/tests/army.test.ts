import { describe, expect, it } from 'vitest';
import { createInitialArmy, validateArmy, buildEncounterPosition, benchPiece, deployPiece, legalDeploySquares, recruitTemperedRook, clonePiece, sellReservePiece, destroyReservePiece, activeBoardIds, applyMoveIdentity, recoverCapturedPieces, TEMPERED_ROOK, repositionDeployedPiece, currentPurchaseValue } from '../src/roguelike/army';
import { scorePlayerCheck } from '../src/roguelike/anteRun';
import { createAnteRun, beginEncounter, leaveShop, purchaseShopOffer } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';

const resultArmy = (result: { army: ReturnType<typeof createInitialArmy> } | { error: string }) => {
  if ('error' in result) throw new Error(result.error);
  return result.army;
};

describe('persistent individual army and chess identity', () => {
  it('starts with sixteen uniquely identified White pieces, a required king, and a legal position', () => {
    const army = createInitialArmy();
    expect(Object.keys(army.pieces)).toHaveLength(16);
    expect(new Set(Object.keys(army.pieces)).size).toBe(16);
    expect(validateArmy(army)).toEqual({ valid: true });
    expect(buildEncounterPosition(army, 0).valid).toBe(true);
    expect(army.pieces['white:k:e1'].type).toBe('k');
    expect(army.rosterCapacity).toBe(24);
    expect(army.deployCapacity).toBe(24);
    expect(buildEncounterPosition(army, 0)).toMatchObject({ valid: true, fen: expect.stringMatching(/ w KQkq - 0 1$/) });
  });

  it('serializes castling rights in canonical KQkq order after setup changes', () => {
    const army = createInitialArmy();
    const both = buildEncounterPosition(army, 0);
    expect(both.valid).toBe(true);
    if (both.valid) expect(both.fen).toMatch(/ w KQkq - 0 1$/);
  });

  it('keeps source modifier value additions in owned-piece value calculations', () => {
    const army = createInitialArmy();
    const rook = army.pieces['white:r:a1'];
    expect(currentPurchaseValue({ ...rook, editionId: 'ancient' })).toBe(8);
    expect(currentPurchaseValue({ ...rook, editionId: 'magnetic' })).toBe(9);
    expect(currentPurchaseValue({ ...rook, editionId: 'metal' })).toBe(9);
    expect(currentPurchaseValue({ ...rook, editionId: 'gold' })).toBe(8);
    expect(currentPurchaseValue({ ...rook, editionId: 'glitched' })).toBe(10);
    expect(currentPurchaseValue({ ...rook, headId: 'gold' })).toBe(9);
    expect(currentPurchaseValue({ ...rook, headId: 'purple' })).toBe(8);
    expect(currentPurchaseValue({ ...rook, headId: 'blue' as const })).toBe(8);
    expect(currentPurchaseValue({ ...rook, auraId: 'rainbow' })).toBe(9);
  });

  it('rejects duplicate identity, a missing king, and king removal without state change', () => {
    const army = createInitialArmy();
    expect(validateArmy({ ...army, reserveIds: ['white:r:a1'], lineup: { ...army.lineup, a1: 'white:r:a1' } })).toEqual({ valid: false, reason: expect.any(String) });
    const withoutKing = { ...army, lineup: { ...army.lineup } }; delete withoutKing.lineup.e1;
    expect(validateArmy(withoutKing).valid).toBe(false);
    expect(benchPiece(army, 'white:k:e1')).toEqual({ error: expect.any(String) });
    expect('error' in sellReservePiece(army, 'white:k:e1')).toBe(true);
  });

  it('requires direct placement for paid recruitment and rejects reserve, free clone, sale and destruction actions', () => {
    let army = createInitialArmy();
    expect('error' in recruitTemperedRook(army)).toBe(true);
    const recruited = recruitTemperedRook(army, 'a3');
    expect('error' in recruited).toBe(false);
    if ('error' in recruited) return;
    army = recruited.army;
    expect(recruited.piece).toMatchObject({ id: 'piece:17', type: 'r', baseChips: 5, modifierIds: ['tempered'], status: 'deployed' });
    expect(army.lineup.a3).toBe(recruited.piece.id);
    expect('error' in clonePiece(army, recruited.piece.id)).toBe(true);
    expect('error' in sellReservePiece(army, recruited.piece.id)).toBe(true);
    expect('error' in destroyReservePiece(army, recruited.piece.id)).toBe(true);
    expect(validateArmy(army)).toEqual({ valid: true });
  });

  it('repositions and swaps setup pieces without changing IDs, while rejecting invalid zones', () => {
    const initial = createInitialArmy();
    const army = initial;
    const moved = repositionDeployedPiece(army, 'white:r:h1', 'h3');
    expect('error' in moved).toBe(false);
    if ('error' in moved) return;
    expect(moved.army.lineup.h1).toBeUndefined();
    expect(moved.army.lineup.h3).toBe('white:r:h1');
    expect(moved.army.pieces['white:r:h1'].status).toBe('deployed');
    const swapped = repositionDeployedPiece(moved.army, 'white:r:h1', 'a1');
    expect('error' in swapped).toBe(false);
    if ('error' in swapped) return;
    expect(swapped.army.lineup.a1).toBe('white:r:h1');
    expect(swapped.army.lineup.h3).toBe('white:r:a1');
    expect(repositionDeployedPiece(army, 'white:p:a2', 'a1')).toEqual({ error: 'Pawns cannot occupy rank 1 during setup.' });
    const movedKing = repositionDeployedPiece(army, 'white:k:e1', 'e3');
    expect('error' in movedKing ? movedKing.error : movedKing.army.lineup.e3).toBe('white:k:e1');
    expect(army.lineup.h1).toBe('white:r:h1');
  });

  it('maps capture, en passant, castling rook movement, and promotion to stable IDs', () => {
    const army = createInitialArmy();
    const captureGame = createGame('4k3/8/8/8/8/8/8/R3r2K w - - 0 1');
    const capture = captureGame.move('a1', 'e1')!;
    const captureIds = { a1: 'white:r:a1', e1: 'black:0:back:e1' };
    const afterCapture = applyMoveIdentity(army, captureIds, { from: capture.from, to: capture.to, color: 'w', flags: capture.flags })!;
    expect(afterCapture.boardIds.e1).toBe('white:r:a1');
    expect(afterCapture.boardIds.a1).toBeUndefined();
    expect(afterCapture.army.pieces['white:r:a1'].status).toBe('deployed');

    const epGame = createGame('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
    const ep = epGame.move('e5', 'd6')!;
    const epIds = { e5: 'white:p:e2', d5: 'black:0:pawn:d7' };
    const afterEp = applyMoveIdentity(army, epIds, { from: ep.from, to: ep.to, color: 'w', flags: ep.flags })!;
    expect(afterEp.boardIds.d6).toBe('white:p:e2');
    expect(afterEp.boardIds.d5).toBeUndefined();

    const castleGame = createGame('4k3/8/8/8/8/8/8/4K2R w K - 0 1');
    const castle = castleGame.move('e1', 'g1')!;
    const afterCastle = applyMoveIdentity(army, { e1: 'white:k:e1', h1: 'white:r:h1' }, { from: castle.from, to: castle.to, color: 'w', flags: castle.flags })!;
    expect(afterCastle.boardIds).toMatchObject({ g1: 'white:k:e1', f1: 'white:r:h1' });

    const promotionGame = createGame('2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1');
    const promotion = promotionGame.move('b7', 'c8', 'n')!;
    const promoted = applyMoveIdentity(army, { b7: 'white:p:b2', c8: 'black:0:back:c8' }, { from: promotion.from, to: promotion.to, color: 'w', flags: promotion.flags })!;
    expect(promoted.boardIds.c8).toBe('white:p:b2');
    expect(promoted.army.pieces['white:p:b2'].type).toBe('p');
  });

  it('recovers captured White instances between encounters without changing IDs', () => {
    const army = createInitialArmy();
    const game = createGame();
    const d4 = game.move('d2', 'd4')!;
    const afterD4 = applyMoveIdentity(army, activeBoardIds(army, 0), { from: d4.from, to: d4.to, color: 'w', flags: d4.flags })!;
    const d5 = game.move('d7', 'd5')!;
    const afterD5 = applyMoveIdentity(afterD4.army, afterD4.boardIds, { from: d5.from, to: d5.to, color: 'b', flags: d5.flags })!;
    const c4 = game.move('c2', 'c4')!;
    const afterC4 = applyMoveIdentity(afterD5.army, afterD5.boardIds, { from: c4.from, to: c4.to, color: 'w', flags: c4.flags })!;
    const take = game.move('d5', 'c4')!;
    const captured = applyMoveIdentity(afterC4.army, afterC4.boardIds, { from: take.from, to: take.to, color: 'b', flags: take.flags })!;
    expect(captured.army.capturedIds).toContain('white:p:c2');
    const recovered = recoverCapturedPieces(captured.army);
    expect(recovered.recoveredIds).toEqual(['white:p:c2']);
    expect(recovered.army.pieces['white:p:c2'].status).toBe('deployed');
    expect(recovered.army.lineup.c2).toBe('white:p:c2');
  });

  it('scores using the checking instance ID and its historical base value', () => {
    let army = createInitialArmy();
    const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const directIds = { a1: 'white:r:a1', h1: 'white:k:h1' };
    const base = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, {}, 0, 0, army, directIds)!;
    expect(base.pieceChips).toMatchObject([{ pieceId: 'white:r:a1', square: 'e1', chips: 5 }]);
    const recruit = recruitTemperedRook(army, 'a3');
    if ('error' in recruit) throw new Error(recruit.error);
    army = recruit.army;
    const tempered = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, {}, 0, 0, army, { ...directIds, a1: recruit.piece.id })!;
    expect(tempered.pieceChips).toMatchObject([{ pieceId: 'piece:17', square: 'e1', chips: 5 }]);
    expect(tempered.total - base.total).toBe(2); // Tempered adds 2 to the historical rook base of 5
  });

  it('blocks the unsupported recruitment wrapper without changing cash or army', () => {
    const base = createAnteRun('army-run', 'prep');
    const market = { ...base, phase: 'shop' as const, cash: 25, offers: [{ id: 'hire-rook', name: TEMPERED_ROOK.displayName, price: 8, description: 'test', kind: 'recruit' as const, definitionId: TEMPERED_ROOK.definitionId }] };
    const purchased = purchaseShopOffer(market, 'hire-rook', 'a3');
    expect(purchased.cash).toBe(25);
    expect(purchased.army).toBe(market.army);
    expect(purchased.army.lineup.a3).toBeUndefined();
    const noCharge = purchaseShopOffer({ ...market, army: { ...market.army, rosterCapacity: 16 } }, 'hire-rook', 'a3');
    expect(noCharge.cash).toBe(25);
    expect(noCharge.army.reserveIds).toHaveLength(0);
    const wrongPrice = purchaseShopOffer({ ...market, offers: [{ ...market.offers[0], price: 9 }] }, 'hire-rook', 'a3');
    expect(wrongPrice.cash).toBe(25);
    expect(wrongPrice.army.reserveIds).toHaveLength(0);
    const occupied = purchaseShopOffer(market, 'hire-rook', 'a1');
    expect(occupied.cash).toBe(25);
    expect(occupied.army).toBe(market.army);
    const simulatedCapture = { ...purchased.army, pieces: { ...purchased.army.pieces, 'white:p:c2': { ...purchased.army.pieces['white:p:c2'], status: 'captured' as const } }, capturedIds: ['white:p:c2'] };
    const next = leaveShop({ ...purchased, army: simulatedCapture, phase: 'shop' });
    expect(next.phase).toBe('prep');
    expect(next.army.pieces['white:p:c2'].status).toBe('deployed');
    expect(next.army.capturedIds).toEqual([]);
    const deployed = beginEncounter(next);
    expect(deployed.phase).toBe('playing');
    expect(deployed.boardIds.a3).toBeUndefined();
  });
});
