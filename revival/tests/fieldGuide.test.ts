import { describe, expect, it } from 'vitest';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { PIECE_BASE_CHIPS, TEMPERED_ROOK } from '../src/roguelike/army';
import { MASTER_CARD_DEFINITIONS } from '../src/roguelike/scoreEngine';
import { TICKET_DEFINITIONS } from '../src/roguelike/tickets';
import { CHESSVOLUTION_CARDS, SECRET_CHESSVOLUTION_CARDS, CONSUMABLE_DEFINITIONS, PACK_FAMILY_DEFINITIONS, PACK_OFFER, SHOP_OFFERS, SKIP_TAG_DEFINITIONS, VOUCHER_OFFERS, VOUCHER_OFFER } from '../src/roguelike/anteRun';

describe('Field Guide registry parity', () => {
  const entries = buildFieldGuideEntries();
  it('includes every active piece, check category, modifier and Master Card definition', () => {
    expect(entries.find((entry) => entry.id === 'local-engine-ceiling')).toMatchObject({ section: 'Engine', status: 'live', effect: expect.stringContaining('maximum of 2850'), risk: expect.stringContaining('not a measured human Elo') });
    expect(entries.find((entry) => entry.id === 'local-engine-ceiling')?.effect).toContain('Skill Level 20');
    for (const symbol of Object.keys(PIECE_BASE_CHIPS)) expect(entries.some((entry) => entry.id === `piece-${symbol}`)).toBe(true);
    expect(entries.some((entry) => entry.id === `piece-${TEMPERED_ROOK.definitionId}`)).toBe(true);
    const discoveredEntries = buildFieldGuideEntries(SECRET_CHESSVOLUTION_CARDS.map((card) => card.category));
    for (const category of CHECK_CATEGORIES) {
      const secret = SECRET_CHESSVOLUTION_CARDS.some((item) => item.category === category.name);
      if (secret) expect(entries.find((entry) => entry.name === category.name)).toBeUndefined();
      else expect(entries.find((entry) => entry.name === category.name)).toBeDefined();
      expect(discoveredEntries.find((entry) => entry.name === category.name)?.effect).toContain(`${category.baseChips} chips × ${category.baseMultiplier}`);
    }
    for (const secret of SECRET_CHESSVOLUTION_CARDS) {
      expect(entries.some((entry) => entry.name === `Chessvolution: ${secret.name} Study`)).toBe(false);
      expect(discoveredEntries.some((entry) => entry.name === `Chessvolution: ${secret.name} Study`)).toBe(true);
    }
    for (const id of Object.keys(MASTER_CARD_DEFINITIONS)) expect(entries.some((entry) => entry.id === `master-${id}`)).toBe(true);
    expect(entries.find((entry) => entry.id === 'master-true-pawn')).toMatchObject({ effect: 'Each participating checking pawn adds 50 chips.', risk: expect.stringContaining('Rarity: common. Buy $4; sell exact instance for $2.') });
    expect(entries.find((entry) => entry.id === 'master-tempo')).toMatchObject({ name: 'Tempo', previousNames: ['Opening Move'], timing: expect.stringContaining('once per scored check'), risk: expect.stringContaining('Rarity: common. Buy $4; sell exact instance for $2.') });
    expect(entries.find((entry) => entry.id === 'master-twin-strike')?.previousNames).toEqual(['Double Trouble']);
    expect(entries.find((entry) => entry.id === 'master-praggnanandhaa-r')).toMatchObject({ timing: expect.stringContaining('copies one enabled source/owner-eligible pure scoring effect'), risk: expect.stringContaining('Rarity: rare. Buy $10; sell exact instance for $5.') });
    expect(entries.find((entry) => entry.id === 'master-file-scholar')?.status).toBe('legacy-only');
    expect(entries.find((entry) => entry.id === 'master-magnus-carlsen')).toMatchObject({ name: 'Magnus Carlsen', status: 'live', risk: expect.stringContaining('Ascension is the only acquisition source; excluded from ordinary shop and Master Packs.') });
    for (const name of ['Garry Kasparov', 'Hikaru Nakamura', 'Javokhir Sindarov', 'Viswanathan Anand']) {
      expect(entries.find((entry) => entry.name === name)).toMatchObject({ status: 'live', timing: expect.stringContaining('Whole-check phase') });
    }
    expect(entries.find((entry) => entry.name === 'Garry Kasparov')?.timing).toContain('grows once for a qualifying three-piece neighborhood or actual checkmate');
    expect(entries.find((entry) => entry.name === 'Garry Kasparov')?.timing).toContain('Growth is uncapped');
    expect(entries.find((entry) => entry.name === 'Hikaru Nakamura')?.timing).toContain('Growth is uncapped');
    expect(entries.find((entry) => entry.name === 'Viswanathan Anand')?.timing).toContain('uncapped');
    expect(entries.find((entry) => entry.name === 'Javokhir Sindarov')?.timing).toContain('On a genuine encounter win with a worsened non-Pawn deficit of at least three, records +0.25× for later checks');
    expect(entries.find((entry) => entry.name === 'Cards of Chess: Ascension')).toMatchObject({ status: 'live', risk: expect.stringContaining('Available from Chaturanga Pack / The Cards of Chess') });
    for (const modifier of ['edition-tempered', 'edition-glass', 'edition-plastic', 'edition-ancient', 'edition-magnetic', 'edition-metal', 'edition-gold', 'aura-natural', 'aura-laminated', 'aura-rainbow', 'head-purple', 'head-red', 'head-blue', 'head-gold']) expect(entries.some((entry) => entry.id === modifier)).toBe(true);
    expect(entries.find((entry) => entry.id === 'edition-magnetic')).toMatchObject({ status: 'live', risk: expect.stringContaining('Chaturanga: Magnetic') });
    expect(entries.find((entry) => entry.id === 'consumable-Chaturanga: The Gambler')).toMatchObject({ status: 'live', risk: expect.stringContaining('Chaturanga Pack') });
    expect(entries.find((entry) => entry.id === 'consumable-Chaturanga: Magnetic')).toMatchObject({ status: 'live', risk: expect.stringContaining('Chaturanga Pack') });
    expect(entries.find((entry) => entry.id === 'consumable-Chaturanga: The Wheat and Chessboard Problem')).toMatchObject({ name: 'Chaturanga: The Wheat and Chessboard Problem', risk: expect.stringContaining('Chaturanga Pack') });
  });
  it('describes current market consumables, voucher and pack from their authoritative registries', () => {
    const hiddenSecretNames = new Set(SECRET_CHESSVOLUTION_CARDS.flatMap((card) => [`Chessvolution: ${card.name} Study`, `Chessvolution: ${card.category} Study`]));
    for (const [name, definition] of Object.entries(CONSUMABLE_DEFINITIONS)) if (!hiddenSecretNames.has(name)) expect(entries.find((entry) => entry.name === name)?.effect).toContain(definition.effect);
    for (const offer of SHOP_OFFERS.filter((item) => item.kind === 'consumable')) {
      if (offer.kind !== 'consumable') continue;
      const entry = entries.find((item) => item.name === offer.consumable);
      expect(entry?.effect).toContain(CONSUMABLE_DEFINITIONS[offer.consumable].effect);
      expect(entry?.risk).toContain(`Regular market offer: $${offer.price}`);
    }
    for (const offer of VOUCHER_OFFERS) {
      const entry = entries.find((item) => item.id === (offer.id === VOUCHER_OFFER.id ? 'voucher-savings-mark' : `voucher-${offer.id}`));
      expect(entry?.effect).toContain('effect disabled');
      expect(entry?.timing).toContain('Unavailable');
      expect(entry?.effect).toContain('cost');
    }
    expect(entries.find((entry) => entry.id === 'pack-chaturanga')?.effect).toBe(`${PACK_FAMILY_DEFINITIONS.chaturanga.description} ${PACK_OFFER.description}`);
    for (const [family, pack] of Object.entries(PACK_FAMILY_DEFINITIONS)) {
      const entry = entries.find((item) => item.id === `pack-${family}`);
      expect(entry?.risk).toContain('Costs by size: Normal $4, Jumbo $6, Mega $8');
      for (const item of new Set(pack.reveals.flat())) expect(entries.some((guide) => guide.name === item)).toBe(true);
    }
    const masterPack = entries.find((entry) => entry.id === 'pack-master-cards');
    expect(masterPack).toMatchObject({ name: 'Master Pack', status: 'live', timing: expect.stringContaining('Protected seeded slot') });
    expect(masterPack?.target).toContain('Tempo');
    expect(masterPack?.risk).toContain('owned IDs are rejected only at selection');
    expect(VOUCHER_OFFERS).toHaveLength(2);
    for (const ticket of TICKET_DEFINITIONS) expect(entries.find((entry) => entry.id === `ticket-${ticket.id}`)).toMatchObject({ section: 'Tickets', status: 'live', name: ticket.name, effect: ticket.description, evidence: expect.stringContaining('Ticket alpha rules') });
    for (const card of CHESSVOLUTION_CARDS) expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === `Chessvolution: ${card.name} Study`)).toBe(true);
    expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: The Princess')).toBe(true);
    expect(entries.find((entry) => entry.name === 'Cards of Chess: Sacrifice!')).toMatchObject({ status: 'live', effect: expect.stringContaining('Purple Head') });
    expect(entries.find((entry) => entry.name === 'Cards of Chess: Talent')).toMatchObject({ status: 'live', effect: expect.stringContaining('Blue Head') });
    expect(entries.find((entry) => entry.id === 'edition-glitched')).toMatchObject({ status: 'live', effect: expect.stringContaining('independently rolls 1-in-25'), risk: expect.stringContaining('Chaturanga: The Gambler') });
    expect(CONSUMABLE_DEFINITIONS['Cards of Chess: Sacrifice!'].effect).toContain('Purple Head');
    expect(CONSUMABLE_DEFINITIONS['Cards of Chess: Deja Vu'].effect).toContain('Red Head');
    expect(entries.find((entry) => entry.name === 'Chaturanga: Laminated Polish')?.effect).toContain('Laminated aura');
    expect(entries.find((entry) => entry.id === 'shop-odds')?.effect).toContain('Master Card rarity is owner-approved at Common 70%, Uncommon 25%, Rare 5%');
  });
  it('shows The Prodigy as a Chaturanga pack draw from eligible implemented Master Cards', () => {
    const prodigy = entries.find((entry) => entry.id === 'consumable-Chaturanga: The Prodigy');
    expect(prodigy).toMatchObject({ status: 'live', evidence: 'Consumables.cs:132,149–153; eligible implemented Master Pack pool.' });
    expect(prodigy?.risk).toContain('Available from Chaturanga Pack');
    expect(prodigy?.risk).toContain('does not exclude owned cards or redraw');
  });
  it('keeps Chessvolution upgrade names and source pack families distinct from revival labels', () => {
    // Original Consumables.cs:204–227 names these as Chessvolution cards, not former check-category names.
    const sourceAndOwnerUpgradeTargets = [
      ['Chaturanji', 'Direct Check'],
      ['Chaturanga', 'Capture Bonus'],
      ['Courier Chess', 'Double Check'],
      ['Shatranj', 'Discovered Check'],
      ['Xiangqi', 'Promotion Check'],
      ['Shogi', 'Castling Check'],
      ['Makruk', 'Cross Check'],
      ['Sittuyin', 'En Passant Check'],
    ] as const;
    for (const [name, target] of sourceAndOwnerUpgradeTargets) {
      const upgrade = entries.find((entry) => entry.name === `Chessvolution: ${name} Study`);
      expect(upgrade?.effect).toContain(`Raises ${target} one category level.`);
      expect(upgrade?.target).toBe(`${target} level.`);
    }
    // Owner-approved mappings are not source-derived and are not currently represented in this guide.
    // If a future guide entry does represent one, it must name the approved target below.
    for (const [name, target] of [
      ['Grant Acedrex', 'Singly Disambiguated Check'],
      ['Short Assize', 'Doubly Disambiguated Check'],
      ['Tamerlane', 'Doubly Disambiguated Bishop Capture Mate'],
    ] as const) {
      for (const entry of entries.filter((item) => item.name.includes(name))) expect(entry.target).toContain(target);
    }
    expect.soft(entries.find((entry) => entry.name === 'Direct Check')?.previousNames).toBeUndefined();
    expect.soft(entries.find((entry) => entry.name === 'En Passant Check')?.previousNames).toBeUndefined();
    // Original Consumables.cs:338–370 declares MC, CC, Chaturanga, Piece and CV families.
    // Revival `recruitment`/`strategy` families must not be presented as original pack families.
    expect.soft(entries.find((entry) => entry.id === 'pack-recruitment')?.status).toBe('prototype');
    expect.soft(entries.find((entry) => entry.id === 'pack-recruitment')?.effect).toContain('prototype substitution');
    expect.soft(entries.find((entry) => entry.id === 'pack-strategy')?.status).toBe('prototype');
    expect.soft(entries.find((entry) => entry.id === 'pack-strategy')?.effect).toContain('prototype substitution');
    expect.soft(entries.find((entry) => entry.id === 'planned-packs')?.effect).not.toContain('five original pack families');
    const sourcePackLabels = entries.find((entry) => entry.id === 'planned-packs')?.effect;
    for (const label of ['MC (Master Card)', 'CC (The Cards of Chess)', 'Chaturanga', 'Piece', 'CV (Evolution Pack)']) {
      expect.soft(sourcePackLabels).toContain(label);
    }
    expect(entries.find((entry) => entry.id === 'legacy-master-pack')).toBeUndefined();
    expect(entries.find((entry) => entry.id === 'planned-cardsofchess')?.status).toBe('planned');
    expect(entries.find((entry) => entry.id === 'planned-chaturanga')?.status).toBe('planned');
  });
  it('shows the reviewed Rare follow-up timing and level transaction accurately', () => {
    expect(entries.find((entry) => entry.id === 'master-alexander-alekhine')?.timing).toContain('actual checking Rook rays');
    expect(entries.find((entry) => entry.id === 'master-hou-yifan')?.timing).toContain('committed legal move');
    expect(entries.find((entry) => entry.id === 'master-mikhail-tal')?.timing).toContain('After a genuinely scored check is committed');
    expect(entries.find((entry) => entry.id === 'master-mikhail-tal')?.risk).toContain('Buy $10; sell exact instance for $5.');
    expect(entries.find((entry) => entry.id === 'master-paul-morphy')?.timing).toContain('Whole-check phase once on White moves 1–8');
    expect(entries.find((entry) => entry.id === 'master-paul-morphy')?.risk).toContain('Buy $10; sell exact instance for $5.');
  });
  it('does not reveal unselected Boss identities in the generic Field Guide catalogue', () => {
    expect(entries.filter((item) => item.section === 'Bosses')).toEqual([]);
    expect(entries.some((item) => item.name.startsWith('Boss ·'))).toBe(false);
  });
  it('documents the bounded Skip Tag subset and its timing', () => {
    for (const [id, tag] of Object.entries(SKIP_TAG_DEFINITIONS)) {
      expect(entries.find((entry) => entry.id === `skip-tag-${id}`)).toMatchObject({ section: 'Skip Tags', name: tag.name, effect: tag.effect, status: tag.status === 'live' ? 'live' : 'planned', timing: expect.stringContaining('ordinary encounter offer') });
    }
    expect(entries.find((entry) => entry.id === 'skip-tag-bounty')?.risk).toContain('no historical odds are claimed');
    expect(entries.filter((entry) => entry.section === 'Skip Tags')).toHaveLength(15);
    expect(entries.find((entry) => entry.id === 'skip-tag-chaturanga-pack')).toMatchObject({ status: 'live', risk: expect.stringContaining('schema 29–35 offers are preserved unchanged') });
    expect(entries.find((entry) => entry.id === 'skip-tag-rising-star')?.risk).toContain('existing next-shop slot');
    expect(entries.find((entry) => entry.id === 'skip-tag-grandmaster')?.risk).toContain('normal duplicate/capacity checks remain');
    expect(entries.find((entry) => entry.id === 'skip-tag-enchanted-master')?.risk).toContain('first eligible unmodified ordinary Master Card offer');
    expect(entries.find((entry) => entry.id === 'skip-tag-enchanted-master')?.risk).toContain('later receipts wait until the oldest is claimed and a subsequent shop is generated');
    expect(entries.find((entry) => entry.id === 'skip-tag-evolution-pack')?.status).toBe('live');
    expect(entries.find((entry) => entry.id === 'skip-tag-ancient-knowledge')?.status).toBe('live');
  });
  it('reports Ticket-adjusted inventory limits in the catalog and pack entries', () => {
    const expanded = buildFieldGuideEntries([], ['collector', 'commissioner', 'prodigy-from-the-ashes']);
    expect(expanded.find((entry) => entry.id === 'consumable-Cards of Chess: Cassia the God of Chess')?.risk).toContain('held-card capacity is 4');
    expect(expanded.find((entry) => entry.id === 'pack-master-cards')?.risk).toContain('Master inventory capacity is 6');
    expect(expanded.find((entry) => entry.id === 'voucher-savings-mark')?.risk).toContain('new Ticket slot upgrades are listed in the Tickets section');
  });
});
