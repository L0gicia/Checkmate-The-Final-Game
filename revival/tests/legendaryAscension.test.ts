import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { calculateCheckScore, MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { buyPack, createAnteRun, eligibleMasterPackCards, offerRarity, recordEngineOutcome, recordPlayerMove, scorePlayerCheckForRun, SHOP_OFFERS, useConsumable, type AnteRun, type ProtectedPackSlot } from '../src/roguelike/anteRun';
import { createGame } from '../src/game';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { seededValue } from '../src/roguelike/seeded';

const category = (name = 'Direct Check') => CHECK_CATEGORIES.find((item) => item.name === name)!;
const baseScore = (cards: Parameters<typeof calculateCheckScore>[0]['masterCards'], extras: Partial<Parameters<typeof calculateCheckScore>[0]> = {}) =>
  calculateCheckScore({ category: category(), tags: ['direct'], level: 1, pieces: [{ name: 'rook', type: 'r', pieceId: 'rook-1', square: 'e7', chips: 5 }], masterCards: cards, ...extras });

function packRun(seed: string, family: 'cards-of-chess' | 'chaturanga', masterCards: AnteRun['masterCards'] = []): AnteRun {
  const slot: ProtectedPackSlot = { id: `${seed}:ascension-pack`, family, sizeId: 'mega', price: 8, status: 'sealed', offers: [], choice: null, choices: [] };
  const second: ProtectedPackSlot = { id: `${seed}:other-pack`, family: 'piece-pack', sizeId: 'normal', price: 4, status: 'sealed', offers: [], choice: null, choices: [] };
  return { ...createAnteRun(seed, 'prep'), phase: 'shop', cash: 30, masterCards, consumables: [], heldConsumableIds: [], packSlots: [slot, second], packOfferId: slot.id, packOffers: [], packMasterOffers: [], packPieceOffers: [], activePackId: null };
}

describe('owner-approved Legendary Master Cards and Ascension', () => {
  it('keeps all five Legends live at source price while excluding them from ordinary offers and Master Packs', () => {
    const ids = ['magnus-carlsen', 'garry-kasparov', 'hikaru-nakamura', 'javokhir-sindarov', 'viswanathan-anand'] as const;
    for (const id of ids) expect(MASTER_CARD_REGISTRY[id]).toMatchObject({ rarity: 'legendary', status: 'eligible', price: 20, sellPrice: 10, packEligible: false });
    for (const id of ids) expect(eligibleMasterPackCards()).not.toContain(id);
    const visibleLegendaryEntries = SHOP_OFFERS.filter((offer) => (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && ids.includes(offer.cardId as typeof ids[number]));
    expect(visibleLegendaryEntries).toHaveLength(5);
    expect(visibleLegendaryEntries.every((offer) => offerRarity(offer) === null)).toBe(true);
  });

  it('uses Kasparov’s current factor for this check, then grows once per committed event, including a copy', () => {
    const cards = [
      { id: 'copy', cardId: 'praggnanandhaa-r' as const },
      { id: 'kasparov', cardId: 'garry-kasparov' as const },
    ];
    const score = baseScore(cards, { boardPosition: { movedPieceSquare: 'e7', movedPieceType: 'r', blackKingSquare: 'e8', actualCheckers: [{ square: 'e7', type: 'r' }], whitePieces: [{ square: 'e7', type: 'r' }, { square: 'd6', type: 'n' }, { square: 'f6', type: 'b' }], blackPieces: [{ square: 'e8', type: 'k' }] }, checkmate: true });
    expect(score.operations.filter((op) => op.sourceId === 'kasparov' || op.sourceId === 'copy->kasparov').map((op) => op.kind)).toEqual(['multiply-multiplier', 'multiply-multiplier']);
    expect(score.operations.filter((op) => op.sourceId === 'kasparov' || op.sourceId === 'copy->kasparov').every((op) => op.afterMultiplier / op.beforeMultiplier === 1.5)).toBe(true);
    expect(score.masterCardProgressUpdates).toEqual([{ instanceId: 'kasparov', progress: { kind: 'kasparov-growth', multiplierFactor: 1.75 } }]);
    const run = { ...createAnteRun('kasparov-commit'), phase: 'playing' as const, turn: 'player' as const, masterCards: cards };
    const committed = recordPlayerMove(run, score, 'checkmate', 'kasparov:mate');
    expect(committed.masterCards[1].progress).toEqual({ kind: 'kasparov-growth', multiplierFactor: 1.75 });
    expect(recordPlayerMove(committed, score, 'checkmate', 'kasparov:mate')).toBe(committed);
  });

  it('grows Nakamura chips only at the first early scored check or a three-move scored-check gap', () => {
    const first = baseScore([{ id: 'naka', cardId: 'hikaru-nakamura' }], { whiteMoveNumber: 10, encounterIndex: 0 });
    expect(first.masterCardProgressUpdates).toEqual([{ instanceId: 'naka', progress: { kind: 'nakamura-growth', chipsFactor: 1.5, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 10 } }]);
    const atEleven = baseScore([{ id: 'naka', cardId: 'hikaru-nakamura', progress: first.masterCardProgressUpdates[0].progress }], { whiteMoveNumber: 11, encounterIndex: 0 });
    expect(atEleven.masterCardProgressUpdates[0].progress).toMatchObject({ chipsFactor: 1.75, lastScoredCheckWhiteMoveNumber: 11 });
    const noGap = baseScore([{ id: 'naka', cardId: 'hikaru-nakamura', progress: { kind: 'nakamura-growth', chipsFactor: 1.5, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 4 } }], { whiteMoveNumber: 8, encounterIndex: 0 });
    expect(noGap.masterCardProgressUpdates[0].progress).toMatchObject({ chipsFactor: 1.5, lastScoredCheckWhiteMoveNumber: 8 });
    const nextMatch = baseScore([{ id: 'naka', cardId: 'hikaru-nakamura', progress: { kind: 'nakamura-growth', chipsFactor: 2, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 20 } }], { whiteMoveNumber: 1, encounterIndex: 1 });
    expect(nextMatch.masterCardProgressUpdates[0].progress).toMatchObject({ chipsFactor: 2.25, lastEncounterIndex: 1, lastScoredCheckWhiteMoveNumber: 1 });
  });

  it('grows Anand once per distinct non-Direct primary category per encounter, after scoring', () => {
    const cards = [{ id: 'anand', cardId: 'viswanathan-anand' as const }];
    const direct = baseScore(cards, { encounterIndex: 0, whiteMoveNumber: 1 });
    expect(direct.operations.find((op) => op.sourceId === 'anand')).toMatchObject({ kind: 'add-multiplier', afterMultiplier: 16 });
    expect(direct.masterCardProgressUpdates).toEqual([]);
    const first = baseScore(cards, { category: category('Discovered Check'), tags: ['discovered'], encounterIndex: 0, whiteMoveNumber: 2 });
    expect(first.masterCardProgressUpdates[0].progress).toEqual({ kind: 'anand-growth', multiplierBonus: 23, encounterIndex: 0, categories: ['Discovered Check'] });
    const repeated = baseScore([{ ...cards[0], progress: first.masterCardProgressUpdates[0].progress }], { category: category('Discovered Check'), tags: ['discovered'], encounterIndex: 0, whiteMoveNumber: 3 });
    expect(repeated.masterCardProgressUpdates).toEqual([]);
    const nextEncounter = baseScore([{ ...cards[0], progress: first.masterCardProgressUpdates[0].progress }], { category: category('Double Check'), tags: ['double'], encounterIndex: 1, whiteMoveNumber: 1 });
    expect(nextEncounter.masterCardProgressUpdates[0].progress).toMatchObject({ multiplierBonus: 31, encounterIndex: 1, categories: ['Double Check'] });
  });

  it('uses Sindarov’s two actual conditions, without post-mate capture or fictitious material', () => {
    const card = [{ id: 'sindarov', cardId: 'javokhir-sindarov' as const }];
    const result = (material: number, capturable: boolean) => baseScore(card, { boardPosition: { movedPieceSquare: 'e7', movedPieceType: 'r', blackKingSquare: 'e8', actualCheckers: [{ square: 'e7', type: 'r' }], whitePieces: [], blackPieces: [], nonPawnMaterialDeficitWorsenedBy: material, movedPieceCanBeLegallyCapturedByBlack: capturable } });
    expect(result(2, false).operations.some((op) => op.sourceId === 'sindarov')).toBe(false);
    expect(result(3, false).operations.find((op) => op.sourceId === 'sindarov')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.75 });
    expect(result(0, true).operations.find((op) => op.sourceId === 'sindarov')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.75 });
    expect(result(3, true).operations.find((op) => op.sourceId === 'sindarov')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 3 });
  });

  it('gets Sindarov’s capture condition from an actual legal checking move and Black reply map', () => {
    const fen = '4k3/8/8/3N4/8/5r2/8/K7 w - - 0 1';
    const run = { ...createAnteRun('sindarov-legal'), phase: 'playing' as const, turn: 'player' as const, masterCards: [{ id: 'sindarov-live', cardId: 'javokhir-sindarov' as const }], encounterStartFen: fen };
    const scored = scorePlayerCheckForRun(run, fen, { from: 'd5', to: 'f6' });
    expect(scored?.category).toBe('Direct Check');
    expect(scored?.operations.find((operation) => operation.sourceId === 'sindarov-live')).toMatchObject({ kind: 'multiply-multiplier', afterMultiplier: 1.75 });
  });

  it('opens Cards of Chess and Chaturanga packs with one independent 0.3% Ascension opportunity per slot, without replacement', () => {
    const seed = Array.from({ length: 200_000 }, (_, index) => `ascension-pack:${index}`).find((candidate) => {
      const rolls = Array.from({ length: 5 }, (_, index) => seededValue(candidate, 'pack-ascension', index));
      return rolls.filter((roll) => roll < 0.003).length === 1;
    })!;
    for (const family of ['cards-of-chess', 'chaturanga'] as const) {
      const opened = buyPack(packRun(seed, family), `${seed}:ascension-pack`);
      expect(opened.phase).toBe('pack');
      expect(opened.packOffers.filter((offer) => offer === 'Cards of Chess: Ascension')).toHaveLength(1);
      expect(new Set(opened.packOffers).size).toBe(opened.packOffers.length);
      expect(opened.randomCounters['pack-ascension']).toBe(5);
      expect(opened.cash).toBe(22);
      const restored = readSave(serializeSave(createSave(opened, createGame(opened.encounterStartFen))));
      expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
      if (restored.kind === 'valid') expect(restored.value.run.packOffers).toEqual(opened.packOffers);
    }
  });

  it('keeps the pack-only Ascension draw gated on misses and excludes an already-held Ascension', () => {
    const ascension = 'Cards of Chess: Ascension' as const;
    const missSeed = Array.from({ length: 100_000 }, (_, index) => `ascension-pack-miss:${index}`).find((candidate) =>
      Array.from({ length: 5 }, (_, index) => seededValue(candidate, 'pack-ascension', index)).every((roll) => roll >= 0.003))!;
    expect(missSeed).toBeDefined();
    for (const family of ['cards-of-chess', 'chaturanga'] as const) {
      const missed = buyPack(packRun(missSeed, family), `${missSeed}:ascension-pack`);
      expect(missed.packOffers).not.toContain(ascension);
    }
    const hitSeed = Array.from({ length: 100_000 }, (_, index) => `ascension-pack-hit:${index}`).find((candidate) =>
      Array.from({ length: 5 }, (_, index) => seededValue(candidate, 'pack-ascension', index)).some((roll) => roll < 0.003))!;
    expect(hitSeed).toBeDefined();
    const held = { ...packRun(hitSeed, 'chaturanga'), consumables: [ascension], heldConsumableIds: ['held:ascension'] };
    expect(buyPack(held, `${hitSeed}:ascension-pack`).packOffers).not.toContain(ascension);
  });

  it('Ascension selects an unowned Legendary with a stable owned ID, and a blocked use preserves its card and RNG', () => {
    const ascension = 'Cards of Chess: Ascension' as const;
    const legends = ['magnus-carlsen', 'garry-kasparov', 'hikaru-nakamura', 'javokhir-sindarov', 'viswanathan-anand'] as const;
    const seed = 'ascension-use';
    const held = { ...createAnteRun(seed, 'prep'), consumables: [ascension], heldConsumableIds: ['held:ascension'], nextHeldConsumableSerial: 1 };
    const blocked = useConsumable({ ...held, masterCards: legends.map((cardId, index) => ({ id: `owned:${index}`, cardId })) }, 'held:ascension');
    expect(blocked.consumables).toEqual([ascension]);
    expect(blocked.randomCounters).toEqual(held.randomCounters);
    const granted = useConsumable(held, 'held:ascension', undefined, false, 'ascension:use', 'held:ascension');
    expect(granted.consumables).toEqual([]);
    expect(granted.masterCards).toHaveLength(1);
    expect(legends).toContain(granted.masterCards[0].cardId);
    expect(granted.masterCards[0].id).toContain('ascension:use');
    expect(granted.randomCounters).not.toEqual(held.randomCounters);
    expect(useConsumable(granted, 'held:ascension', undefined, false, 'ascension:use', 'held:ascension')).toBe(granted);
    const restored = readSave(serializeSave(createSave(granted, createGame(granted.encounterStartFen))));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(granted.masterCards);
  });

  it('round-trips Legendary growth state and migrates v37/v38 saves without fabricating the board snapshot', () => {
    const run = { ...createAnteRun('legendary-progress-save', 'prep'), masterCards: [
      { id: 'saved-kasparov', cardId: 'garry-kasparov' as const, progress: { kind: 'kasparov-growth' as const, multiplierFactor: 4.25 } },
      { id: 'saved-naka', cardId: 'hikaru-nakamura' as const, progress: { kind: 'nakamura-growth' as const, chipsFactor: 3.75, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 9 } },
      { id: 'saved-anand', cardId: 'viswanathan-anand' as const, progress: { kind: 'anand-growth' as const, multiplierBonus: 87, encounterIndex: 0, categories: ['Discovered Check', 'Double Check'] } },
    ] };
    const saved = createSave(run, createGame(run.encounterStartFen));
    const current = readSave(serializeSave(saved));
    expect(current.kind).toBe('valid');
    if (current.kind === 'valid') expect(current.value.run.masterCards).toEqual(run.masterCards);
    for (const schema of [37, 38]) {
      const legacyRun = { ...saved.run } as Record<string, unknown>;
      delete legacyRun.currentBoardFen;
      const migrated = readSave(JSON.stringify({ ...saved, schema, run: legacyRun }));
      expect(migrated.kind, migrated.kind === 'invalid' ? migrated.reason : '').toBe('valid');
      if (migrated.kind === 'valid') {
        expect(migrated.value.run.masterCards).toEqual(run.masterCards);
        expect(migrated.value.run.currentBoardFen).toBeNull();
      }
    }
  });

  it('crosses each former Legendary growth cap and persists once per committed check', () => {
    const cards = [
      { id: 'kasparov', cardId: 'garry-kasparov' as const, progress: { kind: 'kasparov-growth' as const, multiplierFactor: 4 } },
      { id: 'nakamura', cardId: 'hikaru-nakamura' as const, progress: { kind: 'nakamura-growth' as const, chipsFactor: 3.5, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 9 } },
      { id: 'anand', cardId: 'viswanathan-anand' as const, progress: { kind: 'anand-growth' as const, multiplierBonus: 79, encounterIndex: 0, categories: ['Double Check', 'Cross Check'] } },
    ];
    const scored = baseScore(cards, { category: category('Discovered Check'), tags: ['discovered'], whiteMoveNumber: 12, encounterIndex: 0, checkmate: true,
      boardPosition: { movedPieceSquare: 'e7', movedPieceType: 'r', blackKingSquare: 'e8', actualCheckers: [{ square: 'e7', type: 'r' }], whitePieces: [{ square: 'e7', type: 'r' }, { square: 'd6', type: 'n' }, { square: 'f6', type: 'b' }], blackPieces: [{ square: 'e8', type: 'k' }] } });
    expect(scored.masterCardProgressUpdates).toEqual([
      { instanceId: 'kasparov', progress: { kind: 'kasparov-growth', multiplierFactor: 4.25 } },
      { instanceId: 'nakamura', progress: { kind: 'nakamura-growth', chipsFactor: 3.75, lastEncounterIndex: 0, lastScoredCheckWhiteMoveNumber: 12 } },
      { instanceId: 'anand', progress: { kind: 'anand-growth', multiplierBonus: 87, encounterIndex: 0, categories: ['Double Check', 'Cross Check', 'Discovered Check'] } },
    ]);
    const run = { ...createAnteRun('uncapped-growth'), phase: 'playing' as const, turn: 'player' as const, masterCards: cards };
    const committed = recordPlayerMove(run, scored, 'checkmate', 'growth:mate', null, 0, true, false, { postMoveFen: run.encounterStartFen });
    expect(committed.masterCards.slice(0, 3).map((card) => card.progress)).toEqual(scored.masterCardProgressUpdates.map((item) => item.progress));
    expect(recordPlayerMove(committed, scored, 'checkmate', 'growth:mate')).toBe(committed);
    const restored = readSave(serializeSave(createSave(committed, createGame(committed.encounterStartFen))));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards.slice(0, 3).map((card) => card.progress)).toEqual(scored.masterCardProgressUpdates.map((item) => item.progress));
  });

  it('adds Sindarov growth once for a qualifying genuine win, but not a draw, loss, or nonqualifying win', () => {
    const base = { ...createAnteRun('sindarov-win-growth'), phase: 'playing' as const, turn: 'engine' as const,
      masterCards: [{ id: 'sindarov-live', cardId: 'javokhir-sindarov' as const }],
      currentBoardFen: 'rnbqkbnr/pppppppp/8/8/8/8/8/2BQK3 b - - 0 1' };
    const win = recordEngineOutcome({ ...base, score: base.goal }, 'live', 'sindarov:qualifying-win');
    expect(win.masterCards[0].progress).toEqual({ kind: 'sindarov-win-growth', multiplierBonus: 0.25 });
    expect(recordEngineOutcome(win, 'live', 'sindarov:qualifying-win')).toBe(win);
    const restored = readSave(serializeSave(createSave(win, createGame(win.encounterStartFen))));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards[0].progress).toEqual({ kind: 'sindarov-win-growth', multiplierBonus: 0.25 });
    const below = { ...base, score: 0 };
    expect(recordEngineOutcome(below, 'draw', 'sindarov:draw').masterCards[0].progress).toBeUndefined();
    expect(recordEngineOutcome(below, 'checkmate', 'sindarov:loss').masterCards[0].progress).toBeUndefined();
    const noLoss = { ...base, score: base.goal, currentBoardFen: base.encounterStartFen };
    expect(recordEngineOutcome(noLoss, 'live', 'sindarov:nonqualifying-win').masterCards[0].progress).toBeUndefined();
  });
});
