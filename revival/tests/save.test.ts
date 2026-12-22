import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { applyRunMoveIdentity, beginEncounter, benchRunPiece, buyPack, continueCashOut, createAnteRun, deployRunPiece, leaveShop, recordEngineOutcome, type AnteRun } from '../src/roguelike/anteRun';
import { recruitTemperedRook } from '../src/roguelike/army';
import { createSave, readSave, restoreGame, serializeSave } from '../src/roguelike/save';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';

function roundTrip(run: AnteRun, game = createGame()) {
  const result = readSave(serializeSave(createSave(run, game)));
  if (result.kind !== 'valid') throw new Error(result.kind === 'invalid' ? result.reason : 'Expected saved value');
  expect(result.kind).toBe('valid');
  return { run: result.value.run, game: restoreGame(result.value) };
}

describe('versioned local run persistence', () => {
  it('round-trips prep, player turn and a pending engine move without duplicating score or move use', () => {
    const prep = { ...createAnteRun('persist-seed'), phase: 'prep' as const, turn: 'done' as const };
    expect(roundTrip(prep).run.phase).toBe('prep');
    const player = beginEncounter(prep);
    expect(roundTrip(player).run.turn).toBe('player');
    const board = createGame();
    const pending = commitSoloPlayerMove(player, board, 'e2', 'e4', undefined, 'persist:e4')!.run;
    const restored = roundTrip(pending, board);
    expect(restored.game.history()).toEqual(['e4']);
    expect(restored.run).toMatchObject({ turn: 'engine', movesLeft: 49, score: 0, processedEventIds: ['persist:e4'] });
  });

  it('preserves h1 rook identity when inspected, explicitly benched, restored, redeployed and begun', () => {
    const prep = { ...createAnteRun('h1-identity', 'prep'), cash: 20 };
    const id = prep.army.lineup.h1!;
    expect(id).toBe('white:r:h1');
    const loaded = roundTrip(prep).run;
    expect(loaded.army.lineup.h1).toBe(id);
    const benched = benchRunPiece(loaded, id);
    expect(benched.army.pieces[id]).toMatchObject({ id, status: 'reserve', type: 'r' });
    expect(benched.army.reserveIds).toContain(id);
    const afterRefresh = roundTrip(benched).run;
    expect(afterRefresh.army.pieces[id].status).toBe('reserve');
    const restored = deployRunPiece(afterRefresh, id, 'h1');
    expect(restored.army.lineup.h1).toBe(id);
    const started = beginEncounter(restored);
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
    expect(roundTrip({ ...active, phase: 'won' }).run.phase).toBe('won');
    expect(roundTrip({ ...active, phase: 'lost' }).run.phase).toBe('lost');
  });

  it('round-trips new Chessvolution, Chaturanga and Cards of Chess inventory without changing the legacy pack transaction', () => {
    const shop = { ...continueCashOut(recordEngineOutcome({ ...beginEncounter(createAnteRun('new-cards', 'prep')), turn: 'engine', score: 60 }, 'live', 'cards-clear')), consumables: ['Chessvolution: Castling Check Study'] as AnteRun['consumables'] };
    const restored = roundTrip(shop).run;
    expect(restored).toMatchObject({ cash: shop.cash, consumables: shop.consumables, packOfferId: shop.packOfferId, packOfferSold: false, offers: shop.offers });
    const fullInventory = { ...shop, consumables: ['Chessvolution: Castling Check Study', 'Chaturanga: Tempered Training'] as AnteRun['consumables'] };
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

  it('migrates a schema-1 live board by replaying history and retains encounter progress', () => {
    const playing = beginEncounter(createAnteRun('legacy-seed', 'prep'));
    const game = createGame();
    const moved = commitSoloPlayerMove(playing, game, 'e2', 'e4', undefined, 'legacy:e4')!;
    const legacyRun = { ...moved.run, matchIndex: moved.run.encounterIndex } as unknown as Record<string, unknown>;
    delete legacyRun.encounterIndex; delete legacyRun.encounterStartFen; delete legacyRun.army; delete legacyRun.boardIds;
    const legacy = JSON.stringify({ schema: 1, savedAt: Date.now(), run: legacyRun, pgn: game.pgn() });
    const restored = readSave(legacy);
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.migrated).toBe(true);
    expect(restored.value.run.encounterIndex).toBe(0);
    expect(restored.value.run.boardIds.e4).toBe('white:p:e2');
    expect(restoreGame(restored.value).history()).toEqual(['e4']);
  });

  it('migrates schema 2 to schema 3 without losing Master Cards or the Tempered edition slot', () => {
    const run = createAnteRun('v2-migration', 'prep');
    const recruited = recruitTemperedRook(run.army);
    if ('error' in recruited) throw new Error(recruited.error);
    const oldRun = { ...run, army: recruited.army, masterCards: [{ id: 'old-rook-card', cardId: 'rook-tempering' as const }] };
    const oldPiece = oldRun.army.pieces['piece:17'] as typeof oldRun.army.pieces[string] & { editionId?: string };
    delete oldPiece.editionId;
    const schemaTwo = JSON.stringify({ schema: 2, savedAt: Date.now(), run: oldRun, pgn: '' });
    const restored = readSave(schemaTwo);
    expect(restored.kind).toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.migrated).toBe(true);
    expect(restored.value.schema).toBe(3);
    expect(restored.value.run.masterCards).toEqual([{ id: 'old-rook-card', cardId: 'rook-tempering' }]);
    expect(restored.value.run.army.pieces['piece:17'].editionId).toBe('tempered');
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
    run = benchRunPiece(run, 'white:n:g1');
    const rook = recruitTemperedRook(run.army);
    if ('error' in rook) throw new Error(rook.error);
    run = { ...run, army: rook.army };
    run = deployRunPiece(run, rook.piece.id, 'g1');
    expect(run.encounterStartFen).not.toBe(beginEncounter(createAnteRun('plain-setup', 'prep')).encounterStartFen);
    const restored = roundTrip(run).run;
    expect(restored.army.lineup.g1).toBe(rook.piece.id);
    expect(restored.army.reserveIds).toContain('white:n:g1');
    expect(restored.encounterStartFen).toBe(run.encounterStartFen);
  });
});
