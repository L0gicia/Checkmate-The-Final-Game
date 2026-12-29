import { describe, expect, it } from 'vitest';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import {
  buyPack, choosePackConsumables, CONSUMABLE_DEFINITIONS, createAnteRun, eligibleMasterPackCards, eligiblePackConsumables, eligibleRandomConsumableRewards, catalogStatusFor,
  PACK_FAMILY_DEFINITIONS, PACK_SIZE_DEFINITIONS, SHOP_OFFERS, useConsumable, consumableUseReason,
  type AnteRun, type Consumable,
} from '../src/roguelike/anteRun';
import { consumeSeed, seededValue } from '../src/roguelike/seeded';
import { createGame } from '../src/game';
import { createSave, readSave, readStoredSave, SAVE_FALLBACK_KEYS, SAVE_KEY, SAVE_VERSION, serializeSave, TWENTIETH_SAVE_KEY } from '../src/roguelike/save';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';

const cassette: Consumable = 'Cards of Chess: Cassia the God of Chess';
const copier: Consumable = 'Chaturanga: The Copier';
const prodigy: Consumable = 'Chaturanga: The Prodigy';
const sissa: Consumable = 'Chaturanga: Sissa the Inventor';
const coffers: Consumable = 'Chaturanga: Spanish Royal Coffers';
const gold: Consumable = 'Chaturanga: Swiss Gold Reserves';
const time: Consumable = 'Chaturanga: Time';
const kingShirham: Consumable = 'Chaturanga: King Shirham' as Consumable;
const turk: Consumable = 'Chaturanga: The Turk' as Consumable;
const goldHeadCard: Consumable = 'Cards of Chess: Gold' as Consumable;
const purpleHeadCard: Consumable = 'Cards of Chess: Sacrifice!' as Consumable;
const blueHeadCard: Consumable = 'Cards of Chess: Talent' as Consumable;
const gambler: Consumable = 'Chaturanga: The Gambler' as Consumable;
const magneticCard: Consumable = 'Chaturanga: Magnetic' as Consumable;

function withHeld(run: AnteRun, cards: readonly Consumable[], serial = 0): AnteRun {
  return { ...run, consumables: [...cards], heldConsumableIds: cards.map((_, index) => `${run.seed}:held:${index}`), nextHeldConsumableSerial: cards.length + serial };
}

describe('source-supported historical consumables', () => {
  it('restores the named Gambler and Magnetic edition cards to the existing Chaturanga family', () => {
    expect(catalogStatusFor(gambler)).toMatchObject({ status: 'eligible', provenance: 'owner-approved' });
    expect(catalogStatusFor(magneticCard)).toMatchObject({ status: 'eligible', provenance: 'owner-approved' });
    expect(eligiblePackConsumables('chaturanga')).toContain(gambler);
    expect(eligiblePackConsumables('chaturanga')).toContain(magneticCard);
    expect(eligibleRandomConsumableRewards('chaturanga')).toContain(gambler);
    expect(eligibleRandomConsumableRewards('chaturanga')).toContain(magneticCard);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(gambler);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(magneticCard);
  });

  it.each([[gambler, 'glitched'], [magneticCard, 'magnetic']] as const)(
    '%s uses the checked targeted-edition transaction for %s and survives save/reload', (card, editionId) => {
      for (const phase of ['prep', 'shop', 'playing'] as const) {
        const start = withHeld({ ...createAnteRun(`edition-consumable:${card}:${phase}`, 'prep'), phase, turn: 'player', movesLeft: 18 }, [card, 'Chaturanga: The Princess']);
        const targetId = 'white:b:f1';
        const movesLeft = start.movesLeft;
        const checksLeft = start.checksLeft;
        const used = useConsumable(start, start.heldConsumableIds[0], targetId, false, `${editionId}:${phase}`, start.heldConsumableIds[0]);
        expect(used.army.pieces[targetId].editionId).toBe(editionId);
        expect(used.consumables).toEqual(['Chaturanga: The Princess']);
        expect(used.heldConsumableIds).toEqual([start.heldConsumableIds[1]]);
        expect(used.movesLeft).toBe(movesLeft);
        expect(used.checksLeft).toBe(checksLeft);
        expect(used.turn).toBe('player');
        expect(used.lastUsedConsumable).toBe(card);
        expect(useConsumable(used, start.heldConsumableIds[0], targetId, false, `${editionId}:${phase}`, start.heldConsumableIds[0])).toBe(used);

        // Reducer phases are covered above. Persist a valid setup snapshot here;
        // an empty PGN is not valid evidence for a synthetic live-turn save.
        if (phase === 'prep') {
          const restored = readSave(serializeSave(createSave(used, createGame(used.encounterStartFen))));
          expect(restored.kind).toBe('valid');
          if (restored.kind === 'valid') {
            expect(restored.value.run.army.pieces[targetId].editionId).toBe(editionId);
            expect(restored.value.run.heldConsumableIds).toEqual(used.heldConsumableIds);
          }
        }
      }
    },
  );

  it.each([gambler, magneticCard])('%s keeps its held card and state when the selected target is invalid or already modified', (card) => {
    const start = withHeld(createAnteRun(`edition-reject:${card}`, 'prep'), [card]);
    const king = 'white:k:e1';
    const invalidKing = useConsumable(start, start.heldConsumableIds[0], king, false, 'edition:king');
    expect(invalidKing).toBe(start);
    const temperedId = 'white:r:a1';
    const alreadyModified = { ...start, army: { ...start.army, pieces: { ...start.army.pieces, [temperedId]: { ...start.army.pieces[temperedId], modifierIds: ['tempered'] } } } };
    expect(useConsumable(alreadyModified, alreadyModified.heldConsumableIds[0], temperedId, false, 'edition:modified')).toBe(alreadyModified);
  });

  it('The Prodigy draws exactly once from the actual eligible Master Pack pool and creates a fresh owned instance', () => {
    const pool = eligibleMasterPackCards();
    expect(pool.length).toBeGreaterThan(0);
    expect(pool).not.toContain('magnus-carlsen');
    const selected = pool.find((cardId) => cardId !== 'true-pawn')!;
    const seed = Array.from({ length: 20000 }, (_, index) => `prodigy-success:${index}`).find((candidate) => pool[Math.floor(consumeSeed(candidate, {}, 'effects').value * pool.length)] === selected)!;
    const start = withHeld({ ...createAnteRun(seed, 'prep'), masterCards: [{ id: 'owned:baseline', cardId: 'true-pawn' }] }, [prodigy]);
    const draw = consumeSeed(seed, start.randomCounters, 'effects');
    const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'prodigy:success');
    expect(used.masterCards).toHaveLength(2);
    expect(used.masterCards[0]).toEqual(start.masterCards[0]);
    expect(used.masterCards[1]).toMatchObject({ cardId: selected });
    expect(used.masterCards[1].id).not.toBe(start.masterCards[0].id);
    expect(used.masterCards[1].progress).toBeUndefined();
    expect(used.randomCounters).toEqual(draw.counters);
    expect(used.consumables).toEqual([]);
    expect(used.lastUsedConsumable).toBe(prodigy);
    expect(useConsumable(used, start.heldConsumableIds[0], undefined, false, 'prodigy:success')).toBe(used);

    const saved = readSave(serializeSave(createSave(used, createGame(used.encounterStartFen))));
    expect(saved.kind).toBe('valid');
    if (saved.kind === 'valid') expect(saved.value.run.masterCards).toEqual(used.masterCards);
  });

  it('The Prodigy leaves the consumable, held inventory and RNG unchanged when its one draw cannot be acquired', () => {
    const pool = eligibleMasterPackCards();
    const duplicateId = pool[0];
    const duplicateSeed = Array.from({ length: 20000 }, (_, index) => `prodigy-duplicate:${index}`).find((candidate) => pool[Math.floor(consumeSeed(candidate, {}, 'effects').value * pool.length)] === duplicateId)!;
    const duplicateStart = withHeld({ ...createAnteRun(duplicateSeed, 'prep'), masterCards: [{ id: 'owned:duplicate', cardId: duplicateId }] }, [prodigy]);
    expect(useConsumable(duplicateStart, duplicateStart.heldConsumableIds[0], undefined, false, 'prodigy:duplicate')).toBe(duplicateStart);

    const fullSeed = `prodigy-full:${duplicateSeed}`;
    const fullStart = withHeld({ ...createAnteRun(fullSeed, 'prep'), masterCards: pool.slice(0, 5).map((cardId, index) => ({ id: `owned:full:${index}`, cardId })) }, [prodigy]);
    expect(useConsumable(fullStart, fullStart.heldConsumableIds[0], undefined, false, 'prodigy:full')).toBe(fullStart);
  });

  it('keeps The Prodigy in the existing Chaturanga pack family without adding a standalone market offer', () => {
    expect(catalogStatusFor(prodigy)).toMatchObject({ status: 'eligible', provenance: 'source-supported', source: 'Consumables.cs:132,149–153' });
    expect(eligiblePackConsumables('chaturanga')).toContain(prodigy);
    expect(CONSUMABLE_DEFINITIONS[prodigy].effect).toContain('eligible implemented Master Card');
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(prodigy);
  });

  it('raises every one of the ten category levels and independent Capture Bonus once without Evolutionary Scholar growth', () => {
    expect(CHECK_CATEGORIES).toHaveLength(10);
    const levels = Object.fromEntries(CHECK_CATEGORIES.map((category, index) => [category.name, index + 1]));
    levels['Capture Bonus'] = 4;
    const start = withHeld({ ...createAnteRun('cassia-levels', 'prep'), levels,
      masterCards: [{ id: 'evo:owned', cardId: 'evolutionary-scholar' }] }, [cassette]);
    const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'cassia:one');
    for (const category of CHECK_CATEGORIES) expect(used.levels[category.name]).toBe(levels[category.name] + 1);
    expect(used.levels['Capture Bonus']).toBe(5);
    expect(used.masterCards[0].progress).toBeUndefined();
    expect(used.lastUsedConsumable).toBeNull();
    expect(useConsumable(used, start.heldConsumableIds[0], undefined, false, 'cassia:one')).toBe(used);
  });

  it('uses Cassia atomically in prep, shop, or a stable White turn while preserving the other held identity', () => {
    expect(CONSUMABLE_DEFINITIONS[cassette].timing).toBe('Use in prep, shop, or on a stable White turn.');
    for (const phase of ['prep', 'shop', 'playing'] as const) {
      const start = withHeld({ ...createAnteRun(`cassia-phase:${phase}`, 'prep'),
        phase, turn: 'player', movesLeft: 17,
        levels: { 'Direct Check': 4, 'Capture Bonus': 2 } },
      [cassette, 'Chaturanga: The Princess']);
      const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, `cassia:${phase}`, start.heldConsumableIds[0]);
      expect(used.levels['Direct Check'], `Cassia should resolve in ${phase}; start=${JSON.stringify({ phase: start.phase, turn: start.turn, ids: start.heldConsumableIds })}`).toBe(5);
      expect(used.levels['Capture Bonus']).toBe(3);
      expect(used.consumables).toEqual(['Chaturanga: The Princess']);
      expect(used.heldConsumableIds).toEqual([start.heldConsumableIds[1]]);
      expect(used.movesLeft).toBe(start.movesLeft);
      expect(used.turn).toBe(start.turn);
      expect(useConsumable(used, start.heldConsumableIds[0], undefined, false, `cassia:${phase}`, start.heldConsumableIds[0])).toBe(used);
    }
    const playing = withHeld({ ...createAnteRun('cassia-engine-turn'), phase: 'playing', turn: 'engine' }, [cassette]);
    expect(useConsumable(playing, playing.heldConsumableIds[0], undefined, false, 'cassia:engine', playing.heldConsumableIds[0])).toBe(playing);
  });

  it('allows non-destructive Cards of Chess and targeted modifier use on a stable White turn without spending a move or check', () => {
    const start = withHeld({ ...createAnteRun('safe-consumables-live-turn'), phase: 'playing', turn: 'player' }, [goldHeadCard, cassette]);
    const movesLeft = start.movesLeft;
    const checksLeft = start.checksLeft;
    for (const safeTargeted of [goldHeadCard, 'Cards of Chess: Deja Vu', purpleHeadCard, blueHeadCard] as const) {
      expect(consumableUseReason(start, safeTargeted), safeTargeted).toBeNull();
    }
    expect(consumableUseReason(start, cassette)).toBeNull();
    for (const blocked of ['Cards of Chess: Greed', 'Cards of Chess: Apocalypse', 'Cards of Chess: Sacrifice Pair', 'Cards of Chess: Sacrifice Trio'] as const) {
      expect(consumableUseReason(start, blocked), blocked).toContain('prep or in the market');
    }

    const targeted = useConsumable(start, start.heldConsumableIds[0], 'white:b:f1', false, 'safe-turn:gold', start.heldConsumableIds[0]);
    expect(targeted.army.pieces['white:b:f1'].headId).toBe('gold');
    expect(targeted.consumables).toEqual([cassette]);
    expect(targeted.heldConsumableIds).toEqual([start.heldConsumableIds[1]]);
    expect(targeted.movesLeft).toBe(movesLeft);
    expect(targeted.checksLeft).toBe(checksLeft);
    expect(targeted.turn).toBe('player');

    const used = useConsumable(targeted, targeted.heldConsumableIds[0], undefined, false, 'safe-turn:cassia', targeted.heldConsumableIds[0]);
    expect(used.levels['Direct Check']).toBe((targeted.levels['Direct Check'] ?? 1) + 1);
    expect(used.consumables).toEqual([]);
    expect(used.heldConsumableIds).toEqual([]);
    expect(used.movesLeft).toBe(movesLeft);
    expect(used.checksLeft).toBe(checksLeft);
    expect(used.turn).toBe('player');
    expect(useConsumable(used, start.heldConsumableIds[0], 'white:b:f1', false, 'safe-turn:gold', start.heldConsumableIds[0])).toBe(used);
  });

  it('pays Spanish Royal Coffers from held Master Card sell value without selling or changing the cards', () => {
    const cards = [{ id: 'common:one', cardId: 'true-pawn' as const }, { id: 'rare:one', cardId: 'praggnanandhaa-r' as const }];
    const start = withHeld({ ...createAnteRun('royal-coffers', 'prep'), cash: 3, masterCards: cards }, [coffers]);
    const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'coffers:one');
    expect(used.cash).toBe(3 + 2 + 5);
    expect(used.masterCards).toEqual(cards);
    expect(used.consumables).toEqual([]);
  });

  it('adds min($15, current cash) for Swiss Gold Reserves, without replacing bankroll', () => {
    const low = withHeld({ ...createAnteRun('swiss-low', 'prep'), cash: 5 }, [gold]);
    const high = withHeld({ ...createAnteRun('swiss-high', 'prep'), cash: 23 }, [gold]);
    expect(useConsumable(low, low.heldConsumableIds[0], undefined, false, 'swiss:low').cash).toBe(10);
    expect(useConsumable(high, high.heldConsumableIds[0], undefined, false, 'swiss:high').cash).toBe(38);
  });

  it('copies the last successfully consumed eligible Chaturanga or Chessvolution card and leaves Copier out of that history', () => {
    const source = withHeld(createAnteRun('last-used-copy', 'prep'), ['Chessvolution: Chaturanji Study']);
    const consumed = useConsumable(source, source.heldConsumableIds[0], undefined, false, 'last-used:source');
    expect(consumed.lastUsedConsumable).toBe('Chessvolution: Chaturanji Study');
    const holdingCopier = withHeld({ ...consumed, consumables: ['Chaturanga: The Copier', 'Chaturanga: The Princess'], heldConsumableIds: ['copier:held', 'princess:held'] }, [copier, 'Chaturanga: The Princess']);
    const copied = useConsumable(holdingCopier, holdingCopier.heldConsumableIds[0], undefined, false, 'last-used:copy');
    expect(copied.message).toContain('The Copier created');
    expect(copied.consumables).toEqual(['Chaturanga: The Princess', 'Chessvolution: Chaturanji Study']);
    expect(new Set(copied.heldConsumableIds).size).toBe(2);
    expect(copied.heldConsumableIds).toContain('last-used-copy:held:2');
    expect(copied.lastUsedConsumable).toBe('Chessvolution: Chaturanji Study');
    expect(useConsumable(copied, holdingCopier.heldConsumableIds[0], undefined, false, 'last-used:copy')).toBe(copied);
  });

  it('keeps Copier and RNG unchanged when last-used history is absent, invalid, or itself', () => {
    for (const lastUsedConsumable of [null, 'Cards of Chess: Greed', copier] as const) {
      const start = withHeld({ ...createAnteRun(`copier-reject:${String(lastUsedConsumable)}`, 'prep'), lastUsedConsumable,
        randomCounters: { effects: 7 } }, [copier]);
      const rejected = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'copier:reject');
      expect(rejected.consumables).toEqual([copier]);
      expect(rejected.heldConsumableIds).toEqual(start.heldConsumableIds);
      expect(rejected.randomCounters).toEqual({ effects: 7 });
      expect(rejected.processedEventIds).toEqual(start.processedEventIds);
    }
  });

  it('draws distinct eligible outputs after consumption, respects post-consumption capacity, and excludes other held IDs', () => {
    for (const [card, family, drawFamily] of [[sissa, 'chaturanga', 'chaturanga'], [time, 'chaturanga', 'chessvolution']] as const) {
      expect(eligiblePackConsumables(family)).toContain(card);
      const eligible = eligibleRandomConsumableRewards(drawFamily).filter((item) => item !== card);
      const seed = `random-consumable:${family}`;
      const start = withHeld(createAnteRun(seed, 'prep'), [card]);
      let randomCounters = start.randomCounters;
      const expected: Consumable[] = [];
      for (let drawIndex = 0; drawIndex < 2; drawIndex++) {
        const draw = consumeSeed(seed, randomCounters, 'effects');
        randomCounters = draw.counters;
        const index = Math.floor(draw.value * eligible.length);
        expected.push(eligible.splice(index, 1)[0]);
      }
      const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, `create-two:${family}`);
      expect(used.consumables).toEqual(expected);
      expect(used.randomCounters).toEqual(randomCounters);
      expect(used.heldConsumableIds).toHaveLength(2);
      expect(new Set(used.heldConsumableIds).size).toBe(2);
      expect(used.nextHeldConsumableSerial).toBe(3);
      expect(useConsumable(used, start.heldConsumableIds[0], undefined, false, `create-two:${family}`)).toBe(used);
    }
  });

  it('lets Sissa consume itself and create one distinct card when the hand was full', () => {
    const start = withHeld({ ...createAnteRun('two-card-capacity', 'prep'), randomCounters: { effects: 9 } }, [sissa, copier]);
    const expectedPool = eligibleRandomConsumableRewards('chaturanga').filter((item) => item !== sissa && item !== copier);
    const draw = consumeSeed(start.seed, start.randomCounters, 'effects');
    const expected = expectedPool[Math.floor(draw.value * expectedPool.length)];
    const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'sissa:one-slot');
    expect(used.consumables).toEqual([copier, expected]);
    expect(used.heldConsumableIds[0]).toBe(start.heldConsumableIds[1]);
    expect(used.randomCounters).toEqual(draw.counters);
    expect(used.processedEventIds).toContain('sissa:one-slot');
  });

  it('keeps Ascension out of Sissa rewards even when the old Chaturanga pool draw selected it', () => {
    const ascension: Consumable = 'Cards of Chess: Ascension';
    const oldPool = eligiblePackConsumables('chaturanga').filter((card) => card !== sissa);
    const ascensionIndex = oldPool.indexOf(ascension);
    const seed = Array.from({ length: 100_000 }, (_, index) => `sissa-ascension-exclusive:${index}`)
      .find((candidate) => Math.floor(seededValue(candidate, 'effects', 0) * oldPool.length) === ascensionIndex)!;
    expect(seed).toBeDefined();
    const start = withHeld(createAnteRun(seed, 'prep'), [sissa]);
    const used = useConsumable(start, start.heldConsumableIds[0], undefined, false, 'sissa:exclusive-ascension');
    expect(used.consumables).toHaveLength(2);
    expect(used.consumables).not.toContain(ascension);
    expect(used.randomCounters.effects).toBe(2);
    expect(useConsumable(used, start.heldConsumableIds[0], undefined, false, 'sissa:exclusive-ascension')).toBe(used);
  });

  it('consumes Time first and creates only the one card that fits when the hand starts full', () => {
    const seed = 'time-one-slot-after-consume';
    const heldStudy: Consumable = 'Chessvolution: Chaturanji Study';
    const startWithOtherHeld = withHeld({ ...createAnteRun(seed, 'prep'), randomCounters: { effects: 11 } }, [time, heldStudy]);
    const eligible = eligiblePackConsumables('chessvolution').filter((item) => item !== heldStudy);
    const draw = consumeSeed(seed, startWithOtherHeld.randomCounters, 'effects');
    const expected = eligible[Math.floor(draw.value * eligible.length)];
    const used = useConsumable(startWithOtherHeld, startWithOtherHeld.heldConsumableIds[0], undefined, false, 'time:one-slot', startWithOtherHeld.heldConsumableIds[0]);
    expect(used.consumables).toEqual([heldStudy, expected]);
    expect(used.heldConsumableIds[0]).toBe(startWithOtherHeld.heldConsumableIds[1]);
    expect(used.heldConsumableIds).toHaveLength(2);
    expect(used.randomCounters).toEqual(draw.counters);
    expect(used.message).toContain(`created ${expected}.`);
    expect(expected).not.toBe(heldStudy);
    expect(useConsumable(used, startWithOtherHeld.heldConsumableIds[0], undefined, false, 'time:one-slot', startWithOtherHeld.heldConsumableIds[0])).toBe(used);
  });

  it('routes the new cards through existing family packs only, preserving pack size and choice rules', () => {
    const wheat = 'Chaturanga: The Wheat and Chessboard Problem' as const;
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(cassette);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(copier);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(wheat);
    expect(catalogStatusFor(wheat)).toMatchObject({ status: 'eligible', provenance: 'source-supported', source: 'Consumables.cs:146–179' });
    expect(eligiblePackConsumables('cards-of-chess')).toContain(cassette);
    expect([copier, prodigy, sissa, coffers, gold, time, wheat].every((item) => eligiblePackConsumables('chaturanga').includes(item))).toBe(true);
    for (const [family, candidate] of [['cards-of-chess', cassette], ['cards-of-chess', goldHeadCard], ['chaturanga', prodigy], ['chaturanga', sissa], ['chaturanga', wheat], ['chaturanga', kingShirham], ['chaturanga', turk]] as const) {
      const normal = PACK_SIZE_DEFINITIONS.find((size) => size.id === 'normal')!;
      const makeShop = (seed: string) => {
        const slot = { id: `historical:${family}`, family, sizeId: normal.id, price: normal.price, status: 'sealed' as const, offers: [], choice: null, choices: [] };
        return { ...createAnteRun(seed, 'prep'), phase: 'shop' as const, cash: 20, packSlots: [slot] };
      };
      const result = Array.from({ length: 1000 }, (_, index) => {
        const shop = makeShop(`pack:${family}:${candidate}:${index}`);
        return { shop, opened: buyPack(shop, shop.packSlots[0].id) };
      }).find(({ opened }) => opened.packSlots[0].offers.includes(candidate));
      expect(result).toBeDefined();
      const { shop, opened } = result!;
      const slot = shop.packSlots[0];
      expect(opened.cash).toBe(shop.cash - normal.price);
      expect(opened.packSlots[0].offers).toHaveLength(normal.offerCount);
      expect(opened.packSlots[0].offers.every((item) => eligiblePackConsumables(family).includes(item))).toBe(true);
      const claimed = choosePackConsumables(opened, slot.id, [candidate]);
      expect(claimed.consumables).toEqual([candidate]);
      expect(claimed.heldConsumableIds).toEqual([`${shop.seed}:held:0`]);
    }
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(goldHeadCard);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(kingShirham);
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toContain(turk);
  });

  it('reveals distinct family-pack IDs and excludes a currently held consumable without changing capacity rules', () => {
    for (const family of ['chessvolution', 'chaturanga', 'cards-of-chess'] as const) {
      const pool = eligiblePackConsumables(family);
      const held = pool[0];
      const size = PACK_SIZE_DEFINITIONS.find((candidate) => candidate.id === 'mega')!;
      const make = (seed: string): AnteRun => {
        const slot = { id: `${seed}:pack`, family, sizeId: size.id, price: size.price, status: 'sealed' as const, offers: [], choice: null, choices: [] };
        return { ...withHeld(createAnteRun(seed, 'prep'), [held]), phase: 'shop', cash: 30, packSlots: [slot] };
      };
      const opened = buyPack(make(`pack-without-replacement:${family}`), `${`pack-without-replacement:${family}`}:pack`);
      expect(opened.phase).toBe('pack');
      expect(opened.packSlots[0].offers).toHaveLength(size.offerCount);
      expect(new Set(opened.packSlots[0].offers).size).toBe(opened.packSlots[0].offers.length);
      expect(opened.packSlots[0].offers).not.toContain(held);
    }
  });

  it('applies source-mapped Gold, Metal and Gold Head through their existing pack consumable families', () => {
    expect(eligiblePackConsumables('cards-of-chess')).toContain(goldHeadCard);
    expect(eligiblePackConsumables('chaturanga')).toEqual(expect.arrayContaining([kingShirham, turk]));
    expect(catalogStatusFor(goldHeadCard)).toMatchObject({ status: 'eligible', provenance: 'source-supported' });
    expect(catalogStatusFor(kingShirham)).toMatchObject({ status: 'eligible', provenance: 'source-supported' });
    expect(catalogStatusFor(turk)).toMatchObject({ status: 'eligible', provenance: 'source-supported' });

    const makeUse = (card: Consumable, targetId: string, eventId: string) => {
      const start = withHeld(createAnteRun(`modifier-consumable:${eventId}`, 'prep'), [card]);
      return useConsumable(start, start.heldConsumableIds[0], targetId, false, eventId);
    };
    const goldStart = createAnteRun('king-shirham-target', 'prep');
    const rook = goldStart.army.pieces['white:r:h1'];
    const goldResult = makeUse(kingShirham, rook.id, 'king-shirham:gold');
    expect(goldResult.army.pieces[rook.id].editionId).toBe('gold');
    const metalResult = makeUse(turk, rook.id, 'the-turk:metal');
    expect(metalResult.army.pieces[rook.id].editionId).toBe('metal');
    const goldHeadResult = makeUse(goldHeadCard, rook.id, 'cards-gold:head');
    expect(goldHeadResult.army.pieces[rook.id].headId).toBe('gold');
  });

  it('applies Purple and Blue Heads through eligible Cards of Chess pack targets only', () => {
    expect(eligiblePackConsumables('cards-of-chess')).toEqual(expect.arrayContaining([purpleHeadCard, blueHeadCard]));
    expect(catalogStatusFor(purpleHeadCard)).toMatchObject({ status: 'eligible', provenance: 'source-supported' });
    expect(catalogStatusFor(blueHeadCard)).toMatchObject({ status: 'eligible', provenance: 'source-supported' });
    expect(SHOP_OFFERS.filter((offer) => offer.kind === 'consumable').map((offer) => offer.consumable)).not.toEqual(expect.arrayContaining([purpleHeadCard, blueHeadCard]));
    const start = createAnteRun('heads-pack-only', 'prep');
    const rookId = 'white:r:h1';
    for (const [card, headId] of [[purpleHeadCard, 'purple'], [blueHeadCard, 'blue']] as const) {
      const held = withHeld(start, [card]);
      const used = useConsumable(held, held.heldConsumableIds[0], rookId, false, `head-use:${headId}`);
      expect(used.army.pieces[rookId].headId).toBe(headId);
      expect(used.consumables).toEqual([]);
    }
    const kingHeld = withHeld(start, [purpleHeadCard]);
    expect(useConsumable(kingHeld, kingHeld.heldConsumableIds[0], 'white:k:e1', false, 'head-use:king')).toBe(kingHeld);
    const occupied = withHeld({ ...start, army: { ...start.army, pieces: { ...start.army.pieces, [rookId]: { ...start.army.pieces[rookId], headId: 'red' } } } }, [blueHeadCard]);
    expect(useConsumable(occupied, occupied.heldConsumableIds[0], rookId, false, 'head-use:occupied')).toBe(occupied);
  });

  it('applies The Wheat and Chessboard Problem to an eligible owned piece through the normal consumable transaction', () => {
    const wheat: Consumable = 'Chaturanga: The Wheat and Chessboard Problem';
    const start = withHeld(createAnteRun('wheat-ancient-use', 'prep'), [wheat]);
    const target = start.army.pieces['white:r:h1'];
    const used = useConsumable(start, start.heldConsumableIds[0], target.id, false, 'wheat:apply');
    expect(used.army.pieces[target.id].editionId).toBe('ancient');
    expect(used.consumables).toEqual([]);
    expect(useConsumable(used, start.heldConsumableIds[0], target.id, false, 'wheat:apply')).toBe(used);
  });

  it('saves last-used/head RNG history and preserves prior storage keys as fallbacks', () => {
    const used = withHeld({ ...createAnteRun('save-last-used', 'prep'), lastUsedConsumable: 'Chaturanga: The Princess' }, []);
    const fresh = createSave(used, createGame(used.encounterStartFen));
    expect(SAVE_VERSION).toBe(41);
    expect(SAVE_KEY).toBe('checkmate.ante-run.v41');
    expect(SAVE_FALLBACK_KEYS.slice(0, 9)).toEqual(['checkmate.ante-run.v40', 'checkmate.ante-run.v39', 'checkmate.ante-run.v38', 'checkmate.ante-run.v37', 'checkmate.ante-run.v36', 'checkmate.ante-run.v35', 'checkmate.ante-run.v34', 'checkmate.ante-run.v33', 'checkmate.ante-run.v32']);
    const restored = readSave(serializeSave(fresh));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.lastUsedConsumable).toBe('Chaturanga: The Princess');
    const fallback = readStoredSave((key) => key === TWENTIETH_SAVE_KEY ? JSON.stringify({ ...fresh, schema: 20, run: { ...fresh.run, lastUsedConsumable: undefined } }) : null);
    expect(fallback.kind).toBe('valid');
    if (fallback.kind === 'valid') expect(fallback.value.run.lastUsedConsumable).toBeNull();
    const legacy = JSON.parse(serializeSave(fresh)) as { schema: number; run: Record<string, unknown> };
    legacy.schema = 20;
    delete legacy.run.lastUsedConsumable;
    const migrated = readSave(JSON.stringify(legacy));
    expect(migrated.kind).toBe('valid');
    if (migrated.kind === 'valid') expect(migrated.value.run.lastUsedConsumable).toBeNull();
    const oldSchema = JSON.parse(serializeSave(createSave({ ...used, randomCounters: {} }, createGame(used.encounterStartFen)))) as { schema: number; run: Record<string, unknown> };
    oldSchema.schema = 26;
    const migratedHeadStreams = readSave(JSON.stringify(oldSchema));
    expect(migratedHeadStreams).toMatchObject({ kind: 'valid', migrated: true, value: { schema: 41, run: { randomCounters: {}, glitchedCashEarned: 0, glitchedCashEventIds: [] } } });
  });

  it('documents exact source effects and labels the Chaturanga family price as its established revival trial', () => {
    for (const item of [cassette, copier, sissa, coffers, gold, time]) expect(CONSUMABLE_DEFINITIONS[item]).toBeDefined();
    expect(CONSUMABLE_DEFINITIONS[sissa].target).toContain('pack-only Ascension');
    expect(CONSUMABLE_DEFINITIONS[purpleHeadCard].effect).toContain('excluding pack-only Ascension');
    expect(PACK_FAMILY_DEFINITIONS.chaturanga.price).toBe(4);
    const guide = buildFieldGuideEntries();
    for (const item of [cassette, copier, sissa, coffers, gold, time]) {
      const entry = guide.find((row) => row.name === item);
      expect(entry?.risk).toContain('Available from');
    }
    expect(guide.find((row) => row.section === 'Packs' && row.name === PACK_FAMILY_DEFINITIONS.chaturanga.name)?.effect).toContain('established revival family price');
  });
});
