import { describe, expect, it } from 'vitest';
import { createAnteRun, recordPlayerMove, recordEngineOutcome, continueCashOut, beginEncounter, scorePlayerCheck, scorePlayerCheckForRun, eligiblePackConsumables, secretChessvolutionStudyForCategory, secretChessvolutionOffersForRun, purchaseShopOffer, useConsumable, buyPack, choosePackConsumables, PACK_SIZE_DEFINITIONS, type AnteRun } from '../src/roguelike/anteRun';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';
import { projectCheckGuideRows } from '../src/roguelike/fieldGuideProjection';
import { createGame } from '../src/game';
import { createSave, readSave, serializeSave, SAVE_VERSION } from '../src/roguelike/save';

const secretCases = [
  { category: 'Singly Disambiguated Check', study: 'Chessvolution: Grant Acedrex Study', fen: '8/8/8/8/4k3/8/8/KN1N4 w - - 0 1', from: 'b1', to: 'c3' },
  { category: 'Doubly Disambiguated Check', study: 'Chessvolution: Short Assize Study', fen: '7k/B7/6K1/8/3p4/8/8/B5B1 w - - 0 1', from: 'a1', to: 'd4' },
  { category: 'Doubly Disambiguated Bishop Capture Mate', study: 'Chessvolution: Tamerlane Study', fen: '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1', from: 'a1', to: 'd4' },
] as const;

describe('secret Chessvolution discoveries', () => {
  it('keeps secret category names and studies hidden from the normal guide and draw pools until discovered', () => {
    const run = createAnteRun('secret-hidden');
    const hiddenNames = secretCases.flatMap((item) => [item.category, item.study]);
    expect(projectCheckGuideRows(run.levels, run.categoryPlayCounts, run.categoryCountsComplete).map((row) => row.name)).not.toEqual(expect.arrayContaining(secretCases.map((item) => item.category)));
    expect(buildFieldGuideEntries().map((entry) => `${entry.name} ${entry.effect} ${entry.target}`)).not.toEqual(expect.arrayContaining(hiddenNames));
    expect(eligiblePackConsumables('chessvolution')).not.toEqual(expect.arrayContaining(secretCases.map((item) => item.study)));
    expect(secretChessvolutionOffersForRun(run).map((offer) => offer.kind === 'consumable' ? offer.consumable : null)).toEqual([]);
  });

  it.each(secretCases)('discovers $category only when its legal check is actually scored and persists the exact study', ({ category, study, fen, from, to }) => {
    const run = createAnteRun(`secret-${category}`);
    const score = scorePlayerCheckForRun(run, fen, { from: from as never, to: to as never });
    expect(score?.category).toBe(category);
    const after = recordPlayerMove(run, score, 'live', `discovery:${category}`);
    expect(after.discoveredSecretCheckCategories).toEqual([category]);
    expect(secretChessvolutionStudyForCategory(category)).toBe(study);
    expect(eligiblePackConsumables('chessvolution', after.discoveredSecretCheckCategories)).toContain(study);
    expect(secretChessvolutionOffersForRun(after).map((offer) => offer.kind === 'consumable' ? offer.consumable : null)).toContain(study);
    expect(projectCheckGuideRows(after.levels, after.categoryPlayCounts, after.categoryCountsComplete, after.discoveredSecretCheckCategories).map((row) => row.name)).toContain(category);
    expect(buildFieldGuideEntries(after.discoveredSecretCheckCategories).find((entry) => entry.name === study)).toMatchObject({ status: 'live', effect: expect.stringContaining('Raises'), risk: expect.stringContaining('Evolution Pack') });
    expect(recordPlayerMove({ ...after, turn: 'player' }, score, 'live', `discovery:${category}`).discoveredSecretCheckCategories).toEqual(after.discoveredSecretCheckCategories);
  });

  it('does not discover a suppressed or unscored check and does not change already revealed offers', () => {
    const run = { ...createAnteRun('secret-suppressed'), discoveredSecretCheckCategories: [] };
    const beforeOffers = run.offers;
    const suppressed = recordPlayerMove(run, null, 'live', 'secret:suppressed', null, 0, true);
    expect(suppressed.discoveredSecretCheckCategories).toEqual([]);
    expect(suppressed.offers).toBe(beforeOffers);
    const revealed = { ...suppressed, offers: secretChessvolutionOffersForRun({ ...suppressed, discoveredSecretCheckCategories: ['Singly Disambiguated Check'] }) };
    const later = recordPlayerMove({ ...revealed, turn: 'player' }, null, 'live', 'secret:later-quiet', null, 0, false);
    expect(later.offers).toBe(revealed.offers);
  });

  it('lets an unlocked study appear in a seeded Evolution Pack, be chosen, and upgrade its exact category', () => {
    const category = 'Singly Disambiguated Check';
    const study = 'Chessvolution: Grant Acedrex Study';
    const size = PACK_SIZE_DEFINITIONS.find((item) => item.id === 'mega')!;
    let acquired: AnteRun | null = null;
    for (let seed = 0; seed < 200 && !acquired; seed++) {
      const base = createAnteRun(`secret-pack:${seed}`, 'prep');
      const slotId = `secret-pack:${seed}`;
      const run: AnteRun = { ...base, phase: 'shop', cash: 100, discoveredSecretCheckCategories: [category], packSlots: [{ id: slotId, family: 'chessvolution', sizeId: size.id, price: size.price, status: 'sealed', offers: [], choice: null, choices: [] }] };
      const opened = buyPack(run, slotId);
      const slot = opened.packSlots.find((item) => item.id === slotId)!;
      if (!slot.offers.includes(study)) continue;
      expect(slot.offers).toHaveLength(size.offerCount);
      expect(new Set(slot.offers).size).toBe(slot.offers.length);
      const selected = choosePackConsumables(opened, slotId, [study, slot.offers.find((item) => item !== study)!]);
      expect(selected.consumables).toContain(study);
      acquired = selected;
    }
    expect(acquired).not.toBeNull();
    if (!acquired) return;
    const upgraded = useConsumable(acquired, acquired.consumables.indexOf(study), undefined, false, 'secret-pack:use');
    expect(upgraded.levels[category]).toBe(2);
    expect(upgraded.consumables).not.toContain(study);
  });

  it('allows a discovered study through an actual shop purchase and applies its category upgrade', () => {
    const category = 'Doubly Disambiguated Check';
    const study = 'Chessvolution: Short Assize Study';
    const base = createAnteRun('secret-shop', 'prep');
    const offer = secretChessvolutionOffersForRun({ ...base, discoveredSecretCheckCategories: [category] })[0];
    const shop: AnteRun = { ...base, phase: 'shop', cash: 10, discoveredSecretCheckCategories: [category], offers: [offer] };
    const purchased = purchaseShopOffer(shop, offer.id);
    expect(purchased.consumables).toContain(study);
    const upgraded = useConsumable(purchased, purchased.consumables.indexOf(study), undefined, false, 'secret-shop:use');
    expect(upgraded.levels[category]).toBe(2);
    expect(upgraded.consumables).not.toContain(study);
  });

  it('samples a discovered study only in later generated shop batches', () => {
    const category = 'Singly Disambiguated Check';
    const study = 'Chessvolution: Grant Acedrex Study';
    const makeShop = (seed: string, discovered: readonly string[]) => {
      const run = { ...createAnteRun(seed), discoveredSecretCheckCategories: discovered as AnteRun['discoveredSecretCheckCategories'] };
      const score = scorePlayerCheckForRun(run, '8/8/8/8/4k3/8/8/KN1N4 w - - 0 1', { from: 'b1', to: 'c3' })!;
      const scored = recordPlayerMove({ ...run, goal: score.total }, score, 'live', `${seed}:check`);
      const cleared = recordEngineOutcome({ ...scored, turn: 'engine', score: scored.goal }, 'live', `${seed}:reply`);
      return continueCashOut(cleared);
    };
    for (let seed = 0; seed < 20; seed++) expect(makeShop(`secret-shop-hidden:${seed}`, []).offers.some((offer) => offer.kind === 'consumable' && offer.consumable === study)).toBe(false);
    let revealed = false;
    for (let seed = 0; seed < 300 && !revealed; seed++) revealed = makeShop(`secret-shop-open:${seed}`, [category]).offers.some((offer) => offer.kind === 'consumable' && offer.consumable === study);
    expect(revealed).toBe(true);
  });

  it('migrates older saves with no inferred discoveries and round-trips new discoveries', () => {
    const run = createAnteRun('secret-save');
    const game = createGame(run.encounterStartFen);
    const prior = { ...createSave(run, game), schema: 36, run: { ...run, discoveredSecretCheckCategories: undefined } };
    const migrated = readSave(JSON.stringify(prior));
    expect(migrated).toMatchObject({ kind: 'valid', migrated: true, value: { schema: SAVE_VERSION, run: { discoveredSecretCheckCategories: [] } } });
    const evidencePrior = { ...prior, run: { ...run, discoveredSecretCheckCategories: undefined, categoryPlayCounts: { 'Singly Disambiguated Check': 1 } } };
    expect(readSave(JSON.stringify(evidencePrior))).toMatchObject({ kind: 'valid', value: { run: { discoveredSecretCheckCategories: ['Singly Disambiguated Check'] } } });
    const discovered = { ...run, discoveredSecretCheckCategories: ['Singly Disambiguated Check'] as AnteRun['discoveredSecretCheckCategories'], offers: secretChessvolutionOffersForRun({ discoveredSecretCheckCategories: ['Singly Disambiguated Check'] }) };
    const restored = readSave(serializeSave(createSave(discovered, game)));
    expect(restored).toMatchObject({ kind: 'valid', value: { run: { discoveredSecretCheckCategories: ['Singly Disambiguated Check'], offers: discovered.offers } } });
  });

  it('gives surviving Blue Heads the study matching the last actual scored check, including a newly discovered secret', () => {
    const base = beginEncounter(createAnteRun('blue-secret', 'prep'));
    const pieceId = Object.values(base.boardIds).find((id) => base.army.pieces[id]?.type === 'r' && base.army.pieces[id]?.status === 'deployed')!;
    const boardIds = Object.fromEntries(Object.entries(base.boardIds).map(([square, id]) => [square, id]));
    const square = Object.entries(boardIds).find(([, id]) => id === pieceId)![0];
    const army = { ...base.army, pieces: { ...base.army.pieces, [pieceId]: { ...base.army.pieces[pieceId], headId: 'blue' as const } } };
    const withBlue = { ...base, army, boardIds: { ...boardIds, [square]: pieceId } };
    const fen = '7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1';
    const score = scorePlayerCheck(fen, { from: 'a1', to: 'd4' }, {})!;
    expect(score.category).toBe('Doubly Disambiguated Bishop Capture Mate');
    const scored = recordPlayerMove({ ...withBlue, goal: 100000 }, score, 'live', 'blue-secret:scored');
    const quotaReady = { ...scored, turn: 'engine' as const, score: scored.goal };
    const won = recordEngineOutcome(quotaReady, 'live', 'blue-secret:win');
    expect(won.phase).toBe('cashout');
    expect(won.consumables).toContain('Chessvolution: Tamerlane Study');
    expect(won.message).toContain('Chessvolution: Tamerlane Study');
  });
});
