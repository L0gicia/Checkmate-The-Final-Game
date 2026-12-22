import { describe, expect, it } from 'vitest';
import { createInitialArmy, validateArmy, buildEncounterPosition, benchPiece, deployPiece, legalDeploySquares, recruitTemperedRook, clonePiece, sellReservePiece, destroyReservePiece, activeBoardIds, applyMoveIdentity, recoverCapturedPieces, TEMPERED_ROOK, repositionDeployedPiece } from '../src/roguelike/army';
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
    expect(army.deployCapacity).toBe(16);
  });

  it('rejects duplicate identity, a missing king, and king removal without state change', () => {
    const army = createInitialArmy();
    expect(validateArmy({ ...army, reserveIds: ['white:r:a1'], lineup: { ...army.lineup, a1: 'white:r:a1' } })).toEqual({ valid: false, reason: expect.any(String) });
    const withoutKing = { ...army, lineup: { ...army.lineup } }; delete withoutKing.lineup.e1;
    expect(validateArmy(withoutKing).valid).toBe(false);
    expect(benchPiece(army, 'white:k:e1')).toEqual({ error: 'The king must stay deployed.' });
    expect('error' in sellReservePiece(army, 'white:k:e1')).toBe(true);
  });

  it('recruits, arranges, clones, sells and destroys distinct non-king instances', () => {
    let army = createInitialArmy();
    const recruited = recruitTemperedRook(army);
    expect('error' in recruited).toBe(false);
    if ('error' in recruited) return;
    army = recruited.army;
    expect(recruited.piece).toMatchObject({ id: 'piece:17', type: 'r', baseChips: 9, modifierIds: ['tempered'], status: 'reserve' });
    expect(legalDeploySquares(army, recruited.piece.id)).toEqual([]);
    expect(deployPiece(army, recruited.piece.id, 'a1')).toEqual({ error: 'That square is not an available legal deployment slot.' });
    army = resultArmy(benchPiece(army, 'white:r:a1'));
    expect(legalDeploySquares(army, recruited.piece.id)).toContain('a1');
    army = resultArmy(deployPiece(army, recruited.piece.id, 'a1'));
    expect(army.lineup.a1).toBe(recruited.piece.id);
    const clone = clonePiece(army, recruited.piece.id);
    expect('error' in clone).toBe(false);
    if ('error' in clone) return;
    expect(clone.piece.id).not.toBe(recruited.piece.id);
    const sold = sellReservePiece(clone.army, clone.piece.id);
    if ('error' in sold) throw new Error(sold.error);
    expect(sold).toMatchObject({ proceeds: 4 });
    const readyToDestroy = resultArmy(benchPiece(sold.army, recruited.piece.id));
    const destroyed = destroyReservePiece(readyToDestroy, recruited.piece.id);
    expect('error' in destroyed).toBe(false);
    if ('error' in destroyed) return;
    expect(destroyed.army.pieces[recruited.piece.id].status).toBe('destroyed');
    expect(validateArmy(destroyed.army)).toEqual({ valid: true });
  });

  it('repositions and swaps setup pieces without changing IDs, while rejecting invalid zones', () => {
    const initial = createInitialArmy();
    const army = resultArmy(benchPiece(initial, 'white:p:h2'));
    const moved = repositionDeployedPiece(army, 'white:r:h1', 'h2');
    expect('error' in moved).toBe(false);
    if ('error' in moved) return;
    expect(moved.army.lineup.h1).toBeUndefined();
    expect(moved.army.lineup.h2).toBe('white:r:h1');
    expect(moved.army.pieces['white:r:h1'].status).toBe('deployed');
    const swapped = repositionDeployedPiece(moved.army, 'white:r:h1', 'a1');
    expect('error' in swapped).toBe(false);
    if ('error' in swapped) return;
    expect(swapped.army.lineup.a1).toBe('white:r:h1');
    expect(swapped.army.lineup.h2).toBe('white:r:a1');
    expect(repositionDeployedPiece(army, 'white:p:a2', 'a1')).toEqual({ error: 'Pawns must stay on rank 2 during setup.' });
    expect(repositionDeployedPiece(army, 'white:k:e1', 'e2')).toEqual({ error: 'The king must stay on rank 1.' });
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

  it('scores using the checking instance ID and its individual provisional value', () => {
    let army = createInitialArmy();
    const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const directIds = { a1: 'white:r:a1', h1: 'white:k:h1' };
    const base = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, {}, 0, 0, army, directIds)!;
    expect(base.pieceChips).toMatchObject([{ pieceId: 'white:r:a1', square: 'e1', chips: 6 }]);
    army = resultArmy(benchPiece(army, 'white:r:a1'));
    const recruit = recruitTemperedRook(army);
    if ('error' in recruit) throw new Error(recruit.error);
    army = resultArmy(deployPiece(recruit.army, recruit.piece.id, 'a1'));
    const tempered = scorePlayerCheck(directFen, { from: 'a1', to: 'e1' }, {}, 0, 0, army, { ...directIds, a1: recruit.piece.id })!;
    expect(tempered.pieceChips).toMatchObject([{ pieceId: 'piece:17', square: 'e1', chips: 9 }]);
    expect(tempered.total - base.total).toBe(5); // 3 base-chip difference plus the newly wired +2 Tempered edition.
  });

  it('integrates recruit, deploy and recovery through run transactions without charging invalid actions', () => {
    const base = createAnteRun('army-run', 'prep');
    const market = { ...base, phase: 'shop' as const, cash: 25, offers: [{ id: 'hire-rook', name: TEMPERED_ROOK.displayName, price: 8, description: 'test', kind: 'recruit' as const, definitionId: TEMPERED_ROOK.definitionId }] };
    const purchased = purchaseShopOffer(market, 'hire-rook');
    expect(purchased.cash).toBe(17);
    expect(purchased.army.reserveIds).toContain('piece:17');
    const noCharge = purchaseShopOffer({ ...market, army: { ...market.army, rosterCapacity: 16 } }, 'hire-rook');
    expect(noCharge.cash).toBe(25);
    expect(noCharge.army.reserveIds).toHaveLength(0);
    const wrongPrice = purchaseShopOffer({ ...market, offers: [{ ...market.offers[0], price: 9 }] }, 'hire-rook');
    expect(wrongPrice.cash).toBe(25);
    expect(wrongPrice.army.reserveIds).toHaveLength(0);
    const simulatedCapture = { ...purchased.army, pieces: { ...purchased.army.pieces, 'white:p:c2': { ...purchased.army.pieces['white:p:c2'], status: 'captured' as const } }, capturedIds: ['white:p:c2'] };
    const next = leaveShop({ ...purchased, army: simulatedCapture, phase: 'shop' });
    expect(next.phase).toBe('prep');
    expect(next.army.pieces['white:p:c2'].status).toBe('deployed');
    expect(next.army.capturedIds).toEqual([]);
    const deployed = beginEncounter({ ...next, army: resultArmy(deployPiece(resultArmy(benchPiece(next.army, 'white:r:a1')), 'piece:17', 'a1')) });
    expect(deployed.phase).toBe('playing');
    expect(deployed.boardIds.a1).toBe('piece:17');
  });
});
