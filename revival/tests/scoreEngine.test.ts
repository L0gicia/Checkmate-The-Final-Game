import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';
import { calculateCheckScore } from '../src/roguelike/scoreEngine';
import { createAnteRun, purchaseShopOffer, reorderMasterCard, scorePlayerCheck, type AnteRun } from '../src/roguelike/anteRun';
import { createInitialArmy, PIECE_BASE_CHIPS } from '../src/roguelike/army';

const category = (name: string) => CHECK_CATEGORIES.find((item) => item.name === name)!;
describe('typed attributed scoring engine', () => {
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
