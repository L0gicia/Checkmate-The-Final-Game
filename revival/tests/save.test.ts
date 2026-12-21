import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { beginEncounter, buyPack, continueCashOut, createAnteRun, leaveShop, recordEngineOutcome, type AnteRun } from '../src/roguelike/anteRun';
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

  it('preserves unsupported, corrupt, and mismatched saves instead of deleting them', () => {
    expect(readSave(null)).toEqual({ kind: 'empty' });
    expect(readSave('{broken').kind).toBe('invalid');
    expect(readSave(JSON.stringify({ schema: 99 })).kind).toBe('invalid');
    const invalid = { ...createAnteRun(), ante: 8 };
    expect(readSave(serializeSave(createSave(invalid, createGame()))).kind).toBe('invalid');
    const wrongTurn = { ...beginEncounter(createAnteRun()), turn: 'engine' as const };
    expect(readSave(serializeSave(createSave(wrongTurn, createGame()))).kind).toBe('invalid');
  });
});
