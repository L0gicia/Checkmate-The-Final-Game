import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { applyRunMoveIdentity, beginEncounter, continueCashOut, createAnteRun, recordEngineOutcome, scorePlayerCheckForRun } from '../src/roguelike/anteRun';
import { bossGoalForEncounter, initialBossState } from '../src/roguelike/bosses';
import { seededValue } from '../src/roguelike/seeded';
import { createSave, readSave, restoreGame, serializeSave } from '../src/roguelike/save';
import { applyDevTestCommand } from '../src/dev/fullGameTestConsole';

describe('single solo player move transaction', () => {
  it('awards the approved cash value for the actual captured piece without changing check scoring', () => {
    const expected = { p: 1, n: 1, b: 1, r: 2, q: 3 } as const;
    for (const [type, cash] of Object.entries(expected) as [keyof typeof expected, number][]) {
      const fen = `4k3/8/8/8/3${type}4/8/8/3QK3 w - - 0 1`;
      const game = createGame(fen);
      const base = createAnteRun(`capture-cash-${type}`);
      const queenId = Object.values(base.army.pieces).find((piece) => piece.type === 'q' && piece.status === 'deployed')!.id;
      const kingId = Object.values(base.army.pieces).find((piece) => piece.type === 'k' && piece.status === 'deployed')!.id;
      const run = { ...base, boardIds: { d1: queenId, e1: kingId, e8: 'black:king:e8', d4: `black:${type}:d4` } };
      const captured = commitSoloPlayerMove(run, game, 'd1', 'd4', undefined, `capture:${type}`);
      expect(captured).not.toBeNull();
      expect(captured?.score).toBeNull();
      expect(captured?.run).toMatchObject({ cash, captureCashEarned: cash });
      expect(captured?.run.score).toBe(run.score);
    }
  });

  it('commits a nonchecking move once and records no check score', () => {
    const game = createGame();
    const source = { ...createAnteRun(), boss: initialBossState('quiet-study') };
    const result = commitSoloPlayerMove(source, game, 'e2', 'e4', undefined, 'move:e2e4');
    expect(result?.run).toMatchObject({ movesLeft: 99, moveAllowance: 100, score: 0, turn: 'engine', processedEventIds: ['move:e2e4'] });
    expect(result?.score).toBeNull();
    expect(result?.run.boss?.counters.quiet).toBe(0);
    expect(game.history()).toEqual(['e4']);
    expect(commitSoloPlayerMove(result!.run, game, 'd2', 'd4', undefined, 'move:d2d4')).toBeNull();
    expect(game.history()).toEqual(['e4']);
  });

  it('applies Metal exactly once on a committed legal check after the Red Head activation', () => {
    const fen = '4k3/8/8/8/8/8/3R4/4K3 w - - 0 1';
    const game = createGame(fen);
    const base = createAnteRun('metal-committed-move');
    const rookId = 'white:r:a1';
    const kingId = 'white:k:e1';
    const source = { ...base, boardIds: { d2: rookId, e1: kingId, e8: 'black:0:back:e8' },
      army: { ...base.army, pieces: { ...base.army.pieces, [rookId]: { ...base.army.pieces[rookId], editionId: 'metal' as never, headId: 'red' as const } } } };
    const result = commitSoloPlayerMove(source, game, 'd2', 'e2', undefined, 'metal:committed-check');
    expect(result?.score?.category).toBe('Direct Check');
    const metal = result?.score?.operations.filter((operation) => operation.phase === 'in-hand' && operation.targetId === rookId) ?? [];
    expect(metal).toHaveLength(1);
    expect(metal[0].afterMultiplier / metal[0].beforeMultiplier).toBe(2);
    expect(result?.score?.operations.some((operation) => operation.sourceId.includes('red-retrigger'))).toBe(true);
  });

  it('suppresses major-piece scoring modifiers during Viva la Revolution while preserving base and Master Card scoring', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const base = createAnteRun('viva-la-revolution-commit');
    const rookId = 'white:r:a1';
    const kingId = 'white:k:e1';
    const boardIds = { a1: rookId, h1: kingId, e8: 'black:2:back:e8' };
    const rook = { ...base.army.pieces[rookId], editionId: 'glass' as const, auraId: 'laminated' as const, headId: 'red' as const };
    const run = { ...base, encounterIndex: 2, match: 'Boss' as const, goal: bossGoalForEncounter(2, 'viva-la-revolution'), boss: initialBossState('viva-la-revolution'), encounterStartFen: fen, encounterStartBoardIds: boardIds, boardIds,
      army: { ...base.army, pieces: { ...base.army.pieces, [rookId]: rook } },
      masterCards: [{ id: 'praggnanandhaa:owned', cardId: 'praggnanandhaa-r' as const }, { id: 'false-rook:owned', cardId: 'false-rook' as const }, { id: 'aura-polish:owned', cardId: 'aura-polish' as const }] };
    const game = createGame(fen);
    const result = commitSoloPlayerMove(run, game, 'a1', 'e1', undefined, 'viva:legal-check')!;
    expect(result.score?.pieceChips).toContainEqual(expect.objectContaining({ pieceId: rookId, scoringModifiersSuppressed: true }));
    expect(result.score?.operations.some((op) => op.sourceId.includes('edition:'))).toBe(false);
    expect(result.score?.operations.some((op) => op.sourceId.includes('aura:'))).toBe(false);
    expect(result.score?.operations.some((op) => op.sourceId.includes('red-retrigger'))).toBe(false);
    expect(result.score?.operations.some((op) => op.phase === 'in-hand' && op.targetId === rookId)).toBe(false);
    expect(result.score?.operations.some((op) => op.sourceId === 'false-rook:owned' && op.kind === 'add-multiplier')).toBe(true);
    expect(result.score?.operations.some((op) => op.sourceId === 'praggnanandhaa:owned->false-rook:owned' && op.kind === 'add-multiplier')).toBe(true);
    expect(result.score?.operations.some((op) => op.sourceId === 'aura-polish:owned' && op.kind === 'add-multiplier')).toBe(true);
    expect(result.run.randomCounters.glass).toBeUndefined();
    expect(result.run.army.pieces[rookId]).toMatchObject({ editionId: 'glass', auraId: 'laminated', headId: 'red', status: 'deployed' });
  });

  it('suppresses Queen Edition, Aura, Head, shatter, and Metal scoring during Viva la Revolution', () => {
    const fen = '4k3/8/8/8/Q7/8/8/K7 w - - 0 1';
    const base = createAnteRun('viva-queen-commit');
    const queenId = 'white:q:d1';
    const run = { ...base, encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('viva-la-revolution'), boardIds: { a4: queenId, a1: 'white:k:e1', e8: 'black:2:back:e8' },
      army: { ...base.army, pieces: { ...base.army.pieces, [queenId]: { ...base.army.pieces[queenId], editionId: 'glass' as const, auraId: 'rainbow' as const, headId: 'red' as const } } },
      masterCards: [{ id: 'queen-card:owned', cardId: 'false-queen' as const }] };
    const result = commitSoloPlayerMove(run, createGame(fen), 'a4', 'e4', undefined, 'viva:queen-check')!;
    expect(result.score?.category).toBe('Direct Check');
    expect(result.score?.pieceChips.some((piece) => piece.pieceId === queenId && piece.scoringModifiersSuppressed)).toBe(true);
    expect(result.score?.operations.some((op) => op.sourceId.startsWith('edition:') || op.sourceId.startsWith('aura:') || op.sourceId.includes('red-retrigger'))).toBe(false);
    expect(result.score?.operations.some((op) => op.sourceId === 'queen-card:owned' && op.kind === 'add-multiplier')).toBe(true);
    expect(result.run.randomCounters.glass).toBeUndefined();
    expect(result.run.army.pieces[queenId]).toMatchObject({ editionId: 'glass', auraId: 'rainbow', headId: 'red' });
  });

  it('leaves King modifier activations intact while Viva la Revolution suppresses its checking Rook', () => {
    const fen = '5k2/8/8/8/8/8/8/4K2R w K - 0 1';
    const base = createAnteRun('viva-king-unaffected');
    const kingId = 'white:k:e1';
    const rookId = 'white:r:h1';
    const boardIds = { e1: kingId, h1: rookId, f8: 'black:2:back:f8' };
    const run = { ...base, encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('viva-la-revolution'), boardIds,
      army: { ...base.army, pieces: { ...base.army.pieces, [kingId]: { ...base.army.pieces[kingId], editionId: 'metal' as const, headId: 'red' as const }, [rookId]: { ...base.army.pieces[rookId], editionId: 'glass' as const } } } };
    const result = commitSoloPlayerMove(run, createGame(fen), 'e1', 'g1', undefined, 'viva:king-castle')!;
    expect(result.score?.category).toBe('Castling Check');
    expect(result.score?.pieceChips.some((piece) => piece.pieceId === kingId && piece.scoringModifiersSuppressed)).toBe(false);
    expect(result.score?.pieceChips.some((piece) => piece.pieceId === rookId && piece.scoringModifiersSuppressed)).toBe(true);
    expect(result.score?.operations.some((op) => op.phase === 'in-hand' && op.targetId === kingId)).toBe(true);
    expect(result.score?.operations.some((op) => op.sourceId.includes(`red-retrigger:${kingId}`))).toBe(true);
    expect(result.score?.operations.some((op) => op.sourceId === `edition:${rookId}`)).toBe(false);
  });

  it('suppresses Royal Coup modifiers for actual Pawn, Knight, and Bishop checks without suppressing Master Cards', () => {
    const cases = [
      { fen: '8/8/3k4/8/4P3/8/8/K7 w - - 0 1', from: 'e4' as const, to: 'e5' as const, id: 'white:p:e2', type: 'p' as const, card: 'false-pawn' as const },
      { fen: '2k5/8/6N1/8/8/8/8/K7 w - - 0 1', from: 'g6' as const, to: 'e7' as const, id: 'white:n:g1', type: 'n' as const, card: 'false-knight' as const },
      { fen: '7k/8/8/4B3/8/8/8/K7 w - - 0 1', from: 'e5' as const, to: 'f6' as const, id: 'white:b:f1', type: 'b' as const, card: 'false-bishop' as const },
    ];
    for (const [index, item] of cases.entries()) {
      const base = createAnteRun(`royal-coup-commit:${index}`);
      const kingId = 'white:k:e1';
      const blackKingSquare = item.fen.startsWith('2k') ? 'c8' : item.fen.startsWith('7k') ? 'h8' : 'd6';
      const boardIds = { [item.from]: item.id, a1: kingId, [blackKingSquare]: `black:2:back:${blackKingSquare}` };
      const original = base.army.pieces[item.id];
      const run = { ...base, encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('royal-coup'), boardIds,
        army: { ...base.army, pieces: { ...base.army.pieces, [item.id]: { ...original, type: item.type, editionId: 'glass' as const, auraId: 'laminated' as const, headId: 'red' as const } } },
        masterCards: [{ id: `${item.card}:owned`, cardId: item.card }, { id: 'aura-polish:owned', cardId: 'aura-polish' as const }] };
      const result = commitSoloPlayerMove(run, createGame(item.fen), item.from, item.to, undefined, `royal-coup:check:${index}`)!;
      expect(result.score?.category).toBe('Direct Check');
      expect(result.score?.pieceChips.some((piece) => piece.pieceId === item.id && piece.scoringModifiersSuppressed)).toBe(true);
      expect(result.score?.operations.some((op) => op.sourceId.includes('edition:') || op.sourceId.includes('aura:') || op.sourceId.includes('red-retrigger'))).toBe(false);
      expect(result.score?.operations.some((op) => op.sourceId === `${item.card}:owned` && op.kind === 'add-multiplier')).toBe(true);
      expect(result.score?.operations.some((op) => op.sourceId === 'aura-polish:owned' && op.kind === 'add-multiplier')).toBe(true);
      expect(result.run.randomCounters.glass).toBeUndefined();
      expect(result.run.army.pieces[item.id]).toMatchObject({ editionId: 'glass', auraId: 'laminated', headId: 'red', status: 'deployed' });
    }
  });

  it('suppresses Glitched rolls and the Metal in-hand effect for Viva la Revolution without cash or RNG mutation', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const base = createAnteRun('viva-edition-suppression');
    const rookId = 'white:r:a1';
    for (const editionId of ['glitched', 'metal', 'ancient'] as const) {
      const run = { ...base, encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('viva-la-revolution'), boardIds: { a1: rookId, h1: 'white:k:e1', e8: 'black:2:back:e8' }, cash: 9,
        army: { ...base.army, pieces: { ...base.army.pieces, [rookId]: { ...base.army.pieces[rookId], editionId } } } };
      const result = commitSoloPlayerMove(run, createGame(fen), 'a1', 'e1', undefined, `viva:${editionId}`)!;
      expect(result.score?.operations.some((op) => op.sourceLabel.startsWith('Glitched'))).toBe(false);
      expect(result.score?.operations.some((op) => op.sourceId.startsWith('edition:'))).toBe(false);
      expect(result.score?.operations.some((op) => op.phase === 'in-hand' && op.targetId === rookId)).toBe(false);
      expect(result.run.cash).toBe(9);
      expect(result.run.randomCounters).toEqual({});
      expect(result.run.army.pieces[rookId].editionId).toBe(editionId);
    }
  });

  it('rolls Glitched cash and multiplier independently on each committed checker activation', () => {
    const eventId = 'glitched:independent-check';
    const queenId = 'white:q:d1';
    const transactionSeed = (seed: string, activation: number) => `${seed}:0:${eventId}:${queenId}:${activation}`;
    const findSeed = (cash: boolean, multiplier: boolean) => Array.from({ length: 10000 }, (_, index) => `glitched-independent:${index}`).find((seed) =>
      (seededValue(transactionSeed(seed, 1), 'glitched-cash', 0) < 1 / 25) === cash
      && (seededValue(transactionSeed(seed, 1), 'glitched-multiplier', 0) < 1 / 25) === multiplier)!;
    const commitQueenCheck = (seed: string, withRed = false, checkEventId = eventId) => {
      const fixture = applyDevTestCommand(createAnteRun(seed, 'prep'), `modifier glitched ${queenId}`);
      const base = beginEncounter(fixture.run);
      const queen = base.army.pieces[queenId];
      const army = { ...base.army, pieces: { ...base.army.pieces, [queenId]: { ...queen, ...(withRed ? { headId: 'red' as const } : {}) } } };
      const source = { ...base, cash: 7, army };
      const game = createGame();
      const firstWhite = commitSoloPlayerMove(source, game, 'e2', 'e4', undefined, `${eventId}:e4`)!;
      const blackMove = game.move('f7', 'f6')!;
      const blackRun = applyRunMoveIdentity({ ...firstWhite.run, turn: 'engine' }, { from: blackMove.from, to: blackMove.to, color: 'b', flags: blackMove.flags })!;
      const ready = recordEngineOutcome(blackRun, 'live', `${eventId}:f6`);
      const preview = scorePlayerCheckForRun(ready, game.fen(), { from: 'd1', to: 'h5' }, undefined, ready.boardIds, checkEventId);
      expect(ready.cash).toBe(7); // The deterministic preview cannot pay or mutate the run.
      const result = commitSoloPlayerMove(ready, game, 'd1', 'h5', undefined, checkEventId)!;
      expect(preview?.operations.filter((operation) => ['Glitched cash roll', 'Glitched cash award', 'Glitched multiplier roll'].includes(operation.sourceLabel))).toEqual(result.score?.operations.filter((operation) => ['Glitched cash roll', 'Glitched cash award', 'Glitched multiplier roll'].includes(operation.sourceLabel)));
      return { result, game };
    };

    for (const [cash, multiplier] of [[false, false], [true, false], [false, true], [true, true]] as const) {
      const { result } = commitQueenCheck(findSeed(cash, multiplier));
      expect(result.score?.category).toBe('Direct Check');
      const cashRoll = result.score?.operations.find((operation) => operation.sourceLabel === 'Glitched cash roll');
      const multiplierRoll = result.score?.operations.find((operation) => operation.sourceLabel === 'Glitched multiplier roll');
      expect(cashRoll?.note).toContain(cash ? 'succeeded' : 'did not trigger');
      expect(multiplierRoll?.note).toContain(multiplier ? 'succeeded' : 'did not trigger');
      expect(result.run.cash).toBe(7 + (cash ? 15 : 0));
      expect(result.run.glitchedCashEarned).toBe(cash ? 15 : 0);
      const multiplierOperation = result.score?.operations.find((operation) => operation.sourceId.includes('glitched-multiplier') && operation.kind === 'add-multiplier');
      expect(multiplierOperation !== undefined).toBe(multiplier);
      if (multiplierOperation) expect(multiplierOperation.afterMultiplier - multiplierOperation.beforeMultiplier).toBe(30);
    }

    const redEvent = 'glitched:red-retrigger';
    const redSeed = Array.from({ length: 10000 }, (_, index) => `glitched-red:${index}`).find((seed) => {
      const key = (activation: number) => `${seed}:0:${redEvent}:${queenId}:${activation}`;
      return seededValue(key(1), 'glitched-cash', 0) >= 1 / 25
        && seededValue(key(1), 'glitched-multiplier', 0) >= 1 / 25
        && seededValue(key(2), 'glitched-cash', 0) < 1 / 25
        && seededValue(key(2), 'glitched-multiplier', 0) < 1 / 25;
    })!;
    const { result: redResult, game } = commitQueenCheck(redSeed, true, redEvent);
    expect(redResult.score?.operations.filter((operation) => operation.sourceLabel === 'Glitched cash roll')).toHaveLength(2);
    expect(redResult.score?.operations.filter((operation) => operation.sourceLabel === 'Glitched multiplier roll')).toHaveLength(2);
    expect(redResult.run.cash).toBe(22);
    expect(redResult.run.glitchedCashEarned).toBe(15);
    expect(redResult.run.glitchedCashEventIds).toEqual([redEvent]);
    expect(redResult.score?.operations.some((operation) => operation.sourceId.includes('red-retrigger') && operation.sourceLabel === 'Glitched Edition')).toBe(true);
    const duplicate = commitSoloPlayerMove(redResult.run, game, 'd1', 'h5', undefined, redEvent);
    expect(duplicate).toBeNull();
    const saved = readSave(serializeSave(createSave(redResult.run, game)));
    expect(saved.kind).toBe('valid');
    if (saved.kind === 'valid') {
      expect(saved.value.run.glitchedCashEarned).toBe(15);
      expect(saved.value.run.glitchedCashEventIds).toEqual([redEvent]);
      expect(saved.value.run.cash).toBe(22);
    }
  });

  it('does not roll or pay Glitched on a nonchecking move, and records the cash before a once-only cashout', () => {
    const base = createAnteRun('glitched-no-check');
    const queenId = 'white:q:d1';
    const queen = base.army.pieces[queenId];
    const run = { ...base, cash: 4, army: { ...base.army, pieces: { ...base.army.pieces, [queenId]: { ...queen, editionId: 'glitched' as const } } } };
    const quiet = commitSoloPlayerMove(run, createGame(), 'e2', 'e4', undefined, 'glitched:quiet');
    expect(quiet?.score).toBeNull();
    expect(quiet?.run).toMatchObject({ cash: 4, glitchedCashEarned: 0, glitchedCashEventIds: [] });
    const suppressedSource = { ...run, encounterIndex: 2, match: 'Boss' as const,
      boardIds: { a1: 'white:r:a1', h1: 'white:k:h1', e8: 'black:0:back:e8' },
      army: { ...run.army, pieces: { ...run.army.pieces, 'white:r:a1': { ...run.army.pieces['white:r:a1'], editionId: 'glitched' as const } } },
      boss: { ...initialBossState('the-stubborn'), stubbornCategory: 'Discovered Check' },
    };
    const suppressed = commitSoloPlayerMove(suppressedSource, createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1'), 'a1', 'e1', undefined, 'glitched:suppressed');
    expect(suppressed?.score).toBeNull();
    expect(suppressed?.run).toMatchObject({ cash: 4, glitchedCashEarned: 0, glitchedCashEventIds: [] });

    const { result, game: cashoutGame } = (() => {
      const eventId = 'glitched:cashout';
      const seed = Array.from({ length: 10000 }, (_, index) => `glitched-cashout:${index}`).find((candidate) => seededValue(`${candidate}:0:${eventId}:${queenId}:1`, 'glitched-cash', 0) < 1 / 25)!;
      const fixture = applyDevTestCommand(createAnteRun(seed, 'prep'), `modifier glitched ${queenId}`);
      const start = beginEncounter(fixture.run);
      const targetQueen = start.army.pieces[queenId];
      const staged = { ...start, cash: 4, army: { ...start.army, pieces: { ...start.army.pieces, [queenId]: targetQueen } } };
      const game = createGame();
      const white = commitSoloPlayerMove(staged, game, 'e2', 'e4', undefined, 'glitched:cashout:e4')!;
      const reply = game.move('f7', 'f6')!;
      const black = applyRunMoveIdentity({ ...white.run, turn: 'engine' }, { from: reply.from, to: reply.to, color: 'b', flags: reply.flags })!;
      const ready = recordEngineOutcome(black, 'live', 'glitched:cashout:f6');
      const checking = commitSoloPlayerMove(ready, game, 'd1', 'h5', undefined, eventId)!;
      const atQuota = { ...checking.run, goal: checking.run.score };
      return { result: recordEngineOutcome({ ...atQuota, turn: 'engine' }, 'live', 'glitched:cashout:engine'), game };
    })();
    expect(cashoutGame.history()).toEqual(['e4', 'f6', 'Qh5+']);
    expect(result.cash).toBe(19);
    expect(result.cashOutBreakdown).toMatchObject({ prePayoutBankroll: 19, glitchedEditionCashEarned: 15, captureCashEarned: 0 });
    expect(result.cashOutBreakdown?.total).toBe(result.cashOutBreakdown!.base + result.cashOutBreakdown!.unusedMoves + result.cashOutBreakdown!.interest + result.cashOutBreakdown!.cashoutVoucherBonus + result.cashOutBreakdown!.pawnBrokerBonus + result.cashOutBreakdown!.dividendBonus + result.cashOutBreakdown!.bossBonus + result.cashOutBreakdown!.goldEditionBonus + result.cashOutBreakdown!.goldHeadBonus);
    expect(continueCashOut(result).cash).toBe(19 + result.cashOutBreakdown!.total);
  });

  it('scores a direct checking move and a capture check exactly once', () => {
    const direct = createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1');
    const directRun = { ...createAnteRun(), boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' } };
    const directResult = commitSoloPlayerMove(directRun, direct, 'a1', 'e1', undefined, 'direct-check');
    expect(directResult?.score?.category).toBe('Direct Check');
    expect(directResult?.run).toMatchObject({ score: 10, movesLeft: 99 });

    const capture = createGame('4k3/8/8/8/8/8/8/R3r2K w - - 0 1');
    const captureRun = { ...createAnteRun(), boss: initialBossState('capture-contract'), boardIds: { a1: 'white:r:a1', e1: 'black:0:back:e1', h1: 'white:k:h1' } };
    const captureResult = commitSoloPlayerMove(captureRun, capture, 'a1', 'e1', undefined, 'capture-check');
    expect(captureResult?.move.flags).toContain('c');
    expect(captureResult?.score?.category).toBe('Direct Check');
    expect(captureResult?.score?.tags).toEqual(['direct','capture']);
    expect(captureResult?.run.movesLeft).toBe(99);
    expect(captureResult?.run.boss?.counters.capture).toBe(0);
  });

  it('routes capture underpromotion through scoring, move budget and engine turn exactly once', () => {
    const game = createGame('2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1');
    expect(game.promotionChoices('b7', 'c8').sort()).toEqual(['b', 'n', 'q', 'r']);
    const source = createAnteRun();
    const result = commitSoloPlayerMove({ ...source, boardIds: { ...source.boardIds, b7: 'white:p:b2', c8: 'black:0:back:c8' } }, game, 'b7', 'c8', 'r', 'promotion:b7c8r');
    expect(result?.move.promotion).toBe('r');
    expect(result?.move.flags).toContain('p');
    expect(result?.move.flags).toContain('c');
    expect(result?.score).toBeTruthy();
    expect(result?.score?.category).toBe('Promotion Check');
    expect(result?.run).toMatchObject({ turn: 'engine', movesLeft: 99, processedEventIds: ['promotion:b7c8r'] });
    expect(game.history()).toEqual(['bxc8=R+']);
    expect(commitSoloPlayerMove(result!.run, game, 'e1', 'e2', undefined, 'promotion:b7c8r')).toBeNull();
    expect(game.history()).toHaveLength(1);
  });

  it('passes the actual captured Black Pawn identity into the rebate transaction', () => {
    const pawnCapture = createGame('4k3/8/8/8/p7/8/8/R3K3 w - - 0 1');
    const source = { ...createAnteRun('pawn-capture-rebate'), boardIds: { a1: 'white:r:a1', e1: 'white:k:e1', e8: 'black:0:back:e8', a4: 'black:0:back:a4' },
      masterCards: [{ id: 'capture-rebate:owned', cardId: 'capture-rebate' as never }] };
    const result = commitSoloPlayerMove(source, pawnCapture, 'a1', 'a4', undefined, 'rebate:white-takes-black-pawn');
    expect(result?.move.captured).toBe('p');
    expect(result?.run).toMatchObject({ cash: 2, captureCashEarned: 1, captureRebateEarned: 1 });

    const rookCapture = createGame('4k3/8/8/8/r7/8/8/R3K3 w - - 0 1');
    const noRebateSource = { ...source, seed: 'rook-is-not-pawn', masterCards: source.masterCards };
    const noRebate = commitSoloPlayerMove(noRebateSource, rookCapture, 'a1', 'a4', undefined, 'rebate:white-takes-black-rook');
    expect(noRebate?.move.captured).toBe('r');
    expect(noRebate?.run).toMatchObject({ cash: 2, captureCashEarned: 2, captureRebateEarned: 0 });
  });

  it('records one encounter-scoped bounty for an actual Black non-Pawn capture', () => {
    const game = createGame('4k3/8/8/8/8/8/8/R1n4K w - - 0 1');
    const source = { ...createAnteRun('bounty-capture'), boardIds: { a1: 'white:r:a1', c1: 'black:0:back:c1', h1: 'white:k:h1', e8: 'black:0:back:e8' },
      masterCards: [{ id: 'bounty:owned', cardId: 'bounty-hunter-tally' as never }] };
    const result = commitSoloPlayerMove(source, game, 'a1', 'c1', undefined, 'bounty:white-takes-knight');
    expect(result?.move.captured).toBe('n');
    expect(result?.run.masterCards[0].progress).toEqual({ kind: 'bounty-hunter-tally', capturedBlackPieceIds: ['0:black:0:back:c1'] });
    expect(result?.score).toBeNull();
  });

  it('scores Castle Keep on an actual checking castle and records nonchecking castle for later checks', () => {
    const checkingFen = '5k2/8/8/8/8/8/8/4K2R w K - 0 1';
    const card = { id: 'castle:owned', cardId: 'castle-keep' as never };
    const checkingRun = { ...createAnteRun('castle-check'), encounterStartFen: checkingFen, boardIds: { e1: 'white:k:e1', h1: 'white:r:h1', f8: 'black:test:f8' }, masterCards: [card] };
    const checked = commitSoloPlayerMove(checkingRun, createGame(checkingFen), 'e1', 'g1', undefined, 'castle:gives-check');
    expect(checked?.move.flags).toContain('k');
    expect(checked?.run.castledThisEncounter).toBe(true);
    expect(checked?.score?.operations.find((op) => op.sourceId === 'castle:owned')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('castling move itself') });

    const quietFen = 'k7/8/8/8/8/8/8/4K2R w K - 0 1';
    const quietRun = { ...checkingRun, encounterStartFen: quietFen, boardIds: { e1: 'white:k:e1', h1: 'white:r:h1', a8: 'black:test:a8' } };
    const quietCastle = commitSoloPlayerMove(quietRun, createGame(quietFen), 'e1', 'g1', undefined, 'castle:quiet');
    expect(quietCastle?.score).toBeNull();
    expect(quietCastle?.run.castledThisEncounter).toBe(true);
    const later = scorePlayerCheckForRun({ ...quietCastle!.run, boardIds: { a1: 'white:r:h1', g1: 'white:k:e1', e8: 'black:test:e8' } }, '4k3/8/8/8/8/8/8/R5K1 w - - 0 1', { from: 'a1', to: 'e1' });
    expect(later?.operations.find((op) => op.sourceId === 'castle:owned')).toMatchObject({ kind: 'add-multiplier', note: expect.stringContaining('earlier in this encounter') });
    expect(beginEncounter({ ...createAnteRun('castle-reset', 'prep'), castledThisEncounter: true }).castledThisEncounter).toBe(false);
  });

  it('records a real promotion identity after its checking score for Promotion March', () => {
    const fen = '7k/4P3/8/8/8/8/8/K7 w - - 0 1';
    const source = { ...createAnteRun('promotion-march'), encounterStartFen: fen,
      boardIds: { e7: 'white:p:e2', a1: 'white:k:e1', h8: 'black:test:h8' },
      masterCards: [{ id: 'promotion:owned', cardId: 'promotion-march' as never }] };
    const result = commitSoloPlayerMove(source, createGame(fen), 'e7', 'e8', 'r', 'promotion:checks');
    expect(result?.move.flags).toContain('p');
    expect(result?.score?.operations.find((op) => op.sourceId === 'promotion:owned')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('promotion move itself') });
    expect(result?.run.promotedWhitePieceIds).toContain('white:p:e2');
    const laterRun = { ...result!.run, boardIds: { e1: 'white:p:e2', a1: 'white:k:e1', e8: 'black:test:e8' } };
    const later = scorePlayerCheckForRun(laterRun, '4k3/8/8/8/8/8/8/K3R3 w - - 0 1', { from: 'e1', to: 'e7' });
    expect(later?.operations.find((op) => op.sourceId === 'promotion:owned')).toMatchObject({ kind: 'add-multiplier', note: expect.stringContaining('promoted earlier in the run') });
  });

  it('keeps Hou Yifan’s committed moved type when the checking Glass piece shatters', () => {
    const seed = Array.from({ length: 500 }, (_, index) => `hou-glass:${index}`).find((candidate) => seededValue(candidate, 'glass', 0) < 0.2)!;
    const fen = '4k3/8/8/8/R7/8/8/K7 w - - 0 1';
    const base = createAnteRun(seed, 'playing');
    const rook = Object.values(base.army.pieces).find((piece) => piece.type === 'r')!;
    const king = Object.values(base.army.pieces).find((piece) => piece.type === 'k')!;
    const lineupSquare = Object.entries(base.army.lineup).find(([, id]) => id === rook.id)?.[0]!;
    const army = { ...base.army, pieces: { ...base.army.pieces, [rook.id]: { ...rook, editionId: 'glass' as const, modifierIds: ['glass'] } }, lineup: { ...base.army.lineup, [lineupSquare]: rook.id } };
    const source = { ...base, encounterStartFen: fen, encounterStartBoardIds: { a4: rook.id, a1: king.id, e8: 'black:0:back:e8' },
      boardIds: { a4: rook.id, a1: king.id, e8: 'black:0:back:e8' }, army,
      masterCards: [{ id: 'hou:owned', cardId: 'hou-yifan' as never }] };
    const result = commitSoloPlayerMove(source, createGame(fen), 'a4', 'e4', undefined, 'hou:glass-check');
    expect(result?.run.army.pieces[rook.id].status).toBe('destroyed');
    expect(result?.score?.category).toBe('Direct Check');
    expect(result?.run.lastScoredCheckPieceType).toBe('r');
    expect(result?.run.houYifanSwitchCount).toBe(0);
  });

  it('scores Ancient ×2 chips per activation, safety-cancels removal, persists shatters, and never pays Glass insurance', () => {
    const shatterSeed = Array.from({ length: 1000 }, (_, index) => `ancient-shatter:${index}`).find((candidate) => seededValue(candidate, 'glass', 0) < 0.2)!;
    const openFen = '8/7k/8/8/4b3/3B4/8/4K3 w - - 0 1';
    const safeFen = '4r3/7k/8/8/4b3/3B4/8/4K3 w - - 0 1';
    const makeRun = (seed: string, fen: string) => {
      const base = createAnteRun(seed, 'playing');
      const bishop = Object.values(base.army.pieces).find((piece) => piece.type === 'b')!;
      const army = { ...base.army, pieces: { ...base.army.pieces, [bishop.id]: { ...bishop, editionId: 'ancient' as const } } };
      return { ...base, encounterStartFen: fen, encounterStartBoardIds: { d3: bishop.id, e1: 'white:k:e1', e8: 'black:0:back:e8', e4: 'black:0:back:e4', h7: 'black:0:back:h7' },
        boardIds: { d3: bishop.id, e1: 'white:k:e1', ...(fen === safeFen ? { e8: 'black:0:back:e8' } : {}), e4: 'black:0:back:e4', h7: 'black:0:back:h7' }, army,
        masterCards: [{ id: 'ancient:insurance', cardId: 'shatter-insurance' as never }, { id: 'ancient:crown', cardId: 'shattered-crown' as never }] };
    };

    const game = createGame(openFen);
    const destroyed = commitSoloPlayerMove(makeRun(shatterSeed, openFen), game, 'd3', 'e4', undefined, 'ancient:shatters');
    expect(destroyed?.score?.operations.some((operation) => operation.sourceLabel === 'Ancient edition' && operation.kind === 'multiply-chips')).toBe(true);
    expect(destroyed?.score?.glassActivations).toEqual([{ pieceId: 'white:b:c1', activationIndex: 1, shattered: true, editionId: 'ancient' }]);
    expect(destroyed?.run.army.pieces['white:b:c1']).toMatchObject({ status: 'destroyed', editionId: 'ancient' });
    expect(destroyed?.run.cash).toBe(1); // Captured black Bishop only; Ancient does not trigger Glass insurance.
    expect(destroyed?.run.captureCashEarned).toBe(1);
    expect(destroyed?.run.shatterInsurancePaidEncounterIndex).toBeNull();
    expect(destroyed?.run.masterCards[1].progress).toEqual({ kind: 'shattered-crown', destroyedWhitePieceIds: ['white:b:c1'] });
    expect(destroyed?.run.glassShatterMutations[0]).toMatchObject({ pieceId: 'white:b:c1', editionId: 'ancient' });
    const saved = readSave(serializeSave(createSave(destroyed!.run, game)));
    expect(saved.kind, saved.kind === 'invalid' ? saved.reason : '').toBe('valid');
    if (saved.kind === 'valid') {
      expect(saved.value.run.glassShatterMutations[0].editionId).toBe('ancient');
      expect(restoreGame(saved.value).fen()).toBe(game.fen());
    }

    const safeGame = createGame(safeFen);
    const cancelled = commitSoloPlayerMove(makeRun(shatterSeed, safeFen), safeGame, 'd3', 'e4', undefined, 'ancient:safety-cancel');
    expect(cancelled?.run.army.pieces['white:b:c1']).toMatchObject({ status: 'deployed', editionId: 'ancient' });
    expect(cancelled?.score?.glassActivations).toMatchObject([{ shattered: false, cancelledByKingSafety: true, editionId: 'ancient' }]);
    expect(cancelled?.run.glassShatterMutations).toEqual([]);
    expect(cancelled?.run.cash).toBe(1); // Captured black Bishop only; canceled Ancient roll pays no insurance.
    expect(cancelled?.run.shatterInsurancePaidEncounterIndex).toBeNull();
  });

  it('keeps Ancient Red Head shatter rolls separate and saves the second-roll destruction', () => {
    const fen = '4k3/8/8/8/8/8/3R4/4K3 w - - 0 1';
    const makeRun = (seed: string) => {
      const base = createAnteRun(seed, 'playing');
      const rookId = 'white:r:h1';
      return { ...base, encounterStartFen: fen, encounterStartBoardIds: { d2: rookId, e1: 'white:k:e1', e8: 'black:0:back:e8' },
        boardIds: { d2: rookId, e1: 'white:k:e1', e8: 'black:0:back:e8' },
        army: { ...base.army, pieces: { ...base.army.pieces, [rookId]: { ...base.army.pieces[rookId], editionId: 'ancient' as const, modifierIds: ['ancient'], headId: 'red' as const } } } };
    };
    const firstSeed = Array.from({ length: 1000 }, (_, i) => `ancient-red-first:${i}`).find((seed) => seededValue(seed, 'glass', 0) < 0.2)!;
    const firstGame = createGame(fen);
    const first = commitSoloPlayerMove(makeRun(firstSeed), firstGame, 'd2', 'e2', undefined, 'ancient-red-first');
    expect(first?.score?.glassActivations).toEqual([{ pieceId: 'white:r:h1', activationIndex: 1, shattered: true, editionId: 'ancient' }]);
    expect(first?.score?.operations.some((op) => op.sourceId.includes('red-retrigger'))).toBe(false);

    const secondSeed = Array.from({ length: 1000 }, (_, i) => `ancient-red-second:${i}`).find((seed) => seededValue(seed, 'glass', 0) >= 0.2 && seededValue(seed, 'glass', 1) < 0.2)!;
    const secondGame = createGame(fen);
    const second = commitSoloPlayerMove(makeRun(secondSeed), secondGame, 'd2', 'e2', undefined, 'ancient-red-second');
    expect(second?.score?.glassActivations).toEqual([{ pieceId: 'white:r:h1', activationIndex: 1, shattered: false, editionId: 'ancient' }, { pieceId: 'white:r:h1', activationIndex: 2, shattered: true, editionId: 'ancient' }]);
    expect(second?.run.randomCounters.glass).toBe(2);
    const saved = readSave(serializeSave(createSave(second!.run, secondGame)));
    expect(saved.kind, saved.kind === 'invalid' ? saved.reason : '').toBe('valid');
    if (saved.kind === 'valid') {
      expect(saved.value.run.glassShatterMutations[0]).toMatchObject({ pieceId: 'white:r:h1', editionId: 'ancient' });
      expect(restoreGame(saved.value).fen()).toBe(secondGame.fen());
    }
  });

  it('applies checkmate and draw precedence through the same one-move transaction', () => {
    const mate = createGame('7k/7p/5KQ1/8/8/8/8/8 w - - 0 1');
    const source = createAnteRun();
    const mateRun = { ...source, boardIds: { g6: 'white:q:d1', f6: 'white:k:e1', h8: 'black:0:back:h8', h7: 'black:0:pawn:h7' } };
    const mateResult = commitSoloPlayerMove(mateRun, mate, 'g6', 'g7', undefined, 'mate:qxg7');
    expect(mateResult?.move.san).toMatch(/#/);
    expect(mateResult?.run).toMatchObject({ phase: 'lost', turn: 'done', movesLeft: 99 });

    const stalemate = createGame('k7/2Q5/2K5/8/8/8/8/8 w - - 0 1');
    const drawRun = { ...source, boardIds: { c7: 'white:q:d1', c6: 'white:k:e1', a8: 'black:0:back:a8' } };
    const drawResult = commitSoloPlayerMove(drawRun, stalemate, 'c7', 'b6', undefined, 'draw:qb6');
    expect(stalemate.outcome()).toBe('stalemate');
    expect(drawResult?.run).toMatchObject({ phase: 'cashout', turn: 'done', movesLeft: 99, cashOut: 0 });
  });
});
