import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES, scoreCheck } from '../src/roguelike/checkScore';
import { createInitialArmy, repositionDeployedPiece, benchPiece, clonePiece, sellReservePiece, destroyReservePiece, applyMoveIdentity, activeBoardIds, armyAtEncounterStart } from '../src/roguelike/army';
import * as armyModule from '../src/roguelike/army';
import { createAnteRun, recordPlayerMove, recordEngineOutcome, continueCashOut, scorePlayerCheck, SHOP_OFFERS, CONSUMABLE_DEFINITIONS, buyPack, choosePackConsumables, chooseMasterPackCards, getAnteVoucherOffer } from '../src/roguelike/anteRun';
import { PIECE_EDITIONS } from '../src/roguelike/scoreEngine';
import * as anteRunModule from '../src/roguelike/anteRun';
import { calculateCheckScore } from '../src/roguelike/scoreEngine';
import { encounterAt } from '../src/roguelike/progression';
import { classifyCheckMove } from '../src/roguelike/classifyCheck';
import { commitSoloPlayerMove } from '../src/roguelike/soloMove';
import { seededValue } from '../src/roguelike/seeded';
import { Chess, type Square } from 'chess.js';

/**
 * Owner-approved restoration contract. These are intentionally written before
 * gameplay changes. Expected-red cases document concrete gaps at frozen
 * candidate 228a449; no production behavior is changed by this file.
 */
describe('approved scoring contract', () => {
  it('keeps the approved category examples legal, with the Cross and capture-only contrast distinct', () => {
    const fixtures: Array<{ fen: string; from: Square; to: Square; promotion?: 'q'; san: string; blackKing: Square; whiteInitiallyChecked?: boolean }> = [
      { fen: '4k3/8/8/8/8/8/3R4/K7 w - - 0 1', from: 'd2', to: 'e2', san: 'Re2+', blackKing: 'e8' },
      { fen: '3k4/8/8/8/8/8/3p4/K2R4 w - - 0 1', from: 'd1', to: 'd2', san: 'Rxd2+', blackKing: 'd8' },
      { fen: '4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1', from: 'b5', to: 'e2', san: 'Be2+', blackKing: 'h5', whiteInitiallyChecked: true },
      { fen: '4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1', from: 'b5', to: 'e8', san: 'Bxe8+', blackKing: 'h5', whiteInitiallyChecked: true },
      { fen: '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1', from: 'a1', to: 'd4', san: 'Ba1xd4#', blackKing: 'h8' },
      { fen: 'NK2N3/8/N3k3/8/8/8/8/8 w - - 0 1', from: 'a8', to: 'c7', san: 'Na8c7+', blackKing: 'e6' },
    ];
    for (const fixture of fixtures) {
      const game = new Chess(fixture.fen);
      expect(game.attackers(fixture.blackKing, 'w'), fixture.fen).toHaveLength(0);
      expect(game.isCheck(), fixture.fen).toBe(Boolean(fixture.whiteInitiallyChecked));
      const move = game.move({ from: fixture.from, to: fixture.to, ...(fixture.promotion ? { promotion: fixture.promotion } : {}) });
      expect(move?.san, fixture.fen).toBe(fixture.san);
    }
  });

  it('uses the approved ten-category priority and exact level-one profiles', () => {
    expect.soft(CHECK_CATEGORIES.map((x) => x.name)).toEqual([
      'Direct Check', 'Discovered Check', 'Double Check', 'Promotion Check',
      'Castling Check', 'Cross Check', 'En Passant Check',
      'Singly Disambiguated Check', 'Doubly Disambiguated Check',
      'Doubly Disambiguated Bishop Capture Mate',
    ]);
    expect.soft(CHECK_CATEGORIES.map(({ baseChips, baseMultiplier, chipsPerLevel, multiplierPerLevel }) => [baseChips, baseMultiplier, chipsPerLevel, multiplierPerLevel])).toEqual([
      [5, 1, 10, 1], [30, 3, 20, 2], [30, 4, 30, 3], [35, 4, 15, 2], [60, 7, 30, 3],
      [100, 8, 40, 4], [120, 12, 35, 3], [140, 14, 40, 4], [160, 16, 50, 3], [200, 20, 100, 10],
    ]);
  });

  it('routes legal examples through classification and scoring for each of the ten approved profiles', () => {
    const cases: Array<{ fen: string; from: Square; to: Square; promotion?: 'q'; category: string }> = [
      { fen: '4k3/8/8/8/8/8/3R4/K7 w - - 0 1', from: 'd2', to: 'e2', category: 'Direct Check' },
      { fen: '4k3/8/8/8/8/8/4N3/4R2K w - - 0 1', from: 'e2', to: 'd4', category: 'Discovered Check' },
      { fen: '4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', from: 'e2', to: 'h5', category: 'Double Check' },
      { fen: '4k3/P7/8/8/8/8/8/4K3 w - - 0 1', from: 'a7', to: 'a8', promotion: 'q', category: 'Promotion Check' },
      { fen: '5k2/8/8/8/8/8/8/4K2R w K - 0 1', from: 'e1', to: 'g1', category: 'Castling Check' },
      { fen: '4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1', from: 'b5', to: 'e2', category: 'Cross Check' },
      { fen: '8/8/8/k3Pp1R/8/8/8/K7 w - f6 0 1', from: 'e5', to: 'f6', category: 'En Passant Check' },
      { fen: '8/8/8/8/4k3/8/8/KN1N4 w - - 0 1', from: 'b1', to: 'c3', category: 'Singly Disambiguated Check' },
      { fen: '7k/B7/6K1/8/3p4/8/8/B5B1 w - - 0 1', from: 'a1', to: 'd4', category: 'Doubly Disambiguated Check' },
      { fen: '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1', from: 'a1', to: 'd4', category: 'Doubly Disambiguated Bishop Capture Mate' },
    ];
    for (const item of cases) {
      const classified = classifyCheckMove(item.fen, { from: item.from, to: item.to, ...(item.promotion ? { promotion: item.promotion } : {}) });
      expect.soft(classified.status, `${item.category} legal classifier case`).toBe('check');
      if (classified.status === 'check' && item.category === 'Singly Disambiguated Check') expect.soft(classified.move.san).toBe('Nbc3+');
      if (classified.status === 'check' && item.category === 'Doubly Disambiguated Check') {
        expect.soft(classified.move.san).toBe('Ba1xd4+');
        expect.soft(new Chess(classified.move.after).isCheckmate()).toBe(false);
      }
      if (classified.status === 'check' && item.category === 'Doubly Disambiguated Bishop Capture Mate') expect.soft(new Chess(classified.move.after).isCheckmate()).toBe(true);
      const scored = scorePlayerCheck(item.fen, { from: item.from, to: item.to, ...(item.promotion ? { promotion: item.promotion } : {}) }, {});
      expect.soft(scored?.primaryCategory, item.category).toBe(item.category);
    }
  });

  it('keeps capture as an independent +15 chips/+1 multiplier bonus at level one', () => {
    const scored = scorePlayerCheck(
      '3k4/8/8/8/8/8/3p4/K2R4 w - - 0 1', { from: 'd1', to: 'd2' }, {},
    );
    expect.soft(scored?.primaryCategory).toBe('Direct Check');
    expect.soft(scored).toMatchObject({ captureBonus: { chips: 15, multiplier: 1 } });
    expect.soft(scored?.tags).toContain('capture');
    const upgraded = scorePlayerCheck(
      '3k4/8/8/8/8/8/3p4/K2R4 w - - 0 1', { from: 'd1', to: 'd2' }, { 'Direct Check': 1, 'Capture Check': 3 },
    );
    expect.soft(upgraded).toMatchObject({ captureBonus: { chips: 45, multiplier: 3 } });
  });

  it('keeps a moved piece in a discovered-check trace and records the actual checker IDs', () => {
    const army = createInitialArmy();
    const result = scorePlayerCheck('4k3/8/8/8/8/8/4N3/4R2K w - - 0 1', { from: 'e2', to: 'd4' }, {}, 0, 0, army, { e1: 'rook-e1', e2: 'knight-e2' });
    expect.soft(result?.primaryCategory).toBe('Discovered Check');
    expect.soft(result?.pieceChips.map((piece) => piece.pieceId)).toEqual(expect.arrayContaining(['rook-e1', 'knight-e2']));
  });

  it('decrements four check opportunities and the ordinary 100-White-move allowance', () => {
    const run = createAnteRun('owner-contract', 'playing');
    expect.soft(run).toMatchObject({ checksLeft: 4, movesLeft: 100, moveAllowance: 100 });
    const check = scoreCheck(CHECK_CATEGORIES[0], 1, []);
    const afterCheck = recordPlayerMove(run, check, 'live', 'contract-check-1');
    expect.soft(afterCheck).toMatchObject({ movesLeft: 99 });
    expect.soft((afterCheck as typeof afterCheck & { checksLeft?: number }).checksLeft).toBe(3);
    const noCheck = recordPlayerMove({ ...afterCheck, turn: 'player' }, null, 'live', 'contract-quiet-1');
    expect.soft(noCheck).toMatchObject({ movesLeft: 98 });
    expect.soft((noCheck as typeof noCheck & { checksLeft?: number }).checksLeft).toBe(3);
  });

  it('resolves move score before boundary exhaustion and doubles the fully resolved mate score', () => {
    const run = { ...createAnteRun('mate-boundary', 'playing'), checksLeft: 1, movesLeft: 1, goal: 10 };
    const base = scoreCheck(CHECK_CATEGORIES[0], 1, []);
    const mate = recordPlayerMove(run, base, 'checkmate', 'mate-on-last-check');
    expect.soft(mate.phase).toBe('cashout');
    expect.soft(mate.score).toBe((base?.total ?? 0) * 2);
    expect.soft(mate.lastScore?.operations.at(-1)).toMatchObject({ kind: 'double-points', sourceId: 'final:checkmate-double' });
    expect.soft((mate as typeof mate & { checksLeft?: number }).checksLeft).toBe(0);
    expect.soft(mate.movesLeft).toBe(0);
    const missedMate = recordPlayerMove({ ...run, goal: 100 }, base, 'checkmate', 'mate-below-quota');
    expect(missedMate.phase).toBe('lost');
    const nonterminalLastMove = recordPlayerMove({ ...run, movesLeft: 1, goal: 100 } as typeof run, base, 'live', 'ordinary-last-move');
    expect(nonterminalLastMove.phase).toBe('playing'); // pending engine reply resolves move-50 outcome
    expect.soft(recordEngineOutcome(nonterminalLastMove, 'live', 'reply-after-move-50').phase).toBe('lost');
    const lastCheck = recordPlayerMove({ ...run, goal: base?.total ?? 1, movesLeft: 1 }, base, 'live', 'fourth-check-quota');
    expect(lastCheck.score).toBe(base?.total);
    expect(recordEngineOutcome({ ...lastCheck, turn: 'engine' }, 'live', 'engine-after-final-check').phase).toBe('cashout');
  });

  it('does not apply one committed score or move twice when the same event is redelivered', () => {
    const run = { ...createAnteRun('idempotency', 'playing'), checksLeft: 2 };
    const check = scoreCheck(CHECK_CATEGORIES[0], 1, []);
    const once = recordPlayerMove(run, check, 'live', 'same-event');
    const duplicate = recordPlayerMove({ ...once, turn: 'player' }, check, 'live', 'same-event');
    expect(duplicate.score).toBe(once.score);
    expect(duplicate.movesLeft).toBe(once.movesLeft);
    expect((duplicate as typeof duplicate & { checksLeft?: number }).checksLeft).toBe((once as typeof once & { checksLeft?: number }).checksLeft);
  });

  it('advances a draw without adding match-end cash and preserves capture cash already earned', () => {
    const run = { ...createAnteRun('draw-cash', 'playing'), cash: 9 };
    const drawn = recordPlayerMove(run, null, 'draw', 'draw-event');
    expect.soft(drawn.phase).toBe('cashout');
    expect.soft(drawn.cash).toBe(9);
    expect.soft(drawn.cashOut).toBe(0);
  });

  it('advances an engine-reply draw with zero payout and reload-safe cashout state', () => {
    const run = { ...createAnteRun('engine-draw-contract', 'playing'), turn: 'engine' as const, cash: 12 };
    const drawn = recordEngineOutcome(run, 'draw', 'engine-draw-1');
    expect(drawn).toMatchObject({ phase: 'cashout', cash: 12, cashOut: 0, cashOutBreakdown: { total: 0 }, turn: 'done' });
    const continued = continueCashOut(drawn);
    expect(continued).toMatchObject({ phase: 'shop', cash: 12 });
    expect(continueCashOut(continued)).toBe(continued);
  });

  it('credits the owner-approved capture values once at the capture event', () => {
    for (const [piece, payout] of [['p', 1], ['n', 1], ['b', 1], ['r', 2], ['q', 3]] as const) {
      const fen = `3k4/8/8/8/8/8/3${piece}4/K2R4 w - - 0 1`;
      const board = new Chess(fen);
      const game = {
        fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(),
        outcome: () => board.isCheckmate() ? 'checkmate' as const : board.isDraw() ? 'draw' as const : null,
        move: (from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') => {
          try {
            const moved = board.move({ from, to, ...(promotion ? { promotion } : {}) });
            return { before: moved.before, from: moved.from, to: moved.to, promotion: moved.promotion, captured: moved.captured, san: moved.san, flags: moved.flags };
          } catch { return null; }
        },
        removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo(),
      };
      const run = { ...createAnteRun(`capture-${piece}`, 'playing'), encounterStartFen: fen, boardIds: { d1: 'white:r:h1', d2: `black:0:${piece}:d2` } };
      const committed = commitSoloPlayerMove(run, game, 'd1', 'd2', undefined, `capture-${piece}-event`);
      expect.soft(committed?.move.flags).toContain('c');
      expect.soft(committed?.run.cash, `capturing a ${piece} earns $${payout}`).toBe(payout);
      expect.soft(commitSoloPlayerMove(committed!.run, game, 'd2', 'd3', undefined, `capture-${piece}-event`)).toBeNull();
    }
  });

  it('uses chess.js captured type for moved back-rank and promoted pieces and en passant', () => {
    const cases = [
      { fen: 'k3r3/8/8/8/8/8/8/4R2K w - - 0 1', from: 'e1' as Square, to: 'e8' as Square, id: 'black:0:back:h8', payout: 2 },
      { fen: 'k3q3/8/8/8/8/8/8/4R2K w - - 0 1', from: 'e1' as Square, to: 'e8' as Square, id: 'black:0:pawn:e7', payout: 3 },
      { fen: '4k3/8/8/3pP3/8/8/8/K7 w - d6 0 1', from: 'e5' as Square, to: 'd6' as Square, id: 'black:0:pawn:d5', payout: 1 },
    ];
    for (const [i, fixture] of cases.entries()) {
      const board = new Chess(fixture.fen);
      const game = {
        fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(),
        outcome: () => board.isCheckmate() ? 'checkmate' as const : board.isDraw() ? 'draw' as const : null,
        move: (from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') => {
          try { const moved = board.move({ from, to, ...(promotion ? { promotion } : {}) }); return { before: moved.before, from: moved.from, to: moved.to, promotion: moved.promotion, captured: moved.captured, san: moved.san, flags: moved.flags }; }
          catch { return null; }
        }, removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo(),
      };
      const run = { ...createAnteRun(`captured-type-${i}`, 'playing'), boardIds: { [fixture.from]: fixture.fen.includes('d6') ? 'white:p:e2' : 'white:r:h1', [fixture.to]: fixture.fen.includes('d6') ? undefined as never : fixture.id, ...(fixture.fen.includes('d6') ? { d5: fixture.id } : {}) } };
      const committed = commitSoloPlayerMove(run, game, fixture.from, fixture.to, undefined, `captured-type-event-${i}`);
      expect(committed?.run.cash).toBe(fixture.payout);
      expect(commitSoloPlayerMove(committed!.run, game, fixture.from, fixture.to, undefined, `captured-type-event-${i}`)).toBeNull();
    }
  });

  it('commits a previewed ordinary Skip Tag once and rejects Boss skips', () => {
    const skip = (anteRunModule as unknown as { skipBlind?: (run: ReturnType<typeof createAnteRun>, eventId: string) => ReturnType<typeof createAnteRun> }).skipBlind;
    expect(skip).toBeTypeOf('function');
    if (!skip) return;
    const ordinary = createAnteRun('skip-ordinary', 'prep');
    const offer = ordinary.skipTagOffers.find((item) => item.encounterIndex === ordinary.encounterIndex)!;
    const advanced = skip(ordinary, `skip:${offer.id}`);
    expect(advanced).toMatchObject({ encounterIndex: 1, phase: 'prep', skippedEncounters: 1, skipTagReceipts: [expect.objectContaining({ offerId: offer.id, tagId: offer.tagId })] });
    expect(skip(advanced, `skip:${offer.id}`)).toBe(advanced);
    const boss = { ...ordinary, encounterIndex: 2, match: 'Boss' as const };
    const rejected = skip(boss, 'skip-boss-once');
    expect(rejected.encounterIndex).toBe(2);
    expect(rejected.phase).toBe('prep');
    expect(rejected.cash).toBe(boss.cash);
    expect(rejected.cashOut).toBe(boss.cashOut);
    expect(rejected.message).toContain('Boss encounters cannot be skipped');
  });

  it('preserves intentional Red Head retrigger and multiple checker contributions exactly once each', () => {
    const direct = CHECK_CATEGORIES[0];
    const scored = calculateCheckScore({
      category: direct, tags: ['direct'], level: 1,
      pieces: [
        { name: 'Rook', type: 'r', pieceId: 'rook-a', square: 'e2', chips: 5, headId: 'red' },
        { name: 'Bishop', type: 'b', pieceId: 'bishop-b', square: 'b5', chips: 3 },
      ],
    });
    expect(scored.total).toBe(18); // 5 category + 5 rook + intentional 5 repeat + 3 second checker
    expect(scored.operations.some((operation) => operation.sourceId === 'piece:rook-a:red-retrigger:rook-a')).toBe(true);
    expect(scored.operations.filter((operation) => operation.targetId === 'rook-a')).toHaveLength(2);
  });

  it('repeats ordered modifier and eligible Master Card effects for Red Head once', () => {
    const result = calculateCheckScore({ category: CHECK_CATEGORIES[0], tags: ['direct', 'discovered'], level: 1,
      pieces: [{ name: 'Rook', type: 'r', pieceId: 'red-rook', square: 'e2', chips: 5, editionId: 'tempered', auraId: 'laminated', headId: 'red' }],
      masterCards: [{ id: 'rook-card', cardId: 'rook-tempering' }, { id: 'scholar-card', cardId: 'file-scholar' }] });
    const repeated = result.operations.filter((operation) => operation.sourceId.includes(':red-retrigger:red-rook'));
    expect(repeated.map((operation) => operation.sourceLabel)).toEqual(expect.arrayContaining(['Rook', 'Tempered edition', 'Laminated aura', 'The True Rook', 'File Scholar']));
    expect(repeated.filter((operation) => operation.sourceId.startsWith('rook-card:'))).toHaveLength(1);
    expect(repeated.filter((operation) => operation.sourceId.startsWith('scholar-card:'))).toHaveLength(1);
  });

  it('counts two distinct owned Master Card instances as intentional effects, not event duplicates', () => {
    const result = calculateCheckScore({
      category: CHECK_CATEGORIES[0], tags: ['direct'], level: 1,
      pieces: [{ name: 'Rook', type: 'r', pieceId: 'rook-a', square: 'e2', chips: 5 }],
      masterCards: [{ id: 'card-one', cardId: 'rook-tempering' }, { id: 'card-two', cardId: 'rook-tempering' }],
    });
    expect(result.operations.filter((operation) => operation.phase === 'master-card' && operation.targetId === 'rook-a')).toHaveLength(2);
    expect(result.total).toBe(5 + 5 + 20 + 20);
  });

  it('offers the source-named Chessvolution Chaturanga card as the approved independent Capture bonus level upgrade', () => {
    const use = (anteRunModule as unknown as { useConsumable: typeof import('../src/roguelike/anteRun').useConsumable }).useConsumable;
    const run = { ...createAnteRun('chaturanga-level', 'prep'), phase: 'shop' as const, consumables: ['Chessvolution: Chaturanga Study'] as never[] };
    expect.soft(CONSUMABLE_DEFINITIONS).toHaveProperty('Chessvolution: Chaturanga Study');
    expect(SHOP_OFFERS).toContainEqual(expect.objectContaining({ kind: 'consumable', consumable: 'Chessvolution: Chaturanga Study' }));
    const upgraded = use(run, 0);
    expect.soft(upgraded.levels['Capture Bonus']).toBe(2);
    expect.soft(upgraded.consumables).toEqual([]);
  });
});

describe('approved market instance contracts', () => {
  it('preserves declared Normal, Jumbo and Mega pack offer/pick counts and prices', () => {
    const packs = (anteRunModule as unknown as { PACK_SIZE_DEFINITIONS?: readonly { name: string; offerCount: number; chooseCount: number; price: number }[] }).PACK_SIZE_DEFINITIONS;
    expect(packs, 'pack size must be represented separately from pack family and protected shop slot').toBeDefined();
    if (!packs) return;
    expect(packs).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Normal', offerCount: 3, chooseCount: 1, price: 4 }),
      expect.objectContaining({ name: 'Jumbo', offerCount: 5, chooseCount: 1, price: 6 }),
      expect.objectContaining({ name: 'Mega', offerCount: 5, chooseCount: 2, price: 8 }),
    ]));
  });

  it('uses independently selected pack size to set exact real offer count, price and atomic pick count', () => {
    const seed = Array.from({ length: 1000 }, (_, i) => `pack-size-contract-${i}`).find((value) => Math.floor(seededValue(value, 'pack-size', 0) * 3) === 2)!;
    const cleared = recordEngineOutcome({ ...createAnteRun(seed, 'prep'), phase: 'playing', turn: 'engine', score: encounterAt(0).goal }, 'live', 'pack-size-clear');
    const base = { ...continueCashOut(cleared), cash: 30 };
    const slot = base.packSlots[0];
    expect(slot.sizeId).toBe('mega');
    const shop = base;
    const opened = buyPack(shop, slot.id);
    expect(opened).toMatchObject({ phase: 'pack', cash: 22 });
    if (slot.family === 'master-cards') {
      expect(opened.packMasterOffers).toHaveLength(5);
      const selected = [...opened.packMasterOffers.filter((item, index, all) => all.findIndex((candidate) => candidate.cardId === item.cardId) === index)].slice(0, 2);
      expect(selected).toHaveLength(2);
      const done = chooseMasterPackCards(opened, slot.id, selected);
      expect(done.masterCards.map((card) => card.cardId)).toEqual(selected.map((item) => item.cardId));
      expect(done.packSlots[0]).toMatchObject({ status: 'sold', masterChoices: selected });
    } else {
      expect(opened.packOffers).toHaveLength(5);
      expect(opened.packOffers).not.toContain('Recruitment: Reserve Knight');
      expect(opened.packOffers).not.toContain('Cards of Chess: Sacrifice Pair');
      expect(opened.packOffers).not.toContain('Cards of Chess: Sacrifice Trio');
      const tooFew = choosePackConsumables(opened, slot.id, [opened.packOffers[0]]);
      expect(tooFew).toBe(opened);
      const selected = opened.packOffers.slice(0, 2);
      const done = choosePackConsumables(opened, slot.id, selected);
      expect(done.consumables).toEqual(selected);
      expect(done.heldConsumableIds).toHaveLength(2);
      expect(done.packSlots[0]).toMatchObject({ status: 'sold', choices: selected });
    }
  });

  it('does not synthesize a voucher identity for a new ante or migration fallback', () => {
    const select = (anteRunModule as unknown as { getAnteVoucherOffer?: (run: ReturnType<typeof createAnteRun>) => { id: string } | null }).getAnteVoucherOffer;
    expect(select).toBeTypeOf('function');
    if (!select) return;
    const base = { ...createAnteRun('voucher-per-ante', 'prep'), phase: 'shop' as const, cash: 20 };
    const firstAnte = [0, 1, 2].map((encounterIndex) => select({ ...base, ante: 1, encounterIndex }));
    expect(firstAnte).toEqual([null, null, null]);
    expect(base.anteVoucherOfferId).toBe('');
    expect(base.randomCounters.voucher).toBeUndefined();
    const rerolled = anteRunModule.rerollShop(base);
    expect(select(rerolled)).toBeNull();
    const nextAnte = select({ ...base, ante: 2, encounterIndex: 3 });
    expect(nextAnte).toBeNull();
    const purchased = anteRunModule.buyVoucherOffer(base, 'savings-voucher:ante:1');
    expect(purchased.anteVoucherSold).toBe(false);
    expect(purchased.cash).toBe(base.cash);
    expect(anteRunModule.rerollShop(purchased).anteVoucherOfferId).toBe('');
    const nextBlind = anteRunModule.leaveShop(purchased);
    expect(nextBlind.anteVoucherOfferId).toBe('');
    expect(nextBlind.randomCounters.voucher).toBeUndefined();
    const nextShop = continueCashOut(recordEngineOutcome({ ...anteRunModule.beginEncounter(nextBlind), turn: 'engine', score: nextBlind.goal }, 'live', 'voucher-second-shop'));
    expect(getAnteVoucherOffer(nextShop)).toBeNull();
    expect(nextShop.anteVoucherSold).toBe(false);
  });
});

describe('approved lineup and Glass contract', () => {
  it('allows free legal setup movement through rank three while preserving the same ID', () => {
    const army = createInitialArmy();
    const result = repositionDeployedPiece(army, 'white:r:h1', 'h3');
    expect.soft(result).not.toHaveProperty('error');
    if (!('error' in result)) {
      expect.soft(result.army.lineup.h3).toBe('white:r:h1');
      expect.soft(result.army.lineup.h1).toBeUndefined();
      expect.soft(result.army.reserveIds).toEqual([]);
    }
  });

  it('blocks the revival-only recruit wrapper at the reducer boundary', () => {
    const purchase = (anteRunModule as unknown as { purchaseRecruitAt?: (run: ReturnType<typeof createAnteRun>, offerId: string, square: Square, eventId: string) => ReturnType<typeof createAnteRun> }).purchaseRecruitAt;
    expect(purchase).toBeTypeOf('function');
    if (!purchase) return;
    const offer = SHOP_OFFERS.find((candidate) => candidate.kind === 'recruit');
    expect(offer).toBeDefined();
    if (!offer) return;
    const run = { ...createAnteRun('recruit-square', 'prep'), phase: 'shop' as const, cash: offer.price + 2, offers: [offer] };
    const blocked = purchase(run, offer.id, 'h3', 'recruit-once');
    expect(blocked.cash).toBe(run.cash);
    expect(blocked.army).toBe(run.army);
    expect(blocked.army.lineup.h3).toBeUndefined();
    expect(Object.keys(blocked.army.pieces)).toHaveLength(16);
  });

  it('uses a stable held-item ID and event ID so replay cannot consume the next card', () => {
    const use = (anteRunModule as unknown as { useConsumable: (run: ReturnType<typeof createAnteRun>, heldId: string, target: undefined, confirmed: boolean, eventId: string) => ReturnType<typeof createAnteRun> }).useConsumable;
    const base = createAnteRun('held-item-identity', 'prep');
    const run = { ...base, phase: 'shop' as const, consumables: ['Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanga Study'] as never[], heldConsumableIds: ['held:one', 'held:two'] };
    const used = use(run, 'held:one', undefined, false, 'use:one');
    expect(used.consumables).toEqual(['Chessvolution: Chaturanga Study']);
    expect(used.heldConsumableIds).toEqual(['held:two']);
    const replayed = use(used, 'held:one', undefined, false, 'use:one');
    expect(replayed).toBe(used);
  });

  it('offers Apocalypse as an explicit two-clone Cards of Chess consumable', () => {
    expect.soft(CONSUMABLE_DEFINITIONS).toHaveProperty('Cards of Chess: Apocalypse');
    const use = (anteRunModule as unknown as { useConsumable: (run: ReturnType<typeof createAnteRun>, index: number, sourcePieceId: string | readonly string[], confirmed: boolean) => ReturnType<typeof createAnteRun> }).useConsumable;
    const run = { ...createAnteRun('apocalypse-atomic', 'prep'), cash: 17, consumables: ['Cards of Chess: Apocalypse'] as never[] };
    const sourceId = 'white:n:b1';
    const copied = use(run, 0, [sourceId, 'a3', 'b3'], true);
    const newPieces = Object.values(copied.army.pieces).filter((piece) => piece.provenance === 'clone');
    expect.soft(newPieces).toHaveLength(2);
    expect.soft(new Set(newPieces.map((piece) => piece.id)).size).toBe(2);
    expect.soft(newPieces.every((piece) => piece.id !== sourceId && piece.type === run.army.pieces[sourceId].type && JSON.stringify(piece.modifierIds) === JSON.stringify(run.army.pieces[sourceId].modifierIds))).toBe(true);
    expect.soft(newPieces.every((piece) => Object.values(copied.army.lineup).includes(piece.id))).toBe(true);
    expect.soft(copied.army.reserveIds).toEqual([]);
    expect.soft(copied.cash).toBe(run.cash);
    expect.soft(copied.consumables).toEqual([]);
    const duplicate = use(copied, 0, [sourceId, 'c3', 'd3'], true);
    expect.soft(Object.keys(duplicate.army.pieces)).toHaveLength(18);
    expect.soft(duplicate.cash).toBe(run.cash);
    const cancelled = use(run, 0, [sourceId, 'a3', 'b3'], false);
    expect.soft(cancelled).toBe(run);
    const invalid = use(run, 0, ['white:k:e1', 'a3', 'b3'], true);
    expect.soft(invalid).toBe(run);
    const fullArmy = structuredClone(run.army);
    fullArmy.rosterCapacity = 24;
    fullArmy.deployCapacity = 24;
    for (let file = 0; file < 8; file++) {
      const square = `${String.fromCharCode(97 + file)}3` as Square;
      const id = `piece:${17 + file}`;
      fullArmy.pieces[id] = { id, type: 'n', baseChips: 4, modifierIds: [], status: 'deployed', acquisitionPrice: 0, sellPrice: 0, provenance: 'starter' };
      fullArmy.lineup[square] = id;
    }
    fullArmy.nextSerial = 25;
    const fullRun = { ...run, army: fullArmy };
    const full = use(fullRun, 0, sourceId, true);
    expect.soft(Object.keys(full.army.pieces)).toHaveLength(24);
    expect.soft(full.army.reserveIds).toEqual([]);
    expect.soft(full.cash).toBe(run.cash);
    expect.soft(full.consumables).toEqual(run.consumables);
  });

  it('rejects free benching and clone/sale/destruction paths at the domain boundary', () => {
    const army = createInitialArmy();
    expect.soft(benchPiece(army, 'white:r:h1')).toHaveProperty('error');
    expect.soft(clonePiece(army, 'white:r:h1')).toHaveProperty('error');
    expect.soft(sellReservePiece(army, 'white:r:h1')).toHaveProperty('error');
    expect.soft(destroyReservePiece(army, 'white:r:h1')).toHaveProperty('error');
    const run = { ...createAnteRun('no-free-roster', 'prep'), army };
    for (const name of ['benchRunPiece', 'cloneRunPiece', 'sellRunPiece', 'destroyRunPiece'] as const) {
      const action = (anteRunModule as unknown as Record<string, ((state: typeof run, id: string) => typeof run) | undefined>)[name];
      expect(action, `${name} must be unavailable or return a rejection at the reducer boundary`).toBeTypeOf('function');
      if (action) expect(action(run, 'white:r:h1')).toEqual(run);
    }
    expect(army.reserveIds).toEqual([]);
  });

  it('enforces the natural 24-square lineup, legal pawn ranks, and ordinary capture recovery by stable ID', () => {
    const validate = armyModule.validateArmy;
    const start = createInitialArmy();
    const rearrange = repositionDeployedPiece(start, 'white:r:h1', 'h3');
    expect.soft(rearrange).not.toHaveProperty('error');
    const pawnToRankOne = repositionDeployedPiece(start, 'white:p:h2', 'h1');
    expect.soft(pawnToRankOne).toHaveProperty('error');
    const full = structuredClone(start);
    full.deployCapacity = 24;
    for (let file = 0; file < 8; file++) {
      const square = `${String.fromCharCode(97 + file)}3` as Square;
      const id = `piece:${17 + file}`;
      full.pieces[id] = { id, type: 'n', baseChips: 4, modifierIds: [], status: 'deployed', acquisitionPrice: 0, sellPrice: 0, provenance: 'starter' };
      full.lineup[square] = id;
    }
    full.nextSerial = 25;
    expect.soft(Object.keys(full.lineup)).toHaveLength(24);
    expect.soft(validate(full)).toEqual({ valid: true });
    expect.soft(repositionDeployedPiece(full, 'piece:24', 'a4')).toHaveProperty('error'); // 25th square is outside the legal setup zone
  });

  it('returns an ordinarily captured piece between encounters with its same ID and modifiers', () => {
    const army = createInitialArmy();
    const id = 'white:r:h1';
    const modified = { ...army, pieces: { ...army.pieces, [id]: { ...army.pieces[id], editionId: 'tempered' as const, modifierIds: ['tempered'], headId: 'red' as const } } };
    const game = new Chess('4k2r/8/8/8/8/8/8/4K2R b - - 0 1');
    const move = game.move({ from: 'h8', to: 'h1' });
    const capture = applyMoveIdentity(modified, activeBoardIds(modified, 0), move!);
    expect(capture?.army.pieces[id].status).toBe('captured');
    expect(capture?.boardIds.h1).toBe('black:0:back:h8');
    const recovered = armyAtEncounterStart(capture!.army);
    expect(recovered.pieces[id]).toMatchObject({ status: 'deployed', editionId: 'tempered', modifierIds: ['tempered'], headId: 'red' });
    expect(recovered.capturedIds).not.toContain(id);
  });

  it('returns captured Glass with its exact ID and modifiers without a cash-out choice or fee', () => {
    const army = createInitialArmy();
    const id = 'white:r:h1';
    const glassArmy = { ...army, pieces: { ...army.pieces, [id]: { ...army.pieces[id], editionId: 'glass' as const, modifierIds: ['glass'], headId: 'red' as const } } };
    const game = new Chess('4k2r/8/8/8/8/8/8/4K2R b - - 0 1');
    const move = game.move({ from: 'h8', to: 'h1' });
    const capture = applyMoveIdentity(glassArmy, activeBoardIds(glassArmy, 0), move!);
    const cashout = { ...createAnteRun('glass-choice-block', 'prep'), phase: 'cashout' as const, army: capture!.army,
      cashOutBreakdown: { base: 5, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: 0, prePayoutBankroll: 0, captureCashEarned: 0, total: 5 } };
    expect(cashout.cash).toBe(0);
    expect(cashout.army.capturedIds).toContain(id);
    const continued = continueCashOut(cashout);
    expect(continued.phase).toBe('shop');
    expect(continued.cash).toBe(5);
    const recovered = armyAtEncounterStart(continued.army);
    expect(recovered.pieces[id]).toMatchObject({ status: 'deployed', editionId: 'glass', modifierIds: ['glass'], headId: 'red' });
  });

  it('uses Glass ×3 and exposes a deterministic 20% scoring-shatter outcome', () => {
    const scored = calculateCheckScore({
      category: CHECK_CATEGORIES[0], tags: ['direct'], level: 1,
      pieces: [{ name: 'Rook', type: 'r', pieceId: 'glass-rook', square: 'e2', chips: 5, editionId: 'glass' }],
    });
    expect(PIECE_EDITIONS.glass).toMatchObject({ multiplier: 3, shatterProbability: 0.2 });
    expect(scored.operations).toContainEqual(expect.objectContaining({ sourceId: 'edition:glass-rook', kind: 'multiply-multiplier', targetId: 'glass-rook', beforeMultiplier: 1, afterMultiplier: 3 }));
    expect(scored.chips).toBe(10); // category 5 + historical rook chips 5; Glass does not multiply chips
    expect(scored.multiplier).toBe(3);
    expect(scored.total).toBe(30); // final points are not doubled until an actual mate outcome
  });

  it('applies a deterministic Glass shatter only on a committed legal score and not on preview/replay', () => {
    const findSeed = (shatter: boolean) => {
      for (let index = 0; index < 1000; index++) {
        const seed = `glass-activation-${index}`;
        if ((seededValue(seed, 'glass', 0) < 0.2) === shatter) return seed;
      }
      throw new Error('Could not find a deterministic Glass fixture seed');
    };
    const fen = '4k3/8/8/8/8/8/3R4/4K3 w - - 0 1';
    const runMove = (seed: string, eventId: string) => {
      const start = createAnteRun(seed, 'playing');
      const rookId = 'white:r:h1';
      const run = { ...start, encounterStartFen: fen, boardIds: { d2: rookId, e1: 'white:k:e1', e8: 'black:0:back:e8' }, army: {
        ...start.army,
        pieces: { ...start.army.pieces, [rookId]: { ...start.army.pieces[rookId], editionId: 'glass' as const, modifierIds: ['glass'] } },
      } };
      const preview = scorePlayerCheck(fen, { from: 'd2', to: 'e2' }, {}, 0, 0, run.army, run.boardIds);
      expect(preview).not.toBeNull();
      expect(run.randomCounters.glass).toBeUndefined();
      const board = new Chess(fen);
      const game = {
        fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(),
        outcome: () => board.isCheckmate() ? 'checkmate' as const : board.isDraw() ? 'draw' as const : null,
        move: (from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') => {
          try {
            const moved = board.move({ from, to, ...(promotion ? { promotion } : {}) });
            return { before: moved.before, from: moved.from, to: moved.to, promotion: moved.promotion, captured: moved.captured, san: moved.san, flags: moved.flags };
          } catch { return null; }
        },
        removePiece: (square: Square) => Boolean(board.remove(square)),
        historyLength: () => board.history().length, undo: () => board.undo(),
      };
      return { run, game, result: commitSoloPlayerMove(run, game, 'd2', 'e2', undefined, eventId) };
    };
    const shattered = runMove(findSeed(true), 'glass-check-once');
    expect(shattered.result?.score).not.toBeNull();
    expect(shattered.result?.run.army.pieces['white:r:h1'].status).toBe('destroyed');
    expect(shattered.result?.run.army.destroyedIds).toContain('white:r:h1');
    expect(shattered.result?.run.boardIds.e2).toBeUndefined();
    expect(shattered.result?.run.glassShatterMutations).toHaveLength(1);
    expect(shattered.game.fen()).not.toContain('R');
    expect(shattered.result?.run.randomCounters.glass).toBe(1);
    const replayBoard = new Chess(fen);
    const replayGame = {
      fen: () => replayBoard.fen(), turn: () => replayBoard.turn(), inCheck: () => replayBoard.isCheck(),
      outcome: () => replayBoard.isCheckmate() ? 'checkmate' as const : replayBoard.isDraw() ? 'draw' as const : null,
      move: (from: Square, to: Square, promotion?: 'q'|'r'|'b'|'n') => {
        try {
          const moved = replayBoard.move({ from, to, ...(promotion ? { promotion } : {}) });
          return { before: moved.before, from: moved.from, to: moved.to, promotion: moved.promotion, captured: moved.captured, san: moved.san, flags: moved.flags };
        } catch { return null; }
      },
      removePiece: (square: Square) => Boolean(replayBoard.remove(square)), historyLength: () => replayBoard.history().length,
      undo: () => replayBoard.undo(),
    };
    const replay = commitSoloPlayerMove({ ...shattered.result!.run, turn: 'player' }, replayGame, 'd2', 'e2', undefined, 'glass-check-once');
    expect(replay).toBeNull();
    const survives = runMove(findSeed(false), 'glass-check-survives');
    expect(survives.result?.run.army.pieces['white:r:h1'].status).toBe('deployed');
    expect(survives.result?.run.randomCounters.glass).toBe(1);
  });

  it('stops Red Head scoring after Glass shatters on its first activation', () => {
    let seed = '';
    for (let i = 0; i < 1000; i++) {
      const candidate = `glass-red-first-shatter-${i}`;
      if (seededValue(candidate, 'glass', 0) < 0.2) { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const fen = '4k3/8/8/8/8/8/3R4/4K3 w - - 0 1';
    const start = createAnteRun(seed, 'playing');
    const glassId = 'white:r:h1';
    const run = { ...start, encounterStartFen: fen, boardIds: { d2: glassId, e1: 'white:k:e1', e8: 'black:0:back:e8' }, army: {
      ...start.army, pieces: { ...start.army.pieces, [glassId]: { ...start.army.pieces[glassId], editionId: 'glass' as const, modifierIds: ['glass'], headId: 'red' as const } },
    } };
    const board = new Chess(fen);
    const game = { fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(), outcome: () => null,
      move: (from: Square, to: Square) => { try { const m = board.move({ from, to }); return { before: m.before, from: m.from, to: m.to, promotion: m.promotion, captured: m.captured, san: m.san, flags: m.flags }; } catch { return null; } },
      removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo() };
    const result = commitSoloPlayerMove(run, game, 'd2', 'e2', undefined, 'glass-red-first-shatter');
    expect(result?.score?.glassActivations).toEqual([{ pieceId: glassId, activationIndex: 1, shattered: true, editionId: 'glass' }]);
    expect(result?.run.randomCounters.glass).toBe(1);
    expect(result?.run.army.pieces[glassId].status).toBe('destroyed');
    expect(result?.score?.points).toBe(30); // Direct Check 5 + rook 5, then this activation's Glass ×3.
    expect(result?.score?.operations.some((op) => op.sourceId.includes('red-retrigger'))).toBe(false);
    expect(result?.score?.operations.filter((op) => op.kind === 'glass-activation')).toHaveLength(1);
    expect(result?.score?.operations.at(-2)?.kind).toBe('glass-activation');
  });

  it('consumes a separate Glass draw for the eligible Red Head retrigger and stops after safe destruction', () => {
    let seed = '';
    for (let i = 0; i < 1000; i++) {
      const candidate = `glass-red-retrigger-${i}`;
      if (seededValue(candidate, 'glass', 0) >= 0.2 && seededValue(candidate, 'glass', 1) < 0.2) { seed = candidate; break; }
    }
    expect(seed).not.toBe('');
    const fen = '4k3/8/8/8/8/8/3R4/4K3 w - - 0 1';
    const start = createAnteRun(seed, 'playing');
    const glassId = 'white:r:h1';
    const run = { ...start, encounterStartFen: fen, boardIds: { d2: glassId, e1: 'white:k:e1', e8: 'black:0:back:e8' }, army: {
      ...start.army, pieces: { ...start.army.pieces, [glassId]: { ...start.army.pieces[glassId], editionId: 'glass' as const, modifierIds: ['glass'], headId: 'red' as const } },
    } };
    const board = new Chess(fen);
    const game = { fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(), outcome: () => null,
      move: (from: Square, to: Square) => { try { const m = board.move({ from, to }); return { before: m.before, from: m.from, to: m.to, promotion: m.promotion, captured: m.captured, san: m.san, flags: m.flags }; } catch { return null; } },
      removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo() };
    const result = commitSoloPlayerMove(run, game, 'd2', 'e2', undefined, 'glass-red-two-draws');
    expect(result?.score?.glassActivations).toEqual([{ pieceId: glassId, activationIndex: 1, shattered: false, editionId: 'glass' }, { pieceId: glassId, activationIndex: 2, shattered: true, editionId: 'glass' }]);
    expect(result?.run.randomCounters.glass).toBe(2);
    expect(result?.run.army.pieces[glassId].status).toBe('destroyed');
    expect(result?.run.glassShatterMutations).toHaveLength(1);
    expect(result?.score?.operations.filter((op) => op.kind === 'glass-activation').map((op) => op.sourceId)).toEqual([`glass:${glassId}:activation:1`, `glass:${glassId}:activation:2`]);
    expect(result?.score?.points).toBe(135); // Category 5 + rook 5 + retriggered rook 5, then both Glass ×3 activations.
  });

  it('resolves an already delivered scoring mate even when safe shatter removes its checking piece', () => {
    let seed = '';
    for (let i = 0; i < 1000; i++) if (seededValue(`glass-mate-${i}`, 'glass', 0) < 0.2) { seed = `glass-mate-${i}`; break; }
    const fen = '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1';
    const base = createAnteRun(seed, 'playing');
    const glassId = 'white:b:c1';
    const run = { ...base, encounterStartFen: fen, boardIds: { a1: glassId, a7: 'white:b:f1', g1: 'white:r:h1', e7: 'white:n:g1', g6: 'white:k:e1', h8: 'black:0:back:h8', d4: 'black:0:pawn:d4' }, army: { ...base.army, pieces: { ...base.army.pieces, [glassId]: { ...base.army.pieces[glassId], editionId: 'glass' as const, modifierIds: ['glass'] } } } };
    const board = new Chess(fen);
    const game = { fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(), outcome: () => board.isCheckmate() ? 'checkmate' as const : board.isDraw() ? 'draw' as const : null, move: (from: Square, to: Square) => { try { const m = board.move({ from, to }); return { before: m.before, from: m.from, to: m.to, promotion: m.promotion, captured: m.captured, san: m.san, flags: m.flags }; } catch { return null; } }, removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo() };
    const result = commitSoloPlayerMove(run, game, 'a1', 'd4', undefined, 'glass-mate:event');
    expect(result?.move.san).toBe('Ba1xd4#');
    expect(result?.run.phase).toBe('cashout');
    expect(result?.run.turn).toBe('done');
    expect(result?.run.glassShatterMutations).toHaveLength(1);
    expect(result?.run.lastScore?.operations.at(-1)?.kind).toBe('double-points');
  });

  it('cancels a rolled shatter when removing the checking Glass interposition exposes White king', () => {
    let seed = '';
    for (let i = 0; i < 1000; i++) if (seededValue(`glass-cross-${i}`, 'glass', 0) < 0.2) { seed = `glass-cross-${i}`; break; }
    expect(seed).not.toBe('');
    const fen = '4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1';
    const board = new Chess(fen);
    const base = createAnteRun(seed, 'playing');
    const glassId = 'white:b:c1';
    const run = { ...base, encounterStartFen: fen, boardIds: { b5: glassId, e1: 'white:k:e1', e8: 'black:0:back:e8', h5: 'black:0:back:h8' }, army: {
      ...base.army, pieces: { ...base.army.pieces, [glassId]: { ...base.army.pieces[glassId], editionId: 'glass' as const, modifierIds: ['glass'] } },
    } };
    const game = {
      fen: () => board.fen(), turn: () => board.turn(), inCheck: () => board.isCheck(),
      outcome: () => board.isCheckmate() ? 'checkmate' as const : board.isDraw() ? 'draw' as const : null,
      move: (from: Square, to: Square) => { try { const moved = board.move({ from, to }); return { before: moved.before, from: moved.from, to: moved.to, promotion: moved.promotion, captured: moved.captured, san: moved.san, flags: moved.flags }; } catch { return null; } },
      removePiece: (square: Square) => Boolean(board.remove(square)), historyLength: () => board.history().length, undo: () => board.undo(),
    };
    const result = commitSoloPlayerMove(run, game, 'b5', 'e2', undefined, 'glass-cross-safety');
    expect(result?.score?.tags).toContain('cross');
    expect(result?.run.army.pieces[glassId].status).toBe('deployed');
    expect(result?.run.boardIds.e2).toBe(glassId);
    expect(result?.run.glassShatterMutations).toEqual([]);
    expect(result?.run.randomCounters.glass).toBe(1);
    expect(result?.score?.operations.some((op) => op.kind === 'glass-activation' && op.note.includes('expose the White king'))).toBe(true);
    expect(board.get('e2')).toMatchObject({ type: 'b', color: 'w' });
  });

});
