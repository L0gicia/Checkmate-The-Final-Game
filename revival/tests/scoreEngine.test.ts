import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';
import { calculateCheckScore } from '../src/roguelike/scoreEngine';
import { createAnteRun, purchaseShopOffer, reorderMasterCard, scorePlayerCheck, type AnteRun } from '../src/roguelike/anteRun';
import { createInitialArmy } from '../src/roguelike/army';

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
    expect(cross).toMatchObject({ category: 'Direct Check', tags: ['direct','capture'], chips: 26, multiplier: 2, points: 52 });
    const epCross = scorePlayerCheck('4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', { from: 'e5', to: 'f6' }, {}, 0, 0, army, { e1: 'rook:ep', e5: 'pawn:ep' })!;
    expect(epCross).toMatchObject({ category: 'En Passant Check', tags: ['capture','discovered','en-passant'], chips: 143, multiplier: 13, points: 1859 });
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

  it('wires editions, auras and one bounded piece head by stable checker ID', () => {
    const categoryInput = category('Direct Check');
    const result = calculateCheckScore({ category: categoryInput, tags: ['direct'], level: 1, pieces: [{ name: 'Rook', type: 'r', pieceId: 'rook:17', square: 'e1', chips: 9, editionId: 'tempered', auraId: 'laminated', headId: 'red' }] });
    expect(result).toMatchObject({ chips: 27, multiplier: 5, points: 135 });
    expect(result.operations.filter((op) => op.targetId === 'rook:17').map((op) => op.sourceId)).toEqual([
      'rook:17', 'edition:rook:17', 'aura:rook:17', 'piece:rook:17:red-retrigger:rook:17',
      'edition:rook:17:red-retrigger:rook:17', 'aura:rook:17:red-retrigger:rook:17',
    ]);
  });

  it('rejects duplicate checker IDs and unsafe arithmetic', () => {
    expect(() => calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1, pieces: [{ name: 'R1', type: 'r', pieceId: 'same', chips: 3 }, { name: 'R2', type: 'r', pieceId: 'same', chips: 4 }] })).toThrow(/Duplicate checking piece ID/);
    expect(() => calculateCheckScore({ category: category('Direct Check'), tags: ['direct'], level: 1000, pieces: [{ name: 'Rook', type: 'r', chips: 1_000_000_000 }] })).toThrow(RangeError);
  });

  it('uses the persistent recruited checker ID and its independent value in the actual run adapter', () => {
    const army = createInitialArmy();
    const result = scorePlayerCheck('4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0, army, { a1: 'white:r:a1' })!;
    expect(result.pieceChips).toMatchObject([{ pieceId: 'white:r:a1', square: 'e1', chips: 6 }]);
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

  it('purchases genuine Master Card instances once and reorders trigger state independently of display sorting', () => {
    let run: AnteRun = { ...createAnteRun(), phase: 'shop', cash: 20, offers: [
      { id: 'scholar', name: 'File Scholar', price: 6, description: '', kind: 'master-card' as const, cardId: 'file-scholar' as const },
      { id: 'capture', name: 'Capture Focus', price: 6, description: '', kind: 'master-card' as const, cardId: 'capture-focus' as const },
    ] };
    run = purchaseShopOffer(run, 'scholar');
    run = purchaseShopOffer(run, 'capture');
    expect(run.masterCards.map((card) => card.id)).toEqual(['file-scholar:0:scholar','capture-focus:0:capture']);
    expect(run.cash).toBe(8);
    expect(purchaseShopOffer(run, 'scholar')).toBe(run);
    run = reorderMasterCard(run, 'capture-focus:0:capture', -1);
    expect(run.masterCards.map((card) => card.cardId)).toEqual(['capture-focus','file-scholar']);
    expect(reorderMasterCard(run, 'missing', 1)).toBe(run);
  });
});
