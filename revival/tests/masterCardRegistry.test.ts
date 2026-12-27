import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { createAnteRun, offerRarity, purchaseShopOffer, SHOP_OFFERS } from '../src/roguelike/anteRun';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';

describe('typed Master Card registry integration', () => {
  it('drives eligible shop offers and saves purchased Common and Rare identities across reload', () => {
    const commonOffer = SHOP_OFFERS.find((offer) => offer.id === 'true-pawn')!;
    const rareOffer = SHOP_OFFERS.find((offer) => offer.id === 'praggnanandhaa-r')!;
    expect(commonOffer).toMatchObject({ kind: 'master-card', price: MASTER_CARD_REGISTRY['true-pawn'].price, description: MASTER_CARD_REGISTRY['true-pawn'].description });
    expect(rareOffer).toMatchObject({ kind: 'master-card', price: MASTER_CARD_REGISTRY['praggnanandhaa-r'].price, description: MASTER_CARD_REGISTRY['praggnanandhaa-r'].description });
    const shop = { ...createAnteRun('mc-registry-shop', 'prep'), phase: 'shop' as const, cash: 20, offers: [commonOffer, rareOffer] };
    const commonPurchased = purchaseShopOffer(shop, commonOffer.id);
    const rarePurchased = purchaseShopOffer(commonPurchased, rareOffer.id);
    expect(rarePurchased).toMatchObject({ cash: 6, masterCards: [
      { cardId: 'true-pawn', id: expect.stringContaining('true-pawn') },
      { cardId: 'praggnanandhaa-r', id: expect.stringContaining('praggnanandhaa-r') },
    ] });
    const saveRun = { ...rarePurchased, phase: 'prep' as const, offers: [] };
    const saved = createSave(saveRun, createGame(saveRun.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(rarePurchased.masterCards);
  });

  it('integrates the owner-reviewed Rare board trial cards through shop, save, and Field Guide', () => {
    const ids = ['mikhail-botvinnik', 'vladimir-kramnik', 'bobby-fischer'] as const;
    const offers = ids.map((id) => SHOP_OFFERS.find((offer) => offer.id === id)!);
    expect(offers.map((offer) => [offer.kind, offer.price, offer.description])).toEqual(ids.map((id) => ['master-card', 10, MASTER_CARD_REGISTRY[id].description]));
    const shop = { ...createAnteRun('rare-trial-shop', 'prep'), phase: 'shop' as const, cash: 35, offers };
    const purchased = offers.reduce((run, offer) => purchaseShopOffer(run, offer.id), shop);
    expect(purchased).toMatchObject({ cash: 5, masterCards: ids.map((cardId) => ({ cardId })) });
    const saved = createSave({ ...purchased, phase: 'prep' as const, offers: [] }, createGame(purchased.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind).toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.masterCards.map((card) => card.cardId)).toEqual(ids);
    const guide = buildFieldGuideEntries();
    expect(guide.find((entry) => entry.id === 'master-mikhail-botvinnik')).toMatchObject({ name: 'Mikhail Botvinnik', status: 'live', timing: expect.stringContaining('capped at four'), risk: expect.stringContaining('Buy $10; sell exact instance for $5.') });
    expect(guide.find((entry) => entry.id === 'master-vladimir-kramnik')?.timing).toContain('neither side has a live Queen');
    expect(guide.find((entry) => entry.id === 'master-bobby-fischer')?.timing).toContain('both square colors');
  });

  it('registers the source-plus-reviewed Rare follow-up with exact pricing and stable save identities', () => {
    const ids = ['tigran-petrosian', 'boris-spassky', 'emanuel-lasker', 'fabiano-caruana', 'alireza-firouzja'] as const;
    const guide = buildFieldGuideEntries();
    for (const cardId of ids) {
      const definition = MASTER_CARD_REGISTRY[cardId];
      expect(definition).toMatchObject({ rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, packEligible: true, copyEligible: true, status: 'eligible' });
      const offer = SHOP_OFFERS.find((candidate) => candidate.id === cardId)!;
      const shop = { ...createAnteRun(`rare-followup:${cardId}`, 'prep'), phase: 'shop' as const, cash: 10, offers: [offer] };
      const purchased = purchaseShopOffer(shop, offer.id);
      expect(purchased).toMatchObject({ cash: 0, masterCards: [{ cardId, id: expect.stringContaining(cardId) }] });
      const save = createSave({ ...purchased, phase: 'prep' as const, offers: [] }, createGame(purchased.encounterStartFen));
      const restored = readSave(serializeSave(save));
      expect(restored.kind).toBe('valid');
      if (restored.kind === 'valid') expect(restored.value.run.masterCards).toEqual(purchased.masterCards);
      expect(guide.find((entry) => entry.id === `master-${cardId}`)).toMatchObject({ name: definition.name, status: 'live', risk: expect.stringContaining('Buy $10; sell exact instance for $5.') });
    }
    expect(guide.find((entry) => entry.id === 'master-tigran-petrosian')?.timing).toContain('White Rook or Queen activation');
    expect(guide.find((entry) => entry.id === 'master-boris-spassky')?.timing).toContain('White Rook or Queen activation');
    expect(guide.find((entry) => entry.id === 'master-emanuel-lasker')?.timing).toContain('transaction-keyed seeded integer 0–24');
    expect(guide.find((entry) => entry.id === 'master-fabiano-caruana')?.timing).toContain('selected primary level');
    expect(guide.find((entry) => entry.id === 'master-alireza-firouzja')?.timing).toContain('actual checker');
  });

  it('records Ian Nepomniachtchi as owner-approved Rare while preserving the source Common classification and effect', () => {
    const definition = MASTER_CARD_REGISTRY['ian-nepomniatchi'];
    expect(definition).toMatchObject({ name: 'Ian Nepomniachtchi', previousNames: ['Ian Nepomniatchi'], rarity: 'rare', rarityConfidence: 'owner', price: 10, sellPrice: 5, packEligible: true, copyEligible: false, provenance: 'owner-approved' });
    expect(definition.source).toContain('MasterCard.cs:31–50,82–85,240–246');
    expect(definition.ownerDecision).toContain('historical source declares this card Common');
    const offer = SHOP_OFFERS.find((candidate) => candidate.id === 'ian-nepomniatchi')!;
    const purchased = purchaseShopOffer({ ...createAnteRun('ian-registry', 'prep'), phase: 'shop', cash: 10, offers: [offer] }, offer.id);
    expect(purchased.masterCards).toMatchObject([{ cardId: 'ian-nepomniatchi', id: expect.stringContaining('ian-nepomniatchi') }]);
    expect(buildFieldGuideEntries().find((entry) => entry.id === 'master-ian-nepomniatchi')).toMatchObject({ name: 'Ian Nepomniachtchi', status: 'live', timing: expect.stringContaining('Rook/Queen/King resets') });
  });

  it('integrates owner-reviewed Common and Uncommon trial cards through registry, shop, save and guide', () => {
    const cards = [
      ['tempo', 'Tempo', 'Adds 3 multiplier once per scored check.'],
      ['sharp-eye', 'Sharp Eye', 'Adds 30 chips once per scored check.'],
      ['direct-pressure', 'Direct Pressure', 'Adds 3 multiplier when Direct Check is the primary category.'],
      ['hidden-blade', 'Hidden Blade', 'Adds 4 multiplier when Discovered Check is the primary category.'],
      ['twin-strike', 'Twin Strike', 'Adds 5 multiplier when Double Check is the primary category.'],
      ['captured-spoils', 'Captured Spoils', 'Adds 20 chips on a checking capture. Capture bonus and capture cash are unchanged.'],
      ['quiet-check', 'Quiet Check', 'Adds 20 chips and 2 multiplier on a noncapture check.'],
      ['pawns-ambition', 'Pawn’s Ambition', 'Adds 30 chips and 6 multiplier when Promotion Check is the primary category.'],
      ['drawbridge', 'Drawbridge', 'Adds 30 chips and 6 multiplier when Castling Check is the primary category.'],
      ['checkmate-flourish', 'Checkmate Flourish', 'Adds 35 chips on an actual legal checkmate, before the final mate double.'],
      ['light-square-maestro', 'Light-Square Maestro', 'Each participating checker on a light square adds 20 chips and 2 multiplier per activation.'],
      ['dark-square-maestro', 'Dark-Square Maestro', 'Each participating checker on a dark square adds 20 chips and 2 multiplier per activation.'],
      ['even-tempo', 'Even Tempo', 'Adds 3 multiplier once per scored check on an even White move number.'],
      ['odd-tempo', 'Odd Tempo', 'Adds 35 chips once per scored check on an odd White move number.'],
      ['first-strike', 'First Strike', 'Adds 15 chips and 3 multiplier on the first checking move of the encounter.'],
      ['closing-blow', 'Closing Blow', 'Adds 5 multiplier on White’s third or fourth checking move.'],
      ['opening-salvo', 'Opening Salvo', 'Adds 15 chips and 3 multiplier on White moves 1 through 10.'],
      ['patience', 'Patience', 'Adds 20 chips and 4 multiplier on White move 20 onward.'],
      ['center-control', 'Center Control', 'Adds 15 chips and 3 multiplier when the moved piece lands in the extended center c3–f6.'],
      ['edge-raider', 'Edge Raider', 'Adds 15 chips and 3 multiplier when an actual checking piece is on the outer rim.'],
      ['enemy-territory', 'Enemy Territory', 'Adds 20 chips when an actual checking piece is on Black’s half, ranks 5–8.'],
      ['long-shot', 'Long Shot', 'Adds 25 chips and 3 multiplier when an actual checking slider is at least 4 squares from Black’s King by Chebyshev distance.'],
      ['point-blank-check', 'Point-Blank Check', 'Adds 20 chips and 4 multiplier when an actual checking piece is adjacent to Black’s King.'],
      ['knight-on-the-rim', 'Knight on the Rim', 'Each participating Knight activation on the outer rim adds 30 chips and 5 multiplier.'],
      ['interest-keeper', 'Interest Keeper', 'Adds 3 multiplier once per scored check when pre-move cash is at least $15.'],
      ['aura-polish', 'Aura Polish', 'Each participating checker activation with a Natural or Laminated aura adds 15 chips and 2 multiplier.'],
      ['fragile-flair', 'Fragile Flair', 'Each Glass checker activation adds 4 multiplier after its Edition and Aura effects.'],
      ['plastic-fantastic', 'Plastic Fantastic', 'Each Plastic checker activation adds 20 chips after its Edition and Aura effects.'],
      ['packed-satchel', 'Packed Satchel', 'Adds 2 multiplier once per scored check when the pre-move inventory holds at least one consumable.'],
      ['fianchetto-watch', 'Fianchetto Watch', 'Adds 2 multiplier when White has a Bishop on b2 with a b3 pawn shelter, or a Bishop on g2 with a g3 pawn shelter.'],
      ['connected-rooks', 'Connected Rooks', 'Adds 25 chips when any two live White Rooks see each other along an unobstructed shared rank or file.'],
      ['passed-pawn-pride', 'Passed Pawn Pride', 'Each genuine passed White Pawn adds 30 chips, capped at three Pawns.'],
      ['minor-piece-harmony', 'Minor Piece Harmony', 'Adds 2 multiplier when White has at least three live Knights and Bishops.'],
      ['heavy-artillery', 'Heavy Artillery', 'Adds 2 multiplier when White has at least three live Rooks and Queens; Kings do not count.'],
      ['full-ranks', 'Full Ranks', 'Adds 2 multiplier with at least 14 live White pieces on the board, including the King.'],
      ['pawn-shield', 'Pawn Shield', 'Each live White Pawn adds 4 chips, capped at eight Pawns.'],
      ['royal-escort', 'Royal Escort', 'Adds 2 multiplier when the White King has at least two adjacent friendly pieces.'],
      ['scholars-lesson', 'Scholar’s Lesson', 'A White Queen checking from f7 adds 35 chips and 6 multiplier; otherwise a White Queen checking from another seventh-rank square adds 2 multiplier.'],
      ['rush-to-judgment', 'Rush to Judgment', 'Adds 25 chips and 4 multiplier on White moves 1 through 5.'],
      ['pawn-gambit', 'Pawn Gambit', 'Adds 20 chips and 3 multiplier when White has fewer live on-board Pawns than Black after the move.'],
      ['material-edge', 'Material Edge', 'Adds 15 chips and 3 multiplier when White’s live on-board standard material exceeds Black’s by at least 2 points (P1, N3, B3, R5, Q9). Kings do not count.'],
      ['pawn-broker', 'Purse', 'Adds $2 on a real encounter win as a separate cash-out line. Draws, skips, and losses pay $0.'],
      ['tempo-gainer', 'Tempo Gainer', 'Adds 3 multiplier once per scored check when an actual White checking move occurred within the preceding four White moves (gap 1–4).'],
      ['patient-setup', 'Patient Setup', 'Adds 15 chips and 3 multiplier once per scored check after six consecutive nonchecking White moves since the preceding check, or six quiet White moves from encounter start.'],
      ['evolutionary-scholar', 'Evolutionary Scholar', 'Starts at ×1 and grows by +0.12× after each successful use of a Chessvolution card while owned, capped at ×2.8.'],
      ['opening-book', 'Opening Book', 'Starts with +0 multiplier. After its first successfully scored check on White move 1–8 in each encounter, it gains +1 multiplier for later checks, capped at +16.'],
      ['checkmate-collector', 'Checkmate Collector', 'Starts at ×1 and grows by +0.25× after a genuine checkmate that clears the score quota, capped at ×2.75.'],
      ['shopkeepers-favor', 'Shopkeeper’s Favor', 'Starts with +0 multiplier and gains +1 for each completed $5 cumulatively spent on paid rerolls while owned, capped at +20.'],
      ['shattered-crown', 'Shattered Crown', 'Starts at ×1 and grows by +0.15× for each distinct White piece permanently destroyed while owned, capped at ×2.8; growth applies to later checks.'],
      ['bounty-hunter-tally', 'Bounty Hunter’s Tally', 'Starts at +0 chips and gains +5 chips for each distinct Black non-Pawn captured by White while owned, capped at +125; growth applies to later checks.'],
      ['dividend', 'Dividend', 'Adds $2 to a genuine match-win payout when pre-reward cash is at least $25. Draws, skips, and copied payouts do not qualify.'],
      ['dagger-of-greater-good', 'The Dagger of the Greater Good', 'At Boss encounter start, sacrifices the immediate right held Master Card without sale proceeds and permanently adds half its sell value to each participating checker activation.'],
      ['castle-keep', 'Castle Keep', 'Multiplies the checking castle move by 2 once. Later scored checks in the same encounter add 5 multiplier after a legal White castle, including a nonchecking castle; resets each encounter.'],
      ['promotion-march', 'Promotion March', 'Multiplies an actual scored promotion check by 1.75 once. Each participating activation of a piece promoted earlier in this run adds 5 multiplier; the promotion move does not receive this later bonus.'],
      ['double-stamp', 'Double Stamp', 'Repeats the supported Natural (+25 chips) or Laminated (+10 multiplier) Aura bonus once per scored check on the first eligible activation after its normal Aura bonus.'],
      ['shatter-insurance', 'Shatter Insurance', 'Pays $3 once per encounter when an owned White Glass piece actually shatters from a scoring activation; copies do not pay.'],
      ['check-tax', 'Check Tax', 'Adds $1 immediately to a separate earned ledger for each committed scored check.'],
      ['capture-rebate', 'Capture Rebate', 'Adds $1 for each actual White capture of a Black Pawn, up to five per encounter.'],
      ['bargain-hunter', 'Bargain Hunter', 'Reduces the first successful paid reroll in each shop by $1; rerolls cannot become free or negative.'],
      ['overtime', 'Overtime', 'Multiplies the scored check by 2 when exactly one check remains before the committed move, regardless of category.'],
      ['battery-alignment', 'Battery Alignment', 'Multiplies the scored check by 1.5 when the primary category is Discovered Check or Double Check.'],
      ['crossfire', 'Crossfire', 'Multiplies the scored check by 1.75 only when Cross Check is the primary category.'],
      ['en-passant-specialist', 'En Passant Specialist', 'Multiplies the scored check by 2 only when En Passant Check is the primary category.'],
      ['twin-notation', 'Twin Notation', 'Multiplies the scored check by 1.5 when the primary category is Singly or Doubly Disambiguated Check; excludes the secret Doubly Disambiguated Bishop Capture Mate category.'],
      ['golden-ledger', 'Golden Ledger', 'Adds 2 chips per whole pre-move dollar held, counting at most $25; adds no multiplier.'],
      ['empty-throne', 'Empty Throne', 'Multiplies the scored check by 2.4 when exactly one held Master Card slot is occupied, including this card; disabled cards still occupy slots.'],
      ['consumable-hoarder', 'Consumable Hoarder', 'Multiplies the scored check by 1 + 0.4 for each pre-move held consumable (0: ×1, 1: ×1.4, 2: ×1.8).'],
      ['high-roller', 'High Roller', 'Multiplies the scored check by 1.5 when pre-move cash is $4 or less.'],
      ['boss-slayer', 'Boss Slayer', 'Multiplies a scored check by 1.5 during an actual Boss encounter; does not disable the Boss.'],
      ['open-file-highway', 'Open File Highway', 'Multiplies the scored check by 1.5 when an actual checking Rook or Queen attacks the Black King along a file with no Pawn of either color anywhere on that file.'],
      ['long-diagonal', 'Long Diagonal', 'Adds 20 chips and multiplies the scored check by 1.5 when an actual checking Bishop or Queen attacks along a1–h8 or h1–a8.'],
      ['kings-march', "King's March", 'Multiplies a scored check by 1.5 when White legally moves its King to rank 4 or higher and that move produces the check.'],
      ['pawn-storm', 'Pawn Storm', 'Adds 15 chips and 2 multiplier for each live White Pawn on ranks 6–7, capped at four Pawns, once per scored check.'],
      ['lacquer-master', 'Lacquer Master', 'Adds 2 multiplier per live White Laminated piece, capped at six pieces.'],
      ['verdant-grove', 'Verdant Grove', 'Adds 10 chips per live White Natural piece, capped at eight pieces.'],
      ['mod-collector', 'Mod Collector', 'Multiplies the scored check by 1.75 when at least five distinct live White piece IDs have any supported Edition, Aura, or Head.'],
      ['glass-resonance', 'Crystal Resonance', 'Adds 25 chips for each actual Glass checker activation after Edition and Aura effects; it does not add or alter shatter rolls.'],
      ['crimson-echo', 'Crimson Echo', 'On an actual Red Head retrigger only, adds 15 chips and 3 multiplier.'],
      ['polymer-press', 'Polymer Press', 'Adds 5 multiplier for each Plastic checker activation after Edition and Aura effects.'],
      ['pure-ivory', 'Pure Ivory', 'Adds 20 chips and 3 multiplier per participating activation with no Edition, Aura, or Head; legacy Tempered counts as modified.'],
      ['layered-craft', 'Layered Craft', 'Multiplies each participating activation by 1.25 when it has at least two distinct supported modifier zones: Edition, Aura, and Head.'],
      ['two-pigs-on-the-seventh', 'Two Pigs on the Seventh', 'Once per scored check, two or more distinct live White Rooks on rank 7 multiply the multiplier by 2; exactly one adds 4 multiplier.'],
      ['position-matters', 'Position Matters', 'Multiplies by 1.5 when this activation occupies the rightmost occupied held slot; otherwise adds 4 multiplier. A copier uses its own held slot.'],
      ['patron-of-the-arts', 'Patron of the Arts', 'Adds 2 multiplier per occupied held Master Card slot, including this card; no rarity bonus.'],
      ['apocalypse-prophet', 'Apocalypse Prophet', 'Multiplies by 1.5 once per scored check when at least three live White Knights, Bishops, Rooks, or Queens share a type.'],
      ['minimalist-army', 'Minimalist Army', 'Multiplies by 1.5 when the committed encounter-start board had at most eight White pieces, including the King.'],
      ['center-anchor', 'Center Anchor', 'Adds 20 chips and multiplies by 1.5 once when an actual checking piece occupies d4, e4, d5, or e5 and a live White Pawn geometrically defends that square.'],
      ['color-complex', 'Color Complex', 'Adds 5 multiplier when both sides have Bishops, all live White Bishops share one square color, and all live Black Bishops occupy the opposite color.'],
      ['smothered-crown', 'Smothered Crown', 'Adds 10 chips for each in-board adjacent square occupied by a Black piece, capped at six pieces, once per scored check.'],
      ['forked-tongue', 'Forked Tongue', 'Multiplies by 1.5 once when one actual White checker legally attacks the Black King and a Black Queen or Rook.'],
      ['skewer-line', 'Skewer Line', 'Multiplies by 1.75 once when an actual White checking Bishop, Rook, or Queen has an unobstructed ray through the Black King to a Black Queen or Rook as the first piece beyond it.'],
      ['pin-and-win', 'Pin & Win', 'Adds 15 chips and 5 multiplier per distinct absolutely pinned live Black piece, capped at two pieces, once per scored check.'],
      ['back-rank-guillotine', 'Back-Rank Guillotine', 'Multiplies by 1.5 once on an actual horizontal Rook or Queen check to a Black King on rank 8 when every in-board adjacent rank-7 escape square is occupied by a Black Pawn.'],
    ] as const;
    const guide = buildFieldGuideEntries();
    const uncommon = new Set(['overtime', 'battery-alignment', 'crossfire', 'en-passant-specialist', 'twin-notation', 'golden-ledger', 'empty-throne', 'consumable-hoarder', 'high-roller', 'boss-slayer', 'open-file-highway', 'long-diagonal', 'kings-march', 'pawn-storm', 'lacquer-master', 'verdant-grove', 'mod-collector', 'glass-resonance', 'crimson-echo', 'polymer-press', 'pure-ivory', 'layered-craft', 'two-pigs-on-the-seventh', 'position-matters', 'patron-of-the-arts', 'apocalypse-prophet', 'minimalist-army', 'center-anchor', 'color-complex', 'smothered-crown', 'forked-tongue', 'skewer-line', 'pin-and-win', 'back-rank-guillotine', 'evolutionary-scholar', 'opening-book', 'checkmate-collector', 'shopkeepers-favor', 'dagger-of-greater-good', 'shattered-crown', 'bounty-hunter-tally', 'dividend', 'castle-keep', 'promotion-march', 'double-stamp', 'shatter-insurance']);
    for (const [id, name, description] of cards) {
      const definition = MASTER_CARD_REGISTRY[id];
      const price = uncommon.has(id) ? 6 : 4;
      expect(definition).toMatchObject({ name, description, rarity: uncommon.has(id) ? 'uncommon' : 'common', price, sellPrice: price / 2, status: 'eligible', provenance: id === 'dagger-of-greater-good' ? 'source-supported' : 'owner-approved', eligibilityConfidence: id === 'dagger-of-greater-good' ? 'source' : 'owner', packEligible: true, copyEligible: !['pawn-broker', 'check-tax', 'capture-rebate', 'bargain-hunter', 'dividend', 'dagger-of-greater-good', 'shatter-insurance'].includes(id) });
      const offer = SHOP_OFFERS.find((item) => item.kind === 'master-card' && item.cardId === id)!;
      expect(offer).toMatchObject({ name: `Master Card · ${name}`, price, description });
      expect(offerRarity(offer)).toBe(uncommon.has(id) ? 'uncommon' : 'common');
      const purchased = purchaseShopOffer({ ...createAnteRun(`whole-check:${id}`, 'prep'), phase: 'shop', cash: price, offers: [offer] }, offer.id);
      expect(purchased).toMatchObject({ cash: 0, masterCards: [{ cardId: id }] });
      const restored = readSave(serializeSave(createSave({ ...purchased, phase: 'prep', offers: [] }, createGame(purchased.encounterStartFen))));
      expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
      if (restored.kind === 'valid') expect(restored.value.run.masterCards[0].cardId).toBe(id);
      const entry = guide.find((item) => item.id === `master-${id}`);
      expect(entry).toMatchObject({ name, effect: description, risk: expect.stringContaining(`Rarity: ${uncommon.has(id) ? 'uncommon' : 'common'}. Buy $${price}; sell exact instance for $${price / 2}.`), status: 'live' });
      const timing = id === 'pawn-broker' ? 'real encounter win' : id === 'check-tax' ? 'committed scored check' : id === 'capture-rebate' ? 'actual White capture' : id === 'bargain-hunter' ? 'successful paid regular-offer reroll' : id === 'tempo-gainer' ? '1–4 moves' : id === 'patient-setup' ? 'six quiet White moves' : id === 'overtime' ? 'checksLeft is exactly 1' : id === 'battery-alignment' ? 'primary Discovered Check' : id === 'crossfire' ? 'primary Cross Check' : id === 'en-passant-specialist' ? 'primary En Passant Check' : id === 'twin-notation' ? 'primary Singly' : id === 'golden-ledger' ? 'whole pre-move dollars' : id === 'empty-throne' ? 'exactly one held Master Card slot' : id === 'consumable-hoarder' ? 'actual pre-move held consumables' : id === 'high-roller' ? 'pre-move cash' : id === 'boss-slayer' ? 'actual Boss encounter' : id === 'open-file-highway' ? 'actual checking Rook or Queen' : id === 'long-diagonal' ? 'actual checking Bishop or Queen' : id === 'kings-march' ? 'White King move' : id === 'pawn-storm' ? 'pre-shatter board snapshot' : id === 'lacquer-master' ? 'distinct Laminated pieces' : id === 'verdant-grove' ? 'distinct Natural pieces' : id === 'mod-collector' ? 'distinct live White piece IDs' : id === 'glass-resonance' ? 'trigger: glass' : id === 'crimson-echo' ? 'trigger: red-head-retrigger' : id === 'polymer-press' ? 'trigger: plastic' : id === 'pure-ivory' ? 'trigger: unmodified' : id === 'layered-craft' ? 'trigger: two-modifier-zones' : id === 'evolutionary-scholar' ? 'successful Chessvolution card use' : id === 'opening-book' ? 'first successfully scored check on White move 1–8' : id === 'checkmate-collector' ? 'genuine checkmate clears the score quota' : id === 'shopkeepers-favor' ? 'completed paid rerolls' : id === 'shattered-crown' ? 'permanently destroyed' : id === 'bounty-hunter-tally' ? 'Black non-Pawn capture' : id === 'dividend' ? 'pre-reward cash is at least $25' : id === 'dagger-of-greater-good' ? 'actual Boss encounter start' : id === 'castle-keep' ? 'legal White castle' : id === 'promotion-march' ? 'promotion check' : id === 'double-stamp' ? 'supported Natural or Laminated' : id === 'shatter-insurance' ? 'scoring shatter' : id.includes('square-maestro') || id === 'knight-on-the-rim' || ['aura-polish', 'fragile-flair', 'plastic-fantastic'].includes(id) ? 'participating' : id === 'checkmate-flourish' ? 'actual legal checkmate' : 'once per scored check';
      expect(entry?.timing).toContain(timing);
    }
  });
});
