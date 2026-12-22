import { CHECK_CATEGORIES } from './checkScore';
import { PIECE_BASE_CHIPS, TEMPERED_ROOK } from './army';
import { MASTER_CARD_DEFINITIONS, PIECE_EDITIONS, PIECE_AURAS, PIECE_HEADS } from './scoreEngine';
import { CONSUMABLE_DEFINITIONS, PACK_OFFER, SHOP_OFFERS, SHOP_RARITY_WEIGHTS, SHOP_TYPE_WEIGHTS, VOUCHER_OFFER } from './anteRun';

export type GuideSection = 'Pieces' | 'Check scoring' | 'Modifiers' | 'Master Cards' | 'Consumables' | 'Vouchers' | 'Packs' | 'Shop' | 'Legacy / planned';
export type GuideStatus = 'live' | 'prototype' | 'wired, not offered' | 'planned' | 'legacy-only';
export interface FieldGuideEntry {
  id: string; section: GuideSection; name: string; effect: string; timing: string; target: string; risk: string;
  status: GuideStatus; previousNames?: readonly string[]; evidence?: string;
}

/** Read-only handbook assembled from the same registries used by scoring and the market. */
export function buildFieldGuideEntries(): readonly FieldGuideEntry[] {
  const entries: FieldGuideEntry[] = [];
  const symbols: Record<string, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  for (const [symbol, chips] of Object.entries(PIECE_BASE_CHIPS)) entries.push({ id: `piece-${symbol}`, section: 'Pieces', name: symbols[symbol], effect: `Contributes ${chips} provisional base chips when this piece is a checker.`, timing: 'Scoring, when this identified piece gives check.', target: 'Checking piece instance.', risk: 'Chip value is provisional; King can never be sold or destroyed.', status: 'prototype' });
  entries.push({ id: 'piece-tempered-rook', section: 'Pieces', name: TEMPERED_ROOK.displayName, effect: `${TEMPERED_ROOK.baseChips} provisional base chips; its Tempered edition adds 2 chips when it checks.`, timing: 'Scoring, when this piece gives check.', target: 'Recruited Rook instance.', risk: 'Provisional values; no stacking beyond its actual edition.', status: 'prototype' });
  for (const category of CHECK_CATEGORIES) entries.push({ id: `category-${category.name}`, section: 'Check scoring', name: category.name, effect: `Level 1: ${category.baseChips} chips × ${category.baseMultiplier} multiplier. Each level adds ${category.chipsPerLevel} chips and ${category.multiplierPerLevel} multiplier.`, timing: 'On a committed legal checking move.', target: 'Primary category; descriptive overlap tags are also shown.', risk: 'When tags overlap, the current prototype selects the highest unupgraded base product.', status: 'live', previousNames: legacyCategoryAlias[category.name] ? [legacyCategoryAlias[category.name]] : undefined, evidence: 'Category values follow the active legacy UserStats category table; prior names follow Consumables.cs Chessvolution list.' });
  for (const [id, def] of Object.entries(PIECE_EDITIONS)) entries.push({ id: `edition-${id}`, section: 'Modifiers', name: `${def.label} edition`, effect: 'chips' in def ? `Adds ${def.chips} chips to this checker.` : `Multiplies this piece contribution by ${def.multiplier}.`, timing: 'Piece phase, on check scoring.', target: 'One piece instance edition slot.', risk: id === 'glass' ? 'Contribution is independently rounded in the bounded fixed-point scorer.' : 'Currently wired in scoring; market availability is listed separately.', status: id === 'tempered' ? 'live' : 'wired, not offered' });
  for (const [id, def] of Object.entries(PIECE_AURAS)) entries.push({ id: `aura-${id}`, section: 'Modifiers', name: `${def.label} aura`, effect: 'chips' in def ? `Adds ${def.chips} chips to this checker.` : `Adds ${def.multiplier} multiplier.`, timing: 'Piece phase, on check scoring.', target: 'One piece instance aura slot.', risk: 'Currently wired in scoring but not sold by the market.', status: 'wired, not offered' });
  for (const [id, def] of Object.entries(PIECE_HEADS)) entries.push({ id: `head-${id}`, section: 'Modifiers', name: def.label, effect: 'Repeats this checker’s base chip contribution once.', timing: 'Piece phase, after base contribution.', target: 'One piece instance head slot.', risk: 'Bounded to one repeat; no recursive trigger. Not currently offered.', status: 'wired, not offered' });
  for (const [id, def] of Object.entries(MASTER_CARD_DEFINITIONS)) entries.push({ id: `master-${id}`, section: 'Master Cards', name: def.name, effect: def.description, timing: 'After checker-piece effects, in owned trigger order.', target: 'Owned Master Card instance; cap 5.', risk: `Buy $${def.price}; sell exact instance for $${def.sellPrice}. Provisional balance.`, status: 'live' });
  for (const [name, definition] of Object.entries(CONSUMABLE_DEFINITIONS)) {
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable' && item.consumable === name);
    const availability = offer ? `Regular market offer: $${offer.price}; held-card cap is two.` : 'Not currently offered; held-card cap is two.';
    entries.push({ id: `consumable-${name}`, section: 'Consumables', name, effect: definition.effect, timing: definition.timing, target: definition.target, risk: `${availability} ${definition.risk}`, status: 'prototype' });
  }
  entries.push({ id: 'voucher-savings-mark', section: 'Vouchers', name: VOUCHER_OFFER.name, effect: VOUCHER_OFFER.description, timing: 'Persists after redemption; applies at future cash-outs.', target: 'Run interest cap.', risk: `Costs $${VOUCHER_OFFER.price}; one redemption per run.`, status: 'live' });
  const typeOdds = Object.entries(SHOP_TYPE_WEIGHTS).map(([name, weight]) => `${name} ${weight}%`).join(', ');
  const rarityOdds = Object.entries(SHOP_RARITY_WEIGHTS).map(([type, weights]) => `${type}: common ${weights.common}%, uncommon ${weights.uncommon}%, rare ${weights.rare}%`).join('; ');
  entries.push({ id: 'shop-odds', section: 'Shop', name: 'Regular market offer odds', effect: `Provisional hierarchical odds. First choose type (${typeOdds}); then rarity conditional on type (${rarityOdds}); then uniform among eligible offers in that bucket. Item chance = type chance × conditional rarity chance ÷ eligible bucket size.`, timing: 'Each regular slot; no replacement within a generated shop.', target: 'Eligible regular offers only; protected packs and vouchers are excluded.', risk: 'Empty buckets are removed and remaining weights renormalized at each level. Later slots are conditional on earlier offers being removed. Provisional weights.', status: 'prototype' });
  entries.push({ id: 'pack-chaturanga', section: 'Packs', name: PACK_OFFER.name, effect: PACK_OFFER.description, timing: 'Buy, then choose one revealed study or skip.', target: 'One held consumable slot (maximum two).', risk: `Costs $${PACK_OFFER.price}; skip does not refund; this prototype has one protected pack slot.`, status: 'prototype', previousNames: ['Chaturanga Pack'], evidence: 'Current prototype uses the legacy Pack catalog family name; contents are original prototype studies.' });
  entries.push(...legacyEntries);
  return entries;
}

const legacyCategoryAlias: Record<string, string> = {
  'Direct Check': 'Chaturanji', 'Capture Check': 'Chaturanga', 'Double Check': 'Courier Chess', 'Discovered Check': 'Shatranj',
  'Promotion Check': 'Xiangqi', 'Castling Check': 'Shogi', 'Cross Check': 'Makruk', 'En Passant Check': 'Sittuyin',
};
const legacyEntries: FieldGuideEntry[] = [
  { id: 'legacy-master-pack', section: 'Legacy / planned', name: 'Master Pack', effect: 'Legacy catalog name for a pack family; not implemented in the browser market.', timing: 'Not active.', target: 'Planned pack family.', risk: 'No current offer or effect.', status: 'legacy-only', previousNames: ['MC'], evidence: 'Consumables.cs Pack catalog.' },
  { id: 'planned-cardsofchess', section: 'Legacy / planned', name: 'The Cards of Chess · remaining legacy catalog', effect: 'The browser prototype now includes Sacrifice Pair/Trio; other legacy Spectral-equivalent effects remain unimplemented.', timing: 'Pair/Trio use in the shop; other legacy effects are not active.', target: 'Exactly two or three distinct reserve non-king pieces for the prototype actions.', risk: 'The reward is provisional; legacy entries include commented or inconsistent behavior and are not copied as live behavior.', status: 'planned', previousNames: ['CC'], evidence: 'Consumables.cs identifies the family; legacy implementation is not treated as a balance specification.' },
  { id: 'planned-chaturanga', section: 'Legacy / planned', name: 'Chaturanga Cards · remaining legacy catalog', effect: 'Tempered Training and Laminated Polish are current prototype utilities. Other legacy Tarot-equivalent actions are not implemented in the browser.', timing: 'Targeted use in shop; remaining items are not active.', target: 'One eligible non-king piece ID with an empty matching modifier slot.', risk: 'Legacy actions have defects and edition definitions are unavailable; no additional effect is claimed.', status: 'planned', evidence: 'Consumables.cs family header and card definitions.' },
  { id: 'planned-packs', section: 'Legacy / planned', name: 'Piece / Evolution / Master / Cards of Chess Packs', effect: 'Legacy pack families are not yet wired as separate browser packs.', timing: 'Not active.', target: 'Planned market pack slots.', risk: 'Only the Chaturanga prototype pack is currently offered.', status: 'planned', evidence: 'Consumables.cs Pack catalog.' },
];
