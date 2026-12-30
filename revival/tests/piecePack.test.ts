import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { addPackPiecesAt, createInitialArmy, type Army } from '../src/roguelike/army';
import { beginEncounter, buyPack, choosePiecePackPieces, createAnteRun, eligiblePiecePackTypes, legalPiecePackSquares, PACK_SIZE_DEFINITIONS, PACK_FAMILY_DEFINITIONS, packOfferBlockReason, rerollShop, seededPackFamily, SHOP_OFFERS, type AnteRun, type PiecePackOffer, type PackFamily, type ProtectedPackSlot } from '../src/roguelike/anteRun';
import { createSave, readSave, serializeSave, SAVE_KEY, SAVE_VERSION } from '../src/roguelike/save';
import { useConsumable, eligiblePackConsumables, catalogStatusFor } from '../src/roguelike/anteRun';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';

function runFor(seed: string, sizeId: 'normal' | 'jumbo' | 'mega', army: Army = createInitialArmy()): AnteRun {
  const size = PACK_SIZE_DEFINITIONS.find((item) => item.id === sizeId)!;
  const first: ProtectedPackSlot = { id: `${seed}:piece-pack`, family: 'piece-pack', sizeId, price: size.price, status: 'sealed', offers: [], choice: null, choices: [] };
  const second: ProtectedPackSlot = { id: `${seed}:other-pack`, family: 'chaturanga', sizeId: 'normal', price: 4, status: 'sealed', offers: [], choice: null, choices: [] };
  return { ...createAnteRun(seed, 'prep'), phase: 'shop', cash: 30, offers: SHOP_OFFERS.slice(0, 2).map((offer, index) => ({ ...offer, id: `${seed}:offer:${index}` })), army, packSlots: [first, second], packOfferId: first.id, packOfferSold: false, packOffers: [], packMasterOffers: [], packPieceOffers: [], activePackId: null };
}

function openPack(seed: string, sizeId: 'normal' | 'jumbo' | 'mega', predicate: (offers: readonly PiecePackOffer[]) => boolean = () => true, army?: Army) {
  for (let index = 0; index < 10000; index++) {
    const shop = runFor(`${seed}:${index}`, sizeId, army);
    const opened = buyPack(shop, shop.packOfferId);
    if (predicate(opened.packPieceOffers)) return { shop, opened };
  }
  throw new Error('No deterministic seed matched the requested Piece Pack offers.');
}

function expandedArmy(count: number): Army {
  const army = createInitialArmy();
  const squares = ['a3','b3','c3','d3','e3','f3','g3','h3'] as const;
  const result = addPackPiecesAt(army, squares.slice(0, count).map((square) => ({ type: 'n' as const, square })));
  if ('error' in result) throw new Error(result.error);
  return result.army;
}

describe('source-backed Piece Pack', () => {
  it('uses only ordinary non-king piece types and restores all five source family choices', () => {
    expect(eligiblePiecePackTypes()).toEqual(['p', 'n', 'b', 'r', 'q']);
    expect(PACK_FAMILY_DEFINITIONS['piece-pack']).toMatchObject({ name: 'Piece Pack' });
    const families = new Set(Array.from({ length: 500 }, (_, index) => seededPackFamily(`all-source-pack-families:${index}`, {}).family));
    expect(families).toEqual(new Set<PackFamily>(['chessvolution', 'chaturanga', 'cards-of-chess', 'master-cards', 'piece-pack']));
  });

  it('reveals exact source counts/prices without replacement and does not filter by full capacity', () => {
    for (const [sizeId, count, price] of [['normal', 3, 4], ['jumbo', 5, 6], ['mega', 5, 8]] as const) {
      const { shop, opened } = openPack(`piece-size-${sizeId}`, sizeId);
      expect(opened.packPieceOffers).toHaveLength(count);
      expect(opened.cash).toBe(shop.cash - price);
      expect(opened.packPieceOffers.every((offer) => eligiblePiecePackTypes().includes(offer.pieceType))).toBe(true);
      const same = runFor(shop.seed, sizeId);
      expect(buyPack(same, same.packOfferId).packPieceOffers).toEqual(opened.packPieceOffers);
    }
    for (const sizeId of ['normal', 'jumbo', 'mega'] as const) {
      const opened = buyPack(runFor(`piece-without-replacement:${sizeId}`, sizeId), runFor(`piece-without-replacement:${sizeId}`, sizeId).packOfferId);
      expect(new Set(opened.packPieceOffers.map((offer) => offer.pieceType)).size).toBe(opened.packPieceOffers.length);
      expect(new Set(opened.packPieceOffers.map((offer) => offer.id)).size).toBe(opened.packPieceOffers.length);
    }
    const full = expandedArmy(8);
    const atCap = runFor('piece-pack-full-cap', 'normal', full);
    expect(packOfferBlockReason(atCap, atCap.packOfferId)).toBeNull();
    const paid = buyPack(atCap, atCap.packOfferId);
    const skipped = choosePiecePackPieces(paid, paid.packOfferId, []);
    expect(skipped).toMatchObject({ phase: 'shop', cash: atCap.cash - 4, army: full });
    expect(skipped.message).toContain('not refunded');
  });

  it('places distinct piece types on distinct legal squares as fresh unmodified identities atomically', () => {
    const { shop, opened } = openPack('piece-pack-two-distinct', 'mega', (offers) => new Set(offers.map((offer) => offer.pieceType)).size >= 2);
    const pair = opened.packPieceOffers.slice(0, 2);
    expect(pair).toHaveLength(2);
    const legal = legalPiecePackSquares(opened, 'p');
    const selected = [{ offer: pair[0], square: legal[0] }, { offer: pair[1], square: legal[1] }];
    const after = choosePiecePackPieces(opened, opened.packOfferId, selected);
    expect(after.cash).toBe(opened.cash);
    expect(after.army.nextSerial).toBe(shop.army.nextSerial + 2);
    const created = Object.values(after.army.pieces).filter((piece) => !shop.army.pieces[piece.id]);
    expect(created).toHaveLength(2);
    expect(new Set(created.map((piece) => piece.id)).size).toBe(2);
    expect(created.map((piece) => piece.type)).toEqual(pair.map((offer) => offer.pieceType));
    for (const piece of created) expect(piece).toMatchObject({ status: 'deployed', provenance: 'pack', modifierIds: [], acquisitionPrice: 0, sellPrice: 0 });
    expect(after.encounterStartBoardIds).toMatchObject({ [legal[0]]: created[0].id, [legal[1]]: created[1].id });
    expect(after.packSlots[0]).toMatchObject({ status: 'sold', pieceChoices: selected });
    const savedOpen = readSave(serializeSave(createSave(opened, createGame(opened.encounterStartFen))));
    const savedPlaced = readSave(serializeSave(createSave(after, createGame(after.encounterStartFen))));
    expect(savedOpen.kind, savedOpen.kind === 'invalid' ? savedOpen.reason : '').toBe('valid');
    expect(savedPlaced.kind, savedPlaced.kind === 'invalid' ? savedPlaced.reason : '').toBe('valid');
    if (savedPlaced.kind === 'valid') expect(savedPlaced.value.run.army).toEqual(after.army);
  });

  it('rejects same-square and illegal Pawn placement without partial mutation, and checks roster capacity at choice', () => {
    const { opened } = openPack('piece-pack-rollback', 'mega', (offers) => offers.some((offer) => offer.pieceType === 'p') && offers.length >= 2);
    const pair = opened.packPieceOffers.slice(0, 2);
    const sameSquare = choosePiecePackPieces(opened, opened.packOfferId, pair.map((offer) => ({ offer, square: 'a3' as const })));
    expect(sameSquare.message).toContain('distinct setup square');
    expect(sameSquare.army).toBe(opened.army);
    expect(sameSquare.cash).toBe(opened.cash);
    expect(sameSquare.randomCounters).toBe(opened.randomCounters);
    expect(sameSquare.packSlots[0].status).toBe('open');

    const pawn = opened.packPieceOffers.find((offer) => offer.pieceType === 'p')!;
    const other = opened.packPieceOffers.find((offer) => offer.id !== pawn.id)!;
    const illegalPawn = choosePiecePackPieces(opened, opened.packOfferId, [{ offer: pawn, square: 'a1' }, { offer: other, square: 'a3' }]);
    expect(illegalPawn.message).toContain('rank 1');
    expect(illegalPawn.army).toBe(opened.army);

    const nearCap = runFor('piece-near-roster-cap', 'mega', expandedArmy(7));
    const capacityOpen = buyPack(nearCap, nearCap.packOfferId);
    const distinctOffers = capacityOpen.packPieceOffers.slice(0, 2);
    const capacityFailure = choosePiecePackPieces(capacityOpen, capacityOpen.packOfferId, distinctOffers.map((offer, index) => ({ offer, square: (['a3','b3'] as const)[index] })));
    expect(capacityFailure.message).toContain('Roster capacity is 23/24');
    expect(capacityFailure.army).toBe(capacityOpen.army);
    expect(capacityFailure.packSlots[0].status).toBe('open');
  });

  it('migrates schema 22 and keeps Pollution pack-only with the supported Plastic edition', () => {
    const run = createAnteRun('piece-pack-schema-22', 'prep');
    const old = JSON.parse(serializeSave(createSave(run, createGame(run.encounterStartFen)))) as { schema: number; run: Record<string, unknown> };
    old.schema = 22; delete old.run.packPieceOffers;
    const restored = readSave(JSON.stringify(old));
    expect(SAVE_VERSION).toBe(45);
    expect(SAVE_KEY).toBe('checkmate.ante-run.v45');
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.packPieceOffers).toEqual([]);

    expect(catalogStatusFor('Chaturanga: Pollution')).toMatchObject({ provenance: 'source-supported', status: 'eligible', source: 'Consumables.cs:178–179' });
    expect(eligiblePackConsumables('chaturanga')).toContain('Chaturanga: Pollution');
    expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: Pollution')).toBe(false);
    const held: AnteRun = { ...createAnteRun('pollution-use', 'prep'), consumables: ['Chaturanga: Pollution'], heldConsumableIds: ['pollution:held'] };
    const invalid = useConsumable(held, 'pollution:held', 'white:k:e1', true, 'pollution:invalid', 'pollution:held');
    expect(invalid.army).toBe(held.army);
    const legacyTemperedArmy = { ...held.army, pieces: { ...held.army.pieces, 'white:r:a1': { ...held.army.pieces['white:r:a1'], modifierIds: ['tempered'] } } };
    const legacyTempered = { ...held, army: legacyTemperedArmy };
    expect(useConsumable(legacyTempered, 'pollution:held', 'white:r:a1', true, 'pollution:legacy-tempered', 'pollution:held').army).toBe(legacyTemperedArmy);
    const applied = useConsumable(held, 'pollution:held', 'white:r:a1', true, 'pollution:valid', 'pollution:held');
    expect(applied.army.pieces['white:r:a1']).toMatchObject({ editionId: 'plastic', type: 'r' });
    expect(applied.consumables).toEqual([]);
    expect(buildFieldGuideEntries().find((entry) => entry.name === 'Chaturanga: Pollution')?.effect).toContain('Plastic edition');
  });
});
