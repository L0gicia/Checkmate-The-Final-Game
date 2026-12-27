import { describe, expect, it } from 'vitest';
import { Chess, type Square } from 'chess.js';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';
import { calculateCheckScore, MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { applyRunMoveIdentity, createAnteRun, purchaseShopOffer, recordEngineOutcome, recordPlayerMove, reorderMasterCard, scorePlayerCheck, scorePlayerCheckForRun, type AnteRun } from '../src/roguelike/anteRun';
import { createInitialArmy, PIECE_BASE_CHIPS } from '../src/roguelike/army';
import { initialBossState } from '../src/roguelike/bosses';
import { createGame } from '../src/game';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { seededValue } from '../src/roguelike/seeded';
import type { Army } from '../src/roguelike/army';

const category = (name: string) => CHECK_CATEGORIES.find((item) => item.name === name)!;
describe('reviewed Rare cohort scoring', () => {
  it('scores an owned Master Card aura once in its slot, around only its own ability', () => {
    const result = calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [
        { name: 'Rook', type: 'r', pieceId: 'rook-a', square: 'e1', chips: 5, headId: 'red' },
        { name: 'Bishop', type: 'b', pieceId: 'bishop-b', square: 'e2', chips: 3 },
      ],
      masterCards: [
        { id: 'natural', cardId: 'tempo', auraId: 'natural' },
        { id: 'laminated', cardId: 'tempo', auraId: 'laminated' },
        { id: 'rainbow', cardId: 'tempo', auraId: 'rainbow' },
      ],
    });
    const auraOps = result.operations.filter((operation) => operation.sourceId.startsWith('master-aura:'));
    expect(auraOps.map((operation) => [operation.sourceId, operation.kind, operation.phase])).toEqual([
      ['master-aura:natural', 'add-chips', 'whole-check'],
      ['master-aura:laminated', 'add-multiplier', 'whole-check'],
      ['master-aura:rainbow', 'multiply-multiplier', 'whole-check'],
    ]);
    expect(auraOps[0].afterChips - auraOps[0].beforeChips).toBe(25);
    expect(auraOps[1].afterMultiplier - auraOps[1].beforeMultiplier).toBe(10);
    expect(auraOps[2].afterMultiplier / auraOps[2].beforeMultiplier).toBe(1.5);
    expect(auraOps.filter((operation) => operation.sourceId === 'master-aura:natural')).toHaveLength(1);

    const legal = scorePlayerCheck('2k5/8/6N1/8/8/8/8/K7 w - - 0 1', { from: 'g6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'legal-aura', cardId: 'tempo', auraId: 'natural' }])!;
    expect(legal.operations.find((operation) => operation.sourceId === 'master-aura:legal-aura')).toMatchObject({ kind: 'add-chips', afterChips: expect.any(Number) });
    expect(legal.operations.find((operation) => operation.sourceId === 'master-aura:legal-aura')!.afterChips - legal.operations.find((operation) => operation.sourceId === 'master-aura:legal-aura')!.beforeChips).toBe(25);
  });

  it('does not copy a target card aura and skips the aura of a disabled held card', () => {
    const result = calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [],
      masterCards: [
        { id: 'copy', cardId: 'praggnanandhaa-r', auraId: 'laminated' },
        { id: 'target', cardId: 'tempo', auraId: 'rainbow' },
        { id: 'disabled', cardId: 'sharp-eye', auraId: 'natural', disabled: true },
      ],
    });
    expect(result.operations.filter((operation) => operation.sourceId.startsWith('master-aura:')).map((operation) => operation.sourceId)).toEqual(['master-aura:copy', 'master-aura:target']);
    expect(result.operations.some((operation) => operation.sourceId === 'master-aura:copy' && operation.kind === 'multiply-multiplier')).toBe(false);
  });

  it('scores a held Aura once independently of repeated piece abilities and targetless copies', () => {
    const result = calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Knight', type: 'n', pieceId: 'knight-a', square: 'e4', chips: 3, headId: 'red' }],
      masterCards: [
        { id: 'piece-card', cardId: 'knight-drill', auraId: 'natural' },
        { id: 'targetless-copy', cardId: 'praggnanandhaa-r', auraId: 'rainbow' },
      ],
    });
    expect(result.operations.filter((operation) => operation.sourceId === 'master-aura:piece-card')).toHaveLength(1);
    expect(result.operations.filter((operation) => operation.sourceId === 'master-aura:targetless-copy')).toHaveLength(1);
    expect(result.operations.some((operation) => operation.sourceId === 'targetless-copy')).toBe(false);
  });

  it('scores Nepomniachtchi from committed participant order, resets on R/Q/K, and exposes per-instance progress updates', () => {
    const result = calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [
        { name: 'Pawn', type: 'p', pieceId: 'p1', square: 'a1', chips: 1 },
        { name: 'Rook', type: 'r', pieceId: 'r1', square: 'b1', chips: 1 },
        { name: 'Knight', type: 'n', pieceId: 'n1', square: 'c1', chips: 1 },
      ],
      masterCards: [{ id: 'ian-a', cardId: 'ian-nepomniatchi' as never, progress: { kind: 'nepomniatchi-scaling', additiveMultiplier: 4 } }],
    });
    expect(result.operations.filter((op) => op.sourceId === 'ian-a').map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([5, 1]);
    expect(result.masterCardProgressUpdates).toEqual([{ instanceId: 'ian-a', progress: { kind: 'nepomniatchi-scaling', additiveMultiplier: 1 } }]);
  });

  it('treats each Red Head retrigger as another activation and keeps growth isolated by held instance', () => {
    const result = calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Knight', type: 'n', pieceId: 'n1', square: 'a1', chips: 1, headId: 'red' }],
      masterCards: [
        { id: 'ian-a', cardId: 'ian-nepomniatchi' as never },
        { id: 'ian-b', cardId: 'ian-nepomniatchi' as never, progress: { kind: 'nepomniatchi-scaling', additiveMultiplier: 7 } },
      ],
    });
    expect(result.masterCardProgressUpdates).toEqual([
      { instanceId: 'ian-a', progress: { kind: 'nepomniatchi-scaling', additiveMultiplier: 2 } },
      { instanceId: 'ian-b', progress: { kind: 'nepomniatchi-scaling', additiveMultiplier: 9 } },
    ]);
    expect(result.operations.filter((op) => op.sourceId.startsWith('ian-a')).map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([1, 2]);
    expect(result.operations.filter((op) => op.sourceId.startsWith('ian-b')).map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([8, 9]);
  });
  it('commits growth only for an actual legal scored check and ignores replay or suppressed checks', () => {
    const run = { ...createAnteRun('ian-committed-growth', 'playing'), masterCards: [{ id: 'ian:owned', cardId: 'ian-nepomniatchi' as const }] };
    const score = scorePlayerCheck('2k5/8/6N1/8/8/8/8/K7 w - - 0 1', { from: 'g6', to: 'e7' }, {}, 0, 0, undefined, undefined, run.masterCards)!;
    expect(score.category).toBe('Direct Check');
    const committed = recordPlayerMove(run, score, 'live', 'ian:check:1', null, 0, true, false, { movedPieceType: 'n' });
    expect(committed.masterCards[0].progress).toEqual({ kind: 'nepomniatchi-scaling', additiveMultiplier: 1 });
    expect(recordPlayerMove(committed, score, 'live', 'ian:check:1', null, 0, true)).toBe(committed);
    const suppressed = recordPlayerMove(run, null, 'live', 'ian:suppressed', null, 0, true);
    expect(suppressed.masterCards[0].progress).toBeUndefined();
  });
  it('scores Alekhine battery factors from a legal post-move board snapshot', () => {
    const base = { category: category('Direct Check'), tags: ['direct'] as const, level: 1, pieces: [], boardPosition: { movedPieceSquare: 'e4' as Square, movedPieceType: 'r' as const, blackKingSquare: 'e8' as Square, actualCheckers: [{ square: 'e4' as Square, type: 'r' as const }], whitePieces: [{ square: 'e4' as Square, type: 'r' as const }, { square: 'e3' as Square, type: 'r' as const }, { square: 'e2' as Square, type: 'q' as const }], blackPieces: [{ square: 'e8' as Square, type: 'k' as const }] } };
    const complete = calculateCheckScore({ ...base, masterCards: [{ id: 'alekhine', cardId: 'alexander-alekhine' }] });
    expect(complete.operations.find((operation) => operation.sourceId === 'alekhine')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('contiguous allied battery') });
    const partial = calculateCheckScore({ ...base, boardPosition: { ...base.boardPosition, whitePieces: [base.boardPosition.whitePieces[0], { square: 'e3' as Square, type: 'q' as const }] }, masterCards: [{ id: 'alekhine', cardId: 'alexander-alekhine' }] });
    expect(partial.operations.find((operation) => operation.sourceId === 'alekhine')?.afterMultiplier).toBeGreaterThan(1);
    const blocked = calculateCheckScore({ ...base, boardPosition: { ...base.boardPosition, whitePieces: [base.boardPosition.whitePieces[0], { square: 'e3' as Square, type: 'p' as const }, base.boardPosition.whitePieces[2]] }, masterCards: [{ id: 'alekhine', cardId: 'alexander-alekhine' }] });
    expect(blocked.operations.some((operation) => operation.sourceId === 'alekhine')).toBe(false);
  });
  it('checks Alekhine batteries horizontally in both directions and vertically without crossing either color', () => {
    const make = (blackKingSquare: Square, checkerSquare: Square, behindRook: Square, behindQueen: Square, blackPieces: Array<{ square: Square; type: 'k' | 'p' }> = [{ square: blackKingSquare, type: 'k' }]) => calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [], masterCards: [{ id: 'alekhine', cardId: 'alexander-alekhine' }],
      boardPosition: { movedPieceSquare: checkerSquare, movedPieceType: 'r', blackKingSquare, actualCheckers: [{ square: checkerSquare, type: 'r' }],
        whitePieces: [{ square: checkerSquare, type: 'r' }, { square: behindRook, type: 'r' }, { square: behindQueen, type: 'q' }], blackPieces },
    });
    for (const result of [make('h4','e4','d4','c4'), make('a4','d4','e4','f4'), make('e8','e4','e3','e2')])
      expect(result.operations.some((operation) => operation.sourceId === 'alekhine' && operation.kind === 'multiply-multiplier')).toBe(true);
    const blocked = make('h4','e4','d4','c4', [{ square: 'h4', type: 'k' }, { square: 'f4', type: 'p' }]);
    expect(blocked.operations.some((operation) => operation.sourceId === 'alekhine')).toBe(false);
    const noActualChecker = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [], masterCards: [{ id: 'alekhine', cardId: 'alexander-alekhine' }], boardPosition: { movedPieceSquare: 'e4', movedPieceType: 'r', blackKingSquare: 'h4', actualCheckers: [], whitePieces: [{ square: 'e4', type: 'r' }, { square: 'd4', type: 'r' }, { square: 'c4', type: 'q' }], blackPieces: [{ square: 'h4', type: 'k' }] } });
    expect(noActualChecker.operations.some((operation) => operation.sourceId === 'alekhine')).toBe(false);
  });
  it('applies Tal only after a committed scored check and Morphy only to unmoved original Black IDs during White moves 1–8', () => {
    const fen = 'bnrrkq2/8/8/8/8/8/K7/R7 w - - 0 1';
    const base = createAnteRun('morphy-run', 'playing');
    const original = { a8: 'black:0:back:a8', b8: 'black:0:back:b8', c8: 'black:0:back:c8', d8: 'black:0:back:d8', e8: 'black:0:back:e8', f8: 'black:0:back:f8' };
    const run = { ...base, encounterStartFen: fen, encounterStartBoardIds: original, boardIds: { ...original, a1: 'white:r:a1', a2: 'white:k:a2' }, masterCards: [{ id: 'morphy', cardId: 'paul-morphy' as const }] };
    const score = scorePlayerCheckForRun(run, fen, { from: 'a1', to: 'e1' })!;
    expect(score.operations.find((operation) => operation.sourceId === 'morphy')).toMatchObject({ kind: 'add-chips', note: expect.stringContaining('5 undeveloped ordinary Black pieces') });
    expect(score.operations.find((operation) => operation.sourceId === 'morphy' && operation.kind === 'add-multiplier')?.afterMultiplier).toBeGreaterThan(1);
    const movedBlack = { ...run, blackMovedPieceIds: ['black:0:back:b8'] };
    const afterBlackMove = scorePlayerCheckForRun(movedBlack, fen, { from: 'a1', to: 'e1' })!;
    expect(afterBlackMove.operations.find((operation) => operation.sourceId === 'morphy' && operation.kind === 'add-chips')?.afterChips).toBe(score.operations.find((operation) => operation.sourceId === 'morphy' && operation.kind === 'add-chips')!.afterChips - 10);
    const move8 = scorePlayerCheckForRun({ ...run, movesLeft: 93 }, fen, { from: 'a1', to: 'e1' })!;
    expect(move8.operations.some((operation) => operation.sourceId === 'morphy')).toBe(true);
    const move9 = scorePlayerCheckForRun({ ...run, movesLeft: 92 }, fen, { from: 'a1', to: 'e1' })!;
    expect(move9.operations.some((operation) => operation.sourceId === 'morphy')).toBe(false);

    const blackReplyGame = new Chess();
    blackReplyGame.move({ from: 'e2', to: 'e4' });
    const blackReply = blackReplyGame.move({ from: 'b8', to: 'c6' });
    const blackSource = { ...createAnteRun('black-move-identities', 'playing'), turn: 'engine' as const };
    const blackMoved = applyRunMoveIdentity(blackSource, { from: 'b8', to: 'c6', color: 'b', flags: blackReply.flags });
    expect(blackMoved?.blackMovedPieceIds).toContain('black:0:back:b8');
    const talSeed = Array.from({ length: 100 }, (_, index) => `tal:${index}`).find((seed) => seededValue(`${seed}:0:1:tal-event:tal-instance`, 'effects', 0) < 0.25)!;
    const talRun = { ...createAnteRun(talSeed, 'playing'), masterCards: [{ id: 'tal-instance', cardId: 'mikhail-tal' as const }] };
    const talScore = scorePlayerCheck('4k3/8/8/8/8/8/K7/R7 w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, undefined, undefined, talRun.masterCards)!;
    expect(talScore.level).toBe(1);
    const committed = recordPlayerMove(talRun, talScore, 'live', 'tal-event', null, 0, true, false, { movedPieceType: 'r' });
    expect(committed.levels[talScore.category]).toBe(2);
    expect(recordPlayerMove(committed, talScore, 'live', 'tal-event', null, 0, true, false, { movedPieceType: 'r' })).toBe(committed);
    const suppressed = recordPlayerMove(talRun, null, 'live', 'suppressed-tal-event', null, 0, true);
    expect(suppressed.levels).toEqual(talRun.levels);
  });
  it('uses prior committed history inputs for Hou Yifan, Karpov, and Wesley So, failing closed on unknown state', () => {
    const base = { category: category('Direct Check'), tags: ['direct'] as const, level: 1, pieces: [], boardPosition: { movedPieceSquare: 'e4' as Square, movedPieceType: 'r' as const, blackKingSquare: 'e8' as Square, actualCheckers: [{ square: 'e4' as Square, type: 'r' as const }], whitePieces: [{ square: 'e4' as Square, type: 'r' as const }], blackPieces: [{ square: 'e8' as Square, type: 'k' as const }] } };
    const score = calculateCheckScore({ ...base, masterCards: [{ id: 'hou', cardId: 'hou-yifan' }, { id: 'karpov', cardId: 'anatoly-karpov' }, { id: 'wesley', cardId: 'wesley-so' }], priorScoredCheckPieceType: 'n', houYifanSwitchCount: 1, ordinaryQuietWhiteMoves: 2, priorWhitePieceLosses: 1 });
    expect(score.operations.some((operation) => operation.sourceId === 'hou' && operation.kind === 'add-chips' && operation.afterChips > operation.beforeChips)).toBe(true);
    expect(score.operations.some((operation) => operation.sourceId === 'karpov' && operation.kind === 'multiply-multiplier')).toBe(true);
    expect(score.operations.some((operation) => operation.sourceId === 'wesley' && operation.kind === 'add-chips' && operation.afterChips - operation.beforeChips === 80)).toBe(true);
    const unknown = calculateCheckScore({ ...base, masterCards: [{ id: 'karpov', cardId: 'anatoly-karpov' }, { id: 'wesley', cardId: 'wesley-so' }], ordinaryQuietWhiteMoves: null, priorWhitePieceLosses: null });
    expect(unknown.operations.some((operation) => operation.sourceId === 'karpov' || operation.sourceId === 'wesley')).toBe(false);
  });
});

describe('typed attributed scoring engine', () => {
  it('reads persistent growth from the terminal owned card instance without mutating copy state', () => {
    const base = { category: category('Direct Check'), tags: ['direct'] as const, level: 1, pieces: [] };
    const scholar = { id: 'evolutionary-scholar:source', cardId: 'evolutionary-scholar' as const, progress: { kind: 'evolutionary-scholar' as const, chessvolutionUses: 15 } };
    const copied = calculateCheckScore({ ...base, masterCards: [{ id: 'copy:right', cardId: 'praggnanandhaa-r' }, scholar] });
    expect(copied.operations.find((operation) => operation.sourceLabel === 'Evolutionary Scholar')).toMatchObject({ phase: 'whole-check', kind: 'multiply-multiplier', sourceId: 'copy:right->evolutionary-scholar:source', note: expect.stringContaining('×2.8') });
    expect(scholar.progress.chessvolutionUses).toBe(15);
    const book = calculateCheckScore({ ...base, masterCards: [{ id: 'opening-book:source', cardId: 'opening-book', progress: { kind: 'opening-book', growth: 2, lastEncounterIndex: 0 } }] });
    expect(book.operations.find((operation) => operation.sourceLabel === 'Opening Book')).toMatchObject({ kind: 'add-multiplier', note: expect.stringContaining('+2 multiplier') });
    const mate = calculateCheckScore({ ...base, masterCards: [{ id: 'collector:source', cardId: 'checkmate-collector', progress: { kind: 'checkmate-collector', winningMates: 7 } }] });
    expect(mate.operations.find((operation) => operation.sourceLabel === 'Checkmate Collector')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('×2.75') });
    const favor = calculateCheckScore({ ...base, masterCards: [{ id: 'favor:source', cardId: 'shopkeepers-favor', progress: { kind: 'shopkeepers-favor', rerollCashSpent: 104 } }] });
    expect(favor.operations.find((operation) => operation.sourceLabel === 'Shopkeeper’s Favor')).toMatchObject({ kind: 'add-multiplier', note: expect.stringContaining('+20 multiplier') });
    const crown = calculateCheckScore({ ...base, masterCards: [{ id: 'crown:source', cardId: 'shattered-crown', progress: { kind: 'shattered-crown', destroyedWhitePieceIds: ['white:r:a1', 'white:n:b1'] } }] });
    expect(crown.operations.find((operation) => operation.sourceLabel === 'Shattered Crown')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('×1.3') });
    const bounty = calculateCheckScore({ ...base, masterCards: [{ id: 'bounty:source', cardId: 'bounty-hunter-tally', progress: { kind: 'bounty-hunter-tally', capturedBlackPieceIds: ['0:black:n:c6', '0:black:r:d6'] } }] });
    expect(bounty.operations.find((operation) => operation.sourceLabel === 'Bounty Hunter’s Tally')).toMatchObject({ kind: 'add-chips', afterChips: 15 });
    const daggerRun = { ...createAnteRun('dagger-score'), boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' }, masterCards: [{ id: 'dagger:owned', cardId: 'dagger-of-greater-good' as const, progress: { kind: 'dagger-of-greater-good' as const, sacrificedCardIds: ['neighbor:owned'], sacrificedSellValue: 3 } }] };
    const daggerScore = scorePlayerCheckForRun(daggerRun, '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' });
    expect(daggerScore?.operations.find((operation) => operation.sourceId === 'dagger:owned')).toMatchObject({ phase: 'master-card', kind: 'add-multiplier', note: expect.stringContaining('half applies to this checker activation') });
  });

  it('Double Stamp repeats only the first eligible Aura bonus per held card, including a copied descriptor', () => {
    const base = { category: category('Direct Check'), tags: ['direct'] as const, level: 1,
      pieces: [
        { name: 'Rook', type: 'r' as const, chips: 5, pieceId: 'rook', square: 'a1' as const, auraId: 'natural' as const },
        { name: 'Bishop', type: 'b' as const, chips: 3, pieceId: 'bishop', square: 'c3' as const, auraId: 'natural' as const },
      ] };
    const copied = calculateCheckScore({ ...base, masterCards: [{ id: 'stamp-copy', cardId: 'praggnanandhaa-r' }, { id: 'stamp-source', cardId: 'double-stamp' }] });
    const repeats = copied.operations.filter((op) => op.sourceId === 'stamp-copy->stamp-source' && op.kind === 'add-chips');
    expect(repeats).toHaveLength(1);
    expect(repeats[0].afterChips - repeats[0].beforeChips).toBe(25);
    const laminated = calculateCheckScore({ ...base, pieces: [{ ...base.pieces[0], auraId: 'laminated' }], masterCards: [{ id: 'stamp:laminated', cardId: 'double-stamp' }] });
    expect(laminated.operations.find((op) => op.sourceId === 'stamp:laminated' && op.kind === 'add-multiplier')).toMatchObject({ beforeMultiplier: 11, afterMultiplier: 21 });
  });

  it('selects the highest unupgraded category product and keeps secondary tags separate', () => {
    const fen = '4k3/8/8/8/8/8/4B3/4R2K w - - 0 1';
    const move = classifyCheckMove(fen, { from: 'e2', to: 'h5' });
    expect(move.status).toBe('check');
    if (move.status !== 'check') return;
    const candidates = move.tags.map((tag) => ({ tag, category: ({ direct: category('Direct Check'), discovered: category('Discovered Check'), double: category('Double Check') } as const)[tag as 'direct'|'discovered'|'double'] })).filter((row) => row.category);
    const primary = [...candidates].sort((a,b) => b.category.baseChips*b.category.baseMultiplier-a.category.baseChips*a.category.baseMultiplier)[0];
    const result = calculateCheckScore({ category: primary.category, tags: move.tags, level: 1, pieces: [] });
    expect(result.primaryCategory).toBe('Double Check');
    expect(result.tags).toEqual(['direct','discovered','double']);
    expect(result.secondaryTags).toEqual(['direct','discovered']);
  });

  it('maps all ten approved category definitions and distinguishes interposition from capture-only checks', () => {
    expect(CHECK_CATEGORIES.map((item) => item.name)).toEqual(['Direct Check','Discovered Check','Double Check','Promotion Check','Castling Check','Cross Check','En Passant Check','Singly Disambiguated Check','Doubly Disambiguated Check','Doubly Disambiguated Bishop Capture Mate']);
    const army = createInitialArmy();
    const cross = scorePlayerCheck('4k3/8/8/8/8/8/R3r3/4K3 w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, army, { a2: 'rook:cross', e1: 'king:w' })!;
    expect(cross).toMatchObject({ category: 'Direct Check', tags: ['direct','capture'], chips: 25, multiplier: 2, points: 50 });
    const epCross = scorePlayerCheck('4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', { from: 'e5', to: 'f6' }, {}, 0, 0, army, { e1: 'rook:ep', e5: 'pawn:ep' })!;
    expect(epCross).toMatchObject({ category: 'En Passant Check', tags: ['capture','discovered','en-passant'], chips: 141, multiplier: 13, points: 1833 });
  });

  it('applies ordered Master Cards in order, traces exact before/after values and rounds final points', () => {
    const input = { category: category('Direct Check'), tags: ['capture','discovered'] as const, level: 1, pieces: [{ name: 'checking rook', type: 'r' as const, pieceId: 'rook:A', square: 'f6', chips: 4 }] };
    const first = calculateCheckScore({ ...input, masterCards: [{ id: 'rook-1', cardId: 'rook-tempering' }, { id: 'capture-1', cardId: 'capture-focus' }, { id: 'scholar-1', cardId: 'file-scholar' }] });
    const reverse = calculateCheckScore({ ...input, masterCards: [{ id: 'capture-1', cardId: 'capture-focus' }, { id: 'rook-1', cardId: 'rook-tempering' }, { id: 'scholar-1', cardId: 'file-scholar' }] });
    expect(first.operations.find((op) => op.sourceId === 'scholar-1')).toMatchObject({ beforeMultiplier: 2, afterMultiplier: 4 });
    expect(first).toMatchObject({ chips: 66, multiplier: 4, points: 264 });
    expect(reverse).toMatchObject({ chips: 56, multiplier: 4, points: 224 });
    expect(Object.isFrozen(first.operations)).toBe(true);
    expect(input.pieces[0].chips).toBe(4);
  });

  it('scores every source True/False card only on its matching participating piece', () => {
    const ids = ['true-pawn','knight-drill','true-bishop','rook-tempering','true-queen','false-pawn','false-knight','false-bishop','false-rook','false-queen'] as const;
    const cards = ids.map((id) => ({ id: `instance:${id}`, cardId: id as never }));
    const pieces = (['p','n','b','r','q','k'] as const).map((type, index) => ({ name: type, type, pieceId: `piece:${type}`, square: `${String.fromCharCode(97 + index)}2`, chips: 0 }));
    const result = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces, masterCards: cards });
    const effects = result.operations.filter((operation) => operation.phase === 'master-card').map((operation) => ({
      sourceId: operation.sourceId, targetId: operation.targetId, kind: operation.kind,
      chips: operation.afterChips - operation.beforeChips, multiplier: operation.afterMultiplier - operation.beforeMultiplier,
    }));
    expect(effects).toEqual([
      { sourceId: 'instance:true-pawn', targetId: 'piece:p', kind: 'add-chips', chips: 50, multiplier: 0 },
      { sourceId: 'instance:false-pawn', targetId: 'piece:p', kind: 'add-multiplier', chips: 0, multiplier: 10 },
      { sourceId: 'instance:knight-drill', targetId: 'piece:n', kind: 'add-chips', chips: 30, multiplier: 0 },
      { sourceId: 'instance:false-knight', targetId: 'piece:n', kind: 'add-multiplier', chips: 0, multiplier: 6 },
      { sourceId: 'instance:true-bishop', targetId: 'piece:b', kind: 'add-chips', chips: 30, multiplier: 0 },
      { sourceId: 'instance:false-bishop', targetId: 'piece:b', kind: 'add-multiplier', chips: 0, multiplier: 6 },
      { sourceId: 'instance:rook-tempering', targetId: 'piece:r', kind: 'add-chips', chips: 20, multiplier: 0 },
      { sourceId: 'instance:false-rook', targetId: 'piece:r', kind: 'add-multiplier', chips: 0, multiplier: 4 },
      { sourceId: 'instance:true-queen', targetId: 'piece:q', kind: 'add-chips', chips: 15, multiplier: 0 },
      { sourceId: 'instance:false-queen', targetId: 'piece:q', kind: 'add-multiplier', chips: 0, multiplier: 3 },
    ]);
  });

  it('copies pure scoring at each copier slot, keeps stable trace IDs, and stops cycles or disabled targets', () => {
    const piece = [{ name: 'Rook', type: 'r' as const, pieceId: 'rook:source', square: 'a2', chips: 0 }];
    const sourceCard = (id: string, cardId: string, disabled = false) => ({ id, cardId: cardId as never, ...(disabled ? { disabled: true } : {}) });
    const pragRight = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: [sourceCard('copy:prag', 'praggnanandhaa-r'), sourceCard('target:rook', 'rook-tempering')] });
    expect(pragRight.operations.filter((operation) => operation.phase === 'master-card')).toMatchObject([
      { sourceId: 'copy:prag->target:rook', targetId: 'rook:source', afterChips: 25 },
      { sourceId: 'target:rook', targetId: 'rook:source', afterChips: 45 },
    ]);
    const juditLeft = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: [sourceCard('target:rook', 'rook-tempering'), sourceCard('copy:judit', 'judit-polgar')] });
    expect(juditLeft.operations.filter((operation) => operation.phase === 'master-card').map((operation) => operation.sourceId)).toEqual(['target:rook','copy:judit->target:rook']);
    const cycle = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: [sourceCard('copy:prag', 'praggnanandhaa-r'), sourceCard('copy:judit', 'judit-polgar')] });
    expect(cycle.operations.filter((operation) => operation.phase === 'master-card')).toEqual([]);
    const blockedTarget = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: [sourceCard('copy:prag', 'praggnanandhaa-r'), sourceCard('target:rook', 'rook-tempering', true)] });
    expect(blockedTarget.operations.filter((operation) => operation.phase === 'master-card')).toEqual([]);
    const blockedPrototype = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: [sourceCard('copy:prag', 'praggnanandhaa-r'), sourceCard('legacy:file', 'file-scholar')] });
    expect(blockedPrototype.operations.filter((operation) => operation.phase === 'master-card')).toEqual([]);
  });

  it('keeps Red Head and Glass ordering for True/False matching-piece effects', () => {
    const cards = [{ id: 'true:p', cardId: 'true-pawn' as never }, { id: 'false:p', cardId: 'false-pawn' as never }];
    const red = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Pawn', type: 'p', pieceId: 'pawn:red', square: 'a2', chips: 1, headId: 'red' }], masterCards: cards });
    expect(red.operations.filter((operation) => operation.phase === 'master-card').map((operation) => [operation.sourceId, operation.targetId])).toEqual([
      ['true:p','pawn:red'], ['false:p','pawn:red'], ['true:p:red-retrigger:pawn:red','pawn:red'], ['false:p:red-retrigger:pawn:red','pawn:red'],
    ]);
    const glass = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Rook', type: 'r', pieceId: 'rook:glass', square: 'a2', chips: 5, editionId: 'glass', headId: 'red' }],
      masterCards: [{ id: 'true:r', cardId: 'rook-tempering' }], glassActivations: [{ pieceId: 'rook:glass', activationIndex: 1, shattered: true }] });
    expect(glass.operations.filter((operation) => operation.phase === 'master-card')).toHaveLength(1);
    expect(glass.operations.find((operation) => operation.phase === 'master-card')).toMatchObject({ sourceId: 'true:r', targetId: 'rook:glass' });
  });

  it('applies reviewed whole-check Common Master Cards once after all piece activations', () => {
    const piece = [
      { name: 'Rook', type: 'r' as const, pieceId: 'rook:a1', square: 'a1', chips: 5, headId: 'red' as const },
      { name: 'Bishop', type: 'b' as const, pieceId: 'bishop:b1', square: 'b1', chips: 3 },
    ];
    const cardIds = ['tempo', 'sharp-eye'] as const;
    const result = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece,
      masterCards: cardIds.map((cardId) => ({ id: `owned:${cardId}`, cardId })) });
    expect(result.operations.map((op) => op.phase)).toEqual(['category', 'category', 'piece', 'piece', 'piece', 'whole-check', 'whole-check', 'final']);
    expect(result.operations.filter((op) => op.phase === 'whole-check').map((op) => [op.sourceId, op.targetId, op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['owned:tempo', 'check:Direct Check', 'add-multiplier', 0, 3],
      ['owned:sharp-eye', 'check:Direct Check', 'add-chips', 30, 0],
    ]);
  });

  it('scores the Rare board trials from the actual legal post-move board once per check', () => {
    const cards = [
      { id: 'owned:botvinnik', cardId: 'mikhail-botvinnik' as const },
      { id: 'owned:kramnik', cardId: 'vladimir-kramnik' as const },
      { id: 'owned:fischer', cardId: 'bobby-fischer' as const },
    ];
    const check = scorePlayerCheck('4k3/8/3P4/8/8/1B6/R7/4B2K w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, undefined, undefined, cards);
    expect(check?.category).toBe('Direct Check');
    expect(check?.operations.filter((operation) => operation.phase === 'whole-check').map((operation) => [operation.sourceId, operation.kind, operation.afterChips - operation.beforeChips, operation.afterMultiplier - operation.beforeMultiplier])).toEqual([
      ['owned:botvinnik', 'add-chips', 10, 0],
      ['owned:botvinnik', 'add-multiplier', 0, 1],
      ['owned:kramnik', 'multiply-multiplier', 0, 2],
      ['owned:fischer', 'multiply-multiplier', 0, 2],
    ]);
    const queenStillLive = scorePlayerCheck('q3k3/8/3P4/8/8/1B6/R7/4B2K w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, undefined, undefined, cards);
    expect(queenStillLive?.operations.some((operation) => operation.sourceId === 'owned:kramnik')).toBeFalsy();
    const pawnCap = scorePlayerCheck('4k3/8/3PP3/3PP2N/8/8/8/K7 w - - 0 1', { from: 'h5', to: 'f6' }, {}, 0, 0, undefined, undefined, [cards[0]]);
    expect(pawnCap?.operations.filter((operation) => operation.sourceId === 'owned:botvinnik').map((operation) => [operation.kind, operation.afterChips - operation.beforeChips, operation.afterMultiplier - operation.beforeMultiplier])).toEqual([
      ['add-chips', 40, 0], ['add-multiplier', 0, 4],
    ]);
    const noBishopPair = scorePlayerCheck('4k3/8/3P4/8/8/1B6/R7/7K w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, undefined, undefined, [cards[2]]);
    expect(noBishopPair?.operations.some((operation) => operation.sourceId === 'owned:fischer')).toBeFalsy();
    const copiedKramnik = scorePlayerCheck('4k3/8/3P4/8/8/1B6/R7/4B2K w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, undefined, undefined,
      [{ id: 'copy:kramnik', cardId: 'praggnanandhaa-r' }, cards[1]]);
    expect(copiedKramnik?.operations.filter((operation) => operation.sourceId === 'copy:kramnik->owned:kramnik')).toMatchObject([
      { phase: 'whole-check', kind: 'multiply-multiplier', note: expect.stringContaining('Copied by copy:kramnik') },
    ]);
  });

  it('applies Petrosian and Spassky to participating major-piece activations, including Red Head and moved-piece participation', () => {
    const baseArmy = createInitialArmy();
    const rook = Object.values(baseArmy.pieces).find((piece) => piece.type === 'r')!;
    const bishop = Object.values(baseArmy.pieces).find((piece) => piece.type === 'b')!;
    const redArmy = { ...baseArmy, pieces: { ...baseArmy.pieces, [rook.id]: { ...rook, headId: 'red' as const } } };
    const boardIds = { c6: rook.id, a4: bishop.id };
    const score = scorePlayerCheck('4k3/8/2R5/8/B7/8/8/7K w - - 0 1', { from: 'c6', to: 'c7' }, {}, 0, 0, redArmy, boardIds,
      [{ id: 'petrosian', cardId: 'tigran-petrosian' }, { id: 'spassky', cardId: 'boris-spassky' }]);
    expect(score?.category).toBe('Discovered Check');
    const petrosian = score?.operations.filter((operation) => operation.sourceId.startsWith('petrosian')) ?? [];
    const spassky = score?.operations.filter((operation) => operation.sourceId.startsWith('spassky')) ?? [];
    expect(petrosian.map((operation) => [operation.kind, operation.afterMultiplier - operation.beforeMultiplier, operation.note.includes('Red Head retrigger')])).toEqual([
      ['add-multiplier', 5, false], ['add-multiplier', 5, true],
    ]);
    expect(spassky.map((operation) => [operation.kind, operation.afterChips - operation.beforeChips, operation.note.includes('Red Head retrigger')])).toEqual([
      ['add-chips', 25, false], ['add-chips', 25, true],
    ]);
    const queenCheck = scorePlayerCheck('4k3/8/8/8/8/8/8/K2Q4 w - - 0 1', { from: 'd1', to: 'e2' }, {}, 0, 0, undefined, undefined,
      [{ id: 'petrosian:q', cardId: 'tigran-petrosian' }, { id: 'spassky:q', cardId: 'boris-spassky' }]);
    expect(queenCheck?.operations.filter((operation) => operation.sourceId === 'petrosian:q').map((operation) => operation.afterMultiplier - operation.beforeMultiplier)).toEqual([5]);
    expect(queenCheck?.operations.filter((operation) => operation.sourceId === 'spassky:q').map((operation) => operation.afterChips - operation.beforeChips)).toEqual([25]);

    const kingId = Object.values(baseArmy.pieces).find((piece) => piece.type === 'k')!.id;
    const rookId = Object.values(baseArmy.pieces).find((piece) => piece.type === 'r')!.id;
    const kingDiscovered = scorePlayerCheck('7k/8/8/8/7K/8/8/7R w - - 0 1', { from: 'h4', to: 'g4' }, {}, 0, 0, baseArmy,
      { h1: rookId, h4: kingId, h8: 'black:test:king' }, [{ id: 'petrosian:king', cardId: 'tigran-petrosian' }, { id: 'spassky:king', cardId: 'boris-spassky' }]);
    expect(kingDiscovered?.category).toBe('Discovered Check');
    expect(kingDiscovered?.operations.filter((operation) => operation.sourceId === 'petrosian:king').map((operation) => [operation.targetId, operation.afterMultiplier - operation.beforeMultiplier]).sort()).toEqual([[kingId, 5], [rookId, 5]].sort());
    expect(kingDiscovered?.operations.filter((operation) => operation.sourceId === 'spassky:king').map((operation) => [operation.targetId, operation.afterChips - operation.beforeChips]).sort()).toEqual([[kingId, 25], [rookId, 25]].sort());

    const castleFen = '5k2/8/8/8/8/8/8/4K2R w K - 0 1';
    const castle = scorePlayerCheck(castleFen, { from: 'e1', to: 'g1' }, {}, 0, 0, baseArmy,
      { e1: kingId, h1: rookId, f8: 'black:test:king' }, [{ id: 'petrosian:castle', cardId: 'tigran-petrosian' }, { id: 'spassky:castle', cardId: 'boris-spassky' }]);
    expect(castle?.category).toBe('Castling Check');
    expect(castle?.operations.filter((operation) => operation.sourceId === 'petrosian:castle').map((operation) => [operation.targetId, operation.afterMultiplier - operation.beforeMultiplier]).sort()).toEqual([[kingId, 5], [rookId, 5]].sort());
    expect(castle?.operations.filter((operation) => operation.sourceId === 'spassky:castle').map((operation) => [operation.targetId, operation.afterChips - operation.beforeChips]).sort()).toEqual([[kingId, 25], [rookId, 25]].sort());
  });

  it('scores Ancient chips, Magnetic multiplier, Rainbow factor, and Double Stamp only on supported auras', () => {
    const base = createInitialArmy();
    const rook = Object.values(base.pieces).find((piece) => piece.type === 'r')!;
    const king = Object.values(base.pieces).find((piece) => piece.type === 'k')!;
    const boardIds = { a1: rook.id, h1: king.id, e8: 'black:test:king' };
    const cards = [{ id: 'double-stamp:owned', cardId: 'double-stamp' as never }];
    const ancientArmy = { ...base, pieces: { ...base.pieces, [rook.id]: { ...rook, editionId: 'ancient' as const } } };
    const ancient = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, ancientArmy, boardIds)!;
    expect(ancient.operations.find((operation) => operation.sourceId === `edition:${rook.id}`)).toMatchObject({ kind: 'multiply-chips' });
    const ancientEdition = ancient.operations.find((operation) => operation.sourceId === `edition:${rook.id}`)!;
    expect(ancientEdition.afterChips / ancientEdition.beforeChips).toBe(2);

    const magneticArmy = { ...base, pieces: { ...base.pieces, [rook.id]: { ...rook, editionId: 'magnetic' as const } } };
    const magnetic = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, magneticArmy, boardIds)!;
    expect(magnetic.operations.find((operation) => operation.sourceId === `edition:${rook.id}`)).toMatchObject({ kind: 'add-multiplier', afterMultiplier: expect.any(Number) });
    const magneticOp = magnetic.operations.find((operation) => operation.sourceId === `edition:${rook.id}`)!;
    expect(magneticOp.afterMultiplier - magneticOp.beforeMultiplier).toBe(3);

    const rainbowArmy = { ...base, pieces: { ...base.pieces, [rook.id]: { ...rook, auraId: 'rainbow' as const } } };
    const rainbow = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, rainbowArmy, boardIds)!;
    const rainbowOp = rainbow.operations.find((operation) => operation.sourceId === `aura:${rook.id}`)!;
    expect(rainbowOp).toMatchObject({ kind: 'multiply-multiplier' });
    expect(rainbowOp.afterMultiplier / rainbowOp.beforeMultiplier).toBe(1.5);

    const knight = Object.values(base.pieces).find((piece) => piece.type === 'n')!;
    const doubleArmy = { ...base, pieces: { ...base.pieces,
      [rook.id]: { ...rook, auraId: 'rainbow' as const }, [knight.id]: { ...knight, auraId: 'natural' as const } } };
    const double = scorePlayerCheck('8/8/8/4k3/8/4N3/8/4R2K w - - 0 1', { from: 'e3', to: 'c4' }, {}, 0, 0, doubleArmy,
      { e1: rook.id, e3: knight.id, h1: king.id, e5: 'black:test:king' }, cards)!;
    expect(double.tags).toContain('double');
    expect(double.operations.filter((operation) => operation.sourceId === 'double-stamp:owned').map((operation) => [operation.targetId, operation.afterChips - operation.beforeChips, operation.afterMultiplier - operation.beforeMultiplier])).toEqual([[knight.id, 25, 0]]);
  });

  it('applies Metal once per live White Metal piece after participant and Red Head scoring, before whole-check cards', () => {
    const base = createInitialArmy();
    const king = Object.values(base.pieces).find((piece) => piece.type === 'k')!;
    const rook = Object.values(base.pieces).find((piece) => piece.type === 'r')!;
    const bishop = Object.values(base.pieces).find((piece) => piece.type === 'b')!;
    const army = { ...base, pieces: { ...base.pieces,
      [rook.id]: { ...rook, editionId: 'metal' as never, headId: 'red' as const },
      [bishop.id]: { ...bishop, editionId: 'metal' as never },
    } };
    const score = scorePlayerCheck('4k3/8/4R3/8/8/8/1B6/K7 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, army,
      { a1: king.id, e7: rook.id, b2: bishop.id, e8: 'black:test:king' }, [{ id: 'tempo:metal-order', cardId: 'tempo' }]);
    expect(score?.category).toBe('Direct Check');
    const inHand = score?.operations.filter((operation) => operation.phase === 'in-hand' && operation.sourceLabel === 'Metal edition') ?? [];
    expect(inHand).toHaveLength(2);
    expect(inHand.map((operation) => operation.targetId).sort()).toEqual([bishop.id, rook.id].sort());
    expect(inHand.every((operation) => operation.kind === 'multiply-multiplier' && operation.afterMultiplier / operation.beforeMultiplier === 2)).toBe(true);
    const lastPiece = Math.max(...(score?.operations.filter((operation) => operation.phase === 'piece').map((operation) => operation.sequence) ?? []));
    const firstInHand = Math.min(...inHand.map((operation) => operation.sequence));
    const wholeCheck = score?.operations.find((operation) => operation.sourceId === 'tempo:metal-order')!;
    expect(lastPiece).toBeLessThan(firstInHand);
    expect(firstInHand).toBeLessThan(wholeCheck.sequence);
  });

  it('uses primary level for Deep Preparation and actual attackers for Flank Attack', () => {
    const deepPreparation = [{ id: 'caruana', cardId: 'fabiano-caruana' as const }];
    const capped = scorePlayerCheck('4k3/8/8/8/8/8/R7/7K w - - 0 1', { from: 'a2', to: 'e2' }, { 'Direct Check': 20, 'Capture Bonus': 7 }, 0, 0, undefined, undefined, deepPreparation);
    expect(capped?.category).toBe('Direct Check');
    expect(capped?.operations.filter((operation) => operation.sourceId === 'caruana').map((operation) => [operation.kind, operation.afterChips - operation.beforeChips, operation.beforeMultiplier, operation.afterMultiplier])).toEqual([
      ['add-chips', 25, 20, 20], ['multiply-multiplier', 0, 20, 60],
    ]);
    const flank = [{ id: 'firouzja', cardId: 'alireza-firouzja' as const }];
    const flankCheck = scorePlayerCheck('4k3/8/6R1/8/8/8/8/7K w - - 0 1', { from: 'g6', to: 'g8' }, {}, 0, 0, undefined, undefined, flank);
    expect(flankCheck?.operations.find((operation) => operation.sourceId === 'firouzja')).toMatchObject({ kind: 'multiply-multiplier', note: expect.stringContaining('actual checking piece') });
    const discovered = scorePlayerCheck('4k3/8/8/4N3/8/8/8/K3R3 w - - 0 1', { from: 'e5', to: 'g6' }, {}, 0, 0, undefined, undefined, flank);
    expect(discovered?.category).toBe('Discovered Check');
    expect(discovered?.operations.some((operation) => operation.sourceId === 'firouzja')).toBeFalsy();
  });

  it('keeps Lasker rolls seeded, per activation, replay-stable and safe through Red Head, Glass, and copy passes', () => {
    const base = { category: category('Direct Check'), tags: ['direct'] as const, level: 1,
      pieces: [{ name: 'Rook', type: 'r' as const, pieceId: 'rook:glass-red', square: 'e2' as const, chips: 5, editionId: 'glass' as const, headId: 'red' as const }],
      laskerActivationContext: { seed: 'lasker-seed', transactionKey: 'encounter:2:move:17:fen-and-move' } };
    const cards = [{ id: 'copy:lasker', cardId: 'praggnanandhaa-r' as const }, { id: 'lasker:owned', cardId: 'emanuel-lasker' as const }];
    const first = calculateCheckScore({ ...base, masterCards: cards });
    const replay = calculateCheckScore({ ...base, masterCards: cards });
    const withGlassTransactions = calculateCheckScore({ ...base, masterCards: cards, glassActivations: [
      { pieceId: 'rook:glass-red', activationIndex: 1, shattered: false },
      { pieceId: 'rook:glass-red', activationIndex: 2, shattered: false },
    ] });
    const rollOps = (result: typeof first) => result.operations.filter((operation) => operation.sourceLabel === 'Emanuel Lasker');
    expect(rollOps(first)).toHaveLength(4);
    expect(rollOps(first).map((operation) => operation.afterMultiplier - operation.beforeMultiplier)).toEqual(
      rollOps(replay).map((operation) => operation.afterMultiplier - operation.beforeMultiplier));
    expect(rollOps(first).map((operation) => operation.afterMultiplier - operation.beforeMultiplier)).toEqual(
      rollOps(withGlassTransactions).map((operation) => operation.afterMultiplier - operation.beforeMultiplier));
    expect(rollOps(first).filter((operation) => operation.sourceId.startsWith('copy:lasker->'))).toHaveLength(2);
    expect(rollOps(first).map((operation) => operation.afterMultiplier - operation.beforeMultiplier).every((amount) => amount >= 0 && amount <= 24)).toBe(true);
    expect(new Set(rollOps(first).map((operation) => operation.sourceId)).size).toBe(4);
    expect(rollOps(first).some((operation) => operation.sourceId.includes(':red-retrigger:'))).toBe(true);
    const unseeded = calculateCheckScore({ category: base.category, tags: base.tags, level: 1, pieces: base.pieces, masterCards: [{ id: 'lasker:owned', cardId: 'emanuel-lasker' }] });
    expect(rollOps(unseeded)).toHaveLength(0);
    const disabled = calculateCheckScore({ ...base, masterCards: [{ id: 'lasker:disabled', cardId: 'emanuel-lasker', disabled: true }] });
    expect(rollOps(disabled)).toHaveLength(0);
    const run = { ...createAnteRun('lasker-run', 'prep'), masterCards: [{ id: 'lasker:run', cardId: 'emanuel-lasker' as const }] };
    const firstRunScore = scorePlayerCheckForRun(run, '4k3/8/8/8/8/8/R7/7K w - - 0 1', { from: 'a2', to: 'e2' });
    const replayRunScore = scorePlayerCheckForRun(run, '4k3/8/8/8/8/8/R7/7K w - - 0 1', { from: 'a2', to: 'e2' });
    expect(firstRunScore?.operations.filter((operation) => operation.sourceLabel === 'Emanuel Lasker')).toEqual(replayRunScore?.operations.filter((operation) => operation.sourceLabel === 'Emanuel Lasker'));
    expect(run.randomCounters).toEqual({});
  });

  it('matches whole-check cards only to the primary category and capture state', () => {
    const ids = ['direct-pressure', 'hidden-blade', 'twin-strike', 'captured-spoils', 'quiet-check'] as const;
    const cards = ids.map((cardId) => ({ id: `owned:${cardId}`, cardId }));
    const direct = calculateCheckScore({ category: category('Direct Check'), tags: ['direct', 'discovered', 'double'], level: 1, pieces: [], masterCards: cards });
    expect(direct.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['owned:direct-pressure', 'owned:quiet-check', 'owned:quiet-check']);
    expect(direct.operations.find((op) => op.sourceId === 'owned:direct-pressure')).toMatchObject({ afterMultiplier: 4 });
    const discovered = calculateCheckScore({ category: category('Discovered Check'), tags: ['discovered', 'direct'], level: 1, pieces: [], masterCards: cards });
    expect(discovered.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['owned:hidden-blade', 'owned:quiet-check', 'owned:quiet-check']);
    const double = calculateCheckScore({ category: category('Double Check'), tags: ['double', 'direct', 'discovered'], level: 1, pieces: [], masterCards: cards });
    expect(double.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['owned:twin-strike', 'owned:quiet-check', 'owned:quiet-check']);
    expect(double.operations.find((op) => op.sourceId === 'owned:twin-strike')).toMatchObject({ afterMultiplier: 9 });
    const capture = calculateCheckScore({ category: category('Direct Check'), tags: ['direct', 'capture'], level: 1, pieces: [], masterCards: cards });
    expect(capture.captureBonus).toEqual({ chips: 15, multiplier: 1, level: 1 });
    expect(capture.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['owned:direct-pressure', 'owned:captured-spoils']);
    expect(capture.operations.find((op) => op.sourceId === 'owned:captured-spoils')).toMatchObject({ afterChips: 40 });
    const quiet = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [], masterCards: cards });
    expect(quiet.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['owned:direct-pressure', 'owned:quiet-check', 'owned:quiet-check']);
    expect(quiet.operations.filter((op) => op.sourceId === 'owned:quiet-check').map((op) => [op.kind, op.afterChips, op.afterMultiplier])).toEqual([
      ['add-chips', 25, 4], ['add-multiplier', 25, 6],
    ]);
  });

  it('scores the reviewed Uncommon category factors only on their exact legal primary check categories', () => {
    const factor = (result: ReturnType<typeof scorePlayerCheck>, id: string) => result?.operations.find((operation) => operation.sourceId === id && operation.kind === 'multiply-multiplier');
    const battery = { id: 'battery:owned', cardId: 'battery-alignment' as never };
    const discovered = scorePlayerCheck('4k3/8/8/8/8/8/4N3/4R2K w - - 0 1', { from: 'e2', to: 'd4' }, {}, 0, 0, undefined, undefined, [battery])!;
    expect(discovered.category).toBe('Discovered Check');
    expect(factor(discovered, 'battery:owned')).toMatchObject({ beforeMultiplier: 3, afterMultiplier: 4.5 });
    const double = scorePlayerCheck('4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', { from: 'e2', to: 'h5' }, {}, 0, 0, undefined, undefined, [battery])!;
    expect(double.category).toBe('Double Check');
    expect(factor(double, 'battery:owned')).toMatchObject({ beforeMultiplier: 4, afterMultiplier: 6 });
    const discoveredTagButDirect = scorePlayerCheck('4k3/8/8/8/8/8/4r3/4R2K w - - 0 1', { from: 'e1', to: 'e2' }, {}, 0, 0, undefined, undefined,
      [{ id: 'crossfire:owned', cardId: 'crossfire' as never }])!;
    expect(discoveredTagButDirect.category).toBe('Direct Check');
    expect(factor(discoveredTagButDirect, 'crossfire:owned')).toBeUndefined();

    const cross = scorePlayerCheck('4r3/8/8/8/Q6k/8/8/4K3 w - - 0 1', { from: 'a4', to: 'e4' }, {}, 0, 0, undefined, undefined,
      [{ id: 'crossfire:legal', cardId: 'crossfire' as never }])!;
    expect(cross.category).toBe('Cross Check');
    expect(factor(cross, 'crossfire:legal')).toMatchObject({ beforeMultiplier: 8, afterMultiplier: 14 });

    const enPassant = scorePlayerCheck('4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', { from: 'e5', to: 'f6' }, {}, 0, 0, undefined, undefined,
      [{ id: 'ep:legal', cardId: 'en-passant-specialist' as never }])!;
    expect(enPassant.category).toBe('En Passant Check');
    expect(factor(enPassant, 'ep:legal')).toMatchObject({ beforeMultiplier: 13, afterMultiplier: 26 });
  });

  it('scores Twin Notation for singly/doubly disambiguated checks but excludes the secret bishop-capture mate category', () => {
    const notation = { id: 'notation:owned', cardId: 'twin-notation' as never };
    const single = scorePlayerCheck('4k3/8/8/3N3N/8/8/8/K7 w - - 0 1', { from: 'd5', to: 'f6' }, {}, 0, 0, undefined, undefined, [notation])!;
    expect(single.category).toBe('Singly Disambiguated Check');
    expect(single.operations.find((operation) => operation.sourceId === 'notation:owned' && operation.kind === 'multiply-multiplier')).toMatchObject({ beforeMultiplier: 14, afterMultiplier: 21 });
    const double = scorePlayerCheck('4k3/3N4/8/3N3N/8/8/8/K7 w - - 0 1', { from: 'd5', to: 'f6' }, {}, 0, 0, undefined, undefined, [notation])!;
    expect(double.category).toBe('Doubly Disambiguated Check');
    expect(double.operations.find((operation) => operation.sourceId === 'notation:owned' && operation.kind === 'multiply-multiplier')).toMatchObject({ beforeMultiplier: 16, afterMultiplier: 24 });
    const secret = scorePlayerCheck('7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1', { from: 'a1', to: 'd4' }, {}, 0, 0, undefined, undefined, [notation])!;
    expect(secret.category).toBe('Doubly Disambiguated Bishop Capture Mate');
    expect(secret.operations.some((operation) => operation.sourceId === 'notation:owned' && operation.kind === 'multiply-multiplier')).toBe(false);
  });

  it('uses pre-commit One-Check allowance, pre-move cash and all occupied slots for Uncommon scoring', () => {
    const overtime = { id: 'overtime:owned', cardId: 'overtime' as never };
    const oneCheck = { ...createAnteRun('overtime-one-check'), phase: 'playing' as const, encounterIndex: 2, checksLeft: 1,
      boss: initialBossState('the-one-check'), masterCards: [overtime], boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' } };
    const committed = commitSoloPlayerMove(oneCheck, createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1'), 'a1', 'e1', undefined, 'overtime:legal-last-check')!;
    expect(committed.score?.operations.find((operation) => operation.sourceId === 'overtime:owned' && operation.kind === 'multiply-multiplier')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 2 });
    expect(committed.run.checksLeft).toBe(0);
    const moreChecks = scorePlayerCheckForRun({ ...createAnteRun('overtime-not-last'), checksLeft: 2, masterCards: [overtime] }, '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' })!;
    expect(moreChecks.operations.some((operation) => operation.sourceId === 'overtime:owned')).toBe(false);

    const ledgerCard = { id: 'ledger:owned', cardId: 'golden-ledger' as never };
    const ledgerScore = (cash: number) => scorePlayerCheckForRun({ ...createAnteRun(`ledger:${cash}`), cash, masterCards: [ledgerCard] },
      '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' })!;
    expect(ledgerScore(24.99).operations.find((operation) => operation.sourceId === 'ledger:owned')).toMatchObject({ kind: 'add-chips', afterChips: 58 });
    expect(ledgerScore(25).operations.find((operation) => operation.sourceId === 'ledger:owned')).toMatchObject({ kind: 'add-chips', afterChips: 60 });
    expect(ledgerScore(40).operations.find((operation) => operation.sourceId === 'ledger:owned')).toMatchObject({ kind: 'add-chips', afterChips: 60 });
    expect(ledgerScore(40).operations.some((operation) => operation.sourceId === 'ledger:owned' && operation.kind === 'add-multiplier')).toBe(false);

    const throne = { id: 'throne:owned', cardId: 'empty-throne' as never };
    const throneScore = (cards: AnteRun['masterCards']) => scorePlayerCheckForRun({ ...createAnteRun(`throne:${cards.length}`), masterCards: cards },
      '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' })!;
    const singleSlot = throneScore([throne]);
    expect(singleSlot.operations.find((operation) => operation.sourceId === 'throne:owned' && operation.kind === 'multiply-multiplier')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 2.4 });
    const disabledSlot = scorePlayerCheckForRun({ ...createAnteRun('throne:disabled'), encounterIndex: 2,
      boss: { ...initialBossState('the-cheater'), disabledMasterCardId: 'disabled:slot' },
      masterCards: [throne, { id: 'disabled:slot', cardId: 'true-queen' }] },
      '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' })!;
    expect(disabledSlot.operations.some((operation) => operation.sourceId === 'throne:owned')).toBe(false);
    const twoSlots = throneScore([throne, { id: 'second:slot', cardId: 'true-queen' }]);
    expect(twoSlots.operations.some((operation) => operation.sourceId === 'throne:owned')).toBe(false);
  });

  it('applies copied Uncommon terminal factors in held-slot order without mutating their source', () => {
    const cards = [
      { id: 'copy:battery', cardId: 'praggnanandhaa-r' as const },
      { id: 'battery:source', cardId: 'battery-alignment' as never },
    ];
    const result = calculateCheckScore({ category: category('Double Check'), tags: ['direct', 'discovered', 'double'], level: 1, pieces: [], masterCards: cards });
    const factors = result.operations.filter((operation) => operation.kind === 'multiply-multiplier' && operation.phase === 'whole-check');
    expect(factors.map((operation) => [operation.sourceId, operation.beforeMultiplier, operation.afterMultiplier])).toEqual([
      ['copy:battery->battery:source', 4, 6],
      ['battery:source', 6, 9],
    ]);
    expect(cards).toEqual([
      { id: 'copy:battery', cardId: 'praggnanandhaa-r' },
      { id: 'battery:source', cardId: 'battery-alignment' },
    ]);
  });

  it('scores seven reviewed Uncommon board, cash and Boss trials from actual legal transactions', () => {
    const card = (id: string) => ({ id: `owned:${id}`, cardId: id as never });
    const score = (id: string, fen: string, from: string, to: string, overrides: Partial<AnteRun> = {}) => scorePlayerCheckForRun({
      ...createAnteRun(`trial:${id}:${from}:${to}`), masterCards: [card(id)], ...overrides,
    }, fen, { from: from as never, to: to as never });
    const factorFor = (result: ReturnType<typeof scorePlayerCheckForRun>, id: string) => result?.operations.find((op) => op.sourceId === `owned:${id}` && op.kind === 'multiply-multiplier');

    const hoarder = (count: number) => score('consumable-hoarder', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1', {
      consumables: Array.from({ length: count }, () => 'Chaturanga: The Princess'),
    });
    expect(factorFor(hoarder(0), 'consumable-hoarder')).toBeUndefined();
    expect(factorFor(hoarder(1), 'consumable-hoarder')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.4 });
    expect(factorFor(hoarder(2), 'consumable-hoarder')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.8 });

    const lowCash = score('high-roller', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1', { cash: 4 });
    expect(factorFor(lowCash, 'high-roller')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    expect(factorFor(score('high-roller', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1', { cash: 4.01 }), 'high-roller')).toBeUndefined();

    const boss = score('boss-slayer', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1', { encounterIndex: 2 });
    const ordinary = score('boss-slayer', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1', { encounterIndex: 1 });
    expect(factorFor(boss, 'boss-slayer')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    expect(factorFor(ordinary, 'boss-slayer')).toBeUndefined();

    const openFile = score('open-file-highway', '4k3/8/8/8/R7/8/8/7K w - - 0 1', 'a4', 'e4');
    expect(openFile?.category).toBe('Direct Check');
    expect(factorFor(openFile, 'open-file-highway')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    const queenFile = score('open-file-highway', '4k3/8/8/8/Q7/8/8/7K w - - 0 1', 'a4', 'e4');
    expect(factorFor(queenFile, 'open-file-highway')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    const pawnOnFile = score('open-file-highway', '4k3/8/8/8/R7/8/4P3/7K w - - 0 1', 'a4', 'e4');
    expect(pawnOnFile?.category).toBe('Direct Check');
    expect(factorFor(pawnOnFile, 'open-file-highway')).toBeUndefined();
    const blackPawnOnFile = score('open-file-highway', '4k3/8/8/8/R7/8/4p3/7K w - - 0 1', 'a4', 'e4');
    expect(blackPawnOnFile?.category).toBe('Direct Check');
    expect(factorFor(blackPawnOnFile, 'open-file-highway')).toBeUndefined();

    const mainDiagonal = score('long-diagonal', '7k/8/8/8/8/8/8/B3K3 w - - 0 1', 'a1', 'd4');
    expect(mainDiagonal?.category).toBe('Direct Check');
    expect(mainDiagonal?.operations.find((op) => op.sourceId === 'owned:long-diagonal' && op.kind === 'add-chips')).toMatchObject({ afterChips: 30 });
    expect(factorFor(mainDiagonal, 'long-diagonal')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    const queenDiagonal = score('long-diagonal', '7k/8/8/8/8/8/8/Q3K3 w - - 0 1', 'a1', 'd4');
    expect(factorFor(queenDiagonal, 'long-diagonal')).toMatchObject({ beforeMultiplier: 1, afterMultiplier: 1.5 });
    const otherDiagonal = score('long-diagonal', '1B6/8/8/8/5k2/8/8/7K w - - 0 1', 'b8', 'd6');
    expect(otherDiagonal?.category).toBe('Direct Check');
    expect(factorFor(otherDiagonal, 'long-diagonal')).toBeUndefined();

    const kingMarch = score('kings-march', '4k3/8/8/8/4K3/8/8/4R3 w - - 0 1', 'e4', 'f4');
    expect(kingMarch?.category).toBe('Discovered Check');
    expect(factorFor(kingMarch, 'kings-march')).toMatchObject({ beforeMultiplier: 3, afterMultiplier: 4.5 });
    const lowKing = score('kings-march', '4k3/8/8/8/8/4K3/8/4R3 w - - 0 1', 'e3', 'f3');
    expect(lowKing?.category).toBe('Discovered Check');
    expect(factorFor(lowKing, 'kings-march')).toBeUndefined();

    const pawnStorm = score('pawn-storm', '4k3/PPPP4/PPP5/8/8/8/8/R6K w - - 0 1', 'a1', 'e1');
    expect(pawnStorm?.operations.filter((op) => op.sourceId === 'owned:pawn-storm').map((op) => [op.kind, op.afterChips, op.afterMultiplier])).toEqual([
      ['add-chips', 96, 4], ['add-multiplier', 96, 12],
    ]);
    expect(pawnStorm?.operations.filter((op) => op.sourceId === 'owned:pawn-storm')).toHaveLength(2);
    const noPawnStorm = score('pawn-storm', '4k3/8/8/8/8/8/8/R6K w - - 0 1', 'a1', 'e1');
    expect(noPawnStorm?.operations.some((op) => op.sourceId === 'owned:pawn-storm')).toBe(false);
  });

  it('orders copied Uncommon multiplicative factors by held slot and keeps Pawn Storm before multipliers', () => {
    const copyOrder = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [], preMoveCash: 3, preMoveConsumableCount: 1,
      masterCards: [
        { id: 'owned:copy', cardId: 'praggnanandhaa-r' },
        { id: 'owned:hoarder', cardId: 'consumable-hoarder' as never },
        { id: 'owned:roller', cardId: 'high-roller' as never },
      ] });
    expect(copyOrder.operations.filter((op) => op.kind === 'multiply-multiplier' && op.phase === 'whole-check').map((op) => [op.sourceId, op.beforeMultiplier, op.afterMultiplier])).toEqual([
      ['owned:copy->owned:hoarder', 1, 1.4], ['owned:hoarder', 1.4, 1.96], ['owned:roller', 1.96, 2.94],
    ]);
  });

  it('uses exact live White piece identities for whole-check modifier synergy across capture, castle and promotion', () => {
    const makeRun = (seed: string, fen: string, modifiers: Record<string, { edition?: 'tempered' | 'glass' | 'plastic'; aura?: 'natural' | 'laminated'; head?: 'red' }>, cards: readonly { id: string; cardId: string }[]) => {
      const chess = new Chess(fen);
      const initial = createInitialArmy();
      const pieces: Army['pieces'] = {};
      const lineup: Army['lineup'] = {};
      const boardIds: Record<string, string> = {};
      for (let rank = 8; rank >= 1; rank--) for (let file = 0; file < 8; file++) {
        const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
        const piece = chess.get(square);
        if (!piece) continue;
        if (piece.color === 'b') { boardIds[square] = `black:test:${square}`; continue; }
        const id = `white:test:${square}`;
        const base = Object.values(initial.pieces).find((candidate) => candidate.type === piece.type)!;
        const modifier = modifiers[square] ?? {};
        pieces[id] = { ...base, id, type: piece.type, status: 'deployed', modifierIds: modifier.edition === 'tempered' ? ['tempered'] : [],
          ...(modifier.edition ? { editionId: modifier.edition } : {}), ...(modifier.aura ? { auraId: modifier.aura } : {}), ...(modifier.head ? { headId: modifier.head } : {}) };
        lineup[square] = id; boardIds[square] = id;
      }
      return { ...createAnteRun(seed, 'playing'), phase: 'playing' as const, turn: 'player' as const, encounterStartFen: fen,
        army: { ...initial, pieces, lineup, reserveIds: [], capturedIds: [], destroyedIds: [], soldIds: [] }, boardIds,
        masterCards: cards as AnteRun['masterCards'] };
    };
    const commit = (seed: string, fen: string, from: string, to: string, promotion: 'q' | undefined, modifiers: Record<string, { edition?: 'tempered' | 'glass' | 'plastic'; aura?: 'natural' | 'laminated'; head?: 'red' }>, cards: readonly { id: string; cardId: string }[]) => {
      const run = makeRun(seed, fen, modifiers, cards);
      return commitSoloPlayerMove(run, createGame(fen), from as Square, to as Square, promotion, `modifier-cohort:${seed}`)!;
    };

    const boardFen = '4k3/8/8/8/8/PPP5/PPPP3B/R6K w - - 0 1';
    const sevenLaminated = Object.fromEntries(['a2', 'b2', 'c2', 'd2', 'a3', 'b3', 'c3'].map((square) => [square, { aura: 'laminated' as const }]));
    const lacquer = commit('lacquer-cap', boardFen, 'a1', 'e1', undefined, sevenLaminated, [{ id: 'lacquer:owned', cardId: 'lacquer-master' }]);
    expect(lacquer.score?.operations.find((op) => op.sourceId === 'lacquer:owned' && op.kind === 'add-multiplier')).toMatchObject({ afterMultiplier: expect.any(Number) });
    expect(lacquer.score?.operations.find((op) => op.sourceId === 'lacquer:owned' && op.kind === 'add-multiplier')!.afterMultiplier - lacquer.score!.operations.find((op) => op.sourceId === 'lacquer:owned' && op.kind === 'add-multiplier')!.beforeMultiplier).toBe(12);

    const nineNatural = Object.fromEntries(['a2', 'b2', 'c2', 'd2', 'a3', 'b3', 'c3', 'a1', 'h2'].map((square) => [square, { aura: 'natural' as const }]));
    const verdant = commit('verdant-cap', boardFen, 'a1', 'e1', undefined, nineNatural, [{ id: 'verdant:owned', cardId: 'verdant-grove' }]);
    expect(verdant.score?.operations.find((op) => op.sourceId === 'verdant:owned' && op.kind === 'add-chips')).toMatchObject({ afterChips: expect.any(Number) });
    expect(verdant.score?.operations.find((op) => op.sourceId === 'verdant:owned' && op.kind === 'add-chips')!.afterChips - verdant.score!.operations.find((op) => op.sourceId === 'verdant:owned' && op.kind === 'add-chips')!.beforeChips).toBe(80);

    const fiveModified = { a2: { edition: 'tempered' as const, aura: 'laminated' as const, head: 'red' as const }, b2: { edition: 'glass' as const }, c2: { aura: 'natural' as const }, d2: { head: 'red' as const }, a3: { edition: 'plastic' as const } };
    const collector = commit('collector-five', boardFen, 'a1', 'e1', undefined, fiveModified, [{ id: 'collector:owned', cardId: 'mod-collector' }]);
    expect(collector.score?.operations.find((op) => op.sourceId === 'collector:owned' && op.kind === 'multiply-multiplier')).toMatchObject({ beforeMultiplier: expect.any(Number), afterMultiplier: expect.any(Number) });
    const fourModified = { ...fiveModified }; delete fourModified.a3;
    const belowThreshold = commit('collector-four', boardFen, 'a1', 'e1', undefined, fourModified, [{ id: 'collector:owned', cardId: 'mod-collector' }]);
    expect(belowThreshold.score?.operations.some((op) => op.sourceId === 'collector:owned')).toBe(false);
    const incomplete = makeRun('collector-incomplete', boardFen, fiveModified, [{ id: 'collector:owned', cardId: 'mod-collector' }]);
    delete incomplete.boardIds.c3;
    const incompleteScore = commitSoloPlayerMove(incomplete, createGame(boardFen), 'a1', 'e1', undefined, 'modifier-incomplete-map')!;
    expect(incompleteScore.score?.operations.some((op) => op.sourceId === 'collector:owned')).toBe(false);

    const promotionFen = 'k7/6P1/8/8/8/8/8/4K3 w - - 0 1';
    const promotion = commit('modifier-promotion', promotionFen, 'g7', 'g8', 'q', { g7: { aura: 'natural' } }, [{ id: 'verdant:promoted', cardId: 'verdant-grove' }]);
    expect(promotion.run.boardIds.g8).toBe('white:test:g7');
    expect(promotion.score?.operations.find((op) => op.sourceId === 'verdant:promoted' && op.kind === 'add-chips')).toBeDefined();

    const castleFen = '5k2/8/8/8/8/8/8/4K2R w K - 0 1';
    const castle = commit('modifier-castle', castleFen, 'e1', 'g1', undefined, { h1: { aura: 'laminated' } }, [{ id: 'lacquer:castle', cardId: 'lacquer-master' }]);
    expect(castle.run.boardIds.f1).toBe('white:test:h1');
    expect(castle.score?.operations.find((op) => op.sourceId === 'lacquer:castle' && op.kind === 'add-multiplier')).toBeDefined();

    const captureFen = '4k3/8/8/8/R3p3/8/8/7K w - - 0 1';
    const capture = commit('modifier-capture', captureFen, 'a4', 'e4', undefined, { a4: { aura: 'laminated' } }, [{ id: 'lacquer:capture', cardId: 'lacquer-master' }]);
    expect(capture.run.boardIds.e4).toBe('white:test:a4');
    expect(capture.score?.operations.find((op) => op.sourceId === 'lacquer:capture' && op.kind === 'add-multiplier')).toBeDefined();
  });

  it('orders per-activation Uncommon modifier synergies after Edition/Aura and honors actual Red Head retriggers', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const makeRun = (seed: string, modifier: { edition?: 'tempered' | 'glass' | 'plastic'; aura?: 'natural' | 'laminated'; head?: 'red'; legacyTempered?: boolean } = { edition: 'glass', aura: 'natural', head: 'red' }, cards = [
      { id: 'copy:glass', cardId: 'praggnanandhaa-r' as const },
      { id: 'glass:source', cardId: 'glass-resonance' as never },
      { id: 'echo:source', cardId: 'crimson-echo' as never },
      { id: 'layered:source', cardId: 'layered-craft' as never },
      { id: 'insurance:source', cardId: 'shatter-insurance' as never },
    ]) => {
      const base = createAnteRun(seed, 'playing');
      const id = 'white:r:a1';
      const { legacyTempered = false, ...slots } = modifier;
      const checker = { ...base.army.pieces[id], ...(slots.edition ? { editionId: slots.edition } : {}), ...(slots.aura ? { auraId: slots.aura } : {}), ...(slots.head ? { headId: slots.head } : {}),
        modifierIds: legacyTempered ? ['tempered'] : modifier.edition ? [modifier.edition] : [] };
      const kingId = 'white:k:h1';
      const king = { ...base.army.pieces['white:k:e1'], id: kingId };
      return { ...base, phase: 'playing' as const, turn: 'player' as const, masterCards: cards,
        army: { ...base.army, pieces: { [id]: checker, [kingId]: king }, lineup: { a1: id, h1: kingId }, reserveIds: [], capturedIds: [], destroyedIds: [], soldIds: [] },
        boardIds: { a1: id, h1: kingId, e8: 'black:test:e8' }, randomCounters: { glass: 0 } };
    };
    const seedFor = (predicate: (first: number, second: number) => boolean) => {
      for (let i = 0; i < 10000; i++) { const seed = `modifier-glass:${i}`; if (predicate(seededValue(seed, 'glass', 0), seededValue(seed, 'glass', 1))) return seed; }
      throw new Error('Could not find a deterministic Glass fixture seed.');
    };
    const survivingSeed = seedFor((first, second) => first >= 0.2 && second >= 0.2);
    const survives = commitSoloPlayerMove(makeRun(survivingSeed), createGame(fen), 'a1', 'e1', undefined, 'modifier-red-survives')!;
    expect(survives.run.army.pieces['white:r:a1'].status).toBe('deployed');
    expect(survives.run.cash).toBe(0);
    expect(survives.run.shatterInsurancePaidEncounterIndex).toBeNull();
    expect(survives.run.randomCounters.glass).toBe(2);
    expect(survives.score?.operations.some((op) => op.sourceId === 'echo:source' && op.kind === 'add-multiplier')).toBe(false);
    expect(survives.score?.operations.some((op) => op.sourceId === 'copy:glass->glass:source:red-retrigger:white:r:a1' && op.kind === 'add-chips')).toBe(true);
    expect(survives.score?.operations.some((op) => op.sourceId === 'echo:source:red-retrigger:white:r:a1' && op.kind === 'add-multiplier' && op.afterMultiplier - op.beforeMultiplier === 3)).toBe(true);
    const layered = survives.score?.operations.filter((op) => (op.sourceId === 'layered:source' || op.sourceId === 'layered:source:red-retrigger:white:r:a1') && op.kind === 'multiply-multiplier') ?? [];
    expect(layered).toHaveLength(2);
    for (const operation of layered) expect(operation.afterMultiplier / operation.beforeMultiplier).toBeCloseTo(1.25, 3);

    const shatterSeed = seedFor((first) => first < 0.2);
    const shatters = commitSoloPlayerMove(makeRun(shatterSeed), createGame(fen), 'a1', 'e1', undefined, 'modifier-red-shatters')!;
    expect(shatters.run.army.pieces['white:r:a1'].status).toBe('destroyed');
    expect(shatters.run.cash).toBe(3);
    expect(shatters.run.shatterInsurancePaidEncounterIndex).toBe(shatters.run.encounterIndex);
    const alreadyPaid = commitSoloPlayerMove({ ...makeRun(shatterSeed, { edition: 'glass' }, [{ id: 'insurance:source', cardId: 'shatter-insurance' as never }]), shatterInsurancePaidEncounterIndex: 0 }, createGame(fen), 'a1', 'e1', undefined, 'modifier-red-shatters-paid')!;
    expect(alreadyPaid.run.cash).toBe(0);
    expect(alreadyPaid.run.shatterInsurancePaidEncounterIndex).toBe(0);
    expect(shatters.run.randomCounters.glass).toBe(1);
    expect(shatters.score?.operations.some((op) => op.sourceId === 'echo:source')).toBe(false);
    expect(shatters.score?.operations.some((op) => op.sourceId === 'echo:source:red-retrigger:white:r:a1')).toBe(false);

    const plastic = commitSoloPlayerMove(makeRun('plastic-press', { edition: 'plastic' }, [{ id: 'plastic:owned', cardId: 'polymer-press' as never }]), createGame(fen), 'a1', 'e1', undefined, 'modifier-plastic')!;
    expect(plastic.score?.operations.find((op) => op.sourceId === 'plastic:owned' && op.kind === 'add-multiplier')).toMatchObject({ afterMultiplier: expect.any(Number) });
    expect(plastic.score?.operations.find((op) => op.sourceId === 'plastic:owned' && op.kind === 'add-multiplier')!.afterMultiplier - plastic.score!.operations.find((op) => op.sourceId === 'plastic:owned' && op.kind === 'add-multiplier')!.beforeMultiplier).toBe(5);

    const ivory = commitSoloPlayerMove(makeRun('pure-ivory', {}, [{ id: 'ivory:owned', cardId: 'pure-ivory' as never }]), createGame(fen), 'a1', 'e1', undefined, 'modifier-ivory')!;
    expect(ivory.score?.operations.filter((op) => op.sourceId === 'ivory:owned').map((op) => op.kind)).toEqual(['add-chips', 'add-multiplier']);
    const legacyTempered = commitSoloPlayerMove(makeRun('pure-ivory-tempered', { legacyTempered: true }, [{ id: 'ivory:owned', cardId: 'pure-ivory' as never }]), createGame(fen), 'a1', 'e1', undefined, 'modifier-ivory-tempered')!;
    expect(legacyTempered.score?.operations.some((op) => op.sourceId === 'ivory:owned')).toBe(false);

    const twoZones = commitSoloPlayerMove(makeRun('layered-two-zones', { edition: 'tempered', aura: 'natural' }, [{ id: 'layered:owned', cardId: 'layered-craft' as never }]), createGame(fen), 'a1', 'e1', undefined, 'modifier-layered-two')!;
    expect(twoZones.score?.operations.find((op) => op.sourceId === 'layered:owned' && op.kind === 'multiply-multiplier')?.afterMultiplier).toBeCloseTo((twoZones.score?.operations.find((op) => op.sourceId === 'layered:owned' && op.kind === 'multiply-multiplier')?.beforeMultiplier ?? 0) * 1.25);
  });

  it('does not insure a safety-canceled Glass shatter roll', () => {
    const fen = '4r3/k7/8/8/8/8/4R3/4K3 w - - 0 1';
    let seed = '';
    for (let index = 0; index < 10000; index++) {
      const candidate = `glass-cancel-insurance:${index}`;
      if (seededValue(candidate, 'glass', 0) < 0.2) { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const base = createAnteRun(seed, 'playing');
    const rookId = 'white:r:a1';
    const kingId = 'white:k:e1';
    const run = { ...base, encounterStartFen: fen,
      army: { ...base.army, pieces: { ...base.army.pieces, [rookId]: { ...base.army.pieces[rookId], editionId: 'glass' as const, modifierIds: ['glass'] } } },
      boardIds: { e2: rookId, e1: kingId, e8: 'black:test:e8', a7: 'black:test:a7' },
      masterCards: [{ id: 'insurance:cancel', cardId: 'shatter-insurance' as never }] };
    const result = commitSoloPlayerMove(run, createGame(fen), 'e2', 'e7', undefined, 'insurance:canceled-roll');
    expect(result?.score?.operations.some((op) => op.kind === 'glass-activation' && op.note.includes('canceled'))).toBe(true);
    expect(result?.run.army.pieces[rookId].status).toBe('deployed');
    expect(result?.run.cash).toBe(0);
    expect(result?.run.shatterInsurancePaidEncounterIndex).toBeNull();
  });

  it('scores seven reviewed positional Uncommons at their exact thresholds and fail-closed conditions', () => {
    const score = (cardId: string, boardPosition: NonNullable<Parameters<typeof calculateCheckScore>[0]['boardPosition']>, masterCards = [{ id: `held:${cardId}`, cardId: cardId as never }], encounterStartWhitePieceCount?: number) => calculateCheckScore({
      category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Rook checker', type: 'r', pieceId: 'rook:checker', square: 'e7', chips: 4 }],
      masterCards, boardPosition, encounterStartWhitePieceCount,
    });
    const board = (whitePieces: { square: Square; type: 'p'|'n'|'b'|'r'|'q'|'k' }[], blackPieces: { square: Square; type: 'p'|'n'|'b'|'r'|'q'|'k' }[] = [{ square: 'e8', type: 'k' }], actualCheckers: { square: Square; type: 'p'|'n'|'b'|'r'|'q'|'k' }[] = [{ square: 'e7', type: 'r' }]) => ({
      movedPieceSquare: 'e7' as Square, movedPieceType: 'r' as const, blackKingSquare: 'e8' as Square,
      actualCheckers, whitePieces, blackPieces,
    });
    const rookRanks = board([{ square: 'a7', type: 'r' }, { square: 'c7', type: 'r' }, { square: 'e7', type: 'r' }]);
    expect(score('two-pigs-on-the-seventh', rookRanks).operations.find((op) => op.sourceId === 'held:two-pigs-on-the-seventh')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 2 });
    expect(score('two-pigs-on-the-seventh', board([{ square: 'a7', type: 'r' }])).operations.find((op) => op.sourceId === 'held:two-pigs-on-the-seventh')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 5 });
    expect(score('two-pigs-on-the-seventh', board([{ square: 'a6', type: 'r' }])).operations.some((op) => op.sourceId === 'held:two-pigs-on-the-seventh')).toBe(false);

    const centerAndGuard = board([{ square: 'e4', type: 'r' }, { square: 'd3', type: 'p' }], [{ square: 'e8', type: 'k' }], [{ square: 'e4', type: 'r' }]);
    expect(score('center-anchor', centerAndGuard).operations.filter((op) => op.sourceId === 'held:center-anchor').map((op) => op.kind)).toEqual(['add-chips', 'multiply-multiplier']);
    expect(score('center-anchor', board([{ square: 'e4', type: 'r' }], [{ square: 'e8', type: 'k' }], [{ square: 'e4', type: 'r' }])).operations.some((op) => op.sourceId === 'held:center-anchor')).toBe(false);
    const opposite = board([{ square: 'c1', type: 'b' }], [{ square: 'e8', type: 'k' }, { square: 'a8', type: 'b' }]);
    expect(score('color-complex', opposite).operations.find((op) => op.sourceId === 'held:color-complex')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 6 });
    expect(score('color-complex', board([{ square: 'c1', type: 'b' }])).operations.some((op) => op.sourceId === 'held:color-complex')).toBe(false);
    expect(score('color-complex', board([{ square: 'c1', type: 'b' }], [{ square: 'e8', type: 'k' }, { square: 'e6', type: 'b' }, { square: 'f8', type: 'b' }])).operations.some((op) => op.sourceId === 'held:color-complex')).toBe(false);

    const threeKinds = board([{ square: 'a2', type: 'n' }, { square: 'b2', type: 'n' }, { square: 'c2', type: 'n' }]);
    expect(score('apocalypse-prophet', threeKinds).operations.find((op) => op.sourceId === 'held:apocalypse-prophet')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.5 });
    expect(score('apocalypse-prophet', board([{ square: 'a2', type: 'n' }, { square: 'b2', type: 'b' }, { square: 'c2', type: 'r' }])).operations.some((op) => op.sourceId === 'held:apocalypse-prophet')).toBe(false);
    expect(score('minimalist-army', board([{ square: 'a2', type: 'r' }]), undefined, 8).operations.find((op) => op.sourceId === 'held:minimalist-army')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.5 });
    expect(score('minimalist-army', board([{ square: 'a2', type: 'r' }]), undefined, 9).operations.some((op) => op.sourceId === 'held:minimalist-army')).toBe(false);
  });

  it('uses each occupied card slot for Position Matters, including copier and disabled positions', () => {
    const input = { category: category('Direct Check'), tags: ['direct'] as const, level: 1, pieces: [{ name: 'Rook', type: 'r' as const, pieceId: 'r', square: 'e7' as Square, chips: 0 }] };
    const rightmost = calculateCheckScore({ ...input, masterCards: [{ id: 'middle', cardId: 'tempo' as never }, { id: 'position', cardId: 'position-matters' as never }] });
    expect(rightmost.operations.find((op) => op.sourceId === 'position')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 6 });
    const withDisabledRightmost = calculateCheckScore({ ...input, masterCards: [{ id: 'position', cardId: 'position-matters' as never }, { id: 'disabled', cardId: 'tempo' as never, disabled: true }] });
    expect(withDisabledRightmost.operations.find((op) => op.sourceId === 'position')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 5 });
    const copied = calculateCheckScore({ ...input, masterCards: [{ id: 'position', cardId: 'position-matters' as never }, { id: 'middle', cardId: 'tempo' as never }, { id: 'copy', cardId: 'judit-polgar' as never }] });
    expect(copied.operations.find((op) => op.sourceId === 'position')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 5 });
    expect(copied.operations.find((op) => op.sourceId === 'copy->position')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 12 });
  });

  it('applies Patron of the Arts per occupied slot and preserves the encounter-start board snapshot', () => {
    const input = { category: category('Direct Check'), tags: ['direct'] as const, level: 1, pieces: [] as const };
    const patron = calculateCheckScore({ ...input, masterCards: [{ id: 'patron', cardId: 'patron-of-the-arts' as never }, { id: 'disabled', cardId: 'tempo' as never, disabled: true }] });
    expect(patron.operations.find((op) => op.sourceId === 'patron')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 5 });
    const one = calculateCheckScore({ ...input, masterCards: [{ id: 'patron', cardId: 'patron-of-the-arts' as never }] });
    expect(one.operations.find((op) => op.sourceId === 'patron')).toMatchObject({ afterMultiplier: 3 });
  });

  it('routes the positional cohort through legal checks and reads Minimalist Army from the encounter-start FEN', () => {
    const oneRook = scorePlayerCheck('4k3/8/8/8/8/8/4R3/R3K3 w - - 0 1', { from: 'e2', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'pigs', cardId: 'two-pigs-on-the-seventh' as never }]);
    expect(oneRook?.category).toBe('Direct Check');
    expect(oneRook?.operations.find((op) => op.sourceId === 'pigs')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 5 });
    const twoRooks = scorePlayerCheck('4k3/R7/8/8/8/8/4R3/4K3 w - - 0 1', { from: 'e2', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'pigs', cardId: 'two-pigs-on-the-seventh' as never }]);
    expect(twoRooks?.category).toBe('Singly Disambiguated Check');
    expect(twoRooks?.operations.find((op) => op.sourceId === 'pigs')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 28 });

    const center = scorePlayerCheck('4k3/8/8/8/8/3P4/8/K3R3 w - - 0 1', { from: 'e1', to: 'e4' }, {}, 0, 0, undefined, undefined,
      [{ id: 'anchor', cardId: 'center-anchor' as never }]);
    expect(center?.category).toBe('Direct Check');
    expect(center?.operations.find((op) => op.sourceId === 'anchor')).toMatchObject({ kind: 'add-chips', afterChips: expect.any(Number) });
    expect(center?.operations.filter((op) => op.sourceId === 'anchor').map((op) => op.kind)).toEqual(['add-chips', 'multiply-multiplier']);
    const apocalypse = scorePlayerCheck('4k3/8/N7/8/8/8/NN6/7K w - - 0 1', { from: 'a6', to: 'c7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'apocalypse', cardId: 'apocalypse-prophet' as never }]);
    expect(apocalypse?.category).toBe('Direct Check');
    expect(apocalypse?.operations.find((op) => op.sourceId === 'apocalypse')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.5 });
    const oppositeColorBishops = scorePlayerCheck('b3k3/8/8/8/8/8/4R3/2B1K3 w - - 0 1', { from: 'e2', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'complex', cardId: 'color-complex' as never }]);
    expect(oppositeColorBishops?.category).toBe('Direct Check');
    expect(oppositeColorBishops?.operations.find((op) => op.sourceId === 'complex')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 6 });

    const smallRun = { ...createAnteRun('minimalist-small'), masterCards: [{ id: 'minimalist', cardId: 'minimalist-army' as never }], encounterStartFen: '4k3/8/8/8/8/8/PPPPPP2/R3K3 w - - 0 1' };
    const small = scorePlayerCheckForRun(smallRun, '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' });
    expect(small?.operations.find((op) => op.sourceId === 'minimalist')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.5 });
    const largeRun = { ...smallRun, encounterStartFen: '4k3/8/8/8/8/8/PPPPPPP1/R3K3 w - - 0 1' };
    const large = scorePlayerCheckForRun(largeRun, '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' });
    expect(large?.operations.some((op) => op.sourceId === 'minimalist')).toBe(false);
    const unknownStart = scorePlayerCheckForRun({ ...smallRun, encounterStartFen: 'unavailable' }, '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' });
    expect(unknownStart?.operations.some((op) => op.sourceId === 'minimalist')).toBe(false);
  });

  it('scores five tactical-board Uncommons only from legal post-move geometry', () => {
    const score = (fen: string, move: { from: Square; to: Square }, id: string) => scorePlayerCheck(fen, move, {}, 0, 0, undefined, undefined, [{ id: `held:${id}`, cardId: id as never }]);
    const smothered = score('4k3/3ppp2/N7/8/8/8/8/7K w - - 0 1', { from: 'a6', to: 'c7' }, 'smothered-crown');
    expect(smothered?.operations.find((op) => op.sourceId === 'held:smothered-crown')).toMatchObject({ kind: 'add-chips', afterChips: expect.any(Number) });
    expect(smothered?.operations.find((op) => op.sourceId === 'held:smothered-crown')?.afterChips).toBe(38);
    const smotheredEdge = score('k7/pp6/8/1N6/8/8/8/7K w - - 0 1', { from: 'b5', to: 'c7' }, 'smothered-crown');
    expect(smotheredEdge?.operations.find((op) => op.sourceId === 'held:smothered-crown')?.afterChips).toBe(28);
    const crowdedBoard = { movedPieceSquare: 'c3' as Square, movedPieceType: 'n' as const, blackKingSquare: 'e4' as Square,
      actualCheckers: [{ square: 'c3' as Square, type: 'n' as const }],
      whitePieces: [{ square: 'c3' as Square, type: 'n' as const }],
      blackPieces: ['d3','e3','f3','d4','f4','d5','e5','f5'].map((square) => ({ square: square as Square, type: 'p' as const })) };
    const crowded = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [], boardPosition: crowdedBoard,
      masterCards: [{ id: 'held:smothered-crown', cardId: 'smothered-crown' }] });
    const crowdedBonus = crowded.operations.find((op) => op.sourceId === 'held:smothered-crown');
    expect(crowdedBonus && crowdedBonus.afterChips - crowdedBonus.beforeChips).toBe(60);

    const fork = score('4k3/8/8/8/8/3q4/8/4Q2K w - - 0 1', { from: 'e1', to: 'e2' }, 'forked-tongue');
    expect(fork?.category).toBe('Direct Check');
    expect(fork?.operations.find((op) => op.sourceId === 'held:forked-tongue')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.5 });
    const pinnedFork = score('4k3/8/K7/8/8/8/3q4/4Qb2 w - - 0 1', { from: 'e1', to: 'e2' }, 'forked-tongue');
    expect(pinnedFork).not.toBeNull();
    expect(pinnedFork?.operations.some((op) => op.sourceId === 'held:forked-tongue')).toBe(false);
    expect(scorePlayerCheck('4k3/8/8/8/8/3q4/4p3/N3R2K w - - 0 1', { from: 'a1', to: 'c2' }, {}, 0, 0, undefined, undefined,
      [{ id: 'fork-noncheck', cardId: 'forked-tongue' as never }])).toBeNull();

    const skewer = score('8/8/4r3/8/4k3/8/4N3/4R2K w - - 0 1', { from: 'e2', to: 'c3' }, 'skewer-line');
    expect(skewer?.operations.find((op) => op.sourceId === 'held:skewer-line')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: expect.any(Number) });
    const blockedSkewer = score('8/8/4r3/4p3/4k3/8/4N3/4R2K w - - 0 1', { from: 'e2', to: 'c3' }, 'skewer-line');
    expect(blockedSkewer?.operations.some((op) => op.sourceId === 'held:skewer-line')).toBe(false);
    const wrongChecker = score('8/8/4q3/8/N3k3/8/4p3/4R2K w - - 0 1', { from: 'a4', to: 'c5' }, 'skewer-line');
    expect(wrongChecker?.operations.some((op) => op.sourceId === 'held:skewer-line')).toBe(false);

    const pin = score('4k3/3nrb2/N1B3B1/8/8/8/8/4R2K w - - 0 1', { from: 'a6', to: 'c7' }, 'pin-and-win');
    expect(pin?.operations.filter((op) => op.sourceId === 'held:pin-and-win').map((op) => [op.kind, op.afterChips, op.afterMultiplier])).toEqual([['add-chips', 38, 1], ['add-multiplier', 38, 11]]);
    const noPin = score('4k3/8/N7/8/8/8/8/7K w - - 0 1', { from: 'a6', to: 'c7' }, 'pin-and-win');
    expect(noPin?.operations.some((op) => op.sourceId === 'held:pin-and-win')).toBe(false);
    const backRank = score('k7/pp5R/8/8/8/8/8/7K w - - 0 1', { from: 'h7', to: 'h8' }, 'back-rank-guillotine');
    expect(backRank?.operations.find((op) => op.sourceId === 'held:back-rank-guillotine')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: expect.any(Number) });
    const edgeEscape = score('k7/p6R/8/8/8/8/8/7K w - - 0 1', { from: 'h7', to: 'h8' }, 'back-rank-guillotine');
    expect(edgeEscape?.operations.some((op) => op.sourceId === 'held:back-rank-guillotine')).toBe(false);
    const copiedSmothered = scorePlayerCheck('4k3/3ppp2/N7/8/8/8/8/7K w - - 0 1', { from: 'a6', to: 'c7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'copy-smothered', cardId: 'praggnanandhaa-r' as never }, { id: 'smothered-source', cardId: 'smothered-crown' as never }]);
    expect(copiedSmothered?.operations.find((op) => op.sourceId === 'copy-smothered->smothered-source')).toMatchObject({ kind: 'add-chips' });
  });

  it('copies whole-check effects once in their phase while preserving disabled slots and blocking cycles', () => {
    const card = (id: string, cardId: string, disabled = false) => ({ id, cardId: cardId as never, ...(disabled ? { disabled: true } : {}) });
    const copy = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [
      { name: 'Rook A', type: 'r', pieceId: 'rook:a1', square: 'a1', chips: 5 },
      { name: 'Rook H', type: 'r', pieceId: 'rook:h1', square: 'h1', chips: 5 },
    ], masterCards: [card('copy', 'praggnanandhaa-r'), card('disabled', 'tempo', true), card('target', 'sharp-eye')] });
    expect(copy.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['target']);
    expect(copy.operations.find((op) => op.sourceId === 'target')).toMatchObject({ afterChips: 45 });
    const activeCopy = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [],
      masterCards: [card('copy', 'praggnanandhaa-r'), card('target', 'tempo')] });
    expect(activeCopy.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['copy->target', 'target']);
    const cyclic = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [],
      masterCards: [card('left', 'praggnanandhaa-r'), card('right', 'judit-polgar')] });
    expect(cyclic.operations.filter((op) => op.phase === 'whole-check')).toEqual([]);
  });

  it('resolves acyclic copier chains to terminal effects in the original phase at each held slot', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const move = { from: 'a1' as const, to: 'e1' as const };
    const chain = [
      { id: 'copy:prag', cardId: 'praggnanandhaa-r' as const },
      { id: 'target:tempo', cardId: 'tempo' as const },
      { id: 'copy:judit', cardId: 'judit-polgar' as const },
    ];
    const base = { ...createAnteRun('copy-chain-whole', 'playing'), masterCards: chain };
    const full = scorePlayerCheckForRun(base, fen, move, undefined, { a1: 'white:r:a1', h1: 'white:k:h1' })!;
    expect(full.operations.filter((op) => op.phase === 'whole-check').map((op) => [op.sourceId, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['copy:prag->target:tempo', 3], ['target:tempo', 3], ['copy:judit->copy:prag->target:tempo', 3],
    ]);
    expect(full.multiplier).toBe(10);

    const reordered = reorderMasterCard(reorderMasterCard(base, 'copy:judit', -1), 'copy:judit', -1);
    expect(reordered.masterCards.map((card) => card.id)).toEqual(['copy:judit', 'copy:prag', 'target:tempo']);
    const afterReorder = scorePlayerCheckForRun(reordered, fen, move, undefined, { a1: 'white:r:a1', h1: 'white:k:h1' })!;
    expect(afterReorder.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['copy:prag->target:tempo', 'target:tempo']);
    expect(afterReorder.multiplier).toBe(7);

    const disabled = { ...base, encounterIndex: 2, boss: { ...initialBossState('the-cheater'), disabledMasterCardId: 'target:tempo' } };
    const disabledScore = scorePlayerCheckForRun(disabled, fen, move, undefined, { a1: 'white:r:a1', h1: 'white:k:h1' })!;
    expect(disabledScore.operations.filter((op) => op.phase === 'whole-check')).toEqual([]);

    const cyclic = { ...base, masterCards: chain.slice(0, 1).concat(chain.slice(2)) };
    const cycleScore = scorePlayerCheckForRun(cyclic, fen, move, undefined, { a1: 'white:r:a1', h1: 'white:k:h1' })!;
    expect(cycleScore.operations.filter((op) => op.phase === 'whole-check')).toEqual([]);
  });

  it('resolves copied per-piece effects through acyclic chains for each eligible activation', () => {
    const army = createInitialArmy();
    const checkingRook = { ...army.pieces['white:r:a1'], headId: 'red' as const };
    const withRedHead = { ...army, pieces: { ...army.pieces, 'white:r:a1': checkingRook } };
    const result = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, withRedHead,
      { a1: 'white:r:a1', h1: 'white:k:h1' }, [
        { id: 'copy:prag', cardId: 'praggnanandhaa-r' },
        { id: 'target:rook', cardId: 'rook-tempering' },
        { id: 'copy:judit', cardId: 'judit-polgar' },
      ])!;
    const effects = result.operations.filter((op) => op.phase === 'master-card');
    expect(effects.map((op) => op.sourceId)).toEqual([
      'copy:prag->target:rook', 'target:rook', 'copy:judit->copy:prag->target:rook',
      'copy:prag->target:rook:red-retrigger:white:r:a1', 'target:rook:red-retrigger:white:r:a1', 'copy:judit->copy:prag->target:rook:red-retrigger:white:r:a1',
    ]);
    expect(effects.reduce((sum, op) => sum + op.afterChips - op.beforeChips, 0)).toBe(120);
  });

  it('scores Pawn’s Ambition and Drawbridge only for their primary legal check categories', () => {
    const promotion = scorePlayerCheck('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', { from: 'a7', to: 'a8', promotion: 'q' }, {}, 0, 0, undefined, undefined,
      [{ id: 'pawn-ambition:owned', cardId: 'pawns-ambition' }])!;
    expect(promotion.primaryCategory).toBe('Promotion Check');
    expect(promotion.operations.filter((op) => op.sourceId === 'pawn-ambition:owned').map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 30, 0], ['add-multiplier', 0, 6],
    ]);
    const castle = scorePlayerCheck('5k2/8/8/8/8/8/8/4K2R w K - 0 1', { from: 'e1', to: 'g1' }, {}, 0, 0, undefined, undefined,
      [{ id: 'drawbridge:owned', cardId: 'drawbridge' }])!;
    expect(castle.primaryCategory).toBe('Castling Check');
    expect(castle.operations.filter((op) => op.sourceId === 'drawbridge:owned').map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 30, 0], ['add-multiplier', 0, 6],
    ]);
  });

  it('scores Checkmate Flourish only on a legal mate, before the existing mate double, including the secret category', () => {
    const fen = '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1';
    const score = scorePlayerCheck(fen, { from: 'a1', to: 'd4' }, {}, 0, 0, undefined, undefined,
      [{ id: 'mate-flourish:owned', cardId: 'checkmate-flourish' }])!;
    expect(score.primaryCategory).toBe('Doubly Disambiguated Bishop Capture Mate');
    expect(score.operations.find((op) => op.sourceId === 'mate-flourish:owned')).toMatchObject({ phase: 'whole-check', kind: 'add-chips', afterChips: score.chips });
    expect(score.operations.find((op) => op.sourceId === 'mate-flourish:owned')!.afterChips - score.operations.find((op) => op.sourceId === 'mate-flourish:owned')!.beforeChips).toBe(35);

    const run = { ...createAnteRun('mate-flourish-transaction', 'playing'), turn: 'player' as const, goal: Number.MAX_SAFE_INTEGER, masterCards: [{ id: 'mate-flourish:owned', cardId: 'checkmate-flourish' as const }] };
    const committed = recordPlayerMove(run, score, 'checkmate', 'mate-flourish:event');
    expect(committed.lastScore?.operations.at(-1)).toMatchObject({ phase: 'final', kind: 'double-points', sourceId: 'final:checkmate-double' });
    expect(committed.score).toBe(score.points * 2);

    const nonmate = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, undefined, undefined,
      [{ id: 'mate-flourish:owned', cardId: 'checkmate-flourish' }])!;
    expect(nonmate.operations.some((op) => op.sourceId === 'mate-flourish:owned')).toBe(false);
  });

  it('uses each post-move participant square color once per checker activation, including Red Head', () => {
    const initial = createInitialArmy();
    const redArmy = { ...initial, pieces: { ...initial.pieces, 'white:r:a1': { ...initial.pieces['white:r:a1'], headId: 'red' as const } } };
    const light = scorePlayerCheck('1k6/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'b1' }, {}, 0, 0, redArmy,
      { a1: 'white:r:a1', h1: 'white:k:h1' }, [{ id: 'light:owned', cardId: 'light-square-maestro' }])!;
    expect(light.operations.filter((op) => op.phase === 'master-card' && op.sourceId.startsWith('light:owned')).map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 20, 0], ['add-multiplier', 0, 2], ['add-chips', 20, 0], ['add-multiplier', 0, 2],
    ]);
    const dark = scorePlayerCheck('1k6/8/8/8/8/8/R7/4K3 w - - 0 1', { from: 'a2', to: 'b2' }, {}, 0, 0, redArmy,
      { a2: 'white:r:a1', e1: 'white:k:e1' }, [{ id: 'dark:owned', cardId: 'dark-square-maestro' }])!;
    expect(dark.operations.filter((op) => op.phase === 'master-card' && op.sourceId.startsWith('dark:owned')).map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 20, 0], ['add-multiplier', 0, 2], ['add-chips', 20, 0], ['add-multiplier', 0, 2],
    ]);
  });

  it('uses the run’s White move counter for Even Tempo and Odd Tempo, not FEN fullmove/ply', () => {
    const ids = [
      { id: 'even:owned', cardId: 'even-tempo' as const },
      { id: 'odd:owned', cardId: 'odd-tempo' as const },
    ];
    const fen37 = '4k3/8/8/8/8/8/8/R6K w - - 0 37';
    const firstRun = { ...createAnteRun('odd-first-white-move', 'playing'), masterCards: ids, boardIds: { a1: 'white:r:a1', h1: 'white:k:e1' } };
    const first = commitSoloPlayerMove(firstRun, createGame(fen37), 'a1', 'e1', undefined, 'odd:first-white')!;
    expect(first.run.movesLeft).toBe(99);
    expect(first.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['odd:owned']);
    expect(first.score?.operations.find((op) => op.sourceId === 'odd:owned')).toMatchObject({ kind: 'add-chips', afterChips: 45 });

    const fen88 = '4k3/8/8/8/8/8/8/R6K w - - 0 88';
    const secondRun = { ...firstRun, seed: 'even-second-white-move', movesLeft: 99 };
    const second = commitSoloPlayerMove(secondRun, createGame(fen88), 'a1', 'e1', undefined, 'even:second-white')!;
    expect(second.run.movesLeft).toBe(98);
    expect(second.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId)).toEqual(['even:owned']);
    expect(second.score?.operations.find((op) => op.sourceId === 'even:owned')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 4 });

    const quietRun = { ...createAnteRun('parity-does-not-score-quiet', 'playing'), masterCards: [ids[1]] };
    const quiet = commitSoloPlayerMove(quietRun, createGame(), 'e2', 'e4', undefined, 'parity:quiet-move')!;
    expect(quiet.score).toBeNull();
    expect(quiet.run.score).toBe(0);
  });

  it('applies timing cards from pre-commit White-move and checking-move counters on legal scored transactions', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 41';
    const firstCards = [
      { id: 'first:owned', cardId: 'first-strike' as const },
      { id: 'gambit:owned', cardId: 'opening-salvo' as const },
      { id: 'patience:owned', cardId: 'patience' as const },
    ];
    const firstRun = { ...createAnteRun('timing-first-check', 'playing'), masterCards: firstCards, boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' } };
    const first = commitSoloPlayerMove(firstRun, createGame(fen), 'a1', 'e1', undefined, 'timing:first')!;
    expect([...new Set(first.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))]).toEqual(['first:owned', 'gambit:owned']);
    expect(first.run.checksLeft).toBe(3);

    const thirdRun = { ...firstRun, seed: 'timing-third-check', checksLeft: 2, movesLeft: 98,
      masterCards: [
        { id: 'first:owned', cardId: 'first-strike' as const },
        { id: 'closing:owned', cardId: 'closing-blow' as const },
        { id: 'gambit:owned', cardId: 'opening-salvo' as const },
        { id: 'patience:owned', cardId: 'patience' as const },
      ] };
    const third = commitSoloPlayerMove(thirdRun, createGame(fen), 'a1', 'e1', undefined, 'timing:third')!;
    expect([...new Set(third.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))]).toEqual(['closing:owned', 'gambit:owned']);
    expect(third.run.checksLeft).toBe(1);

    const fourthRun = { ...thirdRun, seed: 'timing-fourth-check', checksLeft: 1, movesLeft: 97 };
    const fourth = commitSoloPlayerMove(fourthRun, createGame(fen), 'a1', 'e1', undefined, 'timing:fourth')!;
    expect([...new Set(fourth.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))]).toEqual(['closing:owned', 'gambit:owned']);
    expect(fourth.run.checksLeft).toBe(0);
  });

  it('uses actual White move bounds 1, 10, 11, 19, and 20 and consumes suppressed checks without scoring them', () => {
    const cards = [
      { id: 'first:owned', cardId: 'first-strike' as const },
      { id: 'closing:owned', cardId: 'closing-blow' as const },
      { id: 'gambit:owned', cardId: 'opening-salvo' as const },
      { id: 'patience:owned', cardId: 'patience' as const },
      { id: 'gainer:owned', cardId: 'tempo-gainer' as const },
    ];
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 99';
    const sources = (result: ReturnType<typeof commitSoloPlayerMove>) => [...new Set(result?.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))];
    const at = (whiteMove: number, checkIndex: number, match = 'timing-boundaries') => {
      const run = { ...createAnteRun(match, 'playing'), masterCards: cards, checksLeft: 4 - checkIndex + 1, movesLeft: 100 - whiteMove + 1,
        boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' } };
      return commitSoloPlayerMove(run, createGame(fen), 'a1', 'e1', undefined, `timing:${match}:${whiteMove}:${checkIndex}`)!;
    };
    expect(sources(at(1, 1))).toEqual(['first:owned', 'gambit:owned']);
    expect(sources(at(10, 2))).toEqual(['gambit:owned']);
    expect(sources(at(11, 3))).toEqual(['closing:owned']);
    expect(sources(at(19, 4))).toEqual(['closing:owned']);
    expect(sources(at(20, 2))).toEqual(['patience:owned']);

    const suppressedRun = { ...createAnteRun('timing-suppressed-check', 'playing'), encounterIndex: 2, checksLeft: 4, masterCards: cards,
      boss: { ...initialBossState('the-stubborn'), stubbornCategory: 'Capture Check' } };
    const suppressedGame = createGame(fen);
    const suppressed = commitSoloPlayerMove(suppressedRun, suppressedGame, 'a1', 'e1', undefined, 'timing:suppressed')!;
    expect(suppressed.score).toBeNull();
    expect(suppressed.run.checksLeft).toBe(3);
    expect(suppressed.run.lastCheckingWhiteMoveNumber).toBe(1);
    const blackReply = suppressedGame.move('e8', 'f8')!;
    const afterBlackMove = applyRunMoveIdentity({ ...suppressed.run, turn: 'engine' }, { from: blackReply.from, to: blackReply.to, color: 'b', flags: blackReply.flags })!;
    const afterBlackReply = recordEngineOutcome({ ...afterBlackMove, turn: 'engine' }, 'live', 'timing:black-reply');
    const next = { ...afterBlackReply, encounterIndex: 0 };
    const second = commitSoloPlayerMove(next, suppressedGame, 'e1', 'f1', undefined, 'timing:after-suppressed')!;
    expect(sources(second)).not.toContain('first:owned');
    expect(sources(second)).toContain('gainer:owned');
  });

  it('uses One-Check’s true starting allowance for timing ordinals', () => {
    const run = { ...createAnteRun('one-check-timing', 'playing'), encounterIndex: 2, checksLeft: 1, boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' },
      boss: initialBossState('the-one-check'), masterCards: [
        { id: 'first:one-check', cardId: 'first-strike' as const },
        { id: 'closing:one-check', cardId: 'closing-blow' as const },
      ] };
    const committed = commitSoloPlayerMove(run, createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1'), 'a1', 'e1', undefined, 'one-check:first-score')!;
    expect([...new Set(committed.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))]).toEqual(['first:one-check']);
    expect(committed.run.checksLeft).toBe(0);
  });

  it('scores Tempo Gainer only 1–4 White moves after an actual check and Patient Setup after six quiet White moves', () => {
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const cards = [
      { id: 'gainer:owned', cardId: 'tempo-gainer' as never },
      { id: 'patient:owned', cardId: 'patient-setup' as never },
    ];
    const at = (whiteMove: number, previousCheck: number | null, cardId: string) => {
      const run = { ...createAnteRun(`gap:${whiteMove}:${previousCheck}:${cardId}`, 'playing'), masterCards: cards,
        moveAllowance: 100, movesLeft: 100 - whiteMove + 1, lastCheckingWhiteMoveNumber: previousCheck, whiteCheckHistoryComplete: true };
      return commitSoloPlayerMove(run, createGame(fen), 'a1', 'e1', undefined, `gap:${whiteMove}:${previousCheck}:${cardId}`)!;
    };
    const sources = (result: ReturnType<typeof commitSoloPlayerMove>) => [...new Set(result?.score?.operations.filter((op) => op.phase === 'whole-check').map((op) => op.sourceId))];
    expect(sources(at(2, 1, 'tempo-gainer'))).toContain('gainer:owned');
    expect(sources(at(5, 1, 'tempo-gainer'))).toContain('gainer:owned');
    expect(sources(at(6, 1, 'tempo-gainer'))).not.toContain('gainer:owned');
    expect(sources(at(5, null, 'tempo-gainer'))).not.toContain('gainer:owned');
    expect(sources(at(6, null, 'patient-setup'))).not.toContain('patient:owned');
    expect(sources(at(7, null, 'patient-setup'))).toContain('patient:owned');
    expect(sources(at(7, 1, 'patient-setup'))).not.toContain('patient:owned');
    expect(sources(at(8, 1, 'patient-setup'))).toContain('patient:owned');

    const quietRun = { ...createAnteRun('gap:quiet-commit', 'playing'), masterCards: cards, moveAllowance: 100, movesLeft: 99,
      lastCheckingWhiteMoveNumber: 1, whiteCheckHistoryComplete: true };
    const quiet = commitSoloPlayerMove(quietRun, createGame(fen), 'a1', 'a2', undefined, 'gap:quiet-commit')!;
    expect(quiet.score).toBeNull();
    expect(quiet.run.lastCheckingWhiteMoveNumber).toBe(1);
  });

  it('applies a copied gap modifier once at the copier slot without changing move history more than once', () => {
    const run = { ...createAnteRun('copied-gap', 'playing'), moveAllowance: 100, movesLeft: 99, lastCheckingWhiteMoveNumber: 1,
      masterCards: [{ id: 'copy:gap', cardId: 'praggnanandhaa-r' as const }, { id: 'source:gap', cardId: 'tempo-gainer' as const }] };
    const result = commitSoloPlayerMove(run, createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1'), 'a1', 'e1', undefined, 'copied-gap:check')!;
    expect(result.score?.operations.find((operation) => operation.sourceId === 'copy:gap->source:gap')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 4 });
    expect(result.run.lastCheckingWhiteMoveNumber).toBe(2);
    expect(result.run.movesLeft).toBe(98);
  });

  it('scores board-position cards from the moved piece and actual checking attackers', () => {
    const positionCases = [
      { id: 'center-control', fen: '4k3/8/8/8/8/8/8/4R2K w - - 0 1', from: 'e1', to: 'e4', delta: [15, 3] },
      { id: 'enemy-territory', fen: '4k3/8/8/8/8/8/8/4R2K w - - 0 1', from: 'e1', to: 'e5', delta: [20, 0] },
      { id: 'long-shot', fen: '4k3/8/8/8/8/8/8/4R2K w - - 0 1', from: 'e1', to: 'e4', delta: [25, 3] },
      { id: 'point-blank-check', fen: '8/8/8/8/8/8/4k3/R6K w - - 0 1', from: 'a1', to: 'e1', delta: [20, 4] },
    ] as const;
    for (const item of positionCases) {
      const cardId = item.id;
      const score = scorePlayerCheck(item.fen, { from: item.from as 'a1', to: item.to as 'e1' }, {}, 0, 0, undefined, undefined,
        [{ id: `${cardId}:owned`, cardId }])!;
      const ops = score.operations.filter((op) => op.sourceId === `${cardId}:owned`);
      expect(ops.map((op) => [op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual(
        item.delta[1] ? [[item.delta[0], 0], [0, item.delta[1]]] : [[item.delta[0], 0]],
      );
    }

    const discoveredDouble = scorePlayerCheck('k7/8/N7/8/8/8/8/R6K w - - 0 1', { from: 'a6', to: 'c7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'edge:double', cardId: 'edge-raider' as const }])!;
    expect(discoveredDouble.tags).toContain('double');
    expect(discoveredDouble.operations.filter((op) => op.sourceId === 'edge:double').map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 15, 0], ['add-multiplier', 0, 3],
    ]);

    const discoveredInitiator = scorePlayerCheck('4k3/8/4N3/8/8/8/8/4R2K w - - 0 1', { from: 'e6', to: 'f8' }, {}, 0, 0, undefined, undefined,
      [{ id: 'point-blank:discovered', cardId: 'point-blank-check' }])!;
    expect(discoveredInitiator.tags).toContain('discovered');
    expect(discoveredInitiator.operations.some((op) => op.sourceId === 'point-blank:discovered')).toBe(false);
  });

  it('applies Knight on the Rim per participating Knight activation, including Red Head', () => {
    const initial = createInitialArmy();
    const army = { ...initial, pieces: { ...initial.pieces, 'white:n:b1': { ...initial.pieces['white:n:b1'], headId: 'red' as const } } };
    const score = scorePlayerCheck('8/2k5/1N6/8/8/8/8/7K w - - 0 1', { from: 'b6', to: 'a8' }, {}, 0, 0, army,
      { b6: 'white:n:b1', h1: 'white:k:h1' }, [{ id: 'knight-rim:owned', cardId: 'knight-on-the-rim' }])!;
    expect(score.operations.filter((op) => op.sourceId.startsWith('knight-rim:owned')).map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 30, 0], ['add-multiplier', 0, 5], ['add-chips', 30, 0], ['add-multiplier', 0, 5],
    ]);
  });

  it('uses pre-move cash and consumable inventory for whole-check bonuses', () => {
    const captureFen = '4k3/8/8/8/4p3/8/8/4R2K w - - 0 1';
    const cards = [{ id: 'interest:owned', cardId: 'interest-keeper' as const }];
    const atFourteen = { ...createAnteRun('interest-boundary-14', 'playing'), cash: 14, masterCards: cards, boardIds: { e1: 'white:r:a1', e4: 'black:0:pawn:e4', h1: 'white:k:h1' } };
    const below = commitSoloPlayerMove(atFourteen, createGame(captureFen), 'e1', 'e4', undefined, 'interest:capture-from-14')!;
    expect(below.score?.operations.some((op) => op.sourceId === 'interest:owned')).toBe(false);
    expect(below.run.cash).toBe(15); // Capture proceeds arrive after scoring and do not satisfy the threshold.

    const atFifteen = { ...atFourteen, seed: 'interest-boundary-15', cash: 15 };
    const met = commitSoloPlayerMove(atFifteen, createGame(captureFen), 'e1', 'e4', undefined, 'interest:capture-from-15')!;
    expect(met.score?.operations.filter((op) => op.sourceId === 'interest:owned').map((op) => [op.kind, op.afterMultiplier - op.beforeMultiplier])).toEqual([['add-multiplier', 3]]);

    const inventoryFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const satchel = { ...createAnteRun('satchel-inventory', 'playing'), masterCards: [{ id: 'satchel:owned', cardId: 'packed-satchel' as const }],
      consumables: ['Chaturanga: Direct Study' as const], heldConsumableIds: ['held:existing'] };
    const held = commitSoloPlayerMove(satchel, createGame(inventoryFen), 'a1', 'e1', undefined, 'satchel:held')!;
    expect(held.score?.operations.filter((op) => op.sourceId === 'satchel:owned')).toMatchObject([{ kind: 'add-multiplier', afterMultiplier: 3 }]);
    expect(held.run.consumables).toEqual(satchel.consumables);
    const empty = commitSoloPlayerMove({ ...satchel, seed: 'satchel-empty', consumables: [], heldConsumableIds: [] }, createGame(inventoryFen), 'a1', 'e1', undefined, 'satchel:empty')!;
    expect(empty.score?.operations.some((op) => op.sourceId === 'satchel:owned')).toBe(false);
  });

  it('applies Aura Polish and Plastic Fantastic per eligible checker activation after Edition and Aura', () => {
    const fen = 'k7/8/N7/8/8/8/8/R6K w - - 0 1';
    const initial = createInitialArmy();
    const ids = { a1: 'white:r:a1', a6: 'white:n:b1', h1: 'white:k:h1' };
    const auraArmy = { ...initial, pieces: { ...initial.pieces,
      'white:r:a1': { ...initial.pieces['white:r:a1'], auraId: 'natural' as const, headId: 'red' as const },
      'white:n:b1': { ...initial.pieces['white:n:b1'], auraId: 'laminated' as const },
    } };
    const auraScore = scorePlayerCheck(fen, { from: 'a6', to: 'c7' }, {}, 0, 0, auraArmy, ids,
      [{ id: 'aura:owned', cardId: 'aura-polish' }])!;
    const auraOps = auraScore.operations.filter((op) => op.sourceId.startsWith('aura:owned'));
    expect(auraOps.map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 15, 0], ['add-multiplier', 0, 2], ['add-chips', 15, 0], ['add-multiplier', 0, 2], ['add-chips', 15, 0], ['add-multiplier', 0, 2],
    ]);

    const plasticArmy = { ...initial, pieces: { ...initial.pieces,
      'white:r:a1': { ...initial.pieces['white:r:a1'], editionId: 'plastic' as const, headId: 'red' as const },
    } };
    const plasticScore = scorePlayerCheck(fen, { from: 'a6', to: 'c7' }, {}, 0, 0, plasticArmy, ids,
      [{ id: 'plastic:owned', cardId: 'plastic-fantastic' }])!;
    expect(plasticScore.operations.filter((op) => op.sourceId.startsWith('plastic:owned')).map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 20, 0], ['add-chips', 20, 0],
    ]);
  });

  it('applies Fragile Flair after each Glass Edition/Aura activation and stops on committed shatter', () => {
    const initial = createInitialArmy();
    const army = { ...initial, pieces: { ...initial.pieces,
      'white:r:a1': { ...initial.pieces['white:r:a1'], editionId: 'glass' as const, auraId: 'laminated' as const, headId: 'red' as const },
    } };
    const move = { from: 'a1', to: 'e1' } as const;
    const boardIds = { a1: 'white:r:a1', h1: 'white:k:h1' };
    const card = [{ id: 'fragile:owned', cardId: 'fragile-flair' as const }];
    const repeated = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', move, {}, 0, 0, army, boardIds, card, undefined,
      [{ pieceId: 'white:r:a1', activationIndex: 1, shattered: false }, { pieceId: 'white:r:a1', activationIndex: 2, shattered: false }])!;
    const fragileOps = repeated.operations.filter((op) => op.sourceId.startsWith('fragile:owned'));
    expect(fragileOps.map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([4, 4]);
    const glassAt = repeated.operations.findIndex((op) => op.sourceId === 'edition:white:r:a1' && op.kind === 'multiply-multiplier');
    const auraAt = repeated.operations.findIndex((op) => op.sourceId === 'aura:white:r:a1' && op.kind === 'add-multiplier');
    const fragileAt = repeated.operations.findIndex((op) => op.sourceId === 'fragile:owned' && op.kind === 'add-multiplier');
    expect(glassAt).toBeLessThan(auraAt);
    expect(auraAt).toBeLessThan(fragileAt);

    const shattered = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', move, {}, 0, 0, army, boardIds, card, undefined,
      [{ pieceId: 'white:r:a1', activationIndex: 1, shattered: true }])!;
    expect(shattered.operations.filter((op) => op.sourceId.startsWith('fragile:owned'))).toHaveLength(1);
    expect(shattered.operations.some((op) => op.sourceId.includes('red-retrigger'))).toBe(false);
    expect(shattered.operations.find((op) => op.sourceId === 'glass:white:r:a1:activation:1')?.kind).toBe('glass-activation');
  });

  it('keeps copied whole-check and per-piece trial effects in their terminal phases with attribution paths', () => {
    const wholeRun = { ...createAnteRun('copy-new-whole-effect', 'playing'), cash: 15, boardIds: { a1: 'white:r:a1', h1: 'white:k:h1' },
      masterCards: [{ id: 'copy:interest', cardId: 'praggnanandhaa-r' as const }, { id: 'target:interest', cardId: 'interest-keeper' as const }] };
    const whole = commitSoloPlayerMove(wholeRun, createGame('4k3/8/8/8/8/8/8/R6K w - - 0 1'), 'a1', 'e1', undefined, 'copy:interest:transaction')!;
    expect(whole.score?.operations.filter((op) => op.phase === 'whole-check' && op.kind === 'add-multiplier').map((op) => op.sourceId)).toEqual([
      'copy:interest->target:interest', 'target:interest',
    ]);

    const initial = createInitialArmy();
    const auraArmy = { ...initial, pieces: { ...initial.pieces, 'white:r:a1': { ...initial.pieces['white:r:a1'], auraId: 'natural' as const } } };
    const piece = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, auraArmy,
      { a1: 'white:r:a1', h1: 'white:k:h1' }, [
        { id: 'copy:aura', cardId: 'praggnanandhaa-r' }, { id: 'target:aura', cardId: 'aura-polish' },
      ])!;
    expect(piece.operations.filter((op) => op.phase === 'master-card').map((op) => op.sourceId)).toEqual([
      'copy:aura->target:aura', 'copy:aura->target:aura', 'target:aura', 'target:aura',
    ]);
  });

  it('scores whole-check composition cards from the legal post-move board', () => {
    const score = (fen: string, from: string, to: string, cardId: string) => scorePlayerCheck(fen, { from: from as 'a1', to: to as 'e1' }, {}, 0, 0, undefined, undefined,
      [{ id: `${cardId}:owned`, cardId: cardId as never }]);
    const source = (result: ReturnType<typeof scorePlayerCheck>, id: string) => result?.operations.filter((op) => op.sourceId === `${id}:owned`);

    for (const [fen, expected] of [
      ['4k3/8/8/8/8/1P6/1B6/4R2K w - - 0 1', true], // b2 bishop with b3 shelter
      ['4k3/8/8/8/8/6P1/6B1/4R2K w - - 0 1', true], // g2 bishop with g3 shelter
      ['4k3/8/8/8/8/1P6/6B1/4R2K w - - 0 1', false], // mismatched shelter
      ['4k3/8/8/8/8/8/1B6/4R2K w - - 0 1', false], // no shelter
    ] as const) {
      const result = score(fen, 'e1', 'e4', 'fianchetto-watch')!;
      expect(!!source(result, 'fianchetto-watch')?.length).toBe(expected);
    }

    const connected = score('4k3/8/8/8/R7/8/8/4R2K w - - 0 1', 'e1', 'e4', 'connected-rooks')!;
    expect(source(connected, 'connected-rooks')?.map((op) => op.afterChips - op.beforeChips)).toEqual([25]);
    const blocked = score('4k3/8/8/8/R1B5/8/8/4R2K w - - 0 1', 'e1', 'e4', 'connected-rooks')!;
    expect(source(blocked, 'connected-rooks')).toEqual([]);

    const passers = score('7k/8/8/8/8/P1P1P1P1/8/5R1K w - - 0 1', 'f1', 'f8', 'passed-pawn-pride')!;
    expect(source(passers, 'passed-pawn-pride')?.map((op) => op.afterChips - op.beforeChips)).toEqual([90]); // Four passed, capped at three.
    const adjacentEnemyPawn = score('7k/8/8/3p4/8/P1P1P1P1/8/5R1K w - - 0 1', 'f1', 'f8', 'passed-pawn-pride')!;
    expect(source(adjacentEnemyPawn, 'passed-pawn-pride')?.map((op) => op.afterChips - op.beforeChips)).toEqual([60]); // d5 blocks c3/e3 only.

    const minors = score('4k3/8/8/8/8/8/NBN5/R6K w - - 0 1', 'a1', 'e1', 'minor-piece-harmony')!;
    expect(source(minors, 'minor-piece-harmony')?.map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([2]);
    const twoMinors = score('4k3/8/8/8/8/8/N7/R6K w - - 0 1', 'a1', 'e1', 'minor-piece-harmony')!;
    expect(source(twoMinors, 'minor-piece-harmony')).toEqual([]);

    const heavy = score('4k3/8/8/8/8/8/RQR5/R6K w - - 0 1', 'a1', 'e1', 'heavy-artillery')!;
    expect(source(heavy, 'heavy-artillery')?.map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([2]);
    const twoHeavy = score('4k3/8/8/8/8/8/7Q/R6K w - - 0 1', 'a1', 'e1', 'heavy-artillery')!;
    expect(source(twoHeavy, 'heavy-artillery')).toEqual([]);
  });

  it('checks Full Ranks, Pawn Shield and Royal Escort at their live-board thresholds', () => {
    const score = (fen: string, from: string, to: string, cardId: string) => scorePlayerCheck(fen, { from: from as 'b5', to: to as 'c7' }, {}, 0, 0, undefined, undefined,
      [{ id: `${cardId}:owned`, cardId: cardId as never }]);
    const source = (result: ReturnType<typeof scorePlayerCheck>, id: string) => result?.operations.filter((op) => op.sourceId === `${id}:owned`);
    const thirteen = '4k3/8/8/1N6/8/8/PPPPPPP1/RNBQ3K w - - 0 1';
    const fourteen = '4k3/8/8/1N6/8/8/PPPPPPPP/RNBQ3K w - - 0 1';
    expect(source(score(thirteen, 'b5', 'c7', 'full-ranks'), 'full-ranks')).toEqual([]);
    expect(source(score(fourteen, 'b5', 'c7', 'full-ranks'), 'full-ranks')?.map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([2]);
    const ninePawns = '4k3/8/8/1N6/8/P7/PPPPPPPP/RNBQ3K w - - 0 1';
    expect(source(score(ninePawns, 'b5', 'c7', 'pawn-shield'), 'pawn-shield')?.map((op) => op.afterChips - op.beforeChips)).toEqual([32]);

    const escort = scorePlayerCheck('4k3/8/8/8/8/8/6N1/4R1BK w - - 0 1', { from: 'e1', to: 'e4' }, {}, 0, 0, undefined, undefined,
      [{ id: 'royal-escort:owned', cardId: 'royal-escort' as never }])!;
    expect(source(escort, 'royal-escort')?.map((op) => op.afterMultiplier - op.beforeMultiplier)).toEqual([2]);
    const oneEscort = scorePlayerCheck('4k3/8/8/8/8/8/8/4R1BK w - - 0 1', { from: 'e1', to: 'e4' }, {}, 0, 0, undefined, undefined,
      [{ id: 'royal-escort:owned', cardId: 'royal-escort' as never }])!;
    expect(source(oneEscort, 'royal-escort')).toEqual([]);
  });

  it('scores Queen, move-range, pawn-population and material trials from legal post-move checks', () => {
    const f7 = scorePlayerCheck('4k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'f7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'scholar:owned', cardId: 'scholars-lesson' as never }])!;
    expect(f7.operations.filter((op) => op.sourceId === 'scholar:owned').map((op) => [op.kind, op.afterChips - op.beforeChips, op.afterMultiplier - op.beforeMultiplier])).toEqual([
      ['add-chips', 35, 0], ['add-multiplier', 0, 6],
    ]);
    const otherSeventh = scorePlayerCheck('4k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'scholar:owned', cardId: 'scholars-lesson' as never }])!;
    expect(otherSeventh.operations.filter((op) => op.sourceId === 'scholar:owned').map((op) => [op.kind, op.afterMultiplier - op.beforeMultiplier])).toEqual([['add-multiplier', 2]]);

    const rush = [{ id: 'rush:owned', cardId: 'rush-to-judgment' as never }];
    for (const moveNumber of [1, 5]) {
      const score = scorePlayerCheck('4k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined, rush, undefined, undefined, moveNumber)!;
      expect(score.operations.some((op) => op.sourceId === 'rush:owned')).toBe(true);
    }
    const outsideRange = scorePlayerCheck('4k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined, rush, undefined, undefined, 6)!;
    expect(outsideRange.operations.some((op) => op.sourceId === 'rush:owned')).toBe(false);
    expect(scorePlayerCheck('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', { from: 'a1', to: 'a2' }, {}, 0, 0, undefined, undefined, rush, undefined, undefined, 1)).toBeNull();

    const fewerWhitePawns = scorePlayerCheck('4k3/8/4Q3/ppp5/8/8/P7/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'gambit:owned', cardId: 'pawn-gambit' as never }])!;
    expect(fewerWhitePawns.operations.filter((op) => op.sourceId === 'gambit:owned').map((op) => op.kind)).toEqual(['add-chips', 'add-multiplier']);
    const equalPawns = scorePlayerCheck('4k3/8/4Q3/pp6/8/8/PP6/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'gambit:owned', cardId: 'pawn-gambit' as never }])!;
    expect(equalPawns.operations.some((op) => op.sourceId === 'gambit:owned')).toBe(false);

    const materialAdvantage = scorePlayerCheck('4k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'material:owned', cardId: 'material-edge' as never }])!;
    expect(materialAdvantage.operations.filter((op) => op.sourceId === 'material:owned').map((op) => op.kind)).toEqual(['add-chips', 'add-multiplier']);
    const onePointAdvantage = scorePlayerCheck('rb2k3/8/4Q3/8/8/8/8/4K3 w - - 0 1', { from: 'e6', to: 'e7' }, {}, 0, 0, undefined, undefined,
      [{ id: 'material:owned', cardId: 'material-edge' as never }])!;
    expect(onePointAdvantage.operations.some((op) => op.sourceId === 'material:owned')).toBe(false);
  });

  it('records whole-check effects in an actual scored capture transaction before mate doubling', () => {
    const army = createInitialArmy();
    const run: AnteRun = { ...createAnteRun('whole-check-transaction', 'playing'), turn: 'player', masterCards: [
      { id: 'tempo:owned', cardId: 'tempo' }, { id: 'spoils:owned', cardId: 'captured-spoils' },
    ] };
    const score = scorePlayerCheck('4k3/8/8/8/8/8/R3r3/4K3 w - - 0 1', { from: 'a2', to: 'e2' }, run.levels, 0, 0, army,
      { a2: 'white:r:a2', e1: 'white:k:e1' }, run.masterCards)!;
    const committed = recordPlayerMove(run, score, 'checkmate', 'whole-check:mate', null, 3, true);
    expect(committed.lastScore?.operations.map((op) => op.phase).slice(-4)).toEqual(['whole-check', 'whole-check', 'final', 'final']);
    expect(committed.lastScore?.operations.at(-1)).toMatchObject({ kind: 'double-points' });
    expect(committed.cash).toBe(3);
    expect(committed.score).toBe(score.points * 2);
    expect(recordPlayerMove(committed, score, 'checkmate', 'whole-check:mate', null, 3, true)).toBe(committed);
  });

  it('copies only at the copier position and safely no-ops for missing or self targets', () => {
    const piece = [{ name: 'Rook', type: 'r' as const, pieceId: 'rook:source', square: 'a2', chips: 0 }];
    const copy = (id: string, cardId: string) => ({ id, cardId: cardId as never });
    const rightMissing = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece, masterCards: [copy('copy:prag', 'praggnanandhaa-r')] });
    const selfLeftmost = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: piece, masterCards: [copy('copy:judit', 'judit-polgar')] });
    expect(rightMissing.operations.filter((operation) => operation.phase === 'master-card')).toEqual([]);
    expect(selfLeftmost.operations.filter((operation) => operation.phase === 'master-card')).toEqual([]);
  });

  it('applies True/False effects to actual legal capture and moved-King participating checkers', () => {
    const army = createInitialArmy();
    const captured = scorePlayerCheck('4k3/8/8/8/8/8/R3r3/4K3 w - - 0 1', { from: 'a2', to: 'e2' }, {}, 0, 0, army,
      { a2: 'white:r:a2', e1: 'white:k:e1' }, [{ id: 'true-rook:owned', cardId: 'rook-tempering' }, { id: 'false-rook:owned', cardId: 'false-rook' }]);
    expect(captured?.tags).toContain('capture');
    expect(captured?.operations.filter((operation) => operation.phase === 'master-card').map((operation) => [operation.sourceId, operation.targetId])).toEqual([
      ['true-rook:owned','white:r:a2'], ['false-rook:owned','white:r:a2'],
    ]);
    const movedKing = scorePlayerCheck('4k3/8/8/8/8/8/4K3/4R3 w - - 0 1', { from: 'e2', to: 'd2' }, {}, 0, 0, army,
      { e1: 'white:r:e1', e2: 'white:k:e1' }, [{ id: 'true-rook:owned', cardId: 'rook-tempering' }, { id: 'false-rook:owned', cardId: 'false-rook' }]);
    expect(movedKing?.pieceChips.map((piece) => piece.pieceId)).toEqual(expect.arrayContaining(['white:k:e1', 'white:r:e1']));
    expect(movedKing?.operations.filter((operation) => operation.phase === 'master-card').map((operation) => [operation.sourceId, operation.targetId])).toEqual([
      ['true-rook:owned','white:r:e1'], ['false-rook:owned','white:r:e1'],
    ]);
  });

  it('wires editions, auras and one bounded piece head by stable checker ID', () => {
    const categoryInput = category('Direct Check');
    const result = calculateCheckScore({ category: categoryInput, tags: ['direct'], level: 1, pieces: [{ name: 'Rook', type: 'r', pieceId: 'rook:17', square: 'e1', chips: 9, editionId: 'tempered', auraId: 'laminated', headId: 'red' }] });
    expect(result).toMatchObject({ chips: 27, multiplier: 21, points: 567 });
    expect(result.operations.filter((op) => op.targetId === 'rook:17').map((op) => op.sourceId)).toEqual([
      'rook:17', 'edition:rook:17', 'aura:rook:17', 'piece:rook:17:red-retrigger:rook:17',
      'edition:rook:17:red-retrigger:rook:17', 'aura:rook:17:red-retrigger:rook:17',
    ]);
  });

  it('restores May starter piece chips and feeds those exact values into the initial army', () => {
    expect(PIECE_BASE_CHIPS).toEqual({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 4 });
    const army = createInitialArmy();
    expect(['white:p:a2','white:n:b1','white:b:c1','white:r:a1','white:q:d1','white:k:e1'].map((id) => army.pieces[id].baseChips)).toEqual([1, 3, 3, 5, 9, 4]);
  });

  it('applies Natural +25 then Glass ×3 then Laminated +10 in the approved per-piece order', () => {
    const result = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Bishop', type: 'b', pieceId: 'bishop:a2', square: 'a2', chips: 3, editionId: 'glass', auraId: 'natural' }] });
    expect(result.operations.filter((operation) => operation.targetId === 'bishop:a2').map((operation) => [operation.sourceId, operation.kind, operation.afterChips, operation.afterMultiplier])).toEqual([
      ['bishop:a2', 'add-chips', 8, 1],
      ['edition:bishop:a2', 'multiply-multiplier', 8, 3],
      ['aura:bishop:a2', 'add-chips', 33, 3],
    ]);
    // Laminated uses the same independent aura slot; changing only the aura
    // proves its +10 is additive after Glass's multiplier operation.
    const laminated = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1,
      pieces: [{ name: 'Bishop', type: 'b', pieceId: 'bishop:a2', square: 'a2', chips: 3, editionId: 'glass', auraId: 'laminated' }] });
    expect(laminated.operations.filter((operation) => operation.targetId === 'bishop:a2').map((operation) => [operation.sourceId, operation.kind, operation.afterMultiplier])).toEqual([
      ['bishop:a2', 'add-chips', 1], ['edition:bishop:a2', 'multiply-multiplier', 3], ['aura:bishop:a2', 'add-multiplier', 13],
    ]);
    expect(laminated).toMatchObject({ chips: 8, multiplier: 13, points: 104 });
  });

  it('finishes one checker including its ordered Master Card and Red Head repeat before the next checker', () => {
    const result = calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1,
      // Deliberately reversed input order: deterministic board-square ordering is authoritative.
      pieces: [
        { name: 'Second Rook', type: 'r', pieceId: 'rook:h2', square: 'h2', chips: 9 },
        { name: 'First Rook', type: 'r', pieceId: 'rook:a2', square: 'a2', chips: 5, auraId: 'natural', headId: 'red' },
      ], masterCards: [{ id: 'true-rook', cardId: 'rook-tempering' }] });
    expect(result.operations.filter((operation) => operation.phase === 'piece' || operation.phase === 'master-card').map((operation) => [operation.targetId, operation.sourceId])).toEqual([
      ['rook:a2','rook:a2'], ['rook:a2','aura:rook:a2'], ['rook:a2','true-rook'],
      ['rook:a2','piece:rook:a2:red-retrigger:rook:a2'], ['rook:a2','aura:rook:a2:red-retrigger:rook:a2'], ['rook:a2','true-rook:red-retrigger:rook:a2'],
      ['rook:h2','rook:h2'], ['rook:h2','true-rook'],
    ]);
    expect(result).toMatchObject({ chips: 134, multiplier: 1, points: 134 });
  });

  it('rejects duplicate checker IDs and unsafe arithmetic', () => {
    expect(() => calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [{ name: 'R1', type: 'r', pieceId: 'same', chips: 3 }, { name: 'R2', type: 'r', pieceId: 'same', chips: 4 }] })).toThrow(/Duplicate checking piece ID/);
    expect(() => calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1000, pieces: [{ name: 'Rook', type: 'r', chips: 1_000_000_000 }] })).toThrow(RangeError);
  });

  it('uses the persistent recruited checker ID and its independent value in the actual run adapter', () => {
    const army = createInitialArmy();
    const result = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, army, { a1: 'white:r:a1' })!;
    expect(result.pieceChips).toMatchObject([{ pieceId: 'white:r:a1', square: 'e1', chips: 5 }]);
    expect(result.operations.some((operation) => operation.sourceId === 'white:r:a1' && operation.targetId === 'white:r:a1')).toBe(true);
  });

  it('keeps distinct identities and chip values for same-type checking Queens after promotion', () => {
    const army = createInitialArmy();
    const extended = { ...army, pieces: { ...army.pieces,
      'queen:stationary': { id: 'queen:stationary', type: 'q' as const, baseChips: 17, modifierIds: [], status: 'deployed' as const, acquisitionPrice: 0, sellPrice: 0, provenance: 'market' as const },
      'pawn:promoted': { id: 'pawn:promoted', type: 'p' as const, baseChips: 7, modifierIds: [], status: 'deployed' as const, acquisitionPrice: 0, sellPrice: 0, provenance: 'market' as const },
    } };
    const result = scorePlayerCheck('8/Q2Pk3/8/8/8/8/8/7K w - - 0 1', { from: 'd7', to: 'd8', promotion: 'q' }, {}, 0, 0, extended, { a7: 'queen:stationary', d8: 'pawn:promoted' })!;
    expect(result.category).toBe('Promotion Check');
    expect(result.pieceChips).toEqual([
      { name: 'Q on a7 · queen:stationary', chips: 17, pieceId: 'queen:stationary', square: 'a7' },
      { name: 'Q on d8 · pawn:promoted', chips: 7, pieceId: 'pawn:promoted', square: 'd8' },
    ]);
    expect(result.operations.filter((op) => op.phase === 'piece').map((op) => [op.sourceId,op.targetId,op.afterChips])).toEqual([
      ['queen:stationary','queen:stationary',52], ['pawn:promoted','pawn:promoted',59],
    ]);
  });

  it('keeps existing Master Card identity ordering without granting unsupported prototype offers', () => {
    const base: AnteRun = { ...createAnteRun(), phase: 'shop', cash: 20, offers: [
      { id: 'scholar', name: 'File Scholar', price: 6, description: '', kind: 'master-card' as const, cardId: 'file-scholar' as const },
      { id: 'capture', name: 'Capture Focus', price: 6, description: '', kind: 'master-card' as const, cardId: 'capture-focus' as const },
    ] };
    expect(purchaseShopOffer(base, 'scholar')).toMatchObject({ cash: base.cash, masterCards: base.masterCards, offers: base.offers });
    let run: AnteRun = { ...base, masterCards: [
      { id: 'file-scholar:0:scholar', cardId: 'file-scholar' },
      { id: 'capture-focus:0:capture', cardId: 'capture-focus' },
    ] };
    expect(run.masterCards.map((card) => card.id)).toEqual(['file-scholar:0:scholar','capture-focus:0:capture']);
    run = reorderMasterCard(run, 'capture-focus:0:capture', -1);
    expect(run.masterCards.map((card) => card.cardId)).toEqual(['capture-focus','file-scholar']);
    expect(reorderMasterCard(run, 'missing', 1)).toBe(run);
  });
});
