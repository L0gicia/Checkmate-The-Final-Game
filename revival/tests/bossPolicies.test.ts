import { describe, expect, it } from 'vitest';
import type { Square } from 'chess.js';
import { applyRunMoveIdentity, beginEncounter, continueCashOut, createAnteRun, recordEngineOutcome, recordPlayerMove, scorePlayerCheckForRun, sellMasterCard, type AnteRun } from '../src/roguelike/anteRun';
import { initialBossState } from '../src/roguelike/bosses';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';
import { getEncounterEngineConfig } from '../src/engine/anteStrength';
import { bossOpponentPieces, bossCheckAllowance, bossGoalForEncounter, bossMoveAllowance } from '../src/roguelike/bosses';
import { createGame } from '../src/game';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { createSave, readSave, restoreGame, serializeSave } from '../src/roguelike/save';
import { encounterAt } from '../src/roguelike/progression';

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const offCategoryFen = '4k3/8/8/8/8/8/4N3/4R2K w - - 0 1';
const distinctCategoryFen = '4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1';
const directMove = { from: 'a1' as const, to: 'e1' as const };
const offCategoryMove = { from: 'e2' as const, to: 'd4' as const };
const distinctCategoryMove = { from: 'b5' as const, to: 'e2' as const };
const overlappingCheckFen = '4k3/3N4/8/1B6/8/8/8/K7 w - - 0 1';
const overlappingCheckMove = { from: 'd7' as const, to: 'f6' as const };

function bossRun(id: Parameters<typeof initialBossState>[0], masterCards: AnteRun['masterCards'] = []): AnteRun {
  const base = createAnteRun('boss-policy-seed');
  return { ...base, encounterIndex: 2, ante: 1, match: 'Boss', goal: 250, boss: initialBossState(id), masterCards };
}

function botezEngineRun(movesLeft: number): AnteRun {
  return { ...bossRun('botez-gambit'), phase: 'playing', turn: 'engine', moveAllowance: 100, movesLeft };
}

describe('owner-confirmed scoring Boss policies', () => {
  it('enforces Botez after Black replies to White move 10, from the live board', () => {
    const noWhiteQueenFen = '4k3/8/8/8/8/8/8/4K3 b - - 0 10';
    const whiteQueenFen = '4k3/8/8/8/8/8/8/Q3K3 b - - 0 10';
    const twoWhiteQueensFen = '4k3/8/8/8/8/8/8/QQ2K3 b - - 0 10';
    const reply = (run: AnteRun, fen: string, eventId: string) => {
      const game = createGame(fen);
      expect(game.move('e8', 'e7')).not.toBeNull();
      return recordEngineOutcome(run, 'live', eventId, undefined, game.fen());
    };

    expect(reply(botezEngineRun(91), whiteQueenFen, 'botez:after-nine')).toMatchObject({ phase: 'playing', turn: 'player', movesLeft: 91 });
    expect(reply(botezEngineRun(90), noWhiteQueenFen, 'botez:all-queens-gone')).toMatchObject({ phase: 'playing', turn: 'player' });
    expect(reply(botezEngineRun(90), whiteQueenFen, 'botez:white-queen-remains')).toMatchObject({ phase: 'lost', message: expect.stringContaining('Botez Gambit') });
    expect(reply(botezEngineRun(90), twoWhiteQueensFen, 'botez:both-queens-remain')).toMatchObject({ phase: 'lost', message: expect.stringContaining('Botez Gambit') });
  });

  it('counts a promoted Queen from the legal post-reply board', () => {
    const fen = '1r5k/P7/8/8/8/8/8/4K3 w - - 0 10';
    const pawnId = 'white:p:a2';
    const ids = { e1: 'white:k:e1', a7: pawnId, b8: 'black:2:back:b8', h8: 'black:2:back:h8' };
    const base = bossRun('botez-gambit');
    const run = { ...base, phase: 'playing' as const, turn: 'player' as const, moveAllowance: 100, movesLeft: 91,
      encounterStartFen: fen, encounterStartBoardIds: ids, boardIds: ids, blackMovedPieceIds: [] as string[] };
    const game = createGame(fen);
    const promoted = commitSoloPlayerMove(run, game, 'a7', 'a8', 'q', 'botez:promotion');
    expect(promoted?.run).toMatchObject({ turn: 'engine', movesLeft: 90 });
    expect(game.fen()).toContain('Q');
    expect(game.move('b8', 'a8')?.san).toBe('Rxa8');
    const identifiedReply = applyRunMoveIdentity({ ...promoted!.run, turn: 'engine' }, { from: 'b8', to: 'a8', color: 'b', flags: 'c' });
    expect(identifiedReply).not.toBeNull();
    const afterReply = recordEngineOutcome(identifiedReply!, 'live', 'botez:promoted-queen-captured', undefined, game.fen());
    expect(game.fen()).not.toContain('Q');
    expect(afterReply).toMatchObject({ phase: 'playing', turn: 'player' });

    const stillPromoted = createGame(fen);
    const promotedRun = commitSoloPlayerMove(run, stillPromoted, 'a7', 'a8', 'q', 'botez:promotion-remains')!;
    expect(stillPromoted.move('h8', 'g7')).not.toBeNull();
    const promotedReply = applyRunMoveIdentity({ ...promotedRun.run, turn: 'engine' }, { from: 'h8', to: 'g7', color: 'b', flags: '' });
    expect(recordEngineOutcome(promotedReply!, 'live', 'botez:promoted-queen-remains', undefined, stillPromoted.fen())).toMatchObject({ phase: 'lost', message: expect.stringContaining('Botez Gambit') });
  });

  it('does not impose a new Queen ban after the one-time move-10 deadline', () => {
    const fen = '1r5k/P7/8/8/8/8/8/4K3 w - - 0 11';
    const pawnId = 'white:p:a2';
    const ids = { e1: 'white:k:e1', a7: pawnId, b8: 'black:2:back:b8', h8: 'black:2:back:h8' };
    const base = bossRun('botez-gambit');
    const run = { ...base, phase: 'playing' as const, turn: 'player' as const, moveAllowance: 100, movesLeft: 90,
      encounterStartFen: fen, encounterStartBoardIds: ids, boardIds: ids, blackMovedPieceIds: [] as string[] };
    const game = createGame(fen);
    const promoted = commitSoloPlayerMove(run, game, 'a7', 'a8', 'q', 'botez:late-promotion');
    expect(promoted?.run).toMatchObject({ turn: 'engine', movesLeft: 89 });
    expect(game.move('h8', 'g7')).not.toBeNull();
    const identifiedReply = applyRunMoveIdentity({ ...promoted!.run, turn: 'engine' }, { from: 'h8', to: 'g7', color: 'b', flags: '' });
    expect(recordEngineOutcome(identifiedReply!, 'live', 'botez:reply-after-deadline', undefined, game.fen())).toMatchObject({ phase: 'playing', turn: 'player', movesLeft: 89 });
  });

  it('keeps the move-10 boundary in the ordinary save and evaluates after the restored Black reply', () => {
    const prep = { ...createAnteRun('botez-boundary-save', 'prep'), encounterIndex: 2, ante: 1, match: 'Boss' as const,
      goal: encounterAt(2).goal, boss: initialBossState('botez-gambit') };
    let run = beginEncounter(prep);
    const game = createGame(run.encounterStartFen);
    const white = [['e2','e4'], ['g1','f3'], ['f1','b5'], ['b5','a4'], ['e1','g1'], ['f1','e1'], ['a4','b3'], ['c2','c3'], ['h2','h3']] as const;
    const black = [['e7','e5'], ['b8','c6'], ['a7','a6'], ['g8','f6'], ['f8','e7'], ['b7','b5'], ['d7','d6'], ['e8','g8'], ['c6','b8']] as const;
    for (let index = 0; index < white.length; index++) {
      const [from, to] = white[index];
      const actualWhite = commitSoloPlayerMove(run, game, from as Square, to as Square, undefined, `botez:legal-white:${index + 1}`);
      expect(actualWhite, `legal White move ${index + 1}`).not.toBeNull();
      run = actualWhite!.run;
      const [blackFrom, blackTo] = black[index];
      const actualBlack = game.move(blackFrom as Square, blackTo as Square);
      expect(actualBlack, `legal Black reply ${index + 1}`).not.toBeNull();
      const identified = applyRunMoveIdentity({ ...run, turn: 'engine' }, { from: actualBlack!.from, to: actualBlack!.to, color: 'b', flags: actualBlack!.flags });
      expect(identified, `tracked Black reply ${index + 1}`).not.toBeNull();
      run = recordEngineOutcome(identified!, 'live', `botez:legal-black:${index + 1}`, undefined, game.fen());
    }
    expect(run).toMatchObject({ movesLeft: 91, turn: 'player', phase: 'playing' });
    const lastWhite = commitSoloPlayerMove(run, game, 'd2', 'd4', undefined, 'botez:legal-white:10');
    expect(lastWhite?.run).toMatchObject({ movesLeft: 90, turn: 'engine', phase: 'playing', boss: { id: 'botez-gambit' } });
    const restored = readSave(serializeSave(createSave(lastWhite!.run, game)));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.value.run.movesLeft).toBe(90);
    const loadedGame = restoreGame(restored.value);
    const nextRun = restored.value.run;
    const blackMove = loadedGame.move('b8', 'd7');
    expect(blackMove).not.toBeNull();
    const identified = applyRunMoveIdentity({ ...nextRun, turn: 'engine' }, { from: blackMove!.from, to: blackMove!.to, color: 'b', flags: blackMove!.flags });
    expect(identified).not.toBeNull();
    const afterDeadline = recordEngineOutcome(identified!, 'live', 'botez:reply-after-reload', undefined, loadedGame.fen());
    expect(afterDeadline).toMatchObject({ phase: 'lost', message: expect.stringContaining('Botez Gambit') });
  });

  it('keeps Botez behind earlier terminal results and bypasses it for Carlsen', () => {
    const noWhiteQueenFen = '4k3/8/8/8/8/8/8/4K3 b - - 0 10';
    const due = botezEngineRun(90);
    const queenStillPresent = '4k3/8/8/8/8/8/8/Q3K3 b - - 0 10';
    expect(recordEngineOutcome(due, 'checkmate', 'botez:mate-first', undefined, queenStillPresent)).toMatchObject({ phase: 'lost', message: 'Stockfish checkmated you. Run lost; restart to try again.' });
    expect(recordEngineOutcome(due, 'draw', 'botez:draw-first', undefined, queenStillPresent)).toMatchObject({ phase: 'cashout', cashOut: 0 });
    expect(recordEngineOutcome({ ...due, score: due.goal }, 'live', 'botez:quota-first', undefined, queenStillPresent).phase).toBe('cashout');
    expect(recordEngineOutcome(due, 'live', 'botez:missing-board')).toMatchObject({ phase: 'lost', message: expect.stringContaining('could not be verified') });
    expect(recordEngineOutcome({ ...due, bossModifiersSuppressed: true, masterCards: [{ id: 'carlsen:active', cardId: 'magnus-carlsen' }] }, 'live', 'botez:carlsen-bypass', undefined, queenStillPresent)).toMatchObject({ phase: 'playing', turn: 'player' });
    expect(recordEngineOutcome({ ...due, encounterIndex: 1, match: 'Your Enemy' }, 'live', 'botez:not-boss', undefined, queenStillPresent)).toMatchObject({ phase: 'playing', turn: 'player' });
  });

  it('keeps Carlsen suppression separate from the AI Boss strength override', () => {
    // Carlsen suppresses Boss modifiers, including the AI full-strength Boss rule.
    expect(getEncounterEngineConfig(23, 'the-ai')).toMatchObject({ mode: 'full-strength' });
    expect(getEncounterEngineConfig(23, 'the-ai', true)).toMatchObject({ mode: 'engine-ceiling', requestedTargetElo: 3000, ceilingElo: 2850, skillLevel: 20 });
  });

  it('applies the selected modifier-suppression Boss only during play and lets Carlsen suppress it', () => {
    const base = bossRun('viva-la-revolution');
    const rookId = 'white:r:a1';
    const army = { ...base.army, pieces: { ...base.army.pieces, [rookId]: { ...base.army.pieces[rookId], editionId: 'glass' as const, auraId: 'laminated' as const, headId: 'red' as const } } };
    const majorBoss = { ...base, army };
    const during = scorePlayerCheckForRun(majorBoss, directFen, directMove)!;
    expect(during.operations.some((operation) => operation.sourceId === `edition:${rookId}`)).toBe(false);
    expect(during.operations.some((operation) => operation.sourceId.includes('red-retrigger'))).toBe(false);
    const prep = scorePlayerCheckForRun({ ...majorBoss, phase: 'prep', turn: 'done' }, directFen, directMove)!;
    expect(prep.operations.some((operation) => operation.sourceId === `edition:${rookId}`)).toBe(true);
    const nonBoss = scorePlayerCheckForRun({ ...majorBoss, encounterIndex: 0 }, directFen, directMove)!;
    expect(nonBoss.operations.some((operation) => operation.sourceId === `edition:${rookId}`)).toBe(true);
    const carlsenBypass = scorePlayerCheckForRun({ ...majorBoss, bossModifiersSuppressed: true, masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] }, directFen, directMove)!;
    expect(carlsenBypass.operations.some((operation) => operation.sourceId === `edition:${rookId}`)).toBe(true);
    expect(carlsenBypass.operations.some((operation) => operation.sourceId.includes('red-retrigger'))).toBe(true);
  });

  it('keeps Purple capture grants and Gold Edition/Head win rewards outside piece scoring suppression', () => {
    const base = bossRun('viva-la-revolution');
    const capturedId = 'white:r:a1';
    const goldId = 'white:r:h1';
    const boardIds = { ...base.boardIds };
    delete boardIds.a1;
    const army = { ...base.army, capturedIds: [capturedId], pieces: {
      ...base.army.pieces,
      [capturedId]: { ...base.army.pieces[capturedId], status: 'captured' as const, headId: 'purple' as const },
      [goldId]: { ...base.army.pieces[goldId], editionId: 'gold' as const, headId: 'gold' as const },
    } };
    const run = { ...base, turn: 'engine' as const, score: base.goal, boardIds, army };
    const cleared = recordEngineOutcome(run, 'live', 'boss:non-scoring-rewards', capturedId);
    expect(cleared.phase).toBe('cashout');
    expect(cleared.consumables).toHaveLength(1);
    expect(cleared.cashOutBreakdown).toMatchObject({ goldEditionBonus: 3, goldHeadBonus: 3 });
    expect(cleared.army.pieces[capturedId]).toMatchObject({ headId: 'purple', status: 'captured' });
    expect(cleared.army.pieces[goldId]).toMatchObject({ editionId: 'gold', headId: 'gold', status: 'deployed' });
  });

  it('commits Carlsen suppression at Boss start, bypasses all 11 active modifier paths, persists it, and leaves ordinary controls intact', () => {
    const prepBase = createAnteRun('carlsen-suppression', 'prep');
    const oneCheckBoss: AnteRun = { ...prepBase, encounterIndex: 2, ante: 1, match: 'Boss', goal: bossGoalForEncounter(2, 'the-one-check'),
      checksLeft: 1, moveAllowance: 100, movesLeft: 100, boss: initialBossState('the-one-check'),
      masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] };
    const notCommitted = beginEncounter({ ...oneCheckBoss, phase: 'playing' });
    expect(notCommitted.bossModifiersSuppressed).toBe(false);
    const started = beginEncounter(oneCheckBoss);
    expect(started).toMatchObject({ phase: 'playing', bossModifiersSuppressed: true, boss: { id: 'the-one-check' }, goal: encounterAt(2).goal, checksLeft: 4, moveAllowance: 100, movesLeft: 100 });
    expect(bossCheckAllowance(2, 'the-one-check', started.bossModifiersSuppressed)).toBe(4);
    expect(bossMoveAllowance(2, 'the-fifty-move-rule', started.bossModifiersSuppressed)).toBe(100);
    expect(bossGoalForEncounter(23, 'the-ai', started.bossModifiersSuppressed)).toBe(encounterAt(23).goal);
    expect(bossGoalForEncounter(23, 'the-press', started.bossModifiersSuppressed)).toBe(encounterAt(23).goal);
    expect(bossOpponentPieces('the-crusader', 2, started.bossModifiersSuppressed)).toEqual([]);
    expect(bossOpponentPieces('the-inquisition', 2, started.bossModifiersSuppressed)).toEqual([]);
    expect(getEncounterEngineConfig(2, 'the-wise', true)).toMatchObject({ mode: 'native-elo', approximateTargetElo: 600, targetElo: 600 });
    expect(getEncounterEngineConfig(23, 'the-ai', true)).toMatchObject({ mode: 'engine-ceiling', requestedTargetElo: 3000, ceilingElo: 2850, skillLevel: 20 });
    for (const bossId of ['the-crusader', 'the-inquisition'] as const) {
      const base = { ...prepBase, encounterIndex: 2, ante: 1, match: 'Boss' as const, boss: initialBossState(bossId) };
      const ordinarySetup = beginEncounter(base);
      const carlsenSetup = beginEncounter({ ...base, masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] });
      expect(Object.values(ordinarySetup.boardIds).filter((id) => id.includes(':boss:'))).toHaveLength(4);
      expect(Object.values(carlsenSetup.boardIds).some((id) => id.includes(':boss:'))).toBe(false);
    }
    const fiftyBase = { ...prepBase, encounterIndex: 2, ante: 1, match: 'Boss' as const, goal: bossGoalForEncounter(2, 'the-fifty-move-rule'), checksLeft: 4, moveAllowance: 50, movesLeft: 50, boss: initialBossState('the-fifty-move-rule') };
    const fiftyNormal = beginEncounter(fiftyBase);
    const fiftySuppressed = beginEncounter({ ...fiftyBase, masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] });
    expect(fiftyNormal.moveAllowance).toBe(50);
    expect(fiftySuppressed.moveAllowance).toBe(100);
    const normalReceipt = recordEngineOutcome({ ...fiftyNormal, turn: 'engine', score: fiftyNormal.goal }, 'live', 'carlsen:normal-receipt');
    const suppressedReceipt = recordEngineOutcome({ ...fiftySuppressed, turn: 'engine', score: fiftySuppressed.goal }, 'live', 'carlsen:suppressed-receipt');
    expect(suppressedReceipt.cashOutBreakdown).toEqual(normalReceipt.cashOutBreakdown);

    const lockedStubborn = { ...bossRun('the-stubborn'), bossModifiersSuppressed: true, boss: { ...initialBossState('the-stubborn'), stubbornCategory: 'Direct Check' } };
    expect(scorePlayerCheckForRun(lockedStubborn, offCategoryFen, offCategoryMove)).not.toBeNull();
    const repeatedVarious = { ...bossRun('the-various'), bossModifiersSuppressed: true, boss: { ...initialBossState('the-various'), scoredCategories: ['Direct Check'] } };
    expect(scorePlayerCheckForRun(repeatedVarious, directFen, directMove)).not.toBeNull();

    const cheater = { ...bossRun('the-cheater', [{ id: 'mc:rook', cardId: 'rook-tempering' }]), bossModifiersSuppressed: true };
    const cheaterScore = scorePlayerCheckForRun(cheater, directFen, directMove)!;
    const afterCheater = recordPlayerMove(cheater, cheaterScore, 'live', 'carlsen:cheater', null, 0, true);
    expect(afterCheater.boss?.disabledMasterCardId).toBeNull();
    expect(afterCheater.randomCounters['boss-effect']).toBeUndefined();
    const cards: AnteRun['masterCards'] = [{ id: 'mc:rook', cardId: 'rook-tempering' }, { id: 'mc:knight', cardId: 'knight-drill' }];
    const force = { ...bossRun('the-force-of-the-jedi', cards), bossModifiersSuppressed: true };
    expect(recordPlayerMove(force, scorePlayerCheckForRun(force, directFen, directMove)!, 'live', 'carlsen:force', null, 0, true).masterCards).toEqual(cards);

    const ordinary = beginEncounter({ ...oneCheckBoss, masterCards: [] });
    expect(ordinary.bossModifiersSuppressed).toBe(false);
    expect(ordinary.checksLeft).toBe(1);
    const nonBoss = beginEncounter({ ...createAnteRun('carlsen-non-boss', 'prep'), masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] });
    expect(nonBoss.bossModifiersSuppressed).toBe(false);
    expect(getEncounterEngineConfig(2, 'the-wise')).toMatchObject({ approximateTargetElo: 900, targetElo: 900 });

    const saved = createSave(started, createGame(started.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run).toMatchObject({ bossModifiersSuppressed: true, boss: { id: 'the-one-check' }, checksLeft: 4, moveAllowance: 100 });
    const legacy = JSON.parse(serializeSave(saved)) as { schema: number; run: Record<string, unknown> };
    legacy.schema = 19;
    delete legacy.run.bossModifiersSuppressed;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run.bossModifiersSuppressed).toBe(false);

    const cleared = recordEngineOutcome({ ...started, turn: 'engine', score: started.goal }, 'live', 'carlsen:completed-boss');
    const shop = continueCashOut(cleared);
    const sold = sellMasterCard(shop, 'carlsen:held');
    expect(sold).toMatchObject({ phase: 'shop', bossModifiersSuppressed: true, masterCards: [] });
    const afterSale = readSave(serializeSave(createSave(sold, createGame(sold.encounterStartFen))));
    expect(afterSale.kind).toBe('valid');
    if (afterSale.kind === 'valid') expect(afterSale.value.run).toMatchObject({ phase: 'shop', bossModifiersSuppressed: true, masterCards: [] });
  });

  it('allows one legal checking move on One-Check and resolves quota before exhausted checks', () => {
    const start = { ...bossRun('the-one-check'), checksLeft: 1, goal: 999 };
    const score = scorePlayerCheckForRun(start, directFen, directMove);
    expect(score).not.toBeNull();
    if (!score) return;
    const afterWhite = recordPlayerMove(start, score, 'live', 'one-check:scored', null, 2, true);
    expect(afterWhite).toMatchObject({ score: score.total, checksLeft: 0, movesLeft: 99, cash: 2 });
    expect(recordPlayerMove({ ...afterWhite, turn: 'player' }, score, 'live', 'one-check:duplicate', null, 0, true).checksLeft).toBe(0);
    expect(recordEngineOutcome(afterWhite, 'live', 'one-check:reply')).toMatchObject({ phase: 'lost', score: score.total, checksLeft: 0, movesLeft: 99 });

    const winsOnFirstCheck = { ...start, goal: score.total };
    const quota = recordPlayerMove(winsOnFirstCheck, score, 'live', 'one-check:quota', null, 0, true);
    expect(recordEngineOutcome(quota, 'live', 'one-check:quota-reply')).toMatchObject({ phase: 'cashout', score: score.total, checksLeft: 0 });
  });

  it('locks The Stubborn to its first scored primary category; off-category check spends allowance without score', () => {
    const start = bossRun('the-stubborn');
    const first = scorePlayerCheckForRun(start, directFen, directMove);
    expect(first?.category).toBe('Direct Check');
    if (!first) return;
    const afterFirst = recordPlayerMove(start, first, 'live', 'stubborn:first', null, 0, true);
    expect(afterFirst.boss?.stubbornCategory).toBe('Direct Check');
    const offCategory = scorePlayerCheckForRun(afterFirst, offCategoryFen, offCategoryMove);
    expect(offCategory).toBeNull();
    const suppressed = recordPlayerMove({ ...afterFirst, turn: 'player' }, offCategory, 'live', 'stubborn:off-category', null, 3, true);
    expect(suppressed).toMatchObject({ score: first.total, checksLeft: 2, movesLeft: 98, cash: 3, captureCashEarned: 3 });
    expect(suppressed.categoryPlayCounts['Discovered Check']).toBeUndefined();
  });

  it('suppresses an overlapping check when the selected primary category differs from The Stubborn lock', () => {
    const classification = classifyCheckMove(overlappingCheckFen, overlappingCheckMove);
    expect(classification.status).toBe('check');
    if (classification.status !== 'check') return;
    expect(classification.tags).toEqual(expect.arrayContaining(['direct', 'discovered', 'double']));
    const start = { ...bossRun('the-stubborn'), score: 17, goal: 999, checksLeft: 3,
      boss: { ...initialBossState('the-stubborn'), stubbornCategory: 'Direct Check' } };
    const selectedDoubleCategory = scorePlayerCheckForRun(start, overlappingCheckFen, overlappingCheckMove);
    expect(selectedDoubleCategory).toBeNull();
    const terminal = recordPlayerMove(start, selectedDoubleCategory, 'checkmate', 'stubborn:overlap-mate', null, 4, true);
    expect(terminal).toMatchObject({ phase: 'lost', score: 17, checksLeft: 2, movesLeft: 99, cash: 4, captureCashEarned: 4 });
    expect(terminal.lastScore).toBeNull();
  });

  it('lets The Various score each selected category once and suppresses repeats without fallback', () => {
    const start = bossRun('the-various');
    const first = scorePlayerCheckForRun(start, directFen, directMove);
    expect(first?.category).toBe('Direct Check');
    if (!first) return;
    const afterFirst = recordPlayerMove(start, first, 'live', 'various:first', null, 0, true);
    const repeated = scorePlayerCheckForRun(afterFirst, directFen, directMove);
    expect(repeated).toBeNull();
    const suppressed = recordPlayerMove({ ...afterFirst, turn: 'player' }, repeated, 'live', 'various:repeat', null, 0, true);
    expect(suppressed).toMatchObject({ score: first.total, checksLeft: 2, movesLeft: 98 });
    expect(suppressed.boss?.scoredCategories).toEqual(['Direct Check']);
    expect(scorePlayerCheckForRun(suppressed, distinctCategoryFen, distinctCategoryMove)?.category).toBe('Cross Check');
  });

  it('gives The Cheater no initial disability, then suppresses a seeded card for the next check', () => {
    const start = bossRun('the-cheater', [{ id: 'mc:rook', cardId: 'rook-tempering' }]);
    const first = scorePlayerCheckForRun(start, directFen, directMove);
    expect(first?.operations.some((operation) => operation.sourceId === 'mc:rook')).toBe(true);
    if (!first) return;
    const afterFirst = recordPlayerMove(start, first, 'live', 'cheater:first', null, 0, true);
    expect(afterFirst.boss?.disabledMasterCardId).toBe('mc:rook');
    expect(afterFirst.randomCounters['boss-effect']).toBe(1);
    const second = scorePlayerCheckForRun(afterFirst, directFen, directMove);
    expect(second?.operations.some((operation) => operation.sourceId === 'mc:rook')).toBe(false);
    if (!second) return;
    const afterSecond = recordPlayerMove({ ...afterFirst, turn: 'player' }, second, 'live', 'cheater:second', null, 0, true);
    expect(afterSecond.randomCounters['boss-effect']).toBe(2);
    expect(afterSecond.boss?.disabledMasterCardId).toBe('mc:rook');
    expect(recordPlayerMove(afterSecond, second, 'live', 'cheater:second', null, 0, true)).toBe(afterSecond);
  });

  it('keeps a disabled Cheater card in its visible copy slot without retargeting its copier', () => {
    const start = { ...bossRun('the-cheater', [
      { id: 'copy:prag', cardId: 'praggnanandhaa-r' },
      { id: 'disabled:rook', cardId: 'rook-tempering' },
      { id: 'active:false-rook', cardId: 'false-rook' },
    ]), boss: { ...initialBossState('the-cheater'), disabledMasterCardId: 'disabled:rook' } };
    const score = scorePlayerCheckForRun(start, directFen, directMove)!;
    expect(score.operations.filter((operation) => operation.phase === 'master-card').map((operation) => operation.sourceId)).toEqual(['active:false-rook']);
    expect(score.operations.some((operation) => operation.sourceId.includes('copy:prag->'))).toBe(false);
  });

  it('makes The Cheater an RNG-free no-op with no Master Cards and deterministically reshuffles Force cards', () => {
    const emptyCheater = bossRun('the-cheater');
    const emptyScore = scorePlayerCheckForRun(emptyCheater, directFen, directMove)!;
    const emptyAfter = recordPlayerMove(emptyCheater, emptyScore, 'live', 'cheater:empty', null, 0, true);
    expect(emptyAfter.boss?.disabledMasterCardId).toBeNull();
    expect(emptyAfter.randomCounters['boss-effect']).toBeUndefined();

    const cards: AnteRun['masterCards'] = [
      { id: 'mc:rook', cardId: 'rook-tempering' },
      { id: 'mc:knight', cardId: 'knight-drill' },
      { id: 'mc:file', cardId: 'file-scholar' },
    ];
    const force = bossRun('the-force-of-the-jedi', cards);
    const score = scorePlayerCheckForRun(force, directFen, directMove)!;
    const after = recordPlayerMove(force, score, 'live', 'force:first', null, 0, true);
    expect(after.masterCards.map((card) => card.id)).not.toEqual(cards.map((card) => card.id));
    expect(new Set(after.masterCards.map((card) => card.id))).toEqual(new Set(cards.map((card) => card.id)));
    expect(after.randomCounters['boss-effect']).toBeGreaterThan(0);
    expect(recordPlayerMove(after, score, 'live', 'force:first', null, 0, true)).toBe(after);
  });

  it('suppresses Glass activation and Master Card effects with a repeated Various category', () => {
    const start = bossRun('the-various', [{ id: 'mc:rook', cardId: 'rook-tempering' }]);
    const first = scorePlayerCheckForRun(start, directFen, directMove)!;
    const afterFirst = recordPlayerMove(start, first, 'live', 'various-glass:first', null, 0, true);
    const repeated = scorePlayerCheckForRun(afterFirst, directFen, directMove, [{ pieceId: 'glass:unused', activationIndex: 1, shattered: false }]);
    expect(repeated).toBeNull();
    const suppressed = recordPlayerMove({ ...afterFirst, turn: 'player' }, repeated, 'live', 'various-glass:repeat', null, 0, true);
    expect(suppressed.randomCounters.glass).toBeUndefined();
    expect(suppressed.randomCounters['boss-effect']).toBeUndefined();
  });

  it('applies Taunter before scoring and permanently lowers only the committed primary category to a floor of one', () => {
    const bossId = 'the-taunter' as Parameters<typeof initialBossState>[0];
    const start: AnteRun = { ...bossRun(bossId), phase: 'playing', turn: 'player', levels: { 'Direct Check': 4 }, goal: 999999 };
    const preview = scorePlayerCheckForRun(start, directFen, directMove);
    expect(preview).toMatchObject({ category: 'Direct Check', level: 3 });
    expect(start.levels['Direct Check']).toBe(4);
    if (!preview) return;

    const committed = recordPlayerMove(start, preview, 'live', 'taunter:first', null, 0, true);
    expect(committed.levels['Direct Check']).toBe(3);
    expect(committed.checksLeft).toBe(3);
    expect(recordPlayerMove(committed, preview, 'live', 'taunter:first', null, 0, true)).toBe(committed);

    const second = scorePlayerCheckForRun({ ...committed, turn: 'player' }, directFen, directMove);
    expect(second).toMatchObject({ category: 'Direct Check', level: 2 });
    if (second) expect(recordPlayerMove({ ...committed, turn: 'player' }, second, 'live', 'taunter:second', null, 0, true).levels['Direct Check']).toBe(2);

    const floor = { ...start, levels: { 'Direct Check': 1 } };
    const floorScore = scorePlayerCheckForRun(floor, directFen, directMove)!;
    expect(floorScore.level).toBe(1);
    expect(recordPlayerMove(floor, floorScore, 'live', 'taunter:floor', null, 0, true).levels['Direct Check']).toBe(1);
    const quietMove = { from: 'a1' as const, to: 'a2' as const };
    expect(scorePlayerCheckForRun(start, directFen, quietMove)).toBeNull();
    expect(recordPlayerMove(start, null, 'live', 'taunter:quiet', null, 0, false).levels['Direct Check']).toBe(4);

    const carlsen = { ...start, bossModifiersSuppressed: true, masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' as const }] };
    const bypass = scorePlayerCheckForRun(carlsen, directFen, directMove)!;
    expect(bypass.level).toBe(4);
    expect(recordPlayerMove(carlsen, bypass, 'live', 'taunter:carlsen', null, 0, true).levels['Direct Check']).toBe(4);
  });

  it('persists Punisher cycle position only for committed legal Black outcomes and ignores duplicate events', () => {
    const bossId = 'the-punisher' as Parameters<typeof initialBossState>[0];
    let run: AnteRun = { ...bossRun(bossId), phase: 'playing', turn: 'engine', punisherCyclePosition: 0 };
    for (let index = 0; index < 5; index++) {
      const next = recordEngineOutcome(run, 'live', `punisher:black:${index}`);
      expect(next.punisherCyclePosition).toBe((index + 1) % 5);
      expect(next.turn).toBe('player');
      expect(recordEngineOutcome(next, 'live', `punisher:black:${index}`)).toBe(next);
      run = { ...next, turn: 'engine' };
    }
    expect(run.punisherCyclePosition).toBe(0);
    const failed = { ...run, turn: 'engine-error' as const };
    expect(recordEngineOutcome(failed, 'live', 'punisher:failed-reply').punisherCyclePosition).toBe(0);
    const suppressed = { ...bossRun(bossId), phase: 'playing' as const, turn: 'engine' as const, bossModifiersSuppressed: true, punisherCyclePosition: 2 };
    expect(recordEngineOutcome(suppressed, 'live', 'punisher:carlsen-bypass').punisherCyclePosition).toBe(2);
    const ordinary = { ...suppressed, encounterIndex: 1, match: 'Your Enemy' as const, bossModifiersSuppressed: false };
    expect(recordEngineOutcome(ordinary, 'live', 'punisher:not-boss').punisherCyclePosition).toBe(2);
    const prep = { ...createAnteRun('punisher-midgame-save', 'prep'), encounterIndex: 2, ante: 1, match: 'Boss' as const,
      goal: encounterAt(2).goal, boss: initialBossState(bossId), bossOrdinal: 1 };
    const live = beginEncounter(prep);
    const game = createGame(live.encounterStartFen);
    const firstWhite = commitSoloPlayerMove(live, game, 'e2', 'e4', undefined, 'punisher:save-e4')!;
    const firstBlack = game.move('e7', 'e5')!;
    const identifiedFirst = applyRunMoveIdentity({ ...firstWhite.run, turn: 'engine' }, firstBlack);
    expect(identifiedFirst).not.toBeNull();
    const afterFirstReply = recordEngineOutcome(identifiedFirst!, 'live', 'punisher:save-e5', undefined, game.fen());
    expect(afterFirstReply.punisherCyclePosition).toBe(1);
    const secondWhite = commitSoloPlayerMove(afterFirstReply, game, 'a2', 'a4', undefined, 'punisher:save-a4')!;
    const activeSaved = readSave(serializeSave(createSave(secondWhite.run, game)));
    expect(activeSaved.kind, activeSaved.kind === 'invalid' ? activeSaved.reason : '').toBe('valid');
    if (activeSaved.kind === 'valid') {
      expect(activeSaved.value.run).toMatchObject({ phase: 'playing', turn: 'engine', punisherCyclePosition: 1, boss: { id: 'the-punisher' } });
      expect(getEncounterEngineConfig(activeSaved.value.run.encounterIndex, activeSaved.value.run.boss?.id, activeSaved.value.run.bossModifiersSuppressed, activeSaved.value.run.punisherCyclePosition).mode).toBe('engine-ceiling');
    }
    const saveRun = { ...createAnteRun('punisher-save', 'prep'), punisherCyclePosition: 4 };
    const saved = readSave(serializeSave(createSave(saveRun, createGame(saveRun.encounterStartFen))));
    expect(saved.kind, saved.kind === 'invalid' ? saved.reason : '').toBe('valid');
    if (saved.kind === 'valid') expect(saved.value.run.punisherCyclePosition).toBe(4);

    const legacy = JSON.parse(serializeSave(createSave(saveRun, createGame(saveRun.encounterStartFen)))) as { schema: number; run: Record<string, unknown> };
    legacy.schema = 43;
    delete legacy.run.punisherCyclePosition;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run.punisherCyclePosition).toBe(0);
  });


});
