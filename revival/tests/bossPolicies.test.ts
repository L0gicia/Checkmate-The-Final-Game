import { describe, expect, it } from 'vitest';
import { createAnteRun, recordEngineOutcome, recordPlayerMove, scorePlayerCheckForRun, type AnteRun } from '../src/roguelike/anteRun';
import { initialBossState } from '../src/roguelike/bosses';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';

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

describe('owner-confirmed scoring Boss policies', () => {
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


});
