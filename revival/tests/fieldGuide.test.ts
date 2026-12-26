import { describe, expect, it } from 'vitest';
import { buildFieldGuideEntries } from '../src/roguelike/fieldGuide';
import { CHECK_CATEGORIES } from '../src/roguelike/checkScore';
import { PIECE_BASE_CHIPS, TEMPERED_ROOK } from '../src/roguelike/army';
import { MASTER_CARD_DEFINITIONS } from '../src/roguelike/scoreEngine';
import { BOSS_REGISTRY } from '../src/roguelike/bosses';
import { CASHOUT_VOUCHER_OFFER, CHESSVOLUTION_CARDS, CONSUMABLE_DEFINITIONS, PACK_FAMILY_DEFINITIONS, PACK_OFFER, SHOP_OFFERS, VOUCHER_OFFERS, VOUCHER_OFFER } from '../src/roguelike/anteRun';

describe('Field Guide registry parity', () => {
  const entries = buildFieldGuideEntries();
  it('includes every active piece, check category, modifier and Master Card definition', () => {
    for (const symbol of Object.keys(PIECE_BASE_CHIPS)) expect(entries.some((entry) => entry.id === `piece-${symbol}`)).toBe(true);
    expect(entries.some((entry) => entry.id === `piece-${TEMPERED_ROOK.definitionId}`)).toBe(true);
    for (const category of CHECK_CATEGORIES) expect(entries.find((entry) => entry.name === category.name)?.effect).toContain(`${category.baseChips} chips × ${category.baseMultiplier}`);
    for (const id of Object.keys(MASTER_CARD_DEFINITIONS)) expect(entries.some((entry) => entry.id === `master-${id}`)).toBe(true);
    for (const modifier of ['edition-tempered', 'edition-glass', 'edition-plastic', 'aura-natural', 'aura-laminated', 'head-purple', 'head-red']) expect(entries.some((entry) => entry.id === modifier)).toBe(true);
  });
  it('describes current market consumables, voucher and pack from their authoritative registries', () => {
    for (const [name, definition] of Object.entries(CONSUMABLE_DEFINITIONS)) expect(entries.find((entry) => entry.name === name)?.effect).toContain(definition.effect);
    for (const offer of SHOP_OFFERS.filter((item) => item.kind === 'consumable')) {
      if (offer.kind !== 'consumable') continue;
      const entry = entries.find((item) => item.name === offer.consumable);
      expect(entry?.effect).toContain(CONSUMABLE_DEFINITIONS[offer.consumable].effect);
      expect(entry?.risk).toContain(`Regular market offer: $${offer.price}`);
    }
    expect(entries.find((entry) => entry.id === 'voucher-savings-mark')?.effect).toBe(VOUCHER_OFFER.description);
    expect(entries.find((entry) => entry.id === `voucher-${CASHOUT_VOUCHER_OFFER.id}`)?.effect).toBe(CASHOUT_VOUCHER_OFFER.description);
    expect(CASHOUT_VOUCHER_OFFER.price).toBe(1);
    expect(entries.find((entry) => entry.id === `voucher-${CASHOUT_VOUCHER_OFFER.id}`)?.risk).toContain('costs $1');
    expect(entries.find((entry) => entry.id === 'pack-chaturanga')?.effect).toBe(PACK_OFFER.description);
    for (const [family, pack] of Object.entries(PACK_FAMILY_DEFINITIONS)) {
      const entry = entries.find((item) => item.id === `pack-${family}`);
      expect(entry?.risk).toContain('Costs by size: Normal $4, Jumbo $6, Mega $8');
      for (const item of new Set(pack.reveals.flat())) expect(entries.some((guide) => guide.name === item)).toBe(true);
    }
    expect(VOUCHER_OFFERS).toHaveLength(2);
    for (const card of CHESSVOLUTION_CARDS) expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === `Chessvolution: ${card.name} Study`)).toBe(true);
    expect(SHOP_OFFERS.some((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: The Princess')).toBe(true);
    expect(entries.find((entry) => entry.name === 'Cards of Chess: Sacrifice!')?.risk).toContain('not newly offered or usable');
    expect(CONSUMABLE_DEFINITIONS['Cards of Chess: Sacrifice!'].effect).toContain('Purple Head');
    expect(CONSUMABLE_DEFINITIONS['Cards of Chess: Deja Vu'].effect).toContain('Red Head');
    expect(entries.find((entry) => entry.name === 'Chaturanga: Laminated Polish')?.effect).toContain('Laminated aura');
    expect(entries.find((entry) => entry.id === 'shop-odds')?.effect).toContain('hierarchical odds');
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
    expect(entries.find((entry) => entry.id === 'legacy-master-pack')).toMatchObject({ status: 'legacy-only', previousNames: ['MC'] });
    expect(entries.find((entry) => entry.id === 'planned-cardsofchess')?.status).toBe('planned');
    expect(entries.find((entry) => entry.id === 'planned-chaturanga')?.status).toBe('planned');
  });
  it('distinguishes current source-grounded boss rules from excluded reward-only prototypes', () => {
    for (const boss of BOSS_REGISTRY) {
      const entry = entries.find((item) => item.id === `boss-${boss.id}`);
      expect(entry).toMatchObject({ section: 'Bosses', status: boss.sourceGrounded ? 'live' : 'prototype', effect: boss.description });
      if (boss.sourceGrounded) { expect(entry?.target).toContain('a6, b6, g6, h6'); expect(entry?.risk).toContain('current-only selection'); }
      else { expect(entry?.timing).toContain(boss.tactic); expect(entry?.target).toContain(`+$${boss.cashBonus}`); expect(entry?.risk).toContain('excluded from gameplay selection'); }
    }
  });
});
