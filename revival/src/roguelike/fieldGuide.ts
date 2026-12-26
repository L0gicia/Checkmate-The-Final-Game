import { CHECK_CATEGORIES } from './checkScore';
import { PIECE_BASE_CHIPS, TEMPERED_ROOK } from './army';
import { MASTER_CARD_DEFINITIONS, PIECE_EDITIONS, PIECE_AURAS, PIECE_HEADS } from './scoreEngine';
import { CONSUMABLE_DEFINITIONS, PACK_FAMILY_DEFINITIONS, PACK_OFFER, PACK_SIZE_DEFINITIONS, SHOP_OFFERS, SHOP_RARITY_WEIGHTS, SHOP_TYPE_WEIGHTS, VOUCHER_OFFERS, type Consumable } from './anteRun';

export type GuideSection = 'Pieces' | 'Check scoring' | 'Modifiers' | 'Master Cards' | 'Consumables' | 'Vouchers' | 'Packs' | 'Bosses' | 'Shop' | 'Legacy / planned';
export type GuideStatus = 'live' | 'prototype' | 'wired, not offered' | 'planned' | 'legacy-only';
export interface FieldGuideEntry {
  id: string; section: GuideSection; name: string; effect: string; timing: string; target: string; risk: string;
  status: GuideStatus; previousNames?: readonly string[]; evidence?: string;
}

/** Read-only handbook assembled from the same registries used by scoring and the market. */
export function buildFieldGuideEntries(): readonly FieldGuideEntry[] {
  const entries: FieldGuideEntry[] = [];
  const symbols: Record<string, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  for (const [symbol, chips] of Object.entries(PIECE_BASE_CHIPS)) entries.push({ id: `piece-${symbol}`, section: 'Pieces', name: symbols[symbol], effect: `Contributes ${chips} approved base chips when this piece is a checker.`, timing: 'Scoring, when this identified piece gives check.', target: 'Checking piece instance.', risk: 'King can never be sold or destroyed.', status: 'live', evidence: 'May source Pieces.cs constructors; owner selected Restore historical scoring.' });
  entries.push({ id: 'piece-tempered-rook', section: 'Pieces', name: TEMPERED_ROOK.displayName, effect: `${TEMPERED_ROOK.baseChips} base chips; its Tempered edition adds 2 chips when it checks.`, timing: 'Scoring, when this piece gives check.', target: 'Recruited Rook instance.', risk: 'Its edition effect is included once per eligible checker activation.', status: 'live' });
  for (const category of CHECK_CATEGORIES) entries.push({ id: `category-${category.name}`, section: 'Check scoring', name: category.name, effect: `Level 1: ${category.baseChips} chips × ${category.baseMultiplier} multiplier. Each level adds ${category.chipsPerLevel} chips and ${category.multiplierPerLevel} multiplier.`, timing: 'On a committed legal checking move.', target: 'Primary category; descriptive overlap tags are also shown.', risk: 'When tags overlap, the current prototype selects the highest unupgraded base product.', status: 'live', evidence: 'Category values follow the active legacy UserStats category table. Chessvolution names are listed separately as source-named upgrade cards, not former category names.' });
  for (const [id, def] of Object.entries(PIECE_EDITIONS)) entries.push({ id: `edition-${id}`, section: 'Modifiers', name: `${def.label} edition`, effect: 'chips' in def ? `Adds ${def.chips} chips to this checker.` : `Multiplies this piece contribution by ${def.multiplier}.`, timing: 'Piece phase, on check scoring.', target: 'One piece instance edition slot.', risk: id === 'glass' ? 'Contribution is independently rounded in the bounded fixed-point scorer.' : 'Currently wired in scoring; market availability is listed separately.', status: id === 'tempered' ? 'live' : 'wired, not offered' });
  for (const [id, def] of Object.entries(PIECE_AURAS)) entries.push({ id: `aura-${id}`, section: 'Modifiers', name: `${def.label} aura`, effect: 'chips' in def ? `Adds ${def.chips} chips to this checker.` : `Adds ${def.multiplierBonus} multiplier.`, timing: 'After this checker’s Edition and before its eligible Master Cards; Red Head repeats this sequence once.', target: 'One piece instance aura slot.', risk: 'Currently wired in scoring but not sold by the market.', status: 'wired, not offered', evidence: 'May source Modifiers.cs vectors; owner selected Restore historical scoring.' });
  for (const [id, def] of Object.entries(PIECE_HEADS)) entries.push({ id: `head-${id}`, section: 'Modifiers', name: def.label,
    effect: id === 'red' ? 'Repeats this checker’s eligible ordered score effects once.' : 'The historical effect adds a random Chaturanga consumable when captured; that capture-time reward is not wired.',
    timing: id === 'red' ? 'Piece phase, after base contribution.' : 'On capture, when a held-card slot is free.', target: 'One piece instance head slot.',
    risk: id === 'red' ? 'Bounded to one repeat; no recursive trigger. Deja Vu applies this head.' : 'Source mapping is active on Sacrifice!; its random Chaturanga capture effect remains unwired.', status: id === 'red' ? 'live' : 'prototype' });
  for (const [id, def] of Object.entries(MASTER_CARD_DEFINITIONS)) entries.push({ id: `master-${id}`, section: 'Master Cards', name: def.name, effect: def.description,
    timing: def.effect.kind.startsWith('copy-') ? 'At this held-card position; copies one enabled source/owner-eligible pure scoring effect in that effect’s phase. Whole-check effects happen once per scored check; piece effects can repeat for each checker and Red Head activation.'
      : def.effect.kind === 'checkmate-chips' ? 'Whole-check phase, once on an actual legal checkmate, before points rounding and the final mate double.'
        : def.effect.kind === 'board-position-bonus' ? def.effect.trigger === 'white-pawn-ranks-six-seven' ? 'Whole-check phase, once per scored check; counts actual live White Pawns on ranks 6–7 from the post-move pre-shatter board snapshot, capped at four.' : def.effect.trigger === 'moved-white-king-rank-four' ? 'Whole-check phase, once when a legal White King move to rank 4 or higher produces the scored check; does not treat adjacent-king attacks as checks.' : def.effect.trigger === 'actual-rook-queen-open-file' ? 'Whole-check phase, once when an actual checking Rook or Queen attacks along a file with no Pawn of either color anywhere on it.' : def.effect.trigger === 'actual-slider-main-diagonal' ? 'Whole-check phase, once when an actual checking Bishop or Queen attacks along a1–h8 or h1–a8; merely occupying the diagonal does not qualify.' : 'Whole-check phase, once per scored check, using the moved piece and actual post-move checking attackers.'
          : def.effect.kind === 'knight-rim-bonus' ? 'For each participating Knight activation on the outer rim; Red Head repeats the eligible effect for its checker.'
            : def.effect.kind === 'win-cashout-bonus' ? 'Separate cash-out line on a real encounter win; collected once with the normal cash-out transaction.'
              : def.effect.kind === 'scored-check-cash' ? 'Immediately on each committed scored check; already held cash, with the earned amount tracked separately.'
                : def.effect.kind === 'black-pawn-capture-rebate' ? 'Immediately on an actual White capture of a Black Pawn, capped at five per encounter.'
                  : def.effect.kind === 'first-reroll-discount' ? 'First successful paid regular-offer reroll in each shop; rejected rerolls do not use the discount.'
                    : def.effect.kind === 'previous-check-gap-bonus' ? `Whole-check phase, once per scored check; uses committed White-move gaps (${def.effect.trigger === 'within-four-white-moves' ? '1–4 moves after the preceding actual check' : 'six quiet White moves since the preceding check or encounter start'}). Unknown legacy history does not qualify.`
                      : def.effect.kind === 'last-check-factor' ? 'Whole-check phase, once when checksLeft is exactly 1 before the move; includes One-Check.'
                        : def.effect.kind === 'primary-category-factor' ? `Whole-check phase, once on primary ${def.effect.categories.join(' or ')}; multiplies the current multiplier.`
                          : def.effect.kind === 'cash-chip-rate' ? `Whole-check phase, once; reads whole pre-move dollars and adds ${def.effect.chipsPerDollar} chips per dollar, capped at $${def.effect.maxDollars}.`
                      : def.effect.kind === 'single-slot-factor' ? 'Whole-check phase, once when exactly one held Master Card slot is occupied; disabled slots still occupy a slot.'
                        : def.effect.kind === 'consumable-count-factor' ? 'Whole-check phase, once; multiplicative factor uses the actual pre-move held consumables count and does not change capacity or inventory.'
                          : def.effect.kind === 'cash-at-most-factor' ? `Whole-check phase, once when pre-move cash is at most $${def.effect.maximum}.`
                            : def.effect.kind === 'boss-encounter-factor' ? 'Whole-check phase, once in an actual Boss encounter; the Boss remains active.'
            : ['whole-check-chips', 'whole-check-multiplier', 'primary-category-multiplier', 'capture-check-chips', 'noncapture-check', 'primary-category-bonus', 'white-move-parity-bonus', 'checking-move-index-bonus', 'white-move-range-bonus', 'queen-seventh-rank-bonus', 'pawn-population-advantage', 'material-edge-bonus', 'cash-threshold-multiplier', 'consumable-count-multiplier', 'board-composition-bonus'].includes(def.effect.kind) ? 'Whole-check phase, once per scored check after all piece activations (including Red Head) and before points rounding; conditions use actual post-move board state; held-card order applies.'
        : 'For each matching participating checker, after its base, Edition and Aura effects; held-card order applies. Red Head repeats eligible effects for its checker.',
    target: 'Owned Master Card instance; cap 5.', risk: `Rarity: ${def.rarity}. Buy $${def.price}; sell exact instance for $${def.sellPrice}. ${def.packEligible ? 'Master Pack eligible.' : 'No Master Pack output is enabled.'}${def.status === 'blocked' ? ' Legacy prototype; not offered.' : ''}`,
    status: def.status === 'eligible' ? 'live' : 'legacy-only', ...('previousNames' in def ? { previousNames: def.previousNames } : {}), evidence: def.source ?? undefined });
  for (const [name, definition] of Object.entries(CONSUMABLE_DEFINITIONS)) {
    const offer = SHOP_OFFERS.find((item) => item.kind === 'consumable' && item.consumable === name);
    const packFamilies = Object.entries(PACK_FAMILY_DEFINITIONS).filter(([, pack]) => pack.reveals.some((pair) => pair.includes(name as Consumable))).map(([, pack]) => pack.name);
    const availability = offer ? `Regular market offer: $${offer.price}; held-card cap is two.` : packFamilies.length ? `Available from ${packFamilies.join(' / ')}; held-card cap is two.` : 'Not currently offered; held-card cap is two.';
    entries.push({ id: `consumable-${name}`, section: 'Consumables', name, effect: definition.effect, timing: definition.timing, target: definition.target, risk: `${availability} ${definition.risk}`, status: 'prototype' });
  }
  for (const voucher of VOUCHER_OFFERS) {
    entries.push({ id: voucher.id === 'savings-voucher' ? 'voucher-savings-mark' : `voucher-${voucher.id}`, section: 'Vouchers', name: voucher.name,
      effect: 'Prototype effect disabled; original Ticket source effect, cost, rarity, and eligibility remain unresolved.',
      timing: 'Unavailable for new generation, purchase, or grant. Legacy saved flags are preserved without applying an effect.',
      target: 'Unresolved.', risk: 'Prior effects already applied to old saves cannot be reconstructed from available state.', status: 'prototype' });
  }
  const typeOdds = Object.entries(SHOP_TYPE_WEIGHTS).map(([name, weight]) => `${name} ${weight}%`).join(', ');
  const rarityOdds = Object.entries(SHOP_RARITY_WEIGHTS).map(([type, weights]) => `${type}: common ${weights.common}%, uncommon ${weights.uncommon}%, rare ${weights.rare}%`).join('; ');
  entries.push({ id: 'shop-odds', section: 'Shop', name: 'Regular market offer odds', effect: `Provisional hierarchical odds. First choose type (${typeOdds}); then rarity conditional on type (${rarityOdds}); then uniform among eligible offers in that bucket. Item chance = type chance × conditional rarity chance ÷ eligible bucket size.`, timing: 'Each regular slot; no replacement within a generated shop.', target: 'Eligible regular offers only; protected packs and vouchers are excluded.', risk: 'Empty buckets are removed and remaining weights renormalized at each level. Later slots are conditional on earlier offers being removed. Provisional weights.', status: 'prototype' });
  for (const [family, pack] of Object.entries(PACK_FAMILY_DEFINITIONS)) {
    const prefix = family === 'cards-of-chess' ? 'Cards of Chess:' : `${family[0].toUpperCase()}${family.slice(1)}:`;
    const contents = (Object.keys(CONSUMABLE_DEFINITIONS) as Consumable[]).filter((item) => item.startsWith(prefix) && item !== 'Recruitment: Reserve Knight' && item !== 'Cards of Chess: Sacrifice Pair' && item !== 'Cards of Chess: Sacrifice Trio').join(', ');
    const prototypeSubstitution = family === 'recruitment' || family === 'strategy';
    const effect = family === 'chaturanga' ? PACK_OFFER.description : prototypeSubstitution
      ? `${pack.description} Revival prototype substitution; not an original pack family.`
      : pack.description;
    entries.push({ id: `pack-${family}`, section: 'Packs', name: pack.name, effect, timing: 'Protected seeded slot; pack size independently chooses 3 or 5 real offers and allows 1 or 2 picks.',
      target: contents || 'No eligible current item; pack cannot be opened.', risk: `Costs by size: ${PACK_SIZE_DEFINITIONS.map((size) => `${size.name} $${size.price}`).join(', ')}; slot-specific offer/reveal persists through save and reroll; skip does not refund. Held-card cap is two.`, status: 'prototype',
      ...(family === 'chaturanga' ? { previousNames: ['Chaturanga Pack'], evidence: 'Pack family role follows the legacy Pack catalog; contents are current original prototype items.' } : {}) });
  }
  entries.push(...legacyEntries);
  return entries;
}

const legacyEntries: FieldGuideEntry[] = [
  { id: 'legacy-master-pack', section: 'Legacy / planned', name: 'Master Pack', effect: 'Legacy catalog name for a pack family; not implemented in the browser market.', timing: 'Not active.', target: 'Planned pack family.', risk: 'No current offer or effect.', status: 'legacy-only', previousNames: ['MC'], evidence: 'Consumables.cs Pack catalog.' },
  { id: 'planned-cardsofchess', section: 'Legacy / planned', name: 'The Cards of Chess · remaining legacy catalog', effect: 'Sacrifice! applies Purple; Deja Vu applies Red; Apocalypse creates two pieces; Greed destroys three pieces for $25 total. Pair/Trio reserve-target effects remain unavailable under no-reserve rules; other branches require source review.', timing: 'Use only supported card effects.', target: 'Exact non-king ID or two legal vacant setup squares.', risk: 'Purple Head capture rewards are not wired; other catalog branches remain unresolved.', status: 'planned', previousNames: ['CC'], evidence: 'Consumables.cs 76–83 maps Sacrifice! to Purple and Deja Vu to Red; owner resolved Greed payout on Dec 22, 2026.' },
  { id: 'planned-chaturanga', section: 'Legacy / planned', name: 'Chaturanga Cards · remaining legacy catalog', effect: 'Tempered Training and Laminated Polish are current prototype utilities. Other legacy Tarot-equivalent actions are not implemented in the browser.', timing: 'Targeted use in shop; remaining items are not active.', target: 'One eligible non-king piece ID with an empty matching modifier slot.', risk: 'Legacy actions have defects and edition definitions are unavailable; no additional effect is claimed.', status: 'planned', evidence: 'Consumables.cs family header and card definitions.' },
  { id: 'planned-packs', section: 'Legacy / planned', name: 'Original source pack-family labels', effect: 'Original source labels: MC (Master Card), CC (The Cards of Chess), Chaturanga, Piece, and CV (Evolution Pack). Revival Recruitment and Strategy are prototype substitutions, not original family names; source-to-runtime output mapping remains unresolved.', timing: 'Historical labels only; no additional source output behavior is claimed.', target: 'Source-named pack families; current revival substitutions are listed separately.', risk: 'The original pack implementation is malformed and does not establish all typed outputs.', status: 'legacy-only', previousNames: ['MC'], evidence: 'Consumables.cs:338–370.' },
];
