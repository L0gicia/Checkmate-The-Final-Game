import { describe, expect, it } from 'vitest';
import {
  createAnteRun,
  CATALOG_PROVENANCE,
  catalogStatusFor,
  PACK_FAMILY_DEFINITIONS,
  seededPackFamily,
  offerRarity,
  purchaseShopOffer,
  shopOfferBlockReason,
  scorePlayerCheck,
  SHOP_OFFERS,
  useConsumable,
} from '../src/roguelike/anteRun';
import { MASTER_CARD_REGISTRY } from '../src/roguelike/scoreEngine';
import { createInitialArmy, repositionDeployedPiece } from '../src/roguelike/army';

describe('source and owner fidelity regressions', () => {
  it('records the owner-approved Legendary roster while keeping Ascension exclusive', () => {
    const magnus = MASTER_CARD_REGISTRY['magnus-carlsen'];
    expect(magnus).toMatchObject({ rarity: 'legendary', rarityValue: 3, price: 20, sellPrice: 10, status: 'eligible', copyEligible: false, packEligible: false, effect: { kind: 'boss-suppression' } });
    expect(MASTER_CARD_REGISTRY['garry-kasparov']).toMatchObject({ status: 'eligible', effect: { kind: 'legendary-kasparov' } });
    expect(MASTER_CARD_REGISTRY['hikaru-nakamura']).toMatchObject({ status: 'eligible', effect: { kind: 'legendary-nakamura' } });
    expect(MASTER_CARD_REGISTRY['javokhir-sindarov']).toMatchObject({ status: 'eligible', effect: { kind: 'legendary-sindarov' } });
    expect(MASTER_CARD_REGISTRY['viswanathan-anand']).toMatchObject({ status: 'eligible', effect: { kind: 'legendary-anand' } });
    expect(catalogStatusFor('magnus-carlsen').status).toBe('eligible');
    expect(offerRarity(SHOP_OFFERS.find((offer) => offer.id === 'magnus-carlsen')!)).toBeNull();
  });
  it('keeps corrected source locations and owner decisions attached to exact catalog identities', () => {
    expect(CATALOG_PROVENANCE['knight-drill'].source).toContain('MasterCard.cs:31–50,75; effect 213–216');
    expect(CATALOG_PROVENANCE['rook-tempering'].source).toContain('MasterCard.cs:31–50,78; effect 225–228');
    expect(CATALOG_PROVENANCE['Chaturanga: The Princess'].source).toBe('Consumables.cs:140,173–174');
    expect(CATALOG_PROVENANCE['Cards of Chess: Deja Vu'].source).toBe('Consumables.cs:65,81–82');
    expect(CATALOG_PROVENANCE['Cards of Chess: Greed']).toMatchObject({ source: 'Consumables.cs:70,91–101', ownerDecision: 'One $25 payment total' });
    expect(CATALOG_PROVENANCE['Cards of Chess: Apocalypse'].source).toContain('Consumables.cs:68,85–89');
  });
  it('anchors the first True/False cohort and Rare copiers in the typed Master Card registry', () => {
    expect(Object.keys(MASTER_CARD_REGISTRY).filter((id) => MASTER_CARD_REGISTRY[id as keyof typeof MASTER_CARD_REGISTRY].status === 'eligible')).toEqual([
      'rook-tempering','knight-drill','true-pawn','true-bishop','true-queen','false-pawn','false-knight','false-bishop','false-rook','false-queen','praggnanandhaa-r','judit-polgar','ian-nepomniatchi','mikhail-botvinnik','vladimir-kramnik','bobby-fischer','tigran-petrosian','boris-spassky','emanuel-lasker','alexander-alekhine','hou-yifan','anatoly-karpov','wesley-so','mikhail-tal','paul-morphy','fabiano-caruana','alireza-firouzja','tempo','sharp-eye','direct-pressure','hidden-blade','twin-strike','captured-spoils','quiet-check','pawns-ambition','drawbridge','checkmate-flourish','light-square-maestro','dark-square-maestro','even-tempo','odd-tempo','first-strike','closing-blow','opening-salvo','patience','center-control','edge-raider','enemy-territory','long-shot','point-blank-check','knight-on-the-rim','interest-keeper','aura-polish','fragile-flair','plastic-fantastic','packed-satchel','fianchetto-watch','connected-rooks','passed-pawn-pride','minor-piece-harmony','heavy-artillery','full-ranks','pawn-shield','royal-escort','scholars-lesson','rush-to-judgment','pawn-gambit','material-edge','pawn-broker','check-tax','capture-rebate','bargain-hunter','tempo-gainer','patient-setup','overtime','battery-alignment','crossfire','en-passant-specialist','twin-notation','golden-ledger','empty-throne','evolutionary-scholar','opening-book','checkmate-collector','shopkeepers-favor','dagger-of-greater-good','shattered-crown','bounty-hunter-tally','dividend','castle-keep','promotion-march','double-stamp','shatter-insurance','consumable-hoarder','high-roller','boss-slayer','open-file-highway','long-diagonal','kings-march','pawn-storm','lacquer-master','verdant-grove','mod-collector','glass-resonance','crimson-echo','polymer-press','pure-ivory','layered-craft','two-pigs-on-the-seventh','position-matters','patron-of-the-arts','apocalypse-prophet','minimalist-army','center-anchor','color-complex','smothered-crown','forked-tongue','skewer-line','pin-and-win','back-rank-guillotine','magnus-carlsen','garry-kasparov','hikaru-nakamura','javokhir-sindarov','viswanathan-anand',
    ]);
    expect(MASTER_CARD_REGISTRY['rook-tempering']).toMatchObject({ rarity: 'common', price: 4, sellPrice: 2, source: 'MasterCard.cs:31–50,78; effect 225–228' });
    expect(MASTER_CARD_REGISTRY['true-pawn'].effect).toEqual({ kind: 'matching-chips', piece: 'p', amount: 50 });
    expect(MASTER_CARD_REGISTRY['false-pawn'].effect).toEqual({ kind: 'matching-multiplier', piece: 'p', amount: 10 });
    expect(MASTER_CARD_REGISTRY['praggnanandhaa-r']).toMatchObject({ rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, effect: { kind: 'copy-right' }, eligibilityConfidence: 'owner' });
    expect(MASTER_CARD_REGISTRY['judit-polgar']).toMatchObject({ rarity: 'rare', rarityValue: 2, price: 10, sellPrice: 5, effect: { kind: 'copy-leftmost' }, eligibilityConfidence: 'owner' });
    expect(MASTER_CARD_REGISTRY.tempo).toMatchObject({ previousNames: ['Opening Move'], rarity: 'common', price: 4, sellPrice: 2, provenance: 'owner-approved', effect: { kind: 'whole-check-multiplier', amount: 3 } });
    expect(MASTER_CARD_REGISTRY['twin-strike']).toMatchObject({ previousNames: ['Double Trouble'], effect: { kind: 'primary-category-multiplier', category: 'Double Check', amount: 5 } });
    expect(MASTER_CARD_REGISTRY['pawns-ambition']).toMatchObject({ rarity: 'common', price: 4, sellPrice: 2, provenance: 'owner-approved', effect: { kind: 'primary-category-bonus', category: 'Promotion Check', chips: 30, multiplier: 6 } });
    expect(MASTER_CARD_REGISTRY.drawbridge.effect).toEqual({ kind: 'primary-category-bonus', category: 'Castling Check', chips: 30, multiplier: 6 });
    expect(MASTER_CARD_REGISTRY['checkmate-flourish'].effect).toEqual({ kind: 'checkmate-chips', amount: 35 });
    expect(MASTER_CARD_REGISTRY['light-square-maestro'].effect).toEqual({ kind: 'square-color-bonus', color: 'light', chips: 20, multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['dark-square-maestro'].effect).toEqual({ kind: 'square-color-bonus', color: 'dark', chips: 20, multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['even-tempo'].effect).toEqual({ kind: 'white-move-parity-bonus', parity: 'even', chips: 0, multiplier: 3 });
    expect(MASTER_CARD_REGISTRY['odd-tempo'].effect).toEqual({ kind: 'white-move-parity-bonus', parity: 'odd', chips: 35, multiplier: 0 });
    expect(MASTER_CARD_REGISTRY['first-strike'].effect).toEqual({ kind: 'checking-move-index-bonus', indices: [1], chips: 15, multiplier: 3 });
    expect(MASTER_CARD_REGISTRY['closing-blow'].effect).toEqual({ kind: 'checking-move-index-bonus', indices: [3, 4], chips: 0, multiplier: 5 });
    expect(MASTER_CARD_REGISTRY['opening-salvo']).toMatchObject({ previousNames: ['Opening Gambit'], effect: { kind: 'white-move-range-bonus', from: 1, through: 10, chips: 15, multiplier: 3 } });
    expect(MASTER_CARD_REGISTRY.patience).toMatchObject({ previousNames: ['Endgame Patience'], effect: { kind: 'white-move-range-bonus', from: 20, chips: 20, multiplier: 4 } });
    expect(MASTER_CARD_REGISTRY['center-control'].effect).toMatchObject({ kind: 'board-position-bonus', trigger: 'moved-piece-center', chips: 15, multiplier: 3 });
    expect(MASTER_CARD_REGISTRY['edge-raider'].effect).toMatchObject({ kind: 'board-position-bonus', trigger: 'actual-checker-rim', chips: 15, multiplier: 3 });
    expect(MASTER_CARD_REGISTRY['enemy-territory'].effect).toMatchObject({ kind: 'board-position-bonus', trigger: 'actual-checker-black-half', chips: 20, multiplier: 0 });
    expect(MASTER_CARD_REGISTRY['long-shot']).toMatchObject({ previousNames: ['Long-Range Sniper'], effect: { kind: 'board-position-bonus', trigger: 'actual-slider-long-shot', chips: 25, multiplier: 3 } });
    expect(MASTER_CARD_REGISTRY['point-blank-check'].effect).toMatchObject({ kind: 'board-position-bonus', trigger: 'actual-checker-point-blank', chips: 20, multiplier: 4 });
    expect(MASTER_CARD_REGISTRY['knight-on-the-rim']).toMatchObject({ previousNames: ["Knight's Rim Joke"], effect: { kind: 'knight-rim-bonus', chips: 30, multiplier: 5 } });
    expect(MASTER_CARD_REGISTRY['interest-keeper'].effect).toEqual({ kind: 'cash-threshold-multiplier', minimum: 15, amount: 3 });
    expect(MASTER_CARD_REGISTRY['aura-polish'].effect).toEqual({ kind: 'aura-activation-bonus', chips: 15, multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['fragile-flair'].effect).toEqual({ kind: 'glass-activation-multiplier', amount: 4 });
    expect(MASTER_CARD_REGISTRY['plastic-fantastic'].effect).toEqual({ kind: 'plastic-activation-chips', amount: 20 });
    expect(MASTER_CARD_REGISTRY['packed-satchel']).toMatchObject({ previousNames: ['Reserve Bench'], effect: { kind: 'consumable-count-multiplier', minimum: 1, amount: 2 } });
    expect(MASTER_CARD_REGISTRY['fianchetto-watch'].effect).toEqual({ kind: 'board-composition-bonus', condition: 'fianchetto-watch', chips: 0, multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['connected-rooks'].effect).toEqual({ kind: 'board-composition-bonus', condition: 'connected-rooks', chips: 25, multiplier: 0 });
    expect(MASTER_CARD_REGISTRY['passed-pawn-pride'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'passed-pawn-pride', chips: 30, perMatchingPiece: true, cap: 3 });
    expect(MASTER_CARD_REGISTRY['minor-piece-harmony'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'minor-piece-harmony', multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['heavy-artillery'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'heavy-artillery', multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['full-ranks'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'full-ranks', multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['pawn-shield'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'pawn-shield', chips: 4, perMatchingPiece: true, cap: 8 });
    expect(MASTER_CARD_REGISTRY['royal-escort'].effect).toMatchObject({ kind: 'board-composition-bonus', condition: 'royal-escort', multiplier: 2 });
    expect(MASTER_CARD_REGISTRY['scholars-lesson']).toMatchObject({ previousNames: ['Scholar’s Mate Nod'], price: 4, sellPrice: 2, effect: { kind: 'queen-seventh-rank-bonus', specialSquare: 'f7', specialChips: 35, specialMultiplier: 6, otherMultiplier: 2 } });
    expect(MASTER_CARD_REGISTRY['rush-to-judgment']).toMatchObject({ previousNames: ['Fool’s Rush'], effect: { kind: 'white-move-range-bonus', from: 1, through: 5, chips: 25, multiplier: 4 } });
    expect(MASTER_CARD_REGISTRY['pawn-gambit']).toMatchObject({ previousNames: ['Queen’s Gambit'], effect: { kind: 'pawn-population-advantage', chips: 20, multiplier: 3 } });
    expect(MASTER_CARD_REGISTRY['material-edge']).toMatchObject({ previousNames: ['Exchange Up'], effect: { kind: 'material-edge-bonus', minimumAdvantage: 2, chips: 15, multiplier: 3 } });
    expect(MASTER_CARD_REGISTRY['pawn-broker']).toMatchObject({ name: 'Purse', previousNames: ['Pawn Broker'], rarity: 'common', price: 4, sellPrice: 2, copyEligible: false, packEligible: true, effect: { kind: 'win-cashout-bonus', amount: 2 } });
    expect(MASTER_CARD_REGISTRY['glass-resonance']).toMatchObject({ name: 'Crystal Resonance', previousNames: ['Glass Resonance'], rarity: 'uncommon', price: 6, sellPrice: 3, effect: { kind: 'activation-synergy', trigger: 'glass' } });
    expect(MASTER_CARD_REGISTRY['check-tax']).toMatchObject({ rarity: 'common', price: 4, sellPrice: 2, copyEligible: false, packEligible: true, effect: { kind: 'scored-check-cash', amount: 1 } });
    expect(MASTER_CARD_REGISTRY['capture-rebate']).toMatchObject({ rarity: 'common', price: 4, sellPrice: 2, copyEligible: false, packEligible: true, effect: { kind: 'black-pawn-capture-rebate', amount: 1, cap: 5 } });
    expect(MASTER_CARD_REGISTRY['bargain-hunter']).toMatchObject({ rarity: 'common', price: 4, sellPrice: 2, copyEligible: false, packEligible: true, effect: { kind: 'first-reroll-discount', amount: 1 } });
    for (const id of ['overtime', 'battery-alignment', 'crossfire', 'en-passant-specialist', 'twin-notation', 'golden-ledger', 'empty-throne', 'consumable-hoarder', 'high-roller', 'boss-slayer', 'open-file-highway', 'long-diagonal', 'kings-march', 'pawn-storm', 'lacquer-master', 'verdant-grove', 'mod-collector', 'glass-resonance', 'crimson-echo', 'polymer-press', 'pure-ivory', 'layered-craft', 'two-pigs-on-the-seventh', 'position-matters', 'patron-of-the-arts', 'apocalypse-prophet', 'minimalist-army', 'center-anchor', 'color-complex', 'smothered-crown', 'forked-tongue', 'skewer-line', 'pin-and-win', 'back-rank-guillotine', 'evolutionary-scholar', 'opening-book', 'checkmate-collector', 'shopkeepers-favor', 'shattered-crown', 'bounty-hunter-tally'] as const) {
      expect(MASTER_CARD_REGISTRY[id]).toMatchObject({ rarity: 'uncommon', rarityValue: 1, price: 6, sellPrice: 3, priceConfidence: 'source', provenance: 'owner-approved', packEligible: true, copyEligible: true });
    }
    expect(Object.entries(MASTER_CARD_REGISTRY).filter(([, definition]) => definition.copyEligible).map(([id]) => id)).toEqual([
      'rook-tempering','knight-drill','true-pawn','true-bishop','true-queen','false-pawn','false-knight','false-bishop','false-rook','false-queen','praggnanandhaa-r','judit-polgar','mikhail-botvinnik','vladimir-kramnik','bobby-fischer','tigran-petrosian','boris-spassky','emanuel-lasker','alexander-alekhine','hou-yifan','anatoly-karpov','wesley-so','paul-morphy','fabiano-caruana','alireza-firouzja','tempo','sharp-eye','direct-pressure','hidden-blade','twin-strike','captured-spoils','quiet-check','pawns-ambition','drawbridge','checkmate-flourish','light-square-maestro','dark-square-maestro','even-tempo','odd-tempo','first-strike','closing-blow','opening-salvo','patience','center-control','edge-raider','enemy-territory','long-shot','point-blank-check','knight-on-the-rim','interest-keeper','aura-polish','fragile-flair','plastic-fantastic','packed-satchel','fianchetto-watch','connected-rooks','passed-pawn-pride','minor-piece-harmony','heavy-artillery','full-ranks','pawn-shield','royal-escort','scholars-lesson','rush-to-judgment','pawn-gambit','material-edge','tempo-gainer','patient-setup','overtime','battery-alignment','crossfire','en-passant-specialist','twin-notation','golden-ledger','empty-throne','evolutionary-scholar','opening-book','checkmate-collector','shopkeepers-favor','shattered-crown','bounty-hunter-tally','castle-keep','promotion-march','double-stamp','consumable-hoarder','high-roller','boss-slayer','open-file-highway','long-diagonal','kings-march','pawn-storm','lacquer-master','verdant-grove','mod-collector','glass-resonance','crimson-echo','polymer-press','pure-ivory','layered-craft','two-pigs-on-the-seventh','position-matters','patron-of-the-arts','apocalypse-prophet','minimalist-army','center-anchor','color-complex','smothered-crown','forked-tongue','skewer-line','pin-and-win','back-rank-guillotine','garry-kasparov','hikaru-nakamura','javokhir-sindarov','viswanathan-anand',
    ]);
    expect(offerRarity(SHOP_OFFERS.find((offer) => offer.id === 'praggnanandhaa-r')!)).toBe('rare');
    expect(CATALOG_PROVENANCE['false-queen']).toMatchObject({ provenance: 'source-supported', status: 'eligible', priceConfidence: 'source', rarity: 'common', rarityConfidence: 'source' });
    expect(offerRarity(SHOP_OFFERS.find((offer) => offer.id === 'file-scholar')!)).toBeNull();
    expect(Object.entries(MASTER_CARD_REGISTRY).filter(([, definition]) => definition.status === 'eligible' && definition.rarity !== 'legendary').every(([, definition]) => definition.packEligible)).toBe(true);
    expect(Object.entries(MASTER_CARD_REGISTRY).filter(([, definition]) => definition.status !== 'eligible').every(([, definition]) => !definition.packEligible)).toBe(true);
  });
  it('scores a moved King in a legal discovered check and keeps ordinary King play legal', () => {
    // Owner-approved moved-piece participation; original Score.cs:100–102 adds the moved piece.
    // Piece bases: original Pieces.cs; approved level-1 Discovered Check: 30 × 3.
    const fen = '4k3/8/8/8/8/8/4K3/4R3 w - - 0 1';
    const result = scorePlayerCheck(fen, { from: 'e2', to: 'd2' }, {}, 0, 0, createInitialArmy(), {
      e1: 'white:r:e1', e2: 'white:k:e1',
    });
    expect.soft(result?.category).toBe('Discovered Check');
    expect.soft(result?.pieceChips).toEqual(expect.arrayContaining([
      expect.objectContaining({ pieceId: 'white:k:e1', chips: 4 }),
      expect.objectContaining({ pieceId: 'white:r:e1', chips: 5 }),
    ]));
    expect.soft(result?.pieceChips.filter((piece) => piece.pieceId === 'white:k:e1')).toHaveLength(1);
    expect.soft(result?.pieceChips.filter((piece) => piece.pieceId === 'white:r:e1')).toHaveLength(1);
    expect.soft(result?.points).toBe(117);

    // The King remains selectable/movable by ordinary legal setup movement; only destructive
    // or unauthorized consumable targeting is prohibited (owner contract, King protections).
    const run = createAnteRun('king-ordinary-move', 'prep');
    const movedKing = repositionDeployedPiece(run.army, 'white:k:e1', 'e3');
    expect('error' in movedKing).toBe(false);
    if (!('error' in movedKing)) expect(movedKing.army.lineup.e3).toBe('white:k:e1');
    const targeted = { ...run, phase: 'shop' as const, consumables: ['Chaturanga: The Princess' as const] };
    expect(useConsumable(targeted, 0, 'white:k:e1')).toBe(targeted);
  });

  it('keeps True Rook and True Knight source price, rarity and scoring effects distinct from +2 aliases', () => {
    // Original MasterCard.cs:75,78 and constructor establish Common/$4; original MasterCard.cs
    // effects are checked against scoreEngine.ts definitions: +20 Rook, +30 Knight.
    const rook = SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!;
    const knight = SHOP_OFFERS.find((offer) => offer.id === 'knight-drill')!;
    expect(rook).toMatchObject({ kind: 'piece-bonus', name: 'Master Card · The True Rook', price: 4, bonus: 20 });
    expect(knight).toMatchObject({ kind: 'piece-bonus', name: 'Master Card · The True Knight', price: 4, bonus: 30 });
    expect.soft(offerRarity(rook)).toBe('common');
    expect.soft(offerRarity(knight)).toBe('common');

    const shop = { ...createAnteRun('true-card-fidelity', 'prep'), phase: 'shop' as const, cash: 20, offers: SHOP_OFFERS };
    const withRook = purchaseShopOffer(shop, rook.id);
    const rookScore = scorePlayerCheck(
      '4k3/8/8/8/8/8/8/R6K w - - 0 1', { from: 'a1', to: 'e1' }, {}, 0, 0,
      createInitialArmy(), { a1: 'white:r:a1' }, withRook.masterCards,
    );
    expect.soft(withRook.permanentPieceChipBonus.rook).toBe(0);
    expect.soft(rookScore?.points).toBe(30); // Direct Check 5 × 1, Rook 5, True Rook 20.

    const withKnight = purchaseShopOffer(shop, knight.id);
    expect(withKnight.cash).toBe(shop.cash - 4);
    expect(withKnight.masterCards).toEqual([{ id: 'knight-drill:0', cardId: 'knight-drill' }]);
    expect(purchaseShopOffer(withKnight, knight.id)).toMatchObject({
      cash: withKnight.cash, masterCards: withKnight.masterCards, offers: withKnight.offers,
    });
    const knightScore = scorePlayerCheck(
      '4k3/8/8/1N6/8/8/8/K7 w - - 0 1', { from: 'b5', to: 'd6' }, {}, 0, 0,
      createInitialArmy(), { b5: 'white:n:b1' }, withKnight.masterCards,
    );
    expect.soft(withKnight.permanentPieceChipBonus.knight).toBe(0);
    expect.soft(knightScore?.points).toBe(38); // Direct Check 5 × 1, Knight 3, True Knight 30.
  });

  it('fails closed for revival wrappers, stale offers, and unresolved voucher or pack grants', () => {
    // Independent authorities: original MasterCard.cs establishes only the four rarity labels and
    // source True-card classifications; owner-approved-contract.md:105–108 prohibits prototype
    // substitutions and requires unresolved effects to stay unavailable. Catalog parity alone is
    // not evidence: each negative case checks the source/owner status plus an actual reducer edge.
    expect(CATALOG_PROVENANCE['rook-tempering']).toMatchObject({ provenance: 'source-supported', status: 'eligible', priceConfidence: 'source', rarity: 'common' });
    expect(CATALOG_PROVENANCE['rarity:legendary']).toMatchObject({ provenance: 'source-supported', status: 'unresolved', rarity: 'legendary', rarityConfidence: 'source', sourceRarityValue: 3, sourceBasePrice: 20, eligibilityConfidence: 'unknown' });
    expect(CATALOG_PROVENANCE['voucher:savings-voucher']?.status).toBe('blocked');
    expect(CATALOG_PROVENANCE['voucher:match-purse-voucher']?.status).toBe('blocked');
    expect(CATALOG_PROVENANCE.recruitment).toMatchObject({ provenance: 'revival-prototype', status: 'blocked' });
    expect(CATALOG_PROVENANCE.strategy).toMatchObject({ provenance: 'revival-prototype', status: 'blocked' });
    expect(catalogStatusFor('Chessvolution: An Unapproved Variant').status).toBe('blocked');
    expect(catalogStatusFor('piece-bonus:Queen:99').status).toBe('blocked');
    expect(catalogStatusFor('Chessvolution: Chaturanji Study')).toMatchObject({ status: 'eligible', priceConfidence: 'unknown', rarity: null, rarityConfidence: 'unknown' });
    const approvedOfferIds = [
      'rook-tempering', 'knight-drill', 'true-pawn','true-bishop','true-queen','false-pawn','false-knight','false-bishop','false-rook','false-queen','praggnanandhaa-r','judit-polgar',
      'tempo','sharp-eye','direct-pressure','hidden-blade','twin-strike','captured-spoils','quiet-check',
      'pawns-ambition','drawbridge','checkmate-flourish','light-square-maestro','dark-square-maestro','even-tempo','odd-tempo',
      'first-strike','closing-blow','opening-salvo','patience',
      'center-control','edge-raider','enemy-territory','long-shot','point-blank-check','knight-on-the-rim',
      'interest-keeper','aura-polish','fragile-flair','plastic-fantastic','packed-satchel',
      'fianchetto-watch','connected-rooks','passed-pawn-pride','minor-piece-harmony','heavy-artillery','full-ranks','pawn-shield','royal-escort',
      'scholars-lesson','rush-to-judgment','pawn-gambit','material-edge',
      'pawn-broker','check-tax','capture-rebate','bargain-hunter','tempo-gainer','patient-setup',
      'overtime','battery-alignment','crossfire','en-passant-specialist','twin-notation','golden-ledger','empty-throne',
      'consumable-hoarder','high-roller','boss-slayer','open-file-highway','long-diagonal','kings-march','pawn-storm','lacquer-master','verdant-grove','mod-collector','glass-resonance','crimson-echo','polymer-press','pure-ivory','layered-craft','two-pigs-on-the-seventh','position-matters','patron-of-the-arts','apocalypse-prophet','minimalist-army','center-anchor','color-complex','smothered-crown','forked-tongue','skewer-line','pin-and-win','back-rank-guillotine','evolutionary-scholar','opening-book','checkmate-collector','shopkeepers-favor','dagger-of-greater-good','shattered-crown','bounty-hunter-tally','dividend','castle-keep','promotion-march','double-stamp','shatter-insurance',
      'chessvolution-chaturanji', 'chessvolution-chaturanga', 'chessvolution-courier-chess',
      'chessvolution-shatranj', 'chessvolution-xiangqi', 'chessvolution-shogi', 'chessvolution-makruk', 'chessvolution-sittuyin', 'chaturanga-princess',
      'ian-nepomniatchi', 'mikhail-botvinnik', 'vladimir-kramnik', 'bobby-fischer',
      'tigran-petrosian', 'boris-spassky', 'emanuel-lasker', 'alexander-alekhine', 'hou-yifan', 'anatoly-karpov', 'wesley-so', 'paul-morphy', 'mikhail-tal', 'fabiano-caruana', 'alireza-firouzja',
      'magnus-carlsen', 'garry-kasparov', 'hikaru-nakamura', 'javokhir-sindarov', 'viswanathan-anand',
    ].sort();
    const fixedRuntimeOfferIds = [...approvedOfferIds, 'file-scholar', 'capture-focus', 'tempered-rook'].sort();
    expect(SHOP_OFFERS.map((offer) => offer.id).sort()).toEqual(fixedRuntimeOfferIds);
    expect(fixedRuntimeOfferIds.filter((id) => catalogStatusFor(id).status === 'eligible')).toEqual(approvedOfferIds);
    expect(PACK_FAMILY_DEFINITIONS.recruitment.reveals.flat()).toContain('Recruitment: Tempered Rook');

    const shop = { ...createAnteRun('catalog-gate', 'prep'), phase: 'shop' as const, cash: 50, offers: SHOP_OFFERS };
    const stale = { ...SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!, id: 'stale:rook', price: 1, name: 'unverified wrapper' };
    expect(purchaseShopOffer({ ...shop, offers: [stale] }, stale.id)).toBeDefined();
    expect(purchaseShopOffer({ ...shop, offers: [stale] }, stale.id).cash).toBe(shop.cash);
    const sourceRook = SHOP_OFFERS.find((offer) => offer.id === 'rook-tempering')!;
    const descriptiveFixtureId = { ...sourceRook, id: 'fixture:plausible-rook' };
    expect(purchaseShopOffer({ ...shop, offers: [descriptiveFixtureId] }, descriptiveFixtureId.id).cash).toBe(shop.cash);
    const generatedRook = { ...sourceRook, id: 'catalog-gate:offer:0:0:0:0' };
    const positive = purchaseShopOffer({ ...shop, offers: [generatedRook] }, generatedRook.id);
    expect(positive).toMatchObject({ cash: shop.cash - 4, masterCards: [{ cardId: 'rook-tempering' }] });
    expect(purchaseShopOffer({ ...shop, rerolls: 1, offers: [generatedRook] }, generatedRook.id).cash).toBe(shop.cash);
    const plausiblePrefixButUnapproved = { ...sourceRook, id: 'catalog-gate:offer:0:0:0:0', bonus: 99 };
    expect(purchaseShopOffer({ ...shop, offers: [plausiblePrefixButUnapproved] }, plausiblePrefixButUnapproved.id).cash).toBe(shop.cash);
    const held = { ...shop, consumables: ['Chaturanga: Laminated Polish' as const], heldConsumableIds: ['legacy-wrapper'] };
    const blockedHeld = useConsumable(held, 'legacy-wrapper', 'white:r:a1');
    expect(blockedHeld.consumables).toEqual(held.consumables);
    expect(blockedHeld.army).toBe(held.army);
    expect(blockedHeld.message).toContain('held for compatibility');

    const generated = new Set(Array.from({ length: 80 }, (_, index) => seededPackFamily(`catalog-family-${index}`, {}).family));
    expect(generated).toEqual(new Set(['chessvolution', 'chaturanga', 'cards-of-chess', 'master-cards', 'piece-pack']));
  });
});
