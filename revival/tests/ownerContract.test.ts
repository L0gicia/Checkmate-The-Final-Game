import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES, scoreCheck } from '../src/roguelike/checkScore';
import { createInitialArmy, repositionDeployedPiece, benchPiece, clonePiece, sellReservePiece, destroyReservePiece } from '../src/roguelike/army';
import { createAnteRun, recordPlayerMove, scorePlayerCheck, SHOP_OFFERS, CONSUMABLE_DEFINITIONS } from '../src/roguelike/anteRun';
import { PIECE_EDITIONS } from '../src/roguelike/scoreEngine';
import * as anteRunModule from '../src/roguelike/anteRun';
import { calculateCheckScore } from '../src/roguelike/scoreEngine';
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
    expect(CHECK_CATEGORIES.map((x) => x.name)).toEqual([
      'Direct Check', 'Discovered Check', 'Double Check', 'Promotion Check',
      'Castling Check', 'Cross Check', 'En Passant Check',
      'Singly Disambiguated Check', 'Doubly Disambiguated Check',
      'Doubly Disambiguated Bishop Capture Mate',
    ]);
    expect(CHECK_CATEGORIES.find((x) => x.name === 'Discovered Check')).toMatchObject({ baseChips: 30, baseMultiplier: 3, chipsPerLevel: 20, multiplierPerLevel: 2 });
    expect(CHECK_CATEGORIES.find((x) => x.name === 'Double Check')).toMatchObject({ baseChips: 30, baseMultiplier: 4, chipsPerLevel: 30, multiplierPerLevel: 3 });
    expect(CHECK_CATEGORIES.find((x) => x.name === 'Doubly Disambiguated Bishop Capture Mate')).toMatchObject({ baseChips: 200, baseMultiplier: 20, chipsPerLevel: 100, multiplierPerLevel: 10 });
  });

  it('keeps capture as an independent +15 chips/+1 multiplier bonus at level one', () => {
    const scored = scorePlayerCheck(
      '3k4/8/8/8/8/8/3p4/K2R4 w - - 0 1', { from: 'd1', to: 'd2' }, {},
    );
    expect(scored?.primaryCategory).toBe('Direct Check');
    expect(scored).toMatchObject({ captureBonus: { chips: 15, multiplier: 1 } });
    expect(scored?.tags).toContain('capture');
  });

  it('decrements the four-check and 50-White-move allowances on their respective events', () => {
    const run = createAnteRun('owner-contract', 'playing');
    expect(run).toMatchObject({ checksLeft: 4, movesLeft: 50 });
    const check = scoreCheck(CHECK_CATEGORIES[0], 1, []);
    const afterCheck = recordPlayerMove(run, check, 'live', 'contract-check-1');
    expect(afterCheck).toMatchObject({ movesLeft: 49 });
    expect((afterCheck as typeof afterCheck & { checksLeft?: number }).checksLeft).toBe(3);
    const noCheck = recordPlayerMove({ ...afterCheck, turn: 'player' }, null, 'live', 'contract-quiet-1');
    expect(noCheck).toMatchObject({ movesLeft: 48 });
    expect((noCheck as typeof noCheck & { checksLeft?: number }).checksLeft).toBe(3);
  });

  it('resolves move score before boundary exhaustion and doubles the fully resolved mate score', () => {
    const run = { ...createAnteRun('mate-boundary', 'playing'), checksLeft: 1, movesLeft: 1, goal: 10 };
    const base = scoreCheck(CHECK_CATEGORIES[0], 1, []);
    const mate = recordPlayerMove(run, base, 'checkmate', 'mate-on-last-check');
    expect(mate.phase).toBe('cashout');
    expect(mate.score).toBe((base?.total ?? 0) * 2);
    expect((mate as typeof mate & { checksLeft?: number }).checksLeft).toBe(0);
    expect(mate.movesLeft).toBe(0);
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
    expect(drawn.phase).toBe('cashout');
    expect(drawn.cash).toBe(9);
    expect(drawn.cashOut).toBe(0);
  });

  it('credits historical capture values once at the capture event', () => {
    const credit = (anteRunModule as unknown as { creditCaptureCash?: (run: ReturnType<typeof createAnteRun>, piece: 'p'|'n'|'b'|'r'|'q', eventId: string) => ReturnType<typeof createAnteRun> }).creditCaptureCash;
    expect(credit).toBeTypeOf('function');
    if (!credit) return;
    for (const [piece, payout] of [['p', 1], ['n', 3], ['b', 3], ['r', 5], ['q', 9]] as const) {
      const run = createAnteRun(`capture-${piece}`, 'playing');
      const paid = credit(run, piece, `capture-${piece}-event`);
      expect(paid.cash).toBe(payout);
      expect(credit(paid, piece, `capture-${piece}-event`).cash).toBe(payout);
    }
  });

  it('allows ordinary random-reward skip but rejects a Boss skip without completion payout', () => {
    const skip = (anteRunModule as unknown as { skipBlind?: (run: ReturnType<typeof createAnteRun>, eventId: string) => ReturnType<typeof createAnteRun> }).skipBlind;
    expect(skip).toBeTypeOf('function');
    if (!skip) return;
    const ordinary = { ...createAnteRun('skip-ordinary', 'prep'), encounterIndex: 0 };
    const advanced = skip(ordinary, 'skip-small-once');
    expect(advanced.encounterIndex).toBe(1);
    expect(advanced.phase).toBe('prep');
    expect(advanced.cashOut).toBe(0);
    expect(advanced.randomCounters).not.toEqual(ordinary.randomCounters);
    const boss = { ...ordinary, encounterIndex: 2, match: 'Boss Blind' as const };
    const rejected = skip(boss, 'skip-boss-once');
    expect(rejected.encounterIndex).toBe(2);
    expect(rejected.phase).toBe('prep');
    expect(rejected.cash).toBe(boss.cash);
    expect(rejected.cashOut).toBe(boss.cashOut);
  });

  it('preserves intentional Red Head retrigger and multiple checker contributions exactly once each', () => {
    const direct = CHECK_CATEGORIES[0];
    const scored = calculateCheckScore({
      category: direct, tags: ['direct'], level: 1,
      pieces: [
        { name: 'Rook', type: 'r', pieceId: 'rook-a', square: 'e2', chips: 6, headId: 'red' },
        { name: 'Bishop', type: 'b', pieceId: 'bishop-b', square: 'b5', chips: 4 },
      ],
    });
    expect(scored.total).toBe(21); // 5 category + 6 rook + intentional 6 repeat + 4 second checker
    expect(scored.operations.filter((operation) => operation.sourceId === 'head:rook-a')).toHaveLength(1);
    expect(scored.operations.filter((operation) => operation.targetId === 'rook-a')).toHaveLength(2);
  });
});

describe('approved lineup and Glass contract', () => {
  it('allows free legal setup movement through rank three while preserving the same ID', () => {
    const army = createInitialArmy();
    const result = repositionDeployedPiece(army, 'white:r:h1', 'h3');
    expect(result).not.toHaveProperty('error');
    if ('error' in result) return;
    expect(result.army.lineup.h3).toBe('white:r:h1');
    expect(result.army.lineup.h1).toBeUndefined();
    expect(result.army.reserveIds).toEqual([]);
  });

  it('buys a recruit directly onto a vacant legal square without reserve and commits once', () => {
    const purchase = (anteRunModule as unknown as { purchaseRecruitAt?: (run: ReturnType<typeof createAnteRun>, offerId: string, square: Square, eventId: string) => ReturnType<typeof createAnteRun> }).purchaseRecruitAt;
    expect(purchase).toBeTypeOf('function');
    if (!purchase) return;
    const offer = SHOP_OFFERS.find((candidate) => candidate.kind === 'recruit');
    expect(offer).toBeDefined();
    if (!offer) return;
    const run = { ...createAnteRun('recruit-square', 'prep'), phase: 'shop' as const, cash: offer.price + 2, offers: [offer] };
    const bought = purchase(run, offer.id, 'h3', 'recruit-once');
    expect(bought.cash).toBe(2);
    expect(bought.army.lineup.h3).toBeDefined();
    expect(bought.army.reserveIds).toEqual([]);
    expect(Object.keys(bought.army.pieces)).toHaveLength(17);
    const duplicate = purchase(bought, offer.id, 'g3', 'recruit-once');
    expect(duplicate.cash).toBe(2);
    expect(duplicate.army.lineup.g3).toBeUndefined();
    expect(Object.keys(duplicate.army.pieces)).toHaveLength(17);
  });

  it('offers Apocalypse as an explicit two-clone Cards of Chess consumable', () => {
    expect(CONSUMABLE_DEFINITIONS).toHaveProperty('Cards of Chess: Apocalypse');
    const definition = (CONSUMABLE_DEFINITIONS as unknown as Record<string, { effect?: string }> )['Cards of Chess: Apocalypse'];
    if (!definition) return;
    expect(definition.effect).toMatch(/two.*distinct.*(clone|piece|instance)/i);
  });

  it('rejects free benching and clone/sale/destruction paths at the domain boundary', () => {
    const army = createInitialArmy();
    expect(benchPiece(army, 'white:r:h1')).toHaveProperty('error');
    expect(clonePiece(army, 'white:r:h1')).toHaveProperty('error');
    expect(sellReservePiece(army, 'white:r:h1')).toHaveProperty('error');
    expect(destroyReservePiece(army, 'white:r:h1')).toHaveProperty('error');
    expect(army.reserveIds).toEqual([]);
  });

  it('uses Glass ×3 and exposes a deterministic 20% scoring-shatter outcome', () => {
    expect(PIECE_EDITIONS.glass).toMatchObject({ multiplier: 3, shatterProbability: 0.2 });
    const glassContract = awaitableGlassContract();
    expect(glassContract).toBeTypeOf('function');
    if (!glassContract) return;
    expect(glassContract(0.199)).toEqual({ shattered: true });
    expect(glassContract(0.2)).toEqual({ shattered: false });
    expect(glassContract(0.999)).toEqual({ shattered: false });
  });

  it('quotes Glass reconstruction at floor(20% of current purchase value, including modifiers)', () => {
    const quote = (anteRunModule as unknown as { priceGlassReconstruction?: (currentPurchaseValue: number) => number }).priceGlassReconstruction;
    expect(quote).toBeTypeOf('function');
    if (!quote) return;
    expect(quote(14)).toBe(2); // e.g. $10 base plus a $4 Glass addon
    expect(quote(19)).toBe(3);
    expect(quote(4)).toBe(0); // preserve the source formula's natural floor; never invent a minimum
  });

  it('charges and restores captured Glass only on explicit cash-out acceptance, once', () => {
    const resolve = (anteRunModule as unknown as { resolveGlassReconstruction?: (run: ReturnType<typeof createAnteRun>, pieceId: string, accept: boolean, eventId: string) => ReturnType<typeof createAnteRun> }).resolveGlassReconstruction;
    expect(resolve).toBeTypeOf('function');
    if (!resolve) return;
    const army = createInitialArmy();
    const source = army.pieces['white:r:h1'];
    const glass = { ...source, editionId: 'glass' as const, acquisitionPrice: 10, status: 'captured' as const };
    const capturedArmy = { ...army, pieces: { ...army.pieces, [glass.id]: glass }, capturedIds: [glass.id] };
    const cashout = { ...createAnteRun('glass-restore', 'prep'), phase: 'cashout' as const, cash: 5, army: capturedArmy };
    const restored = resolve(cashout, glass.id, true, 'restore-glass-1');
    expect(restored.cash).toBe(2); // floor(20% × ($10 rook + $4 Glass add-on))
    expect(restored.army.pieces[glass.id]).toMatchObject({ status: 'deployed', editionId: 'glass', acquisitionPrice: 10 });
    expect(resolve(restored, glass.id, true, 'restore-glass-1').cash).toBe(2);
    const declined = resolve(cashout, glass.id, false, 'decline-glass-1');
    expect(declined.cash).toBe(5);
    expect(declined.army.pieces[glass.id].status).toBe('destroyed');
    const broke = resolve({ ...cashout, cash: 1 }, glass.id, true, 'unaffordable-glass-1');
    expect(broke.cash).toBe(1);
    expect(broke.army.pieces[glass.id].status).toBe('destroyed');
  });
});

function awaitableGlassContract(): ((draw: number) => { shattered: boolean }) | undefined {
  const candidate = (PIECE_EDITIONS.glass as unknown as { resolveScoringShatter?: (draw: number) => { shattered: boolean } }).resolveScoringShatter;
  return candidate;
}
