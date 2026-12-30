import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { CHECK_CATEGORIES, type CheckCategory, type CheckScoreBreakdown } from './checkScore';
import { classifyCheckMove, type CheckTag } from './classifyCheck';
import { calculateCheckScore, MASTER_CARD_DEFINITIONS, MASTER_CARD_IDS, MASTER_CARD_REGISTRY, PIECE_AURAS, PIECE_EDITIONS, PIECE_HEADS, type MasterCardId, type MasterCardProgress, type PieceAuraId, type PieceEditionId, type PieceHeadId } from './scoreEngine';
import { consumeSeed, seededValue } from './seeded';
import { checkAllowanceBonusFor, consumableCapacityFor, effectiveAnteReductionFor, interestCapFor, masterCardCapacityFor, moveAllowanceBonusFor, ordinaryShopSlotsFor, rerollBaseCostFor, skynetMovePenaltyFor, ticketDefinition, ticketMerchandisePrice, ticketOfferFor, timeMachineCheckPenaltyFor, type TicketId } from './tickets';
import { completeEncounterClockMove, startEncounterClock, stopEncounterClock, settleEncounterClock, type EncounterClock } from './clock';
import { advanceBoss, bossById, bossCheckAllowance, bossForOrdinal, bossForRunOrdinal, bossForEffectiveVisit, bossGoalForEncounter, bossMoveAllowance, bossOpponentPieces, bossPoolForOrdinal, bossReward, initialBossState, type BossId, type BossOrderOverride, type BossState, type BossTactic } from './bosses';
import { CONFIGURED_ANTE_COUNT, CONFIGURED_ENCOUNTER_COUNT, MAX_PHYSICAL_ENCOUNTER_COUNT, encounterAt, encounterAtEffectiveDifficulty, nextEncounter, nextEncounterAtEffectiveDifficulty } from './progression';
import { addPackPiecesAt, benchPiece, buildEncounterPosition, clonePiece, clonePieceAt, clonePiecesAt, createInitialArmy, currentPurchaseValue, deployPiece, destroyReservePiece, recoverCapturedPieces, recruitTemperedRook, repositionDeployedPiece, rosterCount, sellReservePiece, type Army, type MoveIdentityInput, applyMoveIdentity, PIECE_BASE_CHIPS, TEMPERED_ROOK, validateArmy } from './army';

export const MATCHES = ['Your Friend', 'Your Enemy', 'Boss'] as const;
export type MatchName = typeof MATCHES[number];
export type RunPhase = 'prep' | 'playing' | 'cashout' | 'shop' | 'pack' | 'won' | 'lost';
export type EngineOutcome = 'live' | 'checkmate' | 'draw';
export type RunTurn = 'player' | 'engine' | 'engine-error' | 'done';
export const CHESSVOLUTION_CARDS = [
  { name: 'Chaturanji', category: 'Direct Check' }, { name: 'Chaturanga', category: 'Capture Bonus' }, { name: 'Courier Chess', category: 'Double Check' },
  { name: 'Shatranj', category: 'Discovered Check' }, { name: 'Xiangqi', category: 'Promotion Check' }, { name: 'Shogi', category: 'Castling Check' },
  { name: 'Makruk', category: 'Cross Check' }, { name: 'Sittuyin', category: 'En Passant Check' },
] as const satisfies readonly { name: string; category: CheckCategory['name'] | 'Capture Bonus' }[];
export const SECRET_CHESSVOLUTION_CARDS = [
  { name: 'Grant Acedrex', category: 'Singly Disambiguated Check' },
  { name: 'Short Assize', category: 'Doubly Disambiguated Check' },
  { name: 'Tamerlane', category: 'Doubly Disambiguated Bishop Capture Mate' },
] as const satisfies readonly { name: string; category: CheckCategory['name'] }[];
export type SecretCheckCategory = typeof SECRET_CHESSVOLUTION_CARDS[number]['category'];
type ChessvolutionStudy = `Chessvolution: ${typeof CHESSVOLUTION_CARDS[number]['name']} Study` | `Chessvolution: ${typeof SECRET_CHESSVOLUTION_CARDS[number]['name']} Study`;
type LegacyChessvolutionStudy = `Chessvolution: ${CheckCategory['name']} Study`;
export type PackFamily = 'recruitment' | 'strategy' | 'chessvolution' | 'chaturanga' | 'cards-of-chess' | 'master-cards' | 'piece-pack';
export type Consumable = 'Chessvolution: Chaturanga' | 'Chaturanga: Pollution' | 'Chaturanga: The Prodigy' | 'Chaturanga: The Wheat and Chessboard Problem' | 'Chaturanga: King Shirham' | 'Chaturanga: The Turk' | 'Chaturanga: The Gambler' | 'Chaturanga: Magnetic' | 'Chaturanga: Direct Study' | 'Chaturanga: Capture Study' | 'Chaturanga: Knight Drill' | 'Chaturanga: Tempered Training' | 'Chaturanga: Laminated Polish' | 'Chaturanga: The Princess' | 'Chaturanga: The Copier' | 'Chaturanga: Spanish Royal Coffers' | 'Chaturanga: Swiss Gold Reserves' | 'Chaturanga: Sissa the Inventor' | 'Chaturanga: Time' | 'Cards of Chess: Royalty' | 'Cards of Chess: Double Trouble' | 'Cards of Chess: Ascension' | 'Cards of Chess: Cassia the God of Chess' | 'Cards of Chess: Gold' | 'Cards of Chess: Sacrifice!' | 'Cards of Chess: Talent' | 'Cards of Chess: Deja Vu' | 'Cards of Chess: Greed' | 'Cards of Chess: Sacrifice Pair' | 'Cards of Chess: Sacrifice Trio' | 'Cards of Chess: Apocalypse' | 'Recruitment: Tempered Rook' | 'Recruitment: Reserve Knight' | 'Strategy: Rook Tempering' | 'Strategy: Knight Drill' | 'Strategy: File Scholar' | 'Strategy: Capture Focus' | ChessvolutionStudy | LegacyChessvolutionStudy;
export type RoyaltyModifier = { readonly slot: 'edition'; readonly id: PieceEditionId } | { readonly slot: 'aura'; readonly id: PieceAuraId } | { readonly slot: 'head'; readonly id: PieceHeadId };
export const ROYALTY_MODIFIER_POOL: readonly RoyaltyModifier[] = [
  ...Object.keys(PIECE_EDITIONS).map((id) => ({ slot: 'edition' as const, id: id as PieceEditionId })),
  ...Object.keys(PIECE_AURAS).map((id) => ({ slot: 'aura' as const, id: id as PieceAuraId })),
  ...Object.keys(PIECE_HEADS).map((id) => ({ slot: 'head' as const, id: id as PieceHeadId })),
];
export type PackSizeId = 'normal' | 'jumbo' | 'mega' | 'legacy';
export interface MasterCardPackOffer { id: string; cardId: MasterCardId }
export type PackPieceType = Exclude<PieceSymbol, 'k'>;
export interface PiecePackOffer { id: string; pieceType: PackPieceType }
export interface PiecePackSelection { offer: PiecePackOffer; square: Square }
export interface ProtectedPackSlot {
  id: string; family: PackFamily; sizeId: PackSizeId; price: number; status: 'sealed' | 'open' | 'sold';
  offers: readonly Consumable[]; choice: Consumable | null; choices: readonly Consumable[];
  /** Master Pack has its own typed offer and choice arrays; legacy consumable packs keep their serialized shape. */
  masterOffers?: readonly MasterCardPackOffer[]; masterChoice?: MasterCardPackOffer | null; masterChoices?: readonly MasterCardPackOffer[];
  /** Piece Pack records typed offers and explicit setup-square choices. */
  pieceOffers?: readonly PiecePackOffer[]; pieceChoice?: PiecePackSelection | null; pieceChoices?: readonly PiecePackSelection[];
}
export const CONSUMABLE_DEFINITIONS: Readonly<Record<Consumable, { readonly effect: string; readonly timing: string; readonly target: string; readonly risk: string }>> = {
  'Chessvolution: Chaturanga': { effect: 'Raises the independent Capture bonus one level.', timing: 'Use in shop; applies to future checking captures.', target: 'Capture bonus level.', risk: 'One use; no primary Capture Check category.' },
  'Chaturanga: Direct Study': { effect: 'Raises Direct Check one category level.', timing: 'Use in shop; applies to future checks.', target: 'Direct Check level.', risk: 'Prototype study; no target selection or rollback after use.' },
  'Chaturanga: Capture Study': { effect: 'Raises Capture Check one category level.', timing: 'Use in shop; applies to future checks.', target: 'Capture Check level.', risk: 'Prototype study; no target selection or rollback after use.' },
  'Chaturanga: Knight Drill': { effect: 'Adds a permanent +2 chips to checking knights.', timing: 'Use in shop; applies to future checks.', target: 'Run-wide checking knight contribution.', risk: 'Prototype permanent bonus; distinct from owning a Knight Drill Master Card.' },
  'Chaturanga: Tempered Training': { effect: 'Applies the Tempered edition (+2 checker chips) to one eligible non-king piece instance.', timing: 'Choose a target in the shop; applies to future checks.', target: 'One roster piece with an empty edition slot.', risk: 'Consumes the held card only after a valid target is selected; the modifier stays on that piece ID.' },
  'Chaturanga: Laminated Polish': { effect: 'Applies the Laminated aura (+10 additive multiplier) to one eligible non-king piece instance.', timing: 'Choose a target in the shop; applies to future checks.', target: 'One roster piece with an empty aura slot.', risk: 'Consumes the held card only after a valid target is selected; the aura stays on that piece ID.' },
  'Chaturanga: The Princess': { effect: 'Applies the Glass edition to one eligible non-king piece instance.', timing: 'Choose a target in the shop; applies to future checks.', target: 'One roster piece with an empty edition slot.', risk: 'Source effect; the piece can permanently shatter on a safe scoring check.' },
  'Chaturanga: The Gambler': { effect: 'Applies the Glitched edition to one eligible non-king piece instance.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Each committed scored checker activation independently rolls 1-in-25 for +$15 and 1-in-25 for +30 additive multiplier; source-name mapping is owner-confirmed.' },
  'Chaturanga: Magnetic': { effect: 'Applies the Magnetic edition to one eligible non-king piece instance.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Adds +3 multiplier per participating checker activation; the source name-to-index correction is owner-confirmed.' },
  'Chaturanga: The Prodigy': { effect: 'Creates one random eligible implemented Master Card as a fresh owned instance.', timing: 'Use in prep, shop, or a valid player turn.', target: 'Current eligible Master Pack output pool.', risk: 'The draw does not exclude owned cards or redraw; if its one result is already owned or capacity is full, the card and random state are unchanged.' },
  'Chaturanga: Pollution': { effect: 'Applies the Plastic edition (+15 chips per participating checker activation) to one eligible non-king piece instance.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Pack-only source card; no standalone price. Consumed only after a valid target is selected.' },
  'Chaturanga: The Wheat and Chessboard Problem': { effect: 'Applies the Ancient edition (×2 chips per participant activation with a 20% shatter roll) to one eligible non-king piece.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Available through the Chaturanga pack; no standalone price is inferred. A successful safe shatter permanently destroys the piece after its current activation.' },
  'Chaturanga: King Shirham': { effect: 'Applies the Gold edition to one eligible non-king piece; that surviving live piece earns $3 on a genuine encounter win.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Source-mapped Chaturanga pack item only; no standalone offer or extra odds were added.' },
  'Chaturanga: The Turk': { effect: 'Applies the Metal edition to one eligible non-king piece; each surviving live White Metal piece multiplies the scored check by ×2 once in the in-hand phase.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty edition slot.', risk: 'Source-mapped Chaturanga pack item only; Metal is not repeated by Red Head.' },
  'Cards of Chess: Gold': { effect: 'Applies the Gold Head to one eligible non-king piece; that surviving live piece earns $3 on a genuine encounter win.', timing: 'Use in prep, shop, or a valid White player turn.', target: 'One owned non-king piece with an empty Head slot.', risk: 'Source-mapped Cards of Chess pack item only; no standalone offer or extra odds were added.' },
  'Chaturanga: The Copier': { effect: 'Creates one copy of the last successfully used eligible Chaturanga or Chessvolution card.', timing: 'Use in prep, shop, or a valid player turn.', target: 'Last-used eligible family card; cannot copy itself.', risk: 'No effect if history is absent or held capacity cannot fit the copy.' },
  'Chaturanga: Spanish Royal Coffers': { effect: 'Adds the total sell value of held Master Cards to cash without selling them.', timing: 'Use in prep, shop, or a valid player turn.', target: 'All currently held Master Cards.', risk: 'Cash only; inventory is unchanged.' },
  'Chaturanga: Swiss Gold Reserves': { effect: 'Adds up to $15, limited by the cash currently held.', timing: 'Use in prep, shop, or a valid player turn.', target: 'Current bankroll.', risk: 'Does not set the bankroll to $15.' },
  'Chaturanga: Sissa the Inventor': { effect: 'Consumes itself, then creates up to two distinct eligible Chaturanga cards as held capacity permits.', timing: 'Use in prep, shop, or a valid player turn.', target: 'Eligible Chaturanga rewards, excluding pack-only Ascension and other held cards.', risk: 'Uses only available eligible cards and remaining hand space after Sissa is consumed.' },
  'Chaturanga: Time': { effect: 'Consumes itself, then creates up to two distinct eligible visible Chessvolution cards as held capacity permits.', timing: 'Use in prep, shop, or a valid player turn.', target: 'Current Chessvolution family pack pool, excluding other held cards.', risk: 'Uses only available eligible cards and remaining hand space after Time is consumed.' },
  'Cards of Chess: Royalty': { effect: 'Sacrifices one random owned non-King piece and adds a Queen and a Rook, each with one independently random supported Edition, Aura, or Head.', timing: 'Use during prep or in the market after selecting two setup squares and confirming.', target: 'Two distinct vacant legal setup squares on ranks 1–3.', risk: 'Atomic transaction. Cancel, invalid squares, insufficient capacity, or invalid resulting position preserves the card, army, and random state.' },
  'Cards of Chess: Double Trouble': { effect: 'Keeps one random held Master Card, creates a fresh independent instance with the same Aura and current progress, and destroys the other held cards.', timing: 'Use during prep or in the market.', target: 'At least one held Master Card and one open Master Card slot.', risk: 'No sale proceeds. The chosen effect may be duplicated, including a Legendary already owned; this does not create a previously unowned Legendary.' },
  'Cards of Chess: Cassia the God of Chess': { effect: 'Raises all ten check-category levels and the independent Capture Bonus level by one.', timing: 'Use in prep, shop, or on a stable White turn.', target: 'All defined category levels plus Capture Bonus.', risk: 'Does not change hidden-category offer policy or count as a Chessvolution use.' },
  'Cards of Chess: Ascension': { effect: 'Creates one random eligible unowned Legendary Master Card.', timing: 'Use in prep, shop, or on a stable White turn.', target: 'An unowned Legendary Master Card and an open Master Card slot.', risk: 'If no eligible unowned Legendary or Master Card capacity is unavailable, the card, inventory, cash, and random state are preserved.' },
  'Cards of Chess: Sacrifice!': { effect: 'Applies the Purple Head to one eligible non-king piece; on that piece’s actual capture by Black, creates one random eligible Chaturanga card, excluding pack-only Ascension.', timing: 'Use in prep or shop; reward is committed with the actual Black capture event.', target: 'One owned non-king piece with an empty Head slot.', risk: 'Non-pack Chaturanga reward pool only; full consumable capacity skips the reward without advancing its random stream.' },
  'Cards of Chess: Talent': { effect: 'Applies the Blue Head to one eligible non-king piece; on a genuine encounter win, each surviving live White Blue Head grants the Chessvolution study matching the last actual scored check.', timing: 'Use in prep or shop; rewards are committed before cashout and appear in the next shop.', target: 'One owned non-king piece with an empty Head slot.', risk: 'No draw, skip, or loss reward. A win with no scored-check category grants nothing; held-consumable capacity is respected.' },
  'Cards of Chess: Deja Vu': { effect: 'Applies the Red Head to one eligible non-king piece instance.', timing: 'Choose a target in the shop.', target: 'One owned non-king piece without a Head.', risk: 'Source-named Cards of Chess effect; adds the implemented Red Head scoring effect.' },
  'Cards of Chess: Greed': { effect: 'Permanently destroys three randomly selected eligible non-king pieces and pays $25 total.', timing: 'Use during prep or shop.', target: 'Three active owned non-king pieces.', risk: 'Irreversible. Source loop payout was corrected by owner to one $25 payment total.' },
  'Cards of Chess: Sacrifice Pair': { effect: 'Permanently destroys two distinct reserve non-king pieces and pays $10.', timing: 'In shop, after explicit confirmation.', target: 'Exactly two distinct eligible reserve pieces.', risk: 'Destructive and irreversible; no charge/reward/card consumption unless every target is eligible and confirmed. Provisional payout.' },
  'Cards of Chess: Sacrifice Trio': { effect: 'Permanently destroys three distinct reserve non-king pieces and pays $18.', timing: 'In shop, after explicit confirmation.', target: 'Exactly three distinct eligible reserve pieces.', risk: 'Destructive and irreversible; no reward/card consumption unless every target is eligible and confirmed. Provisional payout.' },
  'Cards of Chess: Apocalypse': { effect: 'Creates two distinct copies of one eligible owned non-king piece instance.', timing: 'Use in prep after choosing a target and two vacant squares.', target: 'One owned non-king and two distinct vacant legal setup squares.', risk: 'Both copies commit atomically; failure leaves the card and army unchanged.' },
  'Recruitment: Tempered Rook': { effect: 'Adds a Tempered Rook to an explicitly selected vacant setup square.', timing: 'Use in shop after buying a Recruitment pack.', target: 'Roster capacity below cap and vacant legal square.', risk: 'Pack charge covers the item; no extra charge on use.' },
  'Recruitment: Reserve Knight': { effect: 'Unavailable: reserve pieces are not part of the approved rules.', timing: 'Not usable.', target: 'None.', risk: 'Held card is retained.' },
  'Strategy: Rook Tempering': { effect: 'Adds a Rook Tempering Master Card (+2 chips when a Rook checks).', timing: 'Use in shop.', target: 'Master Card cap below five and effect not already owned.', risk: 'Held card stays available if inventory is full or duplicate.' },
  'Strategy: Knight Drill': { effect: 'Adds a Knight Drill Master Card (+2 chips when a Knight checks).', timing: 'Use in shop.', target: 'Master Card cap below five and effect not already owned.', risk: 'Held card stays available if inventory is full or duplicate.' },
  'Strategy: File Scholar': { effect: 'Adds a File Scholar Master Card (+2 multiplier on discovered checks).', timing: 'Use in shop.', target: 'Master Card cap below five and effect not already owned.', risk: 'Held card stays available if inventory is full or duplicate.' },
  'Strategy: Capture Focus': { effect: 'Adds a Capture Focus Master Card (×1.5 chips on capture checks).', timing: 'Use in shop.', target: 'Master Card cap below five and effect not already owned.', risk: 'Held card stays available if inventory is full or duplicate.' },
  ...Object.fromEntries(CHESSVOLUTION_CARDS.map(({ name, category }) => [`Chessvolution: ${name} Study`, { effect: `Raises ${category} one category level.`, timing: 'Use in shop; applies to future checks.', target: `${category} level.`, risk: 'Source-named one-use category upgrade; owned level persists across encounters.' }])) as Record<ChessvolutionStudy, { readonly effect: string; readonly timing: string; readonly target: string; readonly risk: string }>,
  ...Object.fromEntries(SECRET_CHESSVOLUTION_CARDS.map(({ name, category }) => [`Chessvolution: ${name} Study`, { effect: `Raises ${category} one category level.`, timing: 'Use after this secret category has been discovered; applies to future checks.', target: `${category} level.`, risk: 'Owner-approved discovery unlock; hidden from the normal catalog until discovered in this run.' }])) as Record<ChessvolutionStudy, { readonly effect: string; readonly timing: string; readonly target: string; readonly risk: string }>,
  ...Object.fromEntries(CHECK_CATEGORIES.filter((category) => !CHESSVOLUTION_CARDS.some((card) => card.category === category.name)).map((category) => [`Chessvolution: ${category.name} Study`, { effect: `Legacy save alias: raises ${category.name} one category level.`, timing: 'Use in shop; applies to future checks.', target: `${category.name} level.`, risk: 'Retained only for saved inventory compatibility; not a current offer.' }])) as Record<LegacyChessvolutionStudy, { readonly effect: string; readonly timing: string; readonly target: string; readonly risk: string }>,
};
export interface MasterCardInstance { id: string; cardId: MasterCardId; progress?: MasterCardProgress; auraId?: PieceAuraId }
export interface GlassShatterMutation { eventId: string; pieceId: string; square: Square; startSquare: Square; ply: number; editionId?: 'glass' | 'ancient' }
export type ShopOffer =
  | { id: string; name: string; price: number; description: string; kind: 'category'; category: 'Direct Check' }
  | { id: string; name: string; price: number; description: string; kind: 'piece-bonus'; piece: 'rook' | 'knight'; bonus: number; cardId?: MasterCardId; auraId?: PieceAuraId; skipTagAuraRewardOfferId?: string }
  | { id: string; name: string; price: number; description: string; kind: 'consumable'; consumable: Consumable }
  | { id: string; name: string; price: number; description: string; kind: 'recruit'; definitionId: 'tempered-rook' }
  | { id: string; name: string; price: number; description: string; kind: 'master-card'; cardId: MasterCardId; skipTagRewardOfferId?: string; auraId?: PieceAuraId; skipTagAuraRewardOfferId?: string };

function masterCardShopOffer(cardId: MasterCardId): ShopOffer {
  const definition = MASTER_CARD_REGISTRY[cardId];
  const base = { id: cardId, name: `Master Card · ${definition.name}`, price: definition.price, description: definition.description };
  if (definition.effect.kind === 'matching-chips' && definition.effect.piece === 'r') return { ...base, kind: 'piece-bonus', piece: 'rook', bonus: definition.effect.amount, cardId };
  if (definition.effect.kind === 'matching-chips' && definition.effect.piece === 'n') return { ...base, kind: 'piece-bonus', piece: 'knight', bonus: definition.effect.amount, cardId };
  return { ...base, kind: 'master-card', cardId };
}
const MASTER_CARD_SHOP_OFFERS: readonly ShopOffer[] = MASTER_CARD_IDS.map(masterCardShopOffer);

export type SkipTagId = 'bounty' | 'fast-track' | 'treasury' | 'check-scholar' | 'change-opponent' | 'royal-favor' | 'fresh-market' | 'reinforcements' | 'chaturanga-pack' | 'evolution-pack' | 'masterclass' | 'ancient-knowledge' | 'rising-star' | 'grandmaster' | 'enchanted-master';
export const SKIP_TAG_VISIBLE_CATEGORIES = CHECK_CATEGORIES.filter((category) => category.name !== 'Doubly Disambiguated Bishop Capture Mate');
export type SkipTagCategory = typeof SKIP_TAG_VISIBLE_CATEGORIES[number]['name'];
export interface SkipTagOffer { readonly id: string; readonly encounterIndex: number; readonly tagId: SkipTagId; readonly category?: SkipTagCategory; readonly replacementBossId?: BossId }
export interface SkipTagReceipt { readonly offerId: string; readonly encounterIndex: number; readonly tagId: SkipTagId; readonly cashBefore: number; readonly cashDelta: number; readonly bountyEarned: boolean; readonly category?: SkipTagCategory; readonly replacementBossId?: BossId; readonly masterCardRewardId?: MasterCardId; readonly auraId?: PieceAuraId; readonly assignedShopOfferId?: string }
export const SKIP_TAG_DEFINITIONS: Readonly<Record<SkipTagId, { readonly name: string; readonly effect: string; readonly status: 'live' | 'deferred' }>> = Object.freeze({
  bounty: { name: 'Bounty', effect: 'Earn $25 after this ante’s Boss is genuinely cleared.', status: 'live' },
  'fast-track': { name: 'Fast Track', effect: 'Gain $5 for each ordinary encounter you skip, including this one.', status: 'live' },
  treasury: { name: 'Treasury', effect: 'Double current cash, adding up to $40 on this skip.', status: 'live' },
  'check-scholar': { name: 'Check Scholar', effect: 'Raise one visible check category by 3 levels.', status: 'live' },
  'change-opponent': { name: 'Change of Opponent', effect: 'Replace this ante’s revealed Boss with another Boss from the same tier.', status: 'live' },
  'royal-favor': { name: 'Royal Favor', effect: 'Ordinary initial shop offers and sealed packs are free in the next actual shop only. Tickets and rerolled offers are excluded.', status: 'live' },
  'fresh-market': { name: 'Fresh Market', effect: 'The first ordinary reroll in the next actual shop is free. Packs and Tickets are unaffected.', status: 'live' },
  reinforcements: { name: 'Reinforcements', effect: 'Open a free Mega Piece Pack immediately after skipping.', status: 'live' },
  'chaturanga-pack': { name: 'Chaturanga', effect: 'Open a free Mega Chaturanga Pack immediately after skipping.', status: 'live' },
  'evolution-pack': { name: 'Evolution', effect: 'Open a free Mega Evolution Pack immediately after skipping.', status: 'live' },
  masterclass: { name: 'Masterclass', effect: 'Open a free Mega Master Pack immediately after skipping.', status: 'live' },
  'ancient-knowledge': { name: 'Ancient Knowledge', effect: 'Open a free Normal Cards of Chess Pack immediately after skipping.', status: 'live' },
  'rising-star': { name: 'Rising Star', effect: 'Receive one free Uncommon Master Card in the next actual shop.', status: 'live' },
  grandmaster: { name: 'Grandmaster', effect: 'Receive one free Rare Master Card in the next actual shop.', status: 'live' },
  'enchanted-master': { name: 'Enchanted Master', effect: 'The first eligible unmodified Master Card offer in the next actual shop is free and receives one seeded Natural, Laminated, or Rainbow Aura.', status: 'live' },
});
export function isSkipTagId(value: unknown): value is SkipTagId { return value === 'bounty' || value === 'fast-track' || value === 'treasury' || value === 'check-scholar' || value === 'change-opponent' || value === 'royal-favor' || value === 'fresh-market' || value === 'reinforcements' || value === 'chaturanga-pack' || value === 'evolution-pack' || value === 'masterclass' || value === 'ancient-knowledge' || value === 'rising-star' || value === 'grandmaster' || value === 'enchanted-master'; }
export function isSkipTagCategory(value: unknown): value is SkipTagCategory { return SKIP_TAG_VISIBLE_CATEGORIES.some((category) => category.name === value); }
function deterministicSkipOpponent(seed: string, ordinal: number, encounterIndex: number, currentBossId: BossId, overrides: readonly BossOrderOverride[], excluded: ReadonlySet<BossId> = new Set(), effectiveAnte = ordinal === 7 ? 8 : Math.min(7, ordinal + 1), history: readonly BossId[] = []): BossId | undefined {
  const pool = effectiveAnte === 8 ? bossPoolForOrdinal(7) : bossPoolForOrdinal(0);
  const previous = new Set(history.filter((id) => pool.some((boss) => boss.id === id)));
  const candidates = pool.filter((boss) => boss.id !== currentBossId && !previous.has(boss.id) && !excluded.has(boss.id)).map((boss) => boss.id);
  if (!candidates.length) return undefined;
  return candidates[Math.min(candidates.length - 1, Math.floor(seededValue(seed, 'skip-opponent', encounterIndex) * candidates.length))];
}
export function createSkipTagOffers(seed: string, version: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 = 1): SkipTagOffer[] {
  const v5: readonly SkipTagId[] = ['bounty', 'fast-track', 'treasury', 'check-scholar', 'change-opponent', 'royal-favor', 'fresh-market', 'reinforcements', 'masterclass', 'chaturanga-pack', 'evolution-pack', 'ancient-knowledge'];
  const v6: readonly SkipTagId[] = [...v5, 'rising-star', 'grandmaster'];
  const tags: readonly SkipTagId[] = version === 1 ? ['bounty', 'fast-track', 'treasury'] : version === 2 ? ['bounty', 'fast-track', 'treasury', 'check-scholar', 'change-opponent'] : version === 3 ? ['bounty', 'fast-track', 'treasury', 'check-scholar', 'change-opponent', 'royal-favor', 'fresh-market'] : version === 4 ? ['bounty', 'fast-track', 'treasury', 'check-scholar', 'change-opponent', 'royal-favor', 'fresh-market', 'reinforcements', 'masterclass'] : version === 5 ? v5 : version === 6 ? v6 : [...v6, 'enchanted-master'];
  const base = Array.from({ length: version === 8 ? MAX_PHYSICAL_ENCOUNTER_COUNT : CONFIGURED_ENCOUNTER_COUNT }, (_, encounterIndex) => encounterIndex)
    .filter((encounterIndex) => encounterIndex % 3 !== 2)
    .map((encounterIndex): SkipTagOffer => {
      const tagId = tags[Math.floor(seededValue(seed, 'skip-tag-offer', encounterIndex) * tags.length)];
      const offer: SkipTagOffer = { id: `skip-tag:${seed}:${encounterIndex}`, encounterIndex, tagId };
      if (tagId === 'check-scholar') {
        const categoryIndex = Math.floor(seededValue(seed, 'skip-tag-category', encounterIndex) * SKIP_TAG_VISIBLE_CATEGORIES.length);
        return { ...offer, category: SKIP_TAG_VISIBLE_CATEGORIES[categoryIndex].name };
      }
      return offer;
    });
  if (version === 1) return base;
  const assignedByAnte = new Map<number, Set<BossId>>();
  return base.map((offer) => {
    if (offer.tagId !== 'change-opponent') return offer;
    const ante = Math.floor(offer.encounterIndex / 3) + 1;
    const ordinal = ante - 1;
    const current = bossForOrdinal(seed, ordinal).id;
    const assigned = assignedByAnte.get(ante) ?? new Set<BossId>();
    assignedByAnte.set(ante, assigned);
    const replacementBossId = deterministicSkipOpponent(seed, ordinal, offer.encounterIndex, current, [], assigned, ante);
    if (replacementBossId) assigned.add(replacementBossId);
    return replacementBossId ? { ...offer, replacementBossId } : offer;
  });
}
export function skipTagOfferFor(run: Pick<AnteRun, 'skipTagOffers'>, encounterIndex: number): SkipTagOffer | null {
  return run.skipTagOffers.find((offer) => offer.encounterIndex === encounterIndex) ?? null;
}
export function skipTagMasterCardReward(seed: string, receiptId: string, tagId: 'rising-star' | 'grandmaster'): MasterCardId | null {
  const rarity = tagId === 'rising-star' ? 'uncommon' : 'rare';
  const eligible = eligibleMasterPackCards().filter((id) => MASTER_CARD_REGISTRY[id].rarity === rarity);
  if (!eligible.length) return null;
  return eligible[Math.floor(seededValue(`${seed}:${receiptId}`, 'skip-tag-shop-reward', 0) * eligible.length)];
}
export function skipTagMasterAura(seed: string, receiptId: string): PieceAuraId {
  const auras: readonly PieceAuraId[] = ['natural', 'laminated', 'rainbow'];
  return auras[Math.floor(seededValue(`${seed}:${receiptId}`, 'skip-tag-aura', 0) * auras.length)];
}
type MasterShopOffer = Extract<ShopOffer, { kind: 'master-card' | 'piece-bonus' }>;
function isMasterShopOffer(offer: ShopOffer): offer is MasterShopOffer { return (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && !!offer.cardId; }
function skipTagMasterCardShopOffer(run: Pick<AnteRun, 'seed' | 'skipTagReceipts'>, receiptId: string): ShopOffer | null {
  const receipt = run.skipTagReceipts.find((candidate) => candidate.offerId === receiptId);
  if (!receipt || (receipt.tagId !== 'rising-star' && receipt.tagId !== 'grandmaster') || !receipt.masterCardRewardId) return null;
  const cardId = receipt.masterCardRewardId;
  const definition = MASTER_CARD_REGISTRY[cardId];
  const expectedRarity = receipt.tagId === 'rising-star' ? 'uncommon' : 'rare';
  if (!definition || definition.rarity !== expectedRarity || !definition.packEligible || definition.status !== 'eligible') return null;
  return { id: `${run.seed}:skip-master:${receipt.offerId}`, name: `${SKIP_TAG_DEFINITIONS[receipt.tagId].name} · Master Card · ${definition.name}`, price: 0,
    description: `${definition.description} Free Skip Tag reward. Normal ownership and capacity checks apply.`, kind: 'master-card', cardId, skipTagRewardOfferId: receipt.offerId };
}
function bindEnchantedMasterOffer(run: AnteRun, offers: readonly ShopOffer[]): { offers: ShopOffer[]; receipts: SkipTagReceipt[] } {
  const pending = run.pendingEnchantedMasterOfferIds;
  const clearedReceipts = run.skipTagReceipts.map((receipt) => pending.includes(receipt.offerId) ? { ...receipt, assignedShopOfferId: undefined } : receipt);
  // Process one FIFO receipt per shop generation. Later receipts remain
  // pending until a new generation after the oldest receipt is claimed.
  if (!pending.length) return { offers: [...offers], receipts: clearedReceipts };
  const receiptId = pending[0];
  const receipt = clearedReceipts.find((candidate) => candidate.offerId === receiptId);
  if (!receipt || receipt.tagId !== 'enchanted-master' || !receipt.auraId) return { offers: [...offers], receipts: clearedReceipts };
  const index = offers.findIndex((offer) => isMasterShopOffer(offer) && !('skipTagRewardOfferId' in offer && offer.skipTagRewardOfferId) && !offer.skipTagAuraRewardOfferId && offer.auraId === undefined);
  if (index < 0) return { offers: [...offers], receipts: clearedReceipts };
  const source = offers[index];
  if (!isMasterShopOffer(source)) return { offers: [...offers], receipts: clearedReceipts };
  const auraName = receipt.auraId[0].toUpperCase() + receipt.auraId.slice(1);
  const assigned: ShopOffer = { ...source, price: 0, auraId: receipt.auraId, skipTagAuraRewardOfferId: receiptId,
    description: `${source.description} Enchanted Master: free with ${auraName} Aura.` };
  const nextOffers = [...offers];
  nextOffers[index] = assigned;
  return { offers: nextOffers, receipts: clearedReceipts.map((candidate) => candidate.offerId === receiptId ? { ...candidate, assignedShopOfferId: assigned.id } : candidate) };
}
export function skipTagRewardPreview(run: Pick<AnteRun, 'cash' | 'skippedEncounters' | 'seed'>, offer: SkipTagOffer): string {
  const definition = SKIP_TAG_DEFINITIONS[offer.tagId];
  if (offer.tagId === 'bounty') return `${definition.name}: $0 now; $25 after this ante’s Boss is genuinely cleared.`;
  if (offer.tagId === 'fast-track') return `${definition.name}: +$${5 * (run.skippedEncounters + 1)} now (${run.skippedEncounters + 1} skipped encounter${run.skippedEncounters ? 's' : ''} × $5).`;
  if (offer.tagId === 'treasury') return `${definition.name}: +$${Math.min(run.cash, 40)} now (up to $40 added).`;
  if (offer.tagId === 'check-scholar') return offer.category ? `${definition.name}: +3 levels to ${offer.category}.` : `${definition.name}: category reward unavailable.`;
  if (offer.tagId === 'royal-favor') return `${definition.name}: at the next actual shop, ordinary initial offers and sealed packs cost $0; rerolled offers return to listed prices, and Tickets are excluded.`;
  if (offer.tagId === 'fresh-market') return `${definition.name}: at the next actual shop, the first ordinary reroll costs $0; later rerolls use the normal progression, and packs/Tickets are unaffected.`;
  const packSpec = skipTagPackRewardSpec(offer.tagId);
  if (packSpec) {
    const size = PACK_SIZE_DEFINITIONS.find((candidate) => candidate.id === packSpec.sizeId);
    const family = PACK_FAMILY_DEFINITIONS[packSpec.family];
    if (!size) return `${definition.name}: pack details are unavailable; no skip or reward is consumed.`;
    const familyLabel = packSpec.family === 'cards-of-chess' ? 'Cards of Chess Pack' : family.name;
    const familyShortName = family.name.replace(/^The /, '').replace(/ Pack$/, '');
    const selection = packSpec.family === 'piece-pack'
      ? `choose ${size.chooseCount} eligible piece offer(s) with distinct legal setup placements`
      : `choose ${size.chooseCount} of ${size.offerCount} eligible ${familyShortName} offer(s)`;
    return `${definition.name}: immediately open a free ${size.name} ${familyLabel}; ${selection}, or skip the reward. Then return to prep.`;
  }
  if (offer.tagId === 'rising-star' || offer.tagId === 'grandmaster') {
    const cardId = skipTagMasterCardReward(run.seed, offer.id, offer.tagId);
    return cardId ? `${definition.name}: ${MASTER_CARD_REGISTRY[cardId].name}, a free ${offer.tagId === 'rising-star' ? 'Uncommon' : 'Rare'} Master Card in the next actual shop. It uses an existing offer slot; normal ownership and capacity checks still apply.` : `${definition.name}: no eligible ${offer.tagId === 'rising-star' ? 'Uncommon' : 'Rare'} Master Card is available; no reward can be claimed.`;
  }
  if (offer.tagId === 'enchanted-master') {
    const aura = skipTagMasterAura(run.seed, offer.id);
    return `${definition.name}: the first eligible unmodified Master Card offer in the next actual shop is free and receives a seeded ${aura[0].toUpperCase() + aura.slice(1)} Aura. No card is selected until the normal shop offer is generated.`;
  }
  const replacement = offer.replacementBossId ? bossById(offer.replacementBossId) : null;
  return replacement ? `${definition.name}: replace the revealed Boss with ${replacement.name} (${replacement.pool === 'final' ? 'final' : 'regular'} tier).` : `${definition.name}: replacement Boss unavailable.`;
}
export interface CashOutBreakdown { base: number; unusedMoves: number; interest: number; cashoutVoucherBonus: number; pawnBrokerBonus: number; dividendBonus: number; bossBonus: number; goldEditionBonus: number; goldHeadBonus: number; skipTagBountyBonus: number; glitchedEditionCashEarned: number; prePayoutBankroll: number; captureCashEarned: number | null; total: number }
export interface AnteRun {
  clock: EncounterClock | null;
  skipTagOfferVersion: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  skipTagOffers: SkipTagOffer[];
  skipTagReceipts: SkipTagReceipt[];
  pendingSkipBountyOfferIds: string[];
  pendingRoyalFavorOfferIds: string[];
  pendingFreshMarketOfferIds: string[];
  pendingSkipMasterCardOfferIds: string[];
  shopSkipMasterCardOfferIds: string[];
  consumedSkipMasterCardOfferIds: string[];
  pendingEnchantedMasterOfferIds: string[];
  consumedEnchantedMasterOfferIds: string[];
  /** Skip Tag IDs applied at the current shop; individual receipts remain in skipTagReceipts. */
  shopRoyalFavorOfferIds: string[];
  shopFreshMarketOfferIds: string[];
  shopInitialOfferIds: string[];
  shopFreePackSlotIds: string[];
  shopRoyalFavorApplicationCount: number;
  freshMarketRerollAvailable: boolean;
  paidRerollsThisShop: number;
  /** Return destination for the currently open typed pack; prep marks a Skip Tag reward. */
  packReturnPhase: 'shop' | 'prep' | null;
  /** Stable Skip Tag offer ID for the active or just-resolved pack reward. */
  skipPackRewardOfferId: string | null;
  skippedEncounters: number;
  ante: number;
  seed: string;
  randomCounters: import('./seeded').RandomCounters;
  encounterIndex: number;
  encounterStartFen: string;
  /** Exact latest committed legal board, or null when an older save lacks evidence. */
  currentBoardFen: string | null;
  encounterStartBoardIds: Record<string, string> | null;
  blackMovedPieceIds: readonly string[] | null;
  army: Army;
  boardIds: Record<string, string>;
  match: MatchName;
  phase: RunPhase;
  turn: RunTurn;
  processedEventIds: readonly string[];
  score: number;
  checksLeft: number;
  goal: number;
  movesLeft: number;
  moveAllowance: number;
  /** Next Punisher Boss Black-turn slot: 0–2 unrestricted, 3–4 ordinary. */
  punisherCyclePosition: number;
  /** Latest successfully scored moved-piece type, for Hou Yifan's encounter history. */
  lastScoredCheckPieceType: import('chess.js').PieceSymbol | null;
  houYifanSwitchCount: number | null;
  ordinaryQuietWhiteMovesThisEncounter: number | null;
  whitePieceLossesThisEncounter: number | null;
  whitePieceLossEventIds: readonly string[];
  /** Last committed White move number that gave check, including suppressed checks. */
  lastCheckingWhiteMoveNumber: number | null;
  /** False only when a legacy save's PGN cannot establish complete encounter check history. */
  whiteCheckHistoryComplete: boolean;
  /** Null means a legacy active encounter has no authoritative castle history. */
  castledThisEncounter: boolean | null;
  /** Null means a legacy save has no reliable list of promoted White identities. */
  promotedWhitePieceIds: readonly string[] | null;
  /** Encounter index whose actual Glass shatter already paid Shatter Insurance. */
  shatterInsurancePaidEncounterIndex: number | null;
  cash: number;
  /** Capture income credited at capture time. Null means a legacy save did not track it separately. */
  captureCashEarned: number | null;
  glitchedCashEarned: number;
  glitchedCashEventIds: string[];
  /** Check Tax income credited at score commit; cumulative and already held in cash. */
  checkTaxEarned: number;
  /** Stable player event IDs already paid by Check Tax, independent of the bounded general event cache. */
  checkTaxEventIds: readonly string[];
  /** Capture Rebate income already held in cash; capped and reset per encounter. */
  captureRebateEarned: number;
  /** Stable capture event IDs already paid by Capture Rebate in the current encounter. */
  captureRebateEventIds: readonly string[];
  cashOut: number;
  cashOutBreakdown: CashOutBreakdown | null;
  cashOutCollected: boolean;
  levels: Record<string, number>;
  /** Counts of committed scored checks by primary category. Legacy saves can mark their earlier history incomplete. */
  categoryPlayCounts: Record<string, number>;
  categoryCountsComplete: boolean;
  /** Committed checking captures used to rank the Capture Bonus Chessvolution study. */
  scoredCaptureChecks: number;
  /** False for older saves that predate the dedicated capture-study counter. */
  scoredCaptureChecksComplete: boolean;
  /** Secret categories discovered by an actually scored check in this run. */
  discoveredSecretCheckCategories: readonly SecretCheckCategory[];
  permanentPieceChipBonus: { rook: number; knight: number };
  masterCards: readonly MasterCardInstance[];
  voucherRedeemed: boolean;
  anteVoucherOfferId: string;
  anteVoucherSold: boolean;
  /** New typed Tickets. Legacy voucher fields above are preserved independently. */
  ticketsOwned: TicketId[];
  anteTicketOfferId: TicketId | null;
  anteTicketOfferAnte: number | null;
  anteTicketOfferSold: boolean;
  consumables: Consumable[];
  /** Last successfully consumed eligible Chaturanga or Chessvolution item; legacy saves may lack this evidence. */
  lastUsedConsumable: Consumable | null;
  heldConsumableIds: string[];
  nextHeldConsumableSerial: number;
  purchasedThisShop: string[];
  offers: readonly ShopOffer[];
  rerolls: number;
  packOffers: readonly Consumable[];
  packMasterOffers: readonly MasterCardPackOffer[];
  packPieceOffers: readonly PiecePackOffer[];
  packOfferId: string;
  packOfferSold: boolean;
  packSlots: ProtectedPackSlot[];
  activePackId: string | null;
  cashoutVoucherRedeemed: boolean;
  cashoutVoucherPending: boolean;
  glassShatterMutations: GlassShatterMutation[];
  boss: BossState | null;
  /** Actual Boss identities encountered in physical visit order, preserved across effective-tier reductions. */
  bossHistory: BossId[];
  bossOrdinal: number;
  bossOrderOverrides: BossOrderOverride[];
  /** Paid Boss rerolls committed in this ante; reset only when the ante advances. */
  bossRerollsUsedThisAnte: number;
  /** Boss identities exposed by paid Ticket rerolls in this ante, excluding repeats. */
  bossRerollSeenThisAnte: BossId[];
  /** Frozen at Start match: current Boss-specific rules are bypassed for this encounter. */
  bossModifiersSuppressed: boolean;
  lastScore: CheckScoreBreakdown | null;
  message: string;
}

export const MOVES_PER_ANTE = 100;
export const FIFTY_MOVE_BOSS_ALLOWANCE = 50;
/** Existing revival placeholders; their original values have not been owner-approved. */
export const BASE_PAYOUTS = [5, 7, 9] as const;
export const UNUSED_MOVE_DIVISOR = 10;
export const UNUSED_MOVE_CAP = 4;
export const INTEREST_CAP = 5;
export const INTEREST_CASH_STEP = 5;
export const REROLL_START_COST = 5;
export const SHOP_OFFERS: readonly ShopOffer[] = [
  ...MASTER_CARD_SHOP_OFFERS,
  ...CHESSVOLUTION_CARDS.map(({ name, category }) => ({ id: `chessvolution-${name.toLowerCase().replaceAll(' ', '-')}`, name: `Chessvolution · ${name}`, price: 4, description: `Hold a source-named one-use card that raises ${category} one level.`, kind: 'consumable' as const, consumable: `Chessvolution: ${name} Study` as ChessvolutionStudy })),
  { id: 'chaturanga-princess', name: 'Chaturanga · The Princess', price: 4, description: 'Hold a one-use source effect that applies the Glass edition to an eligible piece.', kind: 'consumable', consumable: 'Chaturanga: The Princess' },
  { id: TEMPERED_ROOK.definitionId, name: TEMPERED_ROOK.displayName, price: TEMPERED_ROOK.price, description: 'Recruit one modified rook directly to a selected vacant rank 1–3 setup square. Base 5 chips plus Tempered +2.', kind: 'recruit', definitionId: TEMPERED_ROOK.definitionId },
];
export const VOUCHER_OFFER = { id: 'savings-voucher', name: 'Voucher · Savings Mark', price: 6, description: 'Prototype effect: permanently raises the capped cash interest by $1 per match.' } as const;
export const CASHOUT_VOUCHER_OFFER = { id: 'match-purse-voucher', name: 'Voucher · Match Purse', price: 1, description: 'Prototype effect: costs $1 and adds $3 to the next successful match payout, then is consumed.' } as const;
export const VOUCHER_OFFERS = [VOUCHER_OFFER, CASHOUT_VOUCHER_OFFER] as const;
// Base hand size; owned Ticket upgrades are applied by consumableCapacityFor.
export const CONSUMABLE_HAND_CAPACITY = 2;
export const consumableCapacity = (run: Pick<AnteRun, 'ticketsOwned'>) => consumableCapacityFor(run.ticketsOwned ?? []);
export const masterCardCapacity = (run: Pick<AnteRun, 'ticketsOwned'>) => masterCardCapacityFor(run.ticketsOwned ?? []);
export const ordinaryShopOfferCapacity = (run: Pick<AnteRun, 'ticketsOwned'>) => ordinaryShopSlotsFor(run.ticketsOwned ?? []);
export const runEffectiveAnte = (run: Pick<AnteRun, 'ticketsOwned'>, index: number) => encounterAtEffectiveDifficulty(index, effectiveAnteReductionFor(run.ticketsOwned ?? [])).ante;
export const runEncounterAt = (run: Pick<AnteRun, 'ticketsOwned'>, index: number) => encounterAtEffectiveDifficulty(index, effectiveAnteReductionFor(run.ticketsOwned ?? []));
export const nextRunEncounter = (run: Pick<AnteRun, 'ticketsOwned'>, index: number) => nextEncounterAtEffectiveDifficulty(index, effectiveAnteReductionFor(run.ticketsOwned ?? []));
export const runCheckAllowance = (run: Pick<AnteRun, 'ticketsOwned' | 'encounterIndex' | 'boss' | 'bossModifiersSuppressed'>, index = run.encounterIndex, bossId = run.boss?.id, suppressed = run.bossModifiersSuppressed) => Math.max(1, bossCheckAllowance(index, bossId, suppressed, checkAllowanceBonusFor(run.ticketsOwned ?? []) - timeMachineCheckPenaltyFor(run.ticketsOwned ?? [])));
export const runMoveAllowance = (run: Pick<AnteRun, 'ticketsOwned'>, index: number, bossId: string | null | undefined, suppressed = false) => {
  const base = bossMoveAllowance(index, bossId, suppressed);
  const hardCapped = !suppressed && index % 3 === 2 && bossById(bossId)?.moveLimit === 50;
  if (hardCapped) return FIFTY_MOVE_BOSS_ALLOWANCE;
  const allowance = base + moveAllowanceBonusFor(run.ticketsOwned ?? []) - skynetMovePenaltyFor(run.ticketsOwned ?? []);
  return Math.max(1, allowance);
};
export function getAnteVoucherOffer(run: Pick<AnteRun, 'anteVoucherOfferId' | 'ante' | 'seed'>) {
  if (!run.anteVoucherOfferId) return null;
  const storedAnte = Number(run.anteVoucherOfferId.match(/:ante:(\d+)$/)?.[1]);
  if (storedAnte !== run.ante) return null;
  const base = VOUCHER_OFFERS.find((offer) => run.anteVoucherOfferId.startsWith(`${offer.id}:ante:`));
  return base ? { ...base, id: run.anteVoucherOfferId } : null;
}
export function getAnteTicketOffer(run: Pick<AnteRun, 'anteTicketOfferId' | 'anteTicketOfferAnte'>) {
  if (!run.anteTicketOfferId || run.anteTicketOfferAnte === null) return null;
  const definition = ticketDefinition(run.anteTicketOfferId);
  return definition && definition.price === 10 ? { ...definition, ante: run.anteTicketOfferAnte } : null;
}
export function anteTicketOfferFor(seed: string, ante: number, owned: readonly TicketId[]) { return ticketOfferFor(seed, ante, owned); }
export function anteTicketOfferAppliesToShop(run: Pick<AnteRun, 'phase' | 'match' | 'ante' | 'encounterIndex' | 'ticketsOwned' | 'anteTicketOfferId' | 'anteTicketOfferAnte'>): boolean {
  const offer = getAnteTicketOffer(run);
  if (run.phase !== 'shop' || !offer) return false;
  if (run.match === 'Boss') return !!nextRunEncounter(run, run.encounterIndex) && offer.ante === run.ante + 1;
  return (run.match === 'Your Friend' || run.match === 'Your Enemy') && offer.ante === run.ante;
}
export function buyAnteTicket(run: AnteRun, offerId: string): AnteRun {
  const offer = getAnteTicketOffer(run);
  if (!anteTicketOfferAppliesToShop(run) || !offer || run.anteTicketOfferSold || offer.id !== offerId || run.cash < offer.price || run.ticketsOwned.includes(offer.id)) return run;
  if (offer.upgradeOf && !run.ticketsOwned.includes(offer.upgradeOf)) return run;
  if (offer.id === 'time-machine' || offer.id === 'skynets-time-displacement-equipment') {
    const targetIndex = run.match === 'Boss' ? run.encounterIndex + 1 : run.encounterIndex;
    if (targetIndex >= MAX_PHYSICAL_ENCOUNTER_COUNT) return run;
    const effectiveBefore = runEffectiveAnte(run, targetIndex);
    if (effectiveBefore <= 1 || effectiveBefore - 1 < 1) return run;
  }
  const isEffectiveDifficultyTicket = offer.id === 'time-machine' || offer.id === 'skynets-time-displacement-equipment';
  return { ...run, cash: run.cash - offer.price, ticketsOwned: [...run.ticketsOwned, offer.id], anteTicketOfferSold: true,
    purchasedThisShop: [...run.purchasedThisShop, offer.id],
    message: isEffectiveDifficultyTicket
      ? `${offer.name} purchased for $10. Effective difficulty and its permanent allowance penalty apply to future unstarted encounters; physical encounter order is unchanged.`
      : `${offer.name} purchased for $10.` };
}
export const PACK_SIZE_DEFINITIONS: readonly { id: PackSizeId; name: 'Normal' | 'Jumbo' | 'Mega'; offerCount: number; chooseCount: number; price: number }[] = [
  { id: 'normal', name: 'Normal', offerCount: 3, chooseCount: 1, price: 4 },
  { id: 'jumbo', name: 'Jumbo', offerCount: 5, chooseCount: 1, price: 6 },
  { id: 'mega', name: 'Mega', offerCount: 5, chooseCount: 2, price: 8 },
];
function packSizeForSlot(slot: ProtectedPackSlot) {
  return PACK_SIZE_DEFINITIONS.find((item) => item.id === slot.sizeId) ?? { id: 'legacy' as const, name: 'Legacy', offerCount: 2, chooseCount: 1, price: slot.price };
}

export const PACK_OFFER = { id: 'chaturanga-pack', name: 'Chaturanga Pack', price: 4, description: 'Pack size is selected independently from its family; choose the declared number of real card offers or skip. Buying is final; skipping does not refund.' } as const;
export const PACK_FAMILY_DEFINITIONS: Readonly<Record<PackFamily, { name: string; price: number; description: string; reveals: readonly (readonly [Consumable, Consumable])[] }>> = {
  recruitment: { name: 'Recruitment Pack', price: 6, description: 'Offers eligible direct-placement recruits; reserve-only pieces are excluded.', reveals: [['Recruitment: Tempered Rook', 'Recruitment: Reserve Knight']] },
  strategy: { name: 'Strategy Pack', price: 6, description: 'Choose one Master Card effect to add to inventory.', reveals: [['Strategy: File Scholar', 'Strategy: Capture Focus'], ['Strategy: Rook Tempering', 'Strategy: Knight Drill']] },
  chessvolution: { name: 'Evolution Pack', price: 5, description: 'Choose one source-named category-level study.', reveals: [['Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanga Study'], ['Chessvolution: Courier Chess Study', 'Chessvolution: Shatranj Study'], ['Chessvolution: Xiangqi Study', 'Chessvolution: Shogi Study'], ['Chessvolution: Makruk Study', 'Chessvolution: Sittuyin Study']] },
  chaturanga: { name: PACK_OFFER.name, price: PACK_OFFER.price, description: 'Offers eligible source-named Chaturanga cards. $4 is the established revival family price; no standalone price is asserted for historical cards.', reveals: [['Chaturanga: The Princess', 'Chaturanga: The Princess']] },
  'cards-of-chess': { name: 'The Cards of Chess', price: 7, description: 'Offers eligible source-named Cards of Chess effects, including Purple and Blue Head modifiers.', reveals: [['Cards of Chess: Sacrifice!', 'Cards of Chess: Talent'], ['Cards of Chess: Gold', 'Cards of Chess: Deja Vu'], ['Cards of Chess: Apocalypse', 'Cards of Chess: Greed']] },
  'master-cards': { name: 'Master Pack', price: 4, description: 'Each reveal first samples Common 70%, Uncommon 25%, or Rare 5%, then uniformly samples an eligible implemented card in that tier. Reveals are distinct and currently held cards are excluded.', reveals: [] },
  'piece-pack': { name: 'Piece Pack', price: 4, description: 'Reveals distinct ordinary Pawn, Knight, Bishop, Rook, or Queen types in a seeded random order. Selected pieces are placed directly on legal vacant setup squares; no reserve or piece price is created.', reveals: [] },
};
const PACK_FAMILY_ORDER: readonly PackFamily[] = ['master-cards', 'cards-of-chess', 'piece-pack', 'chessvolution', 'chaturanga'];
export function secretChessvolutionStudyForCategory(category: string): Consumable | null {
  const card = SECRET_CHESSVOLUTION_CARDS.find((candidate) => candidate.category === category);
  return card ? `Chessvolution: ${card.name} Study` as Consumable : null;
}
export function secretChessvolutionOffersForRun(run: Pick<AnteRun, 'discoveredSecretCheckCategories'>): ShopOffer[] {
  return SECRET_CHESSVOLUTION_CARDS.filter((card) => run.discoveredSecretCheckCategories.includes(card.category)).map(({ name, category }) => ({
    id: `chessvolution-${name.toLowerCase().replaceAll(' ', '-')}`,
    name: `Chessvolution · ${name}`, price: 4,
    description: `Hold a one-use study that raises ${category} one level; unlocked by discovering this check in the current run.`,
    kind: 'consumable', consumable: `Chessvolution: ${name} Study` as Consumable,
  }));
}
export function eligiblePackConsumables(family: PackFamily, discoveredSecretCheckCategories: readonly SecretCheckCategory[] = []): readonly Consumable[] {
  if (family === 'recruitment' || family === 'strategy' || family === 'master-cards' || family === 'piece-pack') return [];
  if (family === 'chessvolution') return [
    'Chessvolution: Chaturanji Study', 'Chessvolution: Chaturanga Study', 'Chessvolution: Courier Chess Study',
    'Chessvolution: Shatranj Study', 'Chessvolution: Xiangqi Study', 'Chessvolution: Shogi Study',
    'Chessvolution: Makruk Study', 'Chessvolution: Sittuyin Study',
    ...SECRET_CHESSVOLUTION_CARDS.filter((card) => discoveredSecretCheckCategories.includes(card.category)).map(({ name }) => `Chessvolution: ${name} Study` as Consumable),
  ];
  if (family === 'chaturanga') return ['Chaturanga: The Princess', 'Chaturanga: Pollution', 'Chaturanga: The Prodigy', 'Chaturanga: The Wheat and Chessboard Problem', 'Chaturanga: King Shirham', 'Chaturanga: The Turk', 'Chaturanga: The Gambler', 'Chaturanga: Magnetic', 'Chaturanga: The Copier', 'Chaturanga: Spanish Royal Coffers', 'Chaturanga: Swiss Gold Reserves', 'Chaturanga: Sissa the Inventor', 'Chaturanga: Time', 'Cards of Chess: Ascension'];
  return ['Cards of Chess: Cassia the God of Chess', 'Cards of Chess: Gold', 'Cards of Chess: Sacrifice!', 'Cards of Chess: Talent', 'Cards of Chess: Deja Vu', 'Cards of Chess: Greed', 'Cards of Chess: Apocalypse', 'Cards of Chess: Royalty', 'Cards of Chess: Double Trouble', 'Cards of Chess: Ascension'];
}
function studyCategory(study: Consumable): string | undefined {
  if (!study.startsWith('Chessvolution: ')) return undefined;
  const name = study.slice('Chessvolution: '.length).replace(/ Study$/, '');
  return [...CHESSVOLUTION_CARDS, ...SECRET_CHESSVOLUTION_CARDS].find((card) => card.name === name)?.category;
}
export function mostPlayedEligibleChessvolutionStudy(run: Pick<AnteRun, 'discoveredSecretCheckCategories' | 'consumables' | 'categoryPlayCounts' | 'categoryCountsComplete' | 'scoredCaptureChecks' | 'scoredCaptureChecksComplete'>): Consumable | null {
  const candidates = eligiblePackConsumables('chessvolution', run.discoveredSecretCheckCategories)
    .filter((study) => !run.consumables.includes(study));
  const ordered = [...CHESSVOLUTION_CARDS, ...SECRET_CHESSVOLUTION_CARDS];
  candidates.sort((a, b) => {
    const ac = studyCategory(a); const bc = studyCategory(b);
    const historyComplete = run.categoryCountsComplete && run.scoredCaptureChecksComplete;
    const ap = !historyComplete ? 0 : ac === 'Capture Bonus' ? run.scoredCaptureChecks : (run.categoryPlayCounts[ac ?? ''] ?? 0);
    const bp = !historyComplete ? 0 : bc === 'Capture Bonus' ? run.scoredCaptureChecks : (run.categoryPlayCounts[bc ?? ''] ?? 0);
    if (ap !== bp) return bp - ap;
    return ordered.findIndex((card) => card.name === a.slice('Chessvolution: '.length).replace(/ Study$/, '')) - ordered.findIndex((card) => card.name === b.slice('Chessvolution: '.length).replace(/ Study$/, ''));
  });
  return candidates[0] ?? null;
}
/** Random consumable rewards are not pack reveals; Ascension stays exclusive to its special pack-slot roll. */
export function eligibleRandomConsumableRewards(family: PackFamily, discoveredSecretCheckCategories: readonly SecretCheckCategory[] = []): readonly Consumable[] {
  return eligiblePackConsumables(family, discoveredSecretCheckCategories).filter((card) => card !== 'Cards of Chess: Ascension');
}
export const PIECE_PACK_TYPES: readonly PackPieceType[] = ['p', 'n', 'b', 'r', 'q'];
export function eligiblePiecePackTypes(): readonly PackPieceType[] { return PIECE_PACK_TYPES; }
export function eligibleMasterPackCards(excluded: readonly MasterCardId[] = []): readonly MasterCardId[] {
  const excludedIds = new Set(excluded);
  return MASTER_CARD_IDS.filter((id) => {
    const definition = MASTER_CARD_REGISTRY[id];
    return definition.packEligible && definition.status === 'eligible' && !excludedIds.has(id);
  });
}
export function eligibleAscensionLegendaryCards(excluded: readonly MasterCardId[] = []): readonly MasterCardId[] {
  const excludedIds = new Set(excluded);
  return MASTER_CARD_IDS.filter((id) => {
    const definition = MASTER_CARD_REGISTRY[id];
    return definition.rarity === 'legendary' && definition.status === 'eligible' && !excludedIds.has(id);
  });
}
export function seededPackFamily(seed: string, counters: AnteRun['randomCounters']): { family: PackFamily; randomCounters: AnteRun['randomCounters'] } {
  const draw = consumeSeed(seed, counters, 'pack-market');
  return { family: PACK_FAMILY_ORDER[Math.floor(draw.value * PACK_FAMILY_ORDER.length)], randomCounters: draw.counters };
}
export type ShopItemType = 'chessvolution' | 'chaturanga' | 'master-card' | 'piece';
export type ShopRarity = 'common' | 'uncommon' | 'rare';
export type CatalogProvenance = 'source-supported' | 'owner-approved' | 'revival-prototype' | 'legacy-only' | 'unresolved';
export type CatalogStatus = 'eligible' | 'held-only' | 'blocked' | 'unresolved';
export type CatalogConfidence = 'source' | 'owner' | 'prototype' | 'unknown';
export interface CatalogProvenanceStatus {
  provenance: CatalogProvenance;
  status: CatalogStatus;
  source: string | null;
  ownerDecision: string | null;
  priceConfidence: CatalogConfidence;
  rarity: ShopRarity | 'legendary' | null;
  rarityConfidence: CatalogConfidence;
  eligibilityConfidence: CatalogConfidence;
  sourceRarityValue?: number | null;
  sourceBasePrice?: number | null;
}
const catalogStatus = (provenance: CatalogProvenance, status: CatalogStatus, source: string | null, ownerDecision: string | null,
  priceConfidence: CatalogConfidence, rarity: CatalogProvenanceStatus['rarity'], rarityConfidence: CatalogConfidence, eligibilityConfidence: CatalogConfidence): CatalogProvenanceStatus =>
  ({ provenance, status, source, ownerDecision, priceConfidence, rarity, rarityConfidence, eligibilityConfidence });
/** Exact allowed offer descriptors. Runtime registries and string prefixes cannot authorize additions. */
const SHOP_OFFER_FACTS: readonly ShopOffer[] = [
  ...MASTER_CARD_SHOP_OFFERS,
  ...SECRET_CHESSVOLUTION_CARDS.map(({ name, category }) => ({ id: `chessvolution-${name.toLowerCase().replaceAll(' ', '-')}`, name: `Chessvolution · ${name}`, price: 4, description: `Hold a one-use study that raises ${category} one level; unlocked by discovering this check in the current run.`, kind: 'consumable' as const, consumable: `Chessvolution: ${name} Study` as Consumable })),
  { id: 'chessvolution-chaturanji', name: 'Chessvolution · Chaturanji', price: 4, description: 'Hold a source-named one-use card that raises Direct Check one level.', kind: 'consumable', consumable: 'Chessvolution: Chaturanji Study' },
  { id: 'chessvolution-chaturanga', name: 'Chessvolution · Chaturanga', price: 4, description: 'Hold a source-named one-use card that raises Capture Bonus one level.', kind: 'consumable', consumable: 'Chessvolution: Chaturanga Study' },
  { id: 'chessvolution-courier-chess', name: 'Chessvolution · Courier Chess', price: 4, description: 'Hold a source-named one-use card that raises Double Check one level.', kind: 'consumable', consumable: 'Chessvolution: Courier Chess Study' },
  { id: 'chessvolution-shatranj', name: 'Chessvolution · Shatranj', price: 4, description: 'Hold a source-named one-use card that raises Discovered Check one level.', kind: 'consumable', consumable: 'Chessvolution: Shatranj Study' },
  { id: 'chessvolution-xiangqi', name: 'Chessvolution · Xiangqi', price: 4, description: 'Hold a source-named one-use card that raises Promotion Check one level.', kind: 'consumable', consumable: 'Chessvolution: Xiangqi Study' },
  { id: 'chessvolution-shogi', name: 'Chessvolution · Shogi', price: 4, description: 'Hold a source-named one-use card that raises Castling Check one level.', kind: 'consumable', consumable: 'Chessvolution: Shogi Study' },
  { id: 'chessvolution-makruk', name: 'Chessvolution · Makruk', price: 4, description: 'Hold a source-named one-use card that raises Cross Check one level.', kind: 'consumable', consumable: 'Chessvolution: Makruk Study' },
  { id: 'chessvolution-sittuyin', name: 'Chessvolution · Sittuyin', price: 4, description: 'Hold a source-named one-use card that raises En Passant Check one level.', kind: 'consumable', consumable: 'Chessvolution: Sittuyin Study' },
  { id: 'chaturanga-princess', name: 'Chaturanga · The Princess', price: 4, description: 'Hold a one-use source effect that applies the Glass edition to an eligible piece.', kind: 'consumable', consumable: 'Chaturanga: The Princess' },
];
/** Single machine-readable authority for new catalog generation and acquisition gates. Unknown source decisions remain explicit. */
export const CATALOG_PROVENANCE: Readonly<Record<string, CatalogProvenanceStatus>> = Object.freeze({
  ...Object.fromEntries(MASTER_CARD_IDS.map((id) => {
    const definition = MASTER_CARD_REGISTRY[id];
    return [id, catalogStatus(definition.provenance, definition.status, definition.source, definition.ownerDecision,
      definition.priceConfidence, definition.rarity === 'unresolved' ? null : definition.rarity, definition.rarityConfidence, definition.eligibilityConfidence)];
  })),
  'tempered-rook': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'chessvolution-chaturanji': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-chaturanga': catalogStatus('owner-approved', 'eligible', 'Consumables.cs:204–227', 'Capture bonus mapping', 'unknown', null, 'unknown', 'owner'),
  'chessvolution-courier-chess': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-shatranj': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-xiangqi': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-shogi': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-makruk': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chessvolution-sittuyin': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'chaturanga-princess': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Chaturanji Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Chaturanga Study': catalogStatus('owner-approved', 'eligible', 'Consumables.cs:204–227', 'Capture bonus mapping', 'unknown', null, 'unknown', 'owner'),
  'Chessvolution: Courier Chess Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Shatranj Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Xiangqi Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Shogi Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Makruk Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Sittuyin Study': catalogStatus('source-supported', 'eligible', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'source'),
  ...Object.fromEntries(SECRET_CHESSVOLUTION_CARDS.map(({ name }) => [`Chessvolution: ${name} Study`, catalogStatus('owner-approved', 'eligible', 'Owner-approved secret-study mapping, Dec 26, 2026', 'Offered only after the corresponding secret category is scored in this run.', 'unknown', null, 'unknown', 'owner')])),
  ...Object.fromEntries(SECRET_CHESSVOLUTION_CARDS.map(({ name }) => [`chessvolution-${name.toLowerCase().replaceAll(' ', '-')}`, catalogStatus('owner-approved', 'eligible', 'Owner-approved secret-study mapping, Dec 26, 2026', 'Dynamic offer appears only after the corresponding secret is scored in this run.', 'unknown', null, 'unknown', 'owner')])),
  'Chaturanga: The Princess': catalogStatus('source-supported', 'eligible', 'Consumables.cs:140,173–174', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: The Prodigy': catalogStatus('source-supported', 'eligible', 'Consumables.cs:132,149–153', 'Existing Chaturanga family pack only; no standalone price is inferred.', 'unknown', null, 'unknown', 'source'),
  'Cards of Chess: Deja Vu': catalogStatus('source-supported', 'eligible', 'Consumables.cs:65,81–82', null, 'unknown', null, 'unknown', 'source'),
  'Cards of Chess: Greed': catalogStatus('source-supported', 'eligible', 'Consumables.cs:70,91–101', 'One $25 payment total', 'unknown', null, 'unknown', 'owner'),
  'Cards of Chess: Apocalypse': catalogStatus('source-supported', 'eligible', 'Consumables.cs:68,85–89 (source spelling “Apcoalypse”; approved name “Apocalypse”)', null, 'unknown', null, 'unknown', 'source'),
  'Chessvolution: Chaturanga': catalogStatus('legacy-only', 'held-only', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'unknown'),
  'Cards of Chess: Cassia the God of Chess': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Cards of Chess: Royalty': catalogStatus('owner-approved', 'eligible', 'Owner-approved consumable rule, Dec 29, 2026 17:38 Central', 'Random non-King sacrifice; add a Queen and Rook, each with one independently random supported modifier and player-selected legal setup square.', 'unknown', null, 'unknown', 'owner'),
  'Cards of Chess: Double Trouble': catalogStatus('owner-approved', 'eligible', 'Owner-approved consumable rule, Dec 29, 2026 17:38 Central', 'Keep one random held instance, clone its Aura and current progress into a fresh ID, destroy the others; this permits an already-owned Legendary duplicate.', 'unknown', null, 'unknown', 'owner'),
  'Cards of Chess: Ascension': catalogStatus('owner-approved', 'eligible', 'Consumables.cs:114–116; owner-approved Ascension decision', 'Exclusive Legendary acquisition: 0.3% per Cards of Chess and Chaturanga pack reveal slot; use creates one random eligible unowned Legendary if room.', 'unknown', null, 'unknown', 'owner'),
  'Chaturanga: The Copier': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Pollution': catalogStatus('source-supported', 'eligible', 'Consumables.cs:178–179', 'Applies the already-supported Plastic edition; pack acquisition only.', 'unknown', null, 'unknown', 'source'),
  'Chaturanga: The Wheat and Chessboard Problem': catalogStatus('source-supported', 'eligible', 'Consumables.cs:146–179', 'Applies Ancient to a nonking with an empty edition slot; Chaturanga pack acquisition only, no standalone price.', 'unknown', null, 'unknown', 'source'),
  'Chaturanga: King Shirham': catalogStatus('source-supported', 'eligible', 'Consumables.cs:135,161–162', 'Applies Gold Edition to a nonking with an empty Edition slot; source Chaturanga family, no standalone offer.', 'unknown', null, 'unknown', 'source'),
  'Chaturanga: The Turk': catalogStatus('source-supported', 'eligible', 'Consumables.cs:136,163–164', 'Applies Metal Edition to a nonking with an empty Edition slot; source Chaturanga family, no standalone offer.', 'unknown', null, 'unknown', 'source'),
  'Chaturanga: The Gambler': catalogStatus('owner-approved', 'eligible', 'Consumables.cs:139,171–172; owner-confirmed named mapping, Dec 29, 2026', 'Applies the existing Glitched Edition to a nonking with an empty Edition slot; source Chaturanga family, no standalone offer.', 'unknown', null, 'unknown', 'owner'),
  'Chaturanga: Magnetic': catalogStatus('owner-approved', 'eligible', 'Consumables.cs:143,183–185; owner-confirmed named mapping, Dec 29, 2026', 'Applies the existing Magnetic Edition to a nonking with an empty Edition slot; source Chaturanga family, no standalone offer.', 'unknown', null, 'unknown', 'owner'),
  'Cards of Chess: Gold': catalogStatus('source-supported', 'eligible', 'Consumables.cs:67,83–84', 'Applies Gold Head to a nonking with an empty Head slot; source Cards of Chess family, no standalone offer.', 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Spanish Royal Coffers': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Swiss Gold Reserves': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Sissa the Inventor': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Time': catalogStatus('source-supported', 'eligible', 'Consumables.cs:54–89', null, 'unknown', null, 'unknown', 'source'),
  'Chaturanga: Direct Study': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Chaturanga: Capture Study': catalogStatus('legacy-only', 'held-only', 'Consumables.cs:204–227', null, 'unknown', null, 'unknown', 'unknown'),
  'Chaturanga: Knight Drill': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Chaturanga: Tempered Training': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Chaturanga: Laminated Polish': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Cards of Chess: Sacrifice!': catalogStatus('source-supported', 'eligible', 'Consumables.cs:64,77–78; Modifiers.cs:124–133', 'Purple Head creates a random eligible Chaturanga card on actual Black capture, subject to capacity.', 'unknown', null, 'unknown', 'source'),
  'Cards of Chess: Talent': catalogStatus('source-supported', 'eligible', 'Consumables.cs:66,79–80; Modifiers.cs:138–143', 'Owner-approved final scored-category match replaces the random draft; no reward without a scored category.', 'unknown', null, 'unknown', 'owner'),
  'Cards of Chess: Sacrifice Pair': catalogStatus('legacy-only', 'held-only', 'Consumables.cs:173', null, 'unknown', null, 'unknown', 'unknown'),
  'Cards of Chess: Sacrifice Trio': catalogStatus('legacy-only', 'held-only', 'Consumables.cs:173', null, 'unknown', null, 'unknown', 'unknown'),
  'Recruitment: Tempered Rook': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Recruitment: Reserve Knight': catalogStatus('legacy-only', 'held-only', null, null, 'unknown', null, 'unknown', 'unknown'),
  'Strategy: Rook Tempering': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Strategy: Knight Drill': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Strategy: File Scholar': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  'Strategy: Capture Focus': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  recruitment: catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'prototype'),
  strategy: catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'prototype', 'prototype'),
  chessvolution: catalogStatus('source-supported', 'eligible', 'Consumables.cs:338–370', null, 'unknown', null, 'unknown', 'source'),
  chaturanga: catalogStatus('source-supported', 'eligible', 'Consumables.cs:338–370', null, 'unknown', null, 'unknown', 'source'),
  'cards-of-chess': catalogStatus('source-supported', 'eligible', 'Consumables.cs:338–370', null, 'unknown', null, 'unknown', 'source'),
  'master-cards': catalogStatus('source-supported', 'eligible', 'Consumables.cs:320–403', null, 'source', null, 'unknown', 'source'),
  'piece-pack': catalogStatus('source-supported', 'eligible', 'Consumables.cs:320–403', 'Ordinary non-king Pawn/Knight/Bishop/Rook/Queen only; fairy pieces and a second King are excluded by the current engine and approved scope.', 'source', null, 'unknown', 'source'),
  'voucher:savings-voucher': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'unknown'),
  'voucher:match-purse-voucher': catalogStatus('revival-prototype', 'blocked', null, null, 'prototype', null, 'unknown', 'unknown'),
  'rarity:legendary': { ...catalogStatus('source-supported', 'unresolved', 'MasterCard.cs:14–50', null, 'source', 'legendary', 'source', 'unknown'), sourceRarityValue: 3, sourceBasePrice: 20 },
});
const UNKNOWN_CATALOG_STATUS = catalogStatus('unresolved', 'blocked', null, null, 'unknown', null, 'unknown', 'unknown');
export function catalogStatusFor(id: string): CatalogProvenanceStatus { return CATALOG_PROVENANCE[id] ?? UNKNOWN_CATALOG_STATUS; }
function catalogAllowsOffer(offer: ShopOffer, run?: AnteRun): boolean {
  if ('skipTagAuraRewardOfferId' in offer && (offer.skipTagAuraRewardOfferId !== undefined || offer.auraId !== undefined)) {
    if (!run || !offer.skipTagAuraRewardOfferId || !offer.auraId || offer.kind !== 'master-card' && offer.kind !== 'piece-bonus' || !offer.cardId) return false;
    const receipt = run.skipTagReceipts.find((candidate) => candidate.offerId === offer.skipTagAuraRewardOfferId);
    const base = MASTER_CARD_SHOP_OFFERS.find((candidate) => candidate.kind === offer.kind && candidate.cardId === offer.cardId);
    const dynamicId = offer.id.startsWith(`${run.seed}:offer:${run.encounterIndex}:${run.rerolls}:`) && /^\d+:\d+$/.test(offer.id.slice(`${run.seed}:offer:${run.encounterIndex}:${run.rerolls}:`.length));
    return !!receipt && receipt.tagId === 'enchanted-master' && receipt.auraId === offer.auraId && receipt.assignedShopOfferId === offer.id && run.pendingEnchantedMasterOfferIds.includes(receipt.offerId) && !!base &&
      (offer.id === base.id || dynamicId) && offer.name === base.name && offer.description === `${base.description} Enchanted Master: free with ${offer.auraId[0].toUpperCase() + offer.auraId.slice(1)} Aura.` && offer.price === 0 && !('skipTagRewardOfferId' in offer && offer.skipTagRewardOfferId);
  }
  if (offer.kind === 'master-card' && offer.skipTagRewardOfferId && run) {
    const expected = skipTagMasterCardShopOffer(run, offer.skipTagRewardOfferId);
    return !!expected && expected.kind === 'master-card' && run.shopSkipMasterCardOfferIds.includes(offer.skipTagRewardOfferId) && run.pendingSkipMasterCardOfferIds.includes(offer.skipTagRewardOfferId) &&
      expected.id === offer.id && expected.name === offer.name && expected.description === offer.description && expected.price === offer.price && expected.cardId === offer.cardId;
  }
  const registered = SHOP_OFFER_FACTS.find((fact) => fact.name === offer.name && fact.price === offer.price && fact.description === offer.description && fact.kind === offer.kind &&
    (fact.kind === 'consumable' && offer.kind === 'consumable' ? fact.consumable === offer.consumable :
      fact.kind === 'piece-bonus' && offer.kind === 'piece-bonus' ? fact.piece === offer.piece && fact.bonus === offer.bonus && fact.cardId === offer.cardId :
        fact.kind === 'master-card' && offer.kind === 'master-card' ? fact.cardId === offer.cardId : false));
  if (!registered || catalogStatusFor(registered.id).status !== 'eligible') return false;
  if (offer.id === registered.id) return true;
  if (!run) return false;
  const prefix = `${run.seed}:offer:${run.encounterIndex}:${run.rerolls}:`;
  const suffix = offer.id.startsWith(prefix) ? offer.id.slice(prefix.length) : '';
  return /^\d+:\d+$/.test(suffix);
}
export const SHOP_TYPE_WEIGHTS: Readonly<Record<ShopItemType, number>> = { piece: 4, 'master-card': 20, chessvolution: 4, chaturanga: 4 };
export const SHOP_RARITY_WEIGHTS: Readonly<Record<ShopItemType, Readonly<Record<ShopRarity, number>>>> = {
  chessvolution: { common: 70, uncommon: 20, rare: 10 }, 'master-card': { common: 70, uncommon: 25, rare: 5 },
  chaturanga: { common: 55, uncommon: 30, rare: 15 }, piece: { common: 70, uncommon: 20, rare: 10 },
};

function freshPackSlots(seed: string, encounterIndex: number, counters: AnteRun['randomCounters']): { slots: ProtectedPackSlot[]; randomCounters: AnteRun['randomCounters'] } {
  const firstFamily = seededPackFamily(seed, counters);
  const secondFamily = seededPackFamily(seed, firstFamily.randomCounters);
  let randomCounters = secondFamily.randomCounters;
  const drawSize = () => {
    const draw = consumeSeed(seed, randomCounters, 'pack-size'); randomCounters = draw.counters;
    return PACK_SIZE_DEFINITIONS[Math.floor(draw.value * PACK_SIZE_DEFINITIONS.length)];
  };
  const firstId = `${seed}:pack:${encounterIndex}`;
  const firstSize = drawSize();
  const secondSize = drawSize();
  const first: ProtectedPackSlot = { id: `${firstId}:${firstFamily.family}`, family: firstFamily.family, sizeId: firstSize.id, price: firstSize.price, status: 'sealed', offers: [], choice: null, choices: [] };
  const second: ProtectedPackSlot = { id: `${firstId}:second:${secondFamily.family}`, family: secondFamily.family, sizeId: secondSize.id, price: secondSize.price, status: 'sealed', offers: [], choice: null, choices: [] };
  return { slots: [first, second], randomCounters };
}

function heldConsumableId(run: AnteRun, index: number): string {
  return run.heldConsumableIds[index] ?? `${run.seed}:legacy-held:${index}:${run.consumables[index]}`;
}
function addHeldConsumable(run: AnteRun, consumable: Consumable): Pick<AnteRun, 'consumables' | 'heldConsumableIds' | 'nextHeldConsumableSerial'> {
  const heldConsumableIds = [...(run.heldConsumableIds ?? [])];
  let serial = run.nextHeldConsumableSerial ?? 0;
  let id = `${run.seed}:held:${serial}`;
  while (heldConsumableIds.includes(id)) { serial++; id = `${run.seed}:held:${serial}`; }
  return { consumables: [...run.consumables, consumable], heldConsumableIds: [...heldConsumableIds, id], nextHeldConsumableSerial: serial + 1 };
}
function withPackAliases(run: AnteRun, packSlots: ProtectedPackSlot[], activePackId: string | null): AnteRun {
  const first = packSlots[0];
  const active = activePackId ? packSlots.find((slot) => slot.id === activePackId) : undefined;
  return { ...run, packSlots, activePackId, packOfferId: first?.id ?? run.packOfferId, packOfferSold: !!first && first.status !== 'sealed',
    packOffers: active?.family !== 'master-cards' && active?.family !== 'piece-pack' ? active?.offers ?? [] : [],
    packMasterOffers: active?.family === 'master-cards' ? active.masterOffers ?? [] : [],
    packPieceOffers: active?.family === 'piece-pack' ? active.pieceOffers ?? [] : [] };
}
function finishPackChoice(run: AnteRun, updates: Partial<AnteRun>): AnteRun {
  const returnPhase = run.packReturnPhase ?? 'shop';
  return { ...run, ...updates, phase: returnPhase, packReturnPhase: returnPhase === 'prep' ? 'prep' : null,
    skipPackRewardOfferId: returnPhase === 'prep' ? run.skipPackRewardOfferId : null,
    ...(returnPhase === 'prep' ? { shopFreePackSlotIds: [] } : {}) };
}

const categoryForTag: Partial<Record<CheckTag, string>> = {
  direct: 'Direct Check', discovered: 'Discovered Check', double: 'Double Check',
  promotion: 'Promotion Check', castling: 'Castling Check', 'en-passant': 'En Passant Check',
  cross: 'Cross Check',
  'disambiguated-single': 'Singly Disambiguated Check', 'disambiguated-double': 'Doubly Disambiguated Check',
};
export type PrimaryCategorySelector = (categories: readonly CheckCategory[]) => CheckCategory | undefined;
export const highestUnupgradedBaseProduct: PrimaryCategorySelector = (categories) => [...categories].sort((a, b) => CHECK_CATEGORIES.indexOf(b) - CHECK_CATEGORIES.indexOf(a))[0];
export const overlapPolicyDescription = 'Default, configurable policy: overlapping tags select the category with the highest level-1 (unupgraded) base chips × multiplier; only after selection does its purchased level apply. Cross Check is a tag; an en-passant Cross Check keeps both tags and En Passant wins the default product comparison.';

export function scorePlayerCheck(beforeFen: string, move: { from: Square; to: Square; promotion?: 'q'|'r'|'b'|'n' }, levels: Readonly<Record<string, number>>, rookBonus = 0, knightBonus = 0, army?: Army, boardIds?: Readonly<Record<string, string>>, masterCards: readonly MasterCardInstance[] = [], selectCategory: PrimaryCategorySelector = highestUnupgradedBaseProduct, glassActivations?: readonly { pieceId: string; activationIndex: number; shattered: boolean; cancelledByKingSafety?: boolean; editionId?: 'glass' | 'ancient' }[], whiteMoveNumber?: number, checkingMoveNumber?: number, preMoveCash?: number, preMoveConsumableCount?: number, previousCheckingWhiteMoveNumber?: number | null, whiteCheckHistoryComplete = false, checksLeft?: number, bossEncounter = false, encounterStartWhitePieceCount?: number, eventState?: { castledEarlier: boolean | null; promotedWhitePieceIds: readonly string[] | null; priorScoredCheckPieceType?: import('chess.js').PieceSymbol | null; houYifanSwitchCount?: number | null; ordinaryQuietWhiteMoves?: number | null; priorWhitePieceLosses?: number | null; undevelopedBlackPieceCount?: number | null; encounterIndex?: number; nonPawnMaterialDeficitWorsenedBy?: number | null; ticketsOwned?: readonly TicketId[]; heldStudies?: readonly Consumable[] }, laskerActivationContext?: { readonly seed: string; readonly transactionKey: string }, editionActivationContext?: { readonly seed: string; readonly transactionKey: string }, suppressedModifierPieceTypes: readonly PieceSymbol[] = []): CheckScoreBreakdown | null {
  const classified = classifyCheckMove(beforeFen, move);
  if (classified.status !== 'check') return null;
  const categories = classified.tags.map((tag) => CHECK_CATEGORIES.find((category) => category.name === categoryForTag[tag])).filter((category): category is CheckCategory => !!category);
  if (!categories.length) return null;
  const after = new Chess(classified.move.after);
  const bishopMate = classified.move.piece === 'b' && classified.tags.includes('disambiguated-double') && classified.tags.includes('capture') && after.isCheckmate();
  if (bishopMate) categories.push(CHECK_CATEGORIES.find((item) => item.name === 'Doubly Disambiguated Bishop Capture Mate')!);
  const category = selectCategory(categories);
  if (!category || !categories.includes(category)) return null;
  const checkTheoristStudyCount = eventState?.ticketsOwned?.includes('check-theorist')
    ? (eventState.heldStudies ?? []).filter((study) => {
      const matched = studyCategory(study);
      return matched === category.name || (matched === 'Capture Bonus' && classified.tags.includes('capture'));
    }).length : 0;
  const movingId = boardIds?.[move.from] ?? boardIds?.[move.to];
  let castlingRookId: string | undefined;
  let castlingRookSquare: string | undefined;
  if (classified.move.flags.includes('k') || classified.move.flags.includes('q')) {
    const rank = move.from[1];
    const rookFrom = `${classified.move.flags.includes('k') ? 'h' : 'a'}${rank}`;
    castlingRookSquare = `${classified.move.flags.includes('k') ? 'f' : 'd'}${rank}`;
    castlingRookId = boardIds?.[rookFrom] ?? boardIds?.[castlingRookSquare];
  }
  const participantSquares = [...new Set([...classified.checkers, ...(classified.tags.includes('discovered') ? [move.to] : []), ...(classified.tags.includes('castling') ? [move.to, ...(castlingRookSquare ? [castlingRookSquare as Square] : [])] : [])])];
  const pieces = participantSquares.flatMap((square) => {
    const piece = after.get(square);
    if (!piece) return [];
    const pieceId = square === move.to ? movingId : square === castlingRookSquare ? castlingRookId : boardIds?.[square];
    const instance = pieceId ? army?.pieces[pieceId] : undefined;
    const chips = instance?.baseChips ?? PIECE_BASE_CHIPS[piece.type];
    const target = pieceId ?? square;
    const extraChipBonuses = [
      ...(piece.type === 'r' && rookBonus > 0 ? [{ id: `run:rook-bonus:${target}`, label: 'Persistent Rook bonus', chips: rookBonus }] : []),
      ...(piece.type === 'n' && knightBonus > 0 ? [{ id: `run:knight-bonus:${target}`, label: 'Persistent Knight bonus', chips: knightBonus }] : []),
    ];
    return [{ name: `${piece.type.toUpperCase()} on ${square}${pieceId ? ` · ${pieceId}` : ' (provisional)'}`, type: piece.type, chips, ...(extraChipBonuses.length ? { extraChipBonuses } : {}), ...(pieceId ? { pieceId, square } : {}), ...(instance?.editionId ?? instance?.modifierIds.includes('tempered') ? { editionId: (instance?.editionId ?? 'tempered') as import('./scoreEngine').PieceEditionId } : {}), ...(instance?.auraId ? { auraId: instance.auraId } : {}), ...(instance?.headId ? { headId: instance.headId } : {}), ...(suppressedModifierPieceTypes.includes(piece.type) ? { scoringModifiersSuppressed: true } : {}) }];
  });
  const blackKingSquare = after.findPiece({ type: 'k', color: 'b' })[0];
  const boardPieces = (color: 'w' | 'b') => (['p', 'n', 'b', 'r', 'q', 'k'] as const).flatMap((type) => after.findPiece({ type, color }).map((square) => ({ square, type })));
  const whitePieces = boardPieces('w');
  const blackPieces = boardPieces('b');
  let movedPieceCanBeLegallyCapturedByBlack = false;
  try {
    movedPieceCanBeLegallyCapturedByBlack = after.moves({ verbose: true }).some((reply) => reply.to === classified.move.to && !!reply.captured);
  } catch {
    // A missing or invalid Black reply position fails closed for Sindarov.
  }
  // Forked Tongue asks whether the same checker has an actual legal capture of a
  // Black Queen/Rook, even though the scored post-move FEN naturally says Black to move.
  // Rebuild only the side-to-move field for this geometric legality query so absolute
  // pins are respected without requiring that a capture be the opponent's next move.
  let legalMajorCapturesByChecker: { checkerSquare: Square; targetSquare: Square }[] = [];
  try {
    const whiteAttackPosition = new Chess(after.fen().replace(/ [wb] /, ' w '));
    legalMajorCapturesByChecker = classified.checkers.flatMap((checkerSquare) => whiteAttackPosition.moves({ square: checkerSquare, verbose: true })
      .flatMap((move) => move.captured && (move.captured === 'q' || move.captured === 'r') && after.get(move.to)?.color === 'b'
        ? [{ checkerSquare, targetSquare: move.to }]
        : []));
  } catch {
    // Invalid or unavailable legality context fails closed for Forked Tongue.
  }
  const whiteSquares = new Set(whitePieces.map(({ square }) => square));
  const mappedArmyPieces = army && boardIds ? Object.entries(boardIds).flatMap(([square, id]) => army.pieces[id] ? [{ square: square as Square, id, instance: army.pieces[id] }] : []) : [];
  const idsForLiveWhitePieces = whitePieces.map(({ square }) => boardIds?.[square]);
  const completeModifierIdentity = !!army && !!boardIds && mappedArmyPieces.length === whitePieces.length && new Set(idsForLiveWhitePieces).size === whitePieces.length &&
    idsForLiveWhitePieces.every((id) => !!id && army.pieces[id]?.status === 'deployed') &&
    mappedArmyPieces.every(({ square, instance }) => whiteSquares.has(square) && instance.status === 'deployed');
  const whiteModifierPieces = completeModifierIdentity ? whitePieces.map(({ square }) => {
    const instance = army!.pieces[boardIds![square]];
    const editionId = instance.editionId ?? (instance.modifierIds.includes('tempered') ? 'tempered' : undefined);
    return { pieceId: instance.id, ...(editionId ? { editionId } : {}), ...(instance.auraId ? { auraId: instance.auraId } : {}), ...(instance.headId ? { headId: instance.headId } : {}), ...(suppressedModifierPieceTypes.includes(instance.type) ? { scoringModifiersSuppressed: true } : {}) };
  }) : undefined;
  return calculateCheckScore({ category, tags: classified.tags, level: levels[category.name] ?? 1, pieces, masterCards, captureLevel: levels['Capture Bonus'] ?? levels['Capture Check'] ?? 1,
    checkmate: after.isCheckmate(), encounterIndex: eventState?.encounterIndex, boardPosition: { movedPieceSquare: classified.move.to, movedPieceType: after.get(classified.move.to)!.type, blackKingSquare,
      actualCheckers: classified.checkers.flatMap((square) => { const piece = after.get(square); return piece ? [{ square, type: piece.type }] : []; }), whitePieces, blackPieces,
      ...(eventState?.nonPawnMaterialDeficitWorsenedBy !== undefined && eventState.nonPawnMaterialDeficitWorsenedBy !== null ? { nonPawnMaterialDeficitWorsenedBy: eventState.nonPawnMaterialDeficitWorsenedBy } : {}),
      movedPieceCanBeLegallyCapturedByBlack,
      legalMajorCapturesByChecker,
      ...(whiteModifierPieces ? { whiteModifierPieces } : {}) },
    ...(whiteMoveNumber !== undefined ? { whiteMoveNumber } : {}), ...(checkingMoveNumber !== undefined ? { checkingMoveNumber } : {}),
    previousCheckingWhiteMoveNumber, whiteCheckHistoryComplete, checksLeft, bossEncounter,
    castleMove: classified.move.flags.includes('k') || classified.move.flags.includes('q'), castledEarlier: eventState?.castledEarlier === true,
    promotionMove: classified.move.flags.includes('p'), promotedPieceIds: eventState?.promotedWhitePieceIds ?? null, priorScoredCheckPieceType: eventState?.priorScoredCheckPieceType, houYifanSwitchCount: eventState?.houYifanSwitchCount, ordinaryQuietWhiteMoves: eventState?.ordinaryQuietWhiteMoves, priorWhitePieceLosses: eventState?.priorWhitePieceLosses, undevelopedBlackPieceCount: eventState?.undevelopedBlackPieceCount,
    currentPromotionPieceId: classified.move.flags.includes('p') ? movingId : undefined,
    ...(preMoveCash !== undefined ? { preMoveCash } : {}), ...(preMoveConsumableCount !== undefined ? { preMoveConsumableCount } : {}),
    ...(glassActivations !== undefined ? { glassActivations } : {}), ...(encounterStartWhitePieceCount !== undefined ? { encounterStartWhitePieceCount } : {}), ...(laskerActivationContext ? { laskerActivationContext } : {}), ...(editionActivationContext ? { editionActivationContext } : {}), checkTheoristStudyCount });
}

/** Score a legal check with only the currently revealed Boss's approved policy. */
export function scorePlayerCheckForRun(run: AnteRun, beforeFen: string, move: { from: Square; to: Square; promotion?: 'q'|'r'|'b'|'n' }, glassActivations?: readonly { pieceId: string; activationIndex: number; shattered: boolean; cancelledByKingSafety?: boolean; editionId?: 'glass' | 'ancient' }[], scoreBoardIds: Readonly<Record<string, string>> = run.boardIds, transactionKey?: string): CheckScoreBreakdown | null {
  const boss = !run.bossModifiersSuppressed && run.encounterIndex % 3 === 2 ? run.boss : null;
  const definition = boss && bossById(boss.id);
  const modifierSuppression = run.phase === 'playing' && run.turn === 'player' && !run.bossModifiersSuppressed && run.encounterIndex % 3 === 2 ? definition?.modifierSuppression : undefined;
  const suppressedModifierPieceTypes: readonly PieceSymbol[] = modifierSuppression === 'major-piece' ? ['r', 'q'] : modifierSuppression === 'minor-piece' ? ['p', 'n', 'b'] : [];
  const selectCategory: PrimaryCategorySelector = (categories) => {
    const selected = highestUnupgradedBaseProduct(categories);
    if (definition?.id === 'the-stubborn' && boss.stubbornCategory) return selected?.name === boss.stubbornCategory ? selected : undefined;
    if (definition?.id === 'the-various' && selected && boss.scoredCategories.includes(selected.name)) return undefined;
    return selected;
  };
  const cards = run.masterCards.map((card) => ({ ...card,
    ...(definition?.id === 'the-cheater' && boss?.disabledMasterCardId === card.id ? { disabled: true } : {}),
  }));
  const whiteMoveNumber = run.moveAllowance - run.movesLeft + 1;
  const currentWhiteMoveNumber = Number.isSafeInteger(whiteMoveNumber) && whiteMoveNumber >= 1 && whiteMoveNumber <= run.moveAllowance ? whiteMoveNumber : undefined;
  // Four opportunities are initialized per blind and every legal check spends one, even if suppressed.
  const startingCheckAllowance = runCheckAllowance(run);
  const checkingMoveNumber = startingCheckAllowance - run.checksLeft + 1;
  const currentCheckingMoveNumber = Number.isSafeInteger(checkingMoveNumber) && checkingMoveNumber >= 1 && checkingMoveNumber <= startingCheckAllowance ? checkingMoveNumber : undefined;
  let encounterStartWhitePieceCount: number | undefined;
  try {
    const encounterStartBoard = new Chess(run.encounterStartFen);
    encounterStartWhitePieceCount = encounterStartBoard.board().flat().filter((piece) => piece?.color === 'w').length;
  } catch {
    // A malformed or unavailable encounter-start snapshot fails closed for Minimalist Army.
  }
  let undevelopedBlackPieceCount: number | null = null;
  if (run.encounterStartBoardIds && run.blackMovedPieceIds) {
    try {
      const startBoard = new Chess(run.encounterStartFen);
      undevelopedBlackPieceCount = Object.entries(run.encounterStartBoardIds).filter(([square, id]) => id.startsWith('black:') && !id.includes(':boss:') && !run.blackMovedPieceIds!.includes(id) && scoreBoardIds[square] === id && ['n','b','r','q'].includes(startBoard.get(square as Square)?.type ?? '')).length;
    } catch { undevelopedBlackPieceCount = null; }
  }
  let nonPawnMaterialDeficitWorsenedBy: number | null = null;
  try {
    const startBoard = new Chess(run.encounterStartFen);
    const postBoard = new Chess(beforeFen);
    if (!postBoard.move(move)) throw new Error('Move did not apply');
    const materialCount = (board: Chess, color: 'w' | 'b') => (['n', 'b', 'r', 'q'] as const).reduce((sum, type) => sum + board.findPiece({ type, color }).length, 0);
    const startingDeficit = materialCount(startBoard, 'b') - materialCount(startBoard, 'w');
    const postDeficit = materialCount(postBoard, 'b') - materialCount(postBoard, 'w');
    nonPawnMaterialDeficitWorsenedBy = postDeficit - startingDeficit;
  } catch {
    // Missing or invalid encounter-start evidence fails closed for Sindarov.
  }
  const scoreAtLevels = (levels: Readonly<Record<string, number>>, selector = selectCategory) => scorePlayerCheck(beforeFen, move, levels, run.permanentPieceChipBonus.rook, run.permanentPieceChipBonus.knight,
    run.army, scoreBoardIds, cards, selector, glassActivations, currentWhiteMoveNumber, currentCheckingMoveNumber, run.cash, run.consumables.length,
    run.lastCheckingWhiteMoveNumber, run.whiteCheckHistoryComplete, run.checksLeft, run.encounterIndex % 3 === 2, encounterStartWhitePieceCount,
    { castledEarlier: run.castledThisEncounter, promotedWhitePieceIds: run.promotedWhitePieceIds, priorScoredCheckPieceType: run.lastScoredCheckPieceType, houYifanSwitchCount: run.houYifanSwitchCount, ordinaryQuietWhiteMoves: run.ordinaryQuietWhiteMovesThisEncounter, priorWhitePieceLosses: run.whitePieceLossesThisEncounter, undevelopedBlackPieceCount, encounterIndex: run.encounterIndex, nonPawnMaterialDeficitWorsenedBy, ticketsOwned: run.ticketsOwned, heldStudies: run.consumables },
    { seed: run.seed, transactionKey: `${run.encounterIndex}:${run.movesLeft}:${beforeFen}:${move.from}${move.to}${move.promotion ?? '-'}` },
    transactionKey ? { seed: run.seed, transactionKey: `${run.encounterIndex}:${transactionKey}` } : undefined, suppressedModifierPieceTypes);
  const baseScore = scoreAtLevels(run.levels);
  if (!baseScore || modifierSuppression || run.phase !== 'playing' || run.turn !== 'player' || definition?.id !== 'the-taunter') return baseScore;
  const tauntedLevel = Math.max(1, (run.levels[baseScore.category] ?? 1) - 1);
  if (tauntedLevel === (run.levels[baseScore.category] ?? 1)) return baseScore;
  const tauntedLevels = { ...run.levels, [baseScore.category]: tauntedLevel };
  return scoreAtLevels(tauntedLevels, (categories) => categories.find((category) => category.name === baseScore.category));
}

function shuffleBossMasterCards(seed: string, counters: AnteRun['randomCounters'], cards: readonly MasterCardInstance[]) {
  const shuffled = [...cards];
  let nextCounters = counters;
  for (let index = shuffled.length - 1; index > 0; index--) {
    const draw = consumeSeed(seed, nextCounters, 'boss-effect');
    nextCounters = draw.counters;
    const other = Math.floor(draw.value * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return { cards: shuffled, randomCounters: nextCounters };
}

export function pieceChipBonus(run: AnteRun, piece: 'rook' | 'knight'): number {
  const cardId = piece === 'rook' ? 'rook-tempering' : 'knight-drill';
  const ownedCardBonus = run.masterCards.some((card) => card.cardId === cardId) ? 2 : 0;
  return run.permanentPieceChipBonus[piece] + ownedCardBonus;
}

export function reorderMasterCard(run: AnteRun, cardInstanceId: string, direction: -1 | 1): AnteRun {
  const index = run.masterCards.findIndex((card) => card.id === cardInstanceId);
  const destination = index + direction;
  if (index < 0 || destination < 0 || destination >= run.masterCards.length) return run;
  const cards = [...run.masterCards];
  const [card] = cards.splice(index, 1);
  cards.splice(destination, 0, card);
  return { ...run, masterCards: cards };
}

export function sellMasterCard(run: AnteRun, cardInstanceId: string): AnteRun {
  if (run.phase !== 'shop') return run;
  const card = run.masterCards.find((owned) => owned.id === cardInstanceId);
  if (!card) return run;
  const definition = MASTER_CARD_DEFINITIONS[card.cardId as MasterCardId];
  const masterCards = run.masterCards.filter((owned) => owned.id !== cardInstanceId);
  return { ...run, cash: run.cash + definition.sellPrice, masterCards, message: `${definition.name} sold for $${definition.sellPrice}; its effect is no longer active.` };
}

export function offerType(offer: ShopOffer): ShopItemType {
  if (offer.kind === 'category' || offer.kind === 'consumable' && offer.consumable.startsWith('Chessvolution:')) return 'chessvolution';
  if (offer.kind === 'piece-bonus' || offer.kind === 'master-card') return 'master-card';
  if (offer.kind === 'recruit') return 'piece';
  return 'chaturanga';
}
export function offerRarity(offer: ShopOffer): ShopRarity | null {
  if (offer.kind === 'piece-bonus' || offer.kind === 'master-card') {
    const rarity = MASTER_CARD_REGISTRY[offer.cardId ?? (offer.kind === 'piece-bonus' ? offer.piece === 'rook' ? 'rook-tempering' : 'knight-drill' : 'file-scholar')].rarity;
    return rarity === 'common' || rarity === 'uncommon' || rarity === 'rare' ? rarity : null;
  }
  if (offer.kind === 'consumable' && offer.consumable.startsWith('Cards of Chess:')) return 'rare';
  if ((offer.kind === 'consumable' && offer.consumable.includes('Laminated')) || offer.kind === 'recruit') return 'uncommon';
  return 'common';
}
function weighted<T extends string>(items: readonly T[], weight: (item: T) => number, draw: number): T | undefined {
  const total = items.reduce((sum, item) => sum + Math.max(0, weight(item)), 0);
  if (!total) return items[0];
  let cursor = draw * total;
  for (const item of items) { cursor -= Math.max(0, weight(item)); if (cursor < 0) return item; }
  return items.at(-1);
}
export function selectHierarchicalOffer(pool: readonly ShopOffer[], draws: readonly [number, number, number]): ShopOffer | undefined {
  const eligible = pool.filter((offer) => offerRarity(offer) !== null);
  if (!eligible.length) return undefined;
  const types = [...new Set(eligible.map(offerType))];
  const type = weighted(types, (candidate) => SHOP_TYPE_WEIGHTS[candidate], draws[0])!;
  const ofType = eligible.filter((offer) => offerType(offer) === type);
  const raritySet = [...new Set(ofType.map(offerRarity).filter((rarity): rarity is ShopRarity => rarity !== null))];
  const rarities = type === 'master-card'
    ? (['common', 'uncommon', 'rare'] as const).filter((rarity) => ofType.some((offer) => offerRarity(offer) === rarity))
    : raritySet;
  const rarity = weighted(rarities, (candidate) => SHOP_RARITY_WEIGHTS[type][candidate], draws[1])!;
  const bucket = ofType.filter((offer) => offerRarity(offer) === rarity);
  return bucket[Math.min(bucket.length - 1, Math.floor(draws[2] * bucket.length))];
}
function offersForShop(run: AnteRun, rerolls: number): { offers: readonly ShopOffer[]; randomCounters: AnteRun['randomCounters'] } {
  let counters = run.randomCounters;
  const heldMasterCards = new Set(run.masterCards.map((card) => card.cardId));
  const heldConsumables = new Set(run.consumables);
  const pool = [...SHOP_OFFERS, ...secretChessvolutionOffersForRun(run)].filter((offer) => catalogAllowsOffer(offer, run)
    && !(isMasterShopOffer(offer) && heldMasterCards.has(offer.cardId))
    && !(offer.kind === 'consumable' && heldConsumables.has(offer.consumable)));
  const offers: ShopOffer[] = [];
  while (offers.length < ordinaryShopOfferCapacity(run) && pool.length) {
    const draws: number[] = [];
    for (let i = 0; i < 3; i++) { const draw = consumeSeed(run.seed, counters, 'shop'); counters = draw.counters; draws.push(draw.value); }
    const chosen = selectHierarchicalOffer(pool, draws as [number, number, number]);
    if (!chosen) break;
    const index = pool.indexOf(chosen);
    offers.push({ ...pool.splice(index, 1)[0], id: `${run.seed}:offer:${run.encounterIndex}:${rerolls}:${offers.length}:${index}` });
  }
  return { offers, randomCounters: counters };
}

export function createAnteRun(seed?: string, initialPhase: 'playing' | 'prep' = 'playing'): AnteRun {
  const encounter = encounterAt(0);
  const army = createInitialArmy();
  const start = buildEncounterPosition(army, 0);
  if ('reason' in start) throw new Error(start.reason);
  const runSeed = seed ?? globalThis.crypto.randomUUID();
  const created: AnteRun = { ante: 1, seed: runSeed, randomCounters: {}, clock: null, skipTagOfferVersion: 8, skipTagOffers: createSkipTagOffers(runSeed, 8), skipTagReceipts: [], pendingSkipBountyOfferIds: [], pendingRoyalFavorOfferIds: [], pendingFreshMarketOfferIds: [], pendingSkipMasterCardOfferIds: [], shopSkipMasterCardOfferIds: [], consumedSkipMasterCardOfferIds: [], pendingEnchantedMasterOfferIds: [], consumedEnchantedMasterOfferIds: [], shopRoyalFavorOfferIds: [], shopFreshMarketOfferIds: [], shopInitialOfferIds: [], shopFreePackSlotIds: [], shopRoyalFavorApplicationCount: 0, freshMarketRerollAvailable: false, paidRerollsThisShop: 0, packReturnPhase: null, skipPackRewardOfferId: null, skippedEncounters: 0, encounterIndex: 0, punisherCyclePosition: 0, encounterStartFen: start.fen, currentBoardFen: start.fen, encounterStartBoardIds: start.boardIds, blackMovedPieceIds: [], army, boardIds: start.boardIds, match: MATCHES[0], phase: initialPhase, turn: initialPhase === 'playing' ? 'player' : 'done', processedEventIds: [], score: 0, checksLeft: 4, goal: encounter.goal, movesLeft: MOVES_PER_ANTE, moveAllowance: MOVES_PER_ANTE,
    lastCheckingWhiteMoveNumber: null, whiteCheckHistoryComplete: true, lastScoredCheckPieceType: null, houYifanSwitchCount: 0, ordinaryQuietWhiteMovesThisEncounter: 0, whitePieceLossesThisEncounter: 0, whitePieceLossEventIds: [], castledThisEncounter: false, promotedWhitePieceIds: [], shatterInsurancePaidEncounterIndex: null, cash: 0, captureCashEarned: 0, glitchedCashEarned: 0, glitchedCashEventIds: [], checkTaxEarned: 0, checkTaxEventIds: [], captureRebateEarned: 0, captureRebateEventIds: [], cashOut: 0, cashOutBreakdown: null, cashOutCollected: false, levels: {}, categoryPlayCounts: {}, categoryCountsComplete: true, scoredCaptureChecks: 0, scoredCaptureChecksComplete: true, discoveredSecretCheckCategories: [], permanentPieceChipBonus: { rook: 0, knight: 0 }, voucherRedeemed: false, anteVoucherOfferId: '', anteVoucherSold: false, cashoutVoucherRedeemed: false, cashoutVoucherPending: false, glassShatterMutations: [],
    masterCards: [], consumables: [], lastUsedConsumable: null, heldConsumableIds: [], nextHeldConsumableSerial: 0, ticketsOwned: [], anteTicketOfferId: null, anteTicketOfferAnte: null, anteTicketOfferSold: false, purchasedThisShop: [], offers: [], rerolls: 0, packOffers: [], packMasterOffers: [], packPieceOffers: [], packOfferId: 'pack:0', packOfferSold: false, packSlots: [], activePackId: null, lastScore: null,
    boss: initialBossState(bossForOrdinal(runSeed, 0).id), bossHistory: [bossForOrdinal(runSeed, 0).id], bossOrdinal: 1, bossOrderOverrides: [], bossRerollsUsedThisAnte: 0, bossRerollSeenThisAnte: [], bossModifiersSuppressed: false,
    message: 'Opening Match · Your Friend. Review the quota and opponent tier, then begin.' };
  return refreshCurrentChangeOpponentOffer(created);
}

function refreshCurrentChangeOpponentOffer(run: AnteRun): AnteRun {
  const offerIndex = run.skipTagOffers.findIndex((offer) => offer.encounterIndex === run.encounterIndex && offer.tagId === 'change-opponent');
  if (offerIndex < 0 || !run.boss) return run;
  const ordinal = run.bossOrdinal - 1;
  const replacementBossId = deterministicSkipOpponent(run.seed, ordinal, run.encounterIndex, run.boss.id, run.bossOrderOverrides, new Set(), runEffectiveAnte(run, run.encounterIndex), run.bossHistory.slice(0, -1));
  if (!replacementBossId) return run;
  const skipTagOffers = [...run.skipTagOffers];
  skipTagOffers[offerIndex] = { ...skipTagOffers[offerIndex], replacementBossId };
  return { ...run, skipTagOffers };
}

function replaceCurrentBossInOrder(run: AnteRun, replacementBossId: BossId): AnteRun | null {
  const ordinal = run.bossOrdinal - 1;
  const currentBossId = run.boss?.id;
  const currentPool = runEffectiveAnte(run, run.encounterIndex) === 8 ? bossPoolForOrdinal(7) : bossPoolForOrdinal(0);
  if (!currentBossId || currentBossId === replacementBossId || !currentPool.some((boss) => boss.id === replacementBossId) || run.bossHistory.slice(0, -1).includes(replacementBossId)) return null;
  const overrides = [...run.bossOrderOverrides];
  const put = (targetOrdinal: number, bossId: BossId) => {
    const existing = overrides.findIndex((entry) => entry.ordinal === targetOrdinal);
    if (existing < 0) overrides.push({ ordinal: targetOrdinal, bossId });
    else overrides[existing] = { ordinal: targetOrdinal, bossId };
  };
  if (ordinal < 7 && currentPool === bossPoolForOrdinal(0)) {
    const futureOrdinal = Array.from({ length: 7 - ordinal }, (_, offset) => ordinal + offset + 1)
      .find((candidateOrdinal) => bossForRunOrdinal(run.seed, candidateOrdinal, overrides).id === replacementBossId);
    put(ordinal, replacementBossId);
    if (futureOrdinal !== undefined) put(futureOrdinal, currentBossId);
  } else put(ordinal, replacementBossId);
  const bossHistory = [...run.bossHistory];
  if (bossHistory.length) bossHistory[bossHistory.length - 1] = replacementBossId;
  return { ...run, boss: initialBossState(replacementBossId), bossHistory, bossOrderOverrides: overrides };
}

/** Paid, pre-start Boss reroll from a held Disabler Ticket. Invalid/exhausted calls are pure no-ops. */
export function rerollBossWithTicket(run: AnteRun, eventId = `ticket-boss-reroll:${run.ante}:${run.bossRerollsUsedThisAnte}`): AnteRun {
  if (!eventId || run.processedEventIds.includes(eventId)) return run;
  if (run.phase !== 'prep' || run.match !== 'Boss' || run.encounterIndex % 3 !== 2 || !run.boss || run.cash < 10 || !run.ticketsOwned.includes('disabler')) return run;
  if (!run.ticketsOwned.includes('crippler') && run.bossRerollsUsedThisAnte >= 1) return run;
  const ordinal = run.bossOrdinal - 1;
  const seen = new Set<BossId>([...run.bossRerollSeenThisAnte, run.boss.id]);
  const candidates = (runEffectiveAnte(run, run.encounterIndex) === 8 ? bossPoolForOrdinal(7) : bossPoolForOrdinal(0)).flatMap((candidate) => {
    if (seen.has(candidate.id)) return [];
    const replacement = replaceCurrentBossInOrder(run, candidate.id);
    return replacement ? [{ id: candidate.id, replacement }] : [];
  });
  if (!candidates.length) return run;
  const draw = seededValue(run.seed, 'ticket-boss-reroll', ordinal * 100 + run.bossRerollsUsedThisAnte);
  const chosen = candidates[Math.min(candidates.length - 1, Math.floor(draw * candidates.length))].replacement;
  return withEvent({ ...chosen, cash: run.cash - 10, bossRerollsUsedThisAnte: run.bossRerollsUsedThisAnte + 1, bossRerollSeenThisAnte: [...seen, chosen.boss!.id],
    message: `Boss Ticket reroll: ${bossById(chosen.boss?.id)?.name ?? 'Boss'} selected. Paid $10; prior actual Boss encounters remain excluded.` }, eventId);
}

export function beginEncounter(run: AnteRun, atMs = Date.now()): AnteRun {
  if (run.phase !== 'prep') return run;
  const bossModifiersSuppressed = run.encounterIndex % 3 === 2 && !!run.boss && run.masterCards.some((card) => card.cardId === 'magnus-carlsen' && card.id !== run.boss?.disabledMasterCardId);
  const position = buildEncounterPosition(run.army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, bossModifiersSuppressed));
  if ('reason' in position) return { ...run, message: position.reason };
  const moveAllowance = bossModifiersSuppressed ? runMoveAllowance(run, run.encounterIndex, run.boss?.id, true) : run.moveAllowance;
  const checksLeft = bossModifiersSuppressed ? runCheckAllowance(run, run.encounterIndex, run.boss?.id, true) : run.checksLeft;
  const bossHistory = run.encounterIndex % 3 === 2 && run.boss
    ? [...run.bossHistory.slice(0, -1), run.boss.id]
    : run.bossHistory;
  let started: AnteRun = { ...run, bossHistory, punisherCyclePosition: 0, clock: !bossModifiersSuppressed && run.encounterIndex % 3 === 2 && run.boss?.id === 'the-clock' ? startEncounterClock(atMs) : null, bossModifiersSuppressed, goal: bossModifiersSuppressed ? bossGoalForEncounter(run.encounterIndex, run.boss?.id, true, runEffectiveAnte(run, run.encounterIndex)) : run.goal, moveAllowance, movesLeft: bossModifiersSuppressed ? moveAllowance : run.movesLeft, checksLeft, encounterStartFen: position.fen, currentBoardFen: position.fen, encounterStartBoardIds: position.boardIds, blackMovedPieceIds: [], boardIds: position.boardIds, lastCheckingWhiteMoveNumber: null, whiteCheckHistoryComplete: true, lastScoredCheckPieceType: null, houYifanSwitchCount: 0, ordinaryQuietWhiteMovesThisEncounter: 0, whitePieceLossesThisEncounter: 0, whitePieceLossEventIds: [], castledThisEncounter: false, phase: 'playing', turn: 'player', message: `${run.match} begins. Score checks within ${moveAllowance} White moves.` };
  if (run.encounterIndex % 3 === 2) {
    const daggerIndex = started.masterCards.findIndex((card) => card.cardId === 'dagger-of-greater-good' && card.id !== started.boss?.disabledMasterCardId);
    const neighbor = daggerIndex >= 0 ? started.masterCards[daggerIndex + 1] : undefined;
    if (neighbor) {
      const prior = started.masterCards[daggerIndex].progress;
      const sacrificedCardIds = prior?.kind === 'dagger-of-greater-good' ? [...prior.sacrificedCardIds] : [];
      if (!sacrificedCardIds.includes(neighbor.id)) {
        const value = prior?.kind === 'dagger-of-greater-good' ? prior.sacrificedSellValue : 0;
        const masterCards = started.masterCards.filter((card) => card.id !== neighbor.id).map((card) => card.id === started.masterCards[daggerIndex].id ? { ...card, progress: { kind: 'dagger-of-greater-good' as const, sacrificedCardIds: [...sacrificedCardIds, neighbor.id], sacrificedSellValue: value + MASTER_CARD_REGISTRY[neighbor.cardId].sellPrice } } : card);
        started = { ...started, masterCards };
      }
    }
  }
  return started;
}

/** Settles a saved active Boss clock at an authoritative transaction boundary. */
export function settleRunClock(run: AnteRun, atMs = Date.now()): AnteRun {
  if (!run.clock || run.phase !== 'playing') return run;
  const settlement = settleEncounterClock(run.clock, atMs);
  if (!settlement.timedOut) return settlement.clock === run.clock ? run : { ...run, clock: settlement.clock };
  if (settlement.timedOut === 'black' && run.score >= run.goal) return clearMatch({ ...run, clock: settlement.clock }, 'The Clock expired for Black after the quota was reached. Match cleared!');
  return { ...run, clock: settlement.clock, phase: 'lost', turn: 'done', message: `The Clock expired for ${settlement.timedOut === 'white' ? 'White' : 'Black'}. Run lost; restart to try again.` };
}

export function applyRunMoveIdentity(run: AnteRun, move: MoveIdentityInput): AnteRun | null {
  if (run.phase !== 'playing' || (move.color === 'w' ? run.turn !== 'player' : run.turn !== 'engine')) return null;
  const movingId = run.boardIds[move.from];
  if (move.color === 'w' && (!movingId || !run.army.pieces[movingId] || run.army.pieces[movingId].status !== 'deployed')) return null;
  if (move.color === 'b' && (!movingId || !movingId.startsWith('black:'))) return null;
  const result = applyMoveIdentity(run.army, run.boardIds, move);
  if (!result) return null;
  const blackMovedPieceIds = move.color === 'b' && run.blackMovedPieceIds !== null ? [...new Set([...run.blackMovedPieceIds, ...Object.entries(run.boardIds).flatMap(([square, id]) => id.startsWith('black:') && result.boardIds[square] !== id ? [id] : [])])] : run.blackMovedPieceIds;
  return { ...run, army: result.army, boardIds: result.boardIds, blackMovedPieceIds };
}
function preparedArmyUpdate(run: AnteRun, army: Army, message: string): AnteRun {
  const position = buildEncounterPosition(army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex));
  return 'reason' in position ? { ...run, message: position.reason } : { ...run, army, encounterStartFen: position.fen, currentBoardFen: position.fen, encounterStartBoardIds: position.boardIds, blackMovedPieceIds: [], boardIds: position.boardIds, message };
}
export function benchRunPiece(run: AnteRun, id: string): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = benchPiece(run.army, id);
  return 'error' in result ? run : preparedArmyUpdate(run, result.army, `${run.army.pieces[id].type.toUpperCase()} · ${id} moved to reserve.`);
}
export function deployRunPiece(run: AnteRun, id: string, square: Square): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = deployPiece(run.army, id, square);
  return 'error' in result ? { ...run, message: result.error } : preparedArmyUpdate(run, result.army, `${result.army.pieces[id].type.toUpperCase()} · ${id} deployed on ${square}.`);
}
export function repositionRunPiece(run: AnteRun, id: string, square: Square): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = repositionDeployedPiece(run.army, id, square);
  if ('error' in result) return { ...run, message: result.error };
  const piece = result.army.pieces[id];
  const message = result.swappedId
    ? `${id} swapped with ${result.swappedId} on ${square}; both IDs remain deployed.`
    : `${id} moved from ${result.from} to ${square}; the same piece ID remains deployed.`;
  return preparedArmyUpdate(run, result.army, message);
}
export function sellRunPiece(run: AnteRun, id: string): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = sellReservePiece(run.army, id);
  return 'error' in result ? run : { ...run, army: result.army, cash: run.cash + result.proceeds, message: `${id} sold for $${result.proceeds}.` };
}
export function destroyRunPiece(run: AnteRun, id: string): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = destroyReservePiece(run.army, id);
  return 'error' in result ? run : { ...recordPermanentWhitePieceDestructions({ ...run, army: result.army }, [id]), message: `${id} permanently destroyed. This cannot be recovered.` };
}
export function cloneRunPiece(run: AnteRun, id: string): AnteRun {
  void id;
  return run;
}
export function cloneRunPieceAt(run: AnteRun, id: string, squares: readonly Square[]): AnteRun {
  if (run.phase !== 'prep') return run;
  const result = clonePiecesAt(run.army, id, squares);
  if ('error' in result) return { ...run, message: result.error };
  if (run.cash < result.price) return { ...run, message: `Cloning costs $${result.price}; no charge was made.` };
  return { ...run, army: result.army, cash: run.cash - result.price, message: `${result.pieces.map((piece) => piece.id).join(' and ')} cloned to selected setup squares for $${result.price}.` };
}
export function recoverBetweenEncounters(run: AnteRun): { army: Army; recoveredIds: string[] } { return recoverCapturedPieces(run.army); }

function withEvent(run: AnteRun, eventId: string): AnteRun { return { ...run, processedEventIds: [...run.processedEventIds, eventId].slice(-128) }; }
function resolveDraw(run: AnteRun, eventId: string): AnteRun {
  const packs = freshPackSlots(run.seed, run.encounterIndex, run.randomCounters);
  const packed = withPackAliases(run, packs.slots, null);
  const drawResult = { ...packed, pendingSkipBountyOfferIds: run.encounterIndex % 3 === 2 ? [] : run.pendingSkipBountyOfferIds, clock: run.clock ? stopEncounterClock(run.clock) : null, randomCounters: packs.randomCounters, phase: 'cashout' as const, turn: 'done' as const, cashOut: 0,
    cashOutBreakdown: { base: 0, unusedMoves: 0, interest: 0, cashoutVoucherBonus: 0, pawnBrokerBonus: 0, dividendBonus: 0, bossBonus: 0, goldEditionBonus: 0, goldHeadBonus: 0, skipTagBountyBonus: 0, glitchedEditionCashEarned: run.glitchedCashEarned, prePayoutBankroll: run.cash, captureCashEarned: run.captureCashEarned, total: 0 }, cashOutCollected: false,
    offers: [], rerolls: 0, purchasedThisShop: [] };
  const next = run.processedEventIds.includes(eventId) ? drawResult : withEvent(drawResult, eventId);
  return { ...next, message: 'Draw. Capture cash is retained; no match-end reward is paid.' };
}
export function recordPlayerMove(run: AnteRun, score: CheckScoreBreakdown | null, outcome: 'live' | 'checkmate' | 'draw', eventId: string, tactic: BossTactic | null = null, captureValue = 0, gaveCheck = !!score, capturedBlackPawn = false, commit: { movedPieceType?: import('chess.js').PieceSymbol; ordinaryQuietWhiteMove?: boolean; atMs?: number; postMoveFen?: string } = {}): AnteRun {
  if (run.phase !== 'playing' || run.turn !== 'player' || run.movesLeft <= 0 || !eventId || run.processedEventIds.includes(eventId)) return run;
  let scoringRun = run;
  if (run.clock) { const clockAtMs = commit.atMs ?? Date.now(); const clockMove = completeEncounterClockMove(run.clock, 'white', clockAtMs, true); if (clockMove.timedOut) return settleRunClock(run, clockAtMs); if (!clockMove.completed) return run; scoringRun = { ...run, clock: clockMove.clock }; }
  const isBossEncounter = run.encounterIndex % 3 === 2 && !run.bossModifiersSuppressed;
  const definition = isBossEncounter && run.boss ? bossById(run.boss.id) : null;
  let boss = isBossEncounter ? advanceBoss(scoringRun.boss, gaveCheck && !score ? null : tactic) : scoringRun.boss;
  let randomCounters = scoringRun.randomCounters;
  if (boss && gaveCheck && definition?.id === 'the-cheater') {
    boss = { ...boss, disabledMasterCardId: null };
    if (score && scoringRun.masterCards.length) {
      const draw = consumeSeed(scoringRun.seed, randomCounters, 'boss-effect');
      randomCounters = draw.counters;
      const chosen = scoringRun.masterCards[Math.floor(draw.value * scoringRun.masterCards.length)];
      boss = { ...boss, disabledMasterCardId: chosen.id };
    }
  }
  if (boss && score && definition?.id === 'the-stubborn' && !boss.stubbornCategory) boss = { ...boss, stubbornCategory: score.category };
  if (boss && score && definition?.id === 'the-various' && !boss.scoredCategories.includes(score.category)) boss = { ...boss, scoredCategories: [...boss.scoredCategories, score.category] };
  if (boss && score && definition?.id === 'the-force-of-the-jedi' && scoringRun.masterCards.length > 1) {
    const shuffled = shuffleBossMasterCards(scoringRun.seed, randomCounters, scoringRun.masterCards);
    randomCounters = shuffled.randomCounters;
    scoringRun = { ...scoringRun, masterCards: shuffled.cards };
  }
  const resolvedScore = outcome === 'checkmate' && score ? { ...score, total: score.total * 2, points: score.total * 2,
    operations: [...score.operations, { sequence: score.operations.length + 1, phase: 'final' as const, kind: 'double-points' as const, sourceId: 'final:checkmate-double', sourceLabel: 'Checkmate', targetId: 'run-points', beforeChips: score.chips, afterChips: score.chips, beforeMultiplier: score.multiplier, afterMultiplier: score.multiplier, note: `Checkmate doubles the fully resolved score from ${score.total} to ${score.total * 2} points.` }] } : score;
  const categoryPlayCounts = { ...(scoringRun.categoryPlayCounts ?? {}) };
  if (score) categoryPlayCounts[score.category] = (categoryPlayCounts[score.category] ?? 0) + 1;
  const scoredCaptureChecks = scoringRun.scoredCaptureChecks + Number(!!score?.tags.includes('capture'));
  const discoveredSecretCheckCategories = score && SECRET_CHESSVOLUTION_CARDS.some((card) => card.category === score.category)
    ? [...new Set([...scoringRun.discoveredSecretCheckCategories, score.category as SecretCheckCategory])]
    : scoringRun.discoveredSecretCheckCategories;
  const checkTax = score && hasActiveMasterCard(scoringRun, 'check-tax') && !scoringRun.checkTaxEventIds.includes(eventId) ? 1 : 0;
  const captureRebate = capturedBlackPawn && hasActiveMasterCard(scoringRun, 'capture-rebate') && scoringRun.captureRebateEarned < 5 && !scoringRun.captureRebateEventIds.includes(eventId) ? 1 : 0;
  const glitchedCash = score?.operations.reduce((sum, operation) => sum + (operation.kind === 'cash-award' ? operation.cashDelta ?? 0 : 0), 0) ?? 0;
  const glitchedCashEventIds = glitchedCash > 0 ? [...scoringRun.glitchedCashEventIds, eventId].slice(-128) : scoringRun.glitchedCashEventIds;
  let next = withEvent({ ...scoringRun, currentBoardFen: commit.postMoveFen ?? scoringRun.currentBoardFen, clock: outcome === 'live' ? scoringRun.clock : scoringRun.clock ? stopEncounterClock(scoringRun.clock) : null, boss, randomCounters, categoryPlayCounts, scoredCaptureChecks, discoveredSecretCheckCategories, castledThisEncounter: tactic === 'castle' ? true : scoringRun.castledThisEncounter, levels: score && definition?.id === 'the-taunter' ? { ...scoringRun.levels, [score.category]: Math.max(1, (scoringRun.levels[score.category] ?? 1) - 1) } : scoringRun.levels, cash: scoringRun.cash + captureValue + checkTax + captureRebate + glitchedCash,
    glitchedCashEarned: scoringRun.glitchedCashEarned + glitchedCash, glitchedCashEventIds,
    checkTaxEarned: scoringRun.checkTaxEarned + checkTax, checkTaxEventIds: checkTax ? [...scoringRun.checkTaxEventIds, eventId] : scoringRun.checkTaxEventIds,
    captureRebateEarned: scoringRun.captureRebateEarned + captureRebate, captureRebateEventIds: captureRebate ? [...scoringRun.captureRebateEventIds, eventId] : scoringRun.captureRebateEventIds,
    captureCashEarned: scoringRun.captureCashEarned === null ? null : scoringRun.captureCashEarned + captureValue,
    turn: outcome === 'live' ? 'engine' : 'done', score: scoringRun.score + (resolvedScore?.total ?? 0), checksLeft: Math.max(0, scoringRun.checksLeft - (gaveCheck ? 1 : 0)), movesLeft: scoringRun.movesLeft - 1,
    lastCheckingWhiteMoveNumber: gaveCheck ? scoringRun.moveAllowance - scoringRun.movesLeft + 1 : scoringRun.lastCheckingWhiteMoveNumber,
    lastScore: resolvedScore ?? scoringRun.lastScore, lastScoredCheckPieceType: score && commit.movedPieceType ? commit.movedPieceType : scoringRun.lastScoredCheckPieceType, houYifanSwitchCount: score && commit.movedPieceType ? (scoringRun.lastScoredCheckPieceType && scoringRun.lastScoredCheckPieceType !== commit.movedPieceType ? Math.min(4, (scoringRun.houYifanSwitchCount ?? 0) + 1) : 0) : scoringRun.houYifanSwitchCount, ordinaryQuietWhiteMovesThisEncounter: scoringRun.ordinaryQuietWhiteMovesThisEncounter === null ? null : scoringRun.ordinaryQuietWhiteMovesThisEncounter + (commit.ordinaryQuietWhiteMove ? 1 : 0) }, eventId);
  if (score?.masterCardProgressUpdates?.length) {
    const updates = new Map(score.masterCardProgressUpdates.map((item) => [item.instanceId, item.progress]));
    next = { ...next, masterCards: next.masterCards.map((card) => updates.has(card.id) ? { ...card, progress: updates.get(card.id) } : card) };
  }
  if (score && score.category !== 'Capture Bonus') {
    const whiteMoveNumber = scoringRun.moveAllowance - scoringRun.movesLeft + 1;
    for (const card of scoringRun.masterCards) if (card.cardId === 'mikhail-tal' && card.id !== scoringRun.boss?.disabledMasterCardId) {
      const roll = seededValue(`${scoringRun.seed}:${scoringRun.encounterIndex}:${whiteMoveNumber}:${card.id}`, 'effects', 0);
      if (roll < 0.25) next = { ...next, levels: { ...next.levels, [score.category]: (next.levels[score.category] ?? 1) + 1 } };
    }
  }
  let progressed = { ...next, boss: scoringRun.boss };
  if (score) progressed = recordOpeningBookGrowth(progressed, scoringRun.moveAllowance - scoringRun.movesLeft + 1);
  if (outcome === 'checkmate' && next.score >= next.goal) {
    progressed = updateOwnedCardProgress(progressed, 'checkmate-collector', (progress) => {
      const mates = progress?.kind === 'checkmate-collector' ? progress.winningMates : 0;
      return { kind: 'checkmate-collector', winningMates: Math.min(7, mates + 1) };
    });
  }
  next = { ...next, masterCards: progressed.masterCards };
  if (outcome === 'checkmate') return next.score >= next.goal ? clearMatch(next, 'You delivered checkmate. Match cleared!') : { ...next, clock: next.clock ? stopEncounterClock(next.clock) : null, phase: 'lost', message: `Checkmate score ${next.score} did not reach quota ${next.goal}. Run lost.` };
  if (outcome === 'draw') return resolveDraw(next, eventId);
  if (next.score >= next.goal) return { ...next, message: `Quota reached: ${next.score} / ${next.goal}. Waiting for Stockfish’s reply before the match is cleared.` };
  const suppressed = gaveCheck && !score && (definition?.id === 'the-stubborn' || definition?.id === 'the-various');
  return { ...next, message: score ? `Check scored ${score.total}. Stockfish is replying.` : suppressed ? `${definition.name} suppressed this check; no points scored. Stockfish is replying.` : 'No check scored. Stockfish is replying.' };
}

export function recordEngineOutcome(run: AnteRun, outcome: EngineOutcome, eventId: string, capturedWhitePieceId?: string, postMoveFen?: string, atMs = Date.now()): AnteRun {
  if (run.phase !== 'playing' || run.turn !== 'engine' || !eventId || run.processedEventIds.includes(eventId)) return run;
  const clockMove = run.clock ? completeEncounterClockMove(run.clock, 'black', atMs, true) : null;
  if (clockMove?.timedOut) return settleRunClock(run, atMs);
  if (clockMove && !clockMove.completed) return run;
  const captureRewardRun = capturedWhitePieceId ? grantPurpleHeadCapture(run, capturedWhitePieceId) : run;
  const activePunisher = run.match === 'Boss' && run.encounterIndex % 3 === 2 && !run.bossModifiersSuppressed && run.boss?.id === 'the-punisher';
  const punisherCyclePosition = activePunisher ? ((run.punisherCyclePosition ?? 0) + 1) % 5 : run.punisherCyclePosition ?? 0;
  const next = withEvent({ ...captureRewardRun, punisherCyclePosition, currentBoardFen: postMoveFen ?? captureRewardRun.currentBoardFen, clock: clockMove ? (outcome === 'live' ? clockMove.clock : stopEncounterClock(clockMove.clock)) : null, turn: outcome === 'live' ? 'player' : 'done' }, eventId);
  if (outcome === 'checkmate') return { ...next, clock: next.clock ? stopEncounterClock(next.clock) : null, phase: 'lost', message: 'Stockfish checkmated you. Run lost; restart to try again.' };
  if (outcome === 'draw') return resolveDraw(next, eventId);
  if (next.score >= next.goal) return clearMatch(next, `Goal reached: ${next.score} / ${next.goal}. Match cleared!`);
  const botezActive = next.match === 'Boss' && next.encounterIndex % 3 === 2 && !next.bossModifiersSuppressed && next.boss?.id === 'botez-gambit';
  const completedWhiteMoves = next.moveAllowance - next.movesLeft;
  if (botezActive && completedWhiteMoves === 10) {
    let queenRemains = true;
    if (postMoveFen) {
      try { queenRemains = new Chess(postMoveFen).board().flat().some((piece) => piece?.color === 'w' && piece.type === 'q'); }
      catch { queenRemains = true; }
    }
    if (queenRemains) return { ...next, clock: next.clock ? stopEncounterClock(next.clock) : null, phase: 'lost', message: postMoveFen
      ? 'Botez Gambit deadline: a White Queen remained after Black’s reply to White move 10. Run lost; restart to try again.'
      : 'Botez Gambit deadline: the live board could not be verified after White move 10. Run lost; restart to try again.' };
  }
  if (next.movesLeft <= 0 || next.checksLeft <= 0) return { ...next, clock: next.clock ? stopEncounterClock(next.clock) : null, phase: 'lost', message: `Allowance exhausted at ${next.score} / ${next.goal}. Run lost; restart to try again.` };
  return { ...next, message: `Your move · ${next.score} / ${next.goal} points · ${next.movesLeft} moves left.` };
}

export function setEngineTurnFailed(run: AnteRun): AnteRun {
  return run.phase === 'playing' && run.turn === 'engine' ? { ...run, turn: 'engine-error', message: 'Engine reply failed. Retry the local engine; this move is still pending.' } : run;
}
export function resumeFailedEngineTurn(run: AnteRun): AnteRun {
  return run.phase === 'playing' && run.turn === 'engine-error' ? { ...run, turn: 'engine' } : run;
}

function calculateCashOut(run: AnteRun): CashOutBreakdown {
  const base = BASE_PAYOUTS[Math.min(run.encounterIndex, BASE_PAYOUTS.length - 1)];
  const unusedMoves = Math.min(UNUSED_MOVE_CAP, Math.floor(run.movesLeft / UNUSED_MOVE_DIVISOR));
  const prePayoutBankroll = run.cash;
  const interest = Math.min(interestCapFor(run.ticketsOwned), Math.floor(prePayoutBankroll / INTEREST_CASH_STEP));
  const cashoutVoucherBonus = 0; // Legacy prototype flags are retained, but their unsupported effect is not applied.
  const pawnBrokerBonus = hasActiveMasterCard(run, 'pawn-broker') ? 2 : 0;
  const dividendBonus = prePayoutBankroll >= 25 && hasActiveMasterCard(run, 'dividend') ? 2 : 0;
  const bossBonus = run.encounterIndex % 3 === 2 && bossById(run.boss?.id)?.sourceGrounded ? bossReward(run.boss) : 0;
  const liveWhitePieces = [...new Set(Object.values(run.boardIds))].map((id) => run.army.pieces[id]).filter((piece) => piece?.status === 'deployed');
  const goldEditionBonus = liveWhitePieces.filter((piece) => piece.editionId === 'gold').length * 3;
  const goldHeadBonus = liveWhitePieces.filter((piece) => piece.headId === 'gold').length * 3;
  const skipTagBountyBonus = run.match === 'Boss' && run.encounterIndex % 3 === 2 ? run.pendingSkipBountyOfferIds.length * 25 : 0;
  return { base, unusedMoves, interest, cashoutVoucherBonus, pawnBrokerBonus, dividendBonus, bossBonus, goldEditionBonus, goldHeadBonus, skipTagBountyBonus, glitchedEditionCashEarned: run.glitchedCashEarned, prePayoutBankroll, captureCashEarned: run.captureCashEarned, total: base + unusedMoves + interest + cashoutVoucherBonus + pawnBrokerBonus + dividendBonus + bossBonus + goldEditionBonus + goldHeadBonus + skipTagBountyBonus };
}
function hasActiveMasterCard(run: AnteRun, cardId: MasterCardId): boolean {
  const card = run.masterCards.find((instance) => instance.cardId === cardId);
  return !!card && run.boss?.disabledMasterCardId !== card.id;
}
function updateOwnedCardProgress(run: AnteRun, cardId: MasterCardId, update: (progress: MasterCardProgress | undefined) => MasterCardProgress): AnteRun {
  let changed = false;
  const masterCards = run.masterCards.map((card) => {
    if (card.cardId !== cardId || run.boss?.disabledMasterCardId === card.id) return card;
    const progress = update(card.progress);
    if (progress === card.progress) return card;
    changed = true;
    return { ...card, progress };
  });
  return changed ? { ...run, masterCards } : run;
}
export function recordPermanentWhitePieceDestructions(run: AnteRun, pieceIds: readonly string[]): AnteRun {
  if (!pieceIds.length) return run;
  let next = run;
  for (const card of run.masterCards) {
    if (card.cardId !== 'shattered-crown' || card.id === run.boss?.disabledMasterCardId) continue;
    const previous = card.progress?.kind === 'shattered-crown' ? card.progress.destroyedWhitePieceIds : [];
    const ids = [...new Set([...previous, ...pieceIds.filter((id) => id && run.army.pieces[id]?.type !== 'k')])];
    if (ids.length !== previous.length) next = { ...next, masterCards: next.masterCards.map((item) => item.id === card.id ? { ...item, progress: { kind: 'shattered-crown', destroyedWhitePieceIds: ids } } : item) };
  }
  return next;
}
export function recordWhitePieceLoss(run: AnteRun, pieceId: string, eventId: string): AnteRun {
  if (run.phase !== 'playing' || !pieceId || !eventId || run.whitePieceLossEventIds.includes(eventId) || run.whitePieceLossesThisEncounter === null) return run;
  return { ...run, whitePieceLossesThisEncounter: run.whitePieceLossesThisEncounter + 1, whitePieceLossEventIds: [...run.whitePieceLossEventIds, eventId].slice(-128) };
}
export function recordBlackNonPawnCapture(run: AnteRun, encounterPieceId: string): AnteRun {
  if (!encounterPieceId) return run;
  let next = run;
  for (const card of run.masterCards) {
    if (card.cardId !== 'bounty-hunter-tally' || card.id === run.boss?.disabledMasterCardId) continue;
    const previous = card.progress?.kind === 'bounty-hunter-tally' ? card.progress.capturedBlackPieceIds : [];
    if (!previous.includes(encounterPieceId)) next = { ...next, masterCards: next.masterCards.map((item) => item.id === card.id ? { ...item, progress: { kind: 'bounty-hunter-tally', capturedBlackPieceIds: [...previous, encounterPieceId].slice(-25) } } : item) };
  }
  return next;
}
function grantPurpleHeadCapture(run: AnteRun, pieceId: string): AnteRun {
  const piece = run.army.pieces[pieceId];
  if (!piece || piece.type === 'k' || piece.status !== 'captured' || piece.headId !== 'purple' || run.consumables.length >= consumableCapacity(run)) return run;
  const pool = eligibleRandomConsumableRewards('chaturanga');
  if (!pool.length || pool.some((card) => catalogStatusFor(card).status !== 'eligible')) return run;
  const draw = consumeSeed(run.seed, run.randomCounters, 'head-capture');
  const card = pool[Math.min(pool.length - 1, Math.floor(draw.value * pool.length))];
  return { ...run, ...addHeldConsumable(run, card), randomCounters: draw.counters };
}
function grantBlueHeadRewards(run: AnteRun): { run: AnteRun; cards: readonly Consumable[] } {
  const headIds = [...new Set(Object.values(run.boardIds))]
    .map((id) => run.army.pieces[id])
    .filter((piece) => piece?.status === 'deployed' && piece.headId === 'blue')
    .map((piece) => piece.id)
    .sort((a, b) => a.localeCompare(b));
  const finalCategory = run.lastScore?.category;
  const study = CHESSVOLUTION_CARDS.find((card) => card.category === finalCategory)
    ? `Chessvolution: ${CHESSVOLUTION_CARDS.find((card) => card.category === finalCategory)!.name} Study` as Consumable
    : secretChessvolutionStudyForCategory(finalCategory ?? '');
  if (!study || catalogStatusFor(study).status !== 'eligible') return { run, cards: [] };
  let next = run;
  const cards: Consumable[] = [];
  for (const _pieceId of headIds) {
    if (next.consumables.length >= consumableCapacity(next)) continue;
    next = { ...next, ...addHeldConsumable(next, study) };
    cards.push(study);
  }
  return { run: next, cards };
}
function recordEvolutionUse(run: AnteRun): AnteRun {
  return updateOwnedCardProgress(run, 'evolutionary-scholar', (progress) => {
    const uses = progress?.kind === 'evolutionary-scholar' ? progress.chessvolutionUses : 0;
    return uses >= 15 ? (progress ?? { kind: 'evolutionary-scholar', chessvolutionUses: 15 }) : { kind: 'evolutionary-scholar', chessvolutionUses: uses + 1 };
  });
}
function recordOpeningBookGrowth(run: AnteRun, whiteMoveNumber: number): AnteRun {
  if (whiteMoveNumber > 8) return run;
  return updateOwnedCardProgress(run, 'opening-book', (progress) => {
    const current = progress?.kind === 'opening-book' ? progress : { kind: 'opening-book' as const, growth: 0, lastEncounterIndex: null };
    if (current.lastEncounterIndex === run.encounterIndex) return current;
    return { kind: 'opening-book', growth: Math.min(16, current.growth + 1), lastEncounterIndex: run.encounterIndex };
  });
}
function clearMatch(run: AnteRun, message: string): AnteRun {
  const winningRun = recordSindarovWinGrowth(run);
  const headRewards = grantBlueHeadRewards(winningRun);
  const rewardedRun = headRewards.run;
  const cashOutBreakdown = calculateCashOut(rewardedRun);
  const packs = freshPackSlots(rewardedRun.seed, rewardedRun.encounterIndex, rewardedRun.randomCounters);
  const rewardNote = headRewards.cards.length ? ` Blue Head added ${headRewards.cards.join(' and ')} before cashout.` : '';
  return { ...withPackAliases(rewardedRun, packs.slots, null), packReturnPhase: null, skipPackRewardOfferId: null, pendingSkipBountyOfferIds: rewardedRun.encounterIndex % 3 === 2 ? [] : rewardedRun.pendingSkipBountyOfferIds, clock: rewardedRun.clock ? stopEncounterClock(rewardedRun.clock) : null, phase: 'cashout', turn: 'done', randomCounters: packs.randomCounters, cashOutBreakdown, cashOut: cashOutBreakdown.total, cashOutCollected: false, purchasedThisShop: [], offers: [], rerolls: 0,
    boss: run.encounterIndex % 3 === 2 && run.boss ? { ...run.boss, awarded: cashOutBreakdown.bossBonus > 0 } : run.boss,
    message: `${message}${rewardNote} Cash-out is ready; continue to collect $${cashOutBreakdown.total}.` };
}
function encounterMaterialDeficitWorsenedAtWin(run: AnteRun): number | null {
  if (!run.currentBoardFen) return null;
  try {
    const start = new Chess(run.encounterStartFen);
    const live = new Chess(run.currentBoardFen);
    const nonPawnCount = (board: Chess, color: 'w' | 'b') => (['n', 'b', 'r', 'q'] as const).reduce((sum, type) => sum + board.findPiece({ type, color }).length, 0);
    return (nonPawnCount(live, 'b') - nonPawnCount(live, 'w')) - (nonPawnCount(start, 'b') - nonPawnCount(start, 'w'));
  } catch {
    return null;
  }
}
function recordSindarovWinGrowth(run: AnteRun): AnteRun {
  const worsenedBy = encounterMaterialDeficitWorsenedAtWin(run);
  if (worsenedBy === null || worsenedBy < 3 || !hasActiveMasterCard(run, 'javokhir-sindarov')) return run;
  return updateOwnedCardProgress(run, 'javokhir-sindarov', (progress) => ({
    kind: 'sindarov-win-growth',
    multiplierBonus: (progress?.kind === 'sindarov-win-growth' ? progress.multiplierBonus : 0) + 0.25,
  }));
}
export function continueCashOut(run: AnteRun): AnteRun {
  if (run.phase !== 'cashout' || !run.cashOutBreakdown) return run;
  const cash = run.cashOutCollected ? run.cash : run.cash + run.cashOutBreakdown.total;
  const generated = offersForShop(run, 0);
  const royalFavorIds = [...run.pendingRoyalFavorOfferIds];
  const freshMarketIds = [...run.pendingFreshMarketOfferIds];
  const masterRewardIds = run.pendingSkipMasterCardOfferIds.slice(0, generated.offers.length);
  const masterRewardOffers = masterRewardIds.map((receiptId) => skipTagMasterCardShopOffer(run, receiptId));
  const generatedWithMasterRewards = generated.offers.map((offer, index) => masterRewardOffers[index] ?? offer);
  const enchanted = bindEnchantedMasterOffer(run, generatedWithMasterRewards);
  const offers = enchanted.offers;
  const royalFavorActive = royalFavorIds.length > 0;
  const nextExists = run.match === 'Boss' && !!nextRunEncounter(run, run.encounterIndex);
  const nextTicketAnte = run.match === 'Boss' ? (nextExists ? run.ante + 1 : null) : run.anteTicketOfferAnte;
  const ticketId = nextTicketAnte !== null && nextTicketAnte !== run.anteTicketOfferAnte
    ? anteTicketOfferFor(run.seed, nextTicketAnte, run.ticketsOwned) : run.anteTicketOfferId;
  return { ...run, phase: 'shop', cash, cashOutCollected: true, offers, randomCounters: generated.randomCounters, rerolls: 0,
    anteTicketOfferId: ticketId, anteTicketOfferAnte: ticketId ? nextTicketAnte : null, anteTicketOfferSold: run.match === 'Boss' && !nextExists ? false : ticketId && nextTicketAnte !== run.anteTicketOfferAnte ? false : run.anteTicketOfferSold,
    pendingRoyalFavorOfferIds: [], pendingFreshMarketOfferIds: [], shopRoyalFavorOfferIds: royalFavorIds, shopFreshMarketOfferIds: freshMarketIds,
    shopSkipMasterCardOfferIds: masterRewardIds, skipTagReceipts: enchanted.receipts, shopInitialOfferIds: royalFavorActive ? offers.map((offer) => offer.id) : [],
    shopFreePackSlotIds: royalFavorActive ? run.packSlots.filter((slot) => slot.status === 'sealed').map((slot) => slot.id) : [],
    shopRoyalFavorApplicationCount: royalFavorActive ? 1 : 0, freshMarketRerollAvailable: freshMarketIds.length > 0, paidRerollsThisShop: 0,
    message: `${run.match} payout of $${run.cashOutBreakdown.total} collected. Shop is open with $${cash}.` };
}

export function shopOfferPrice(run: AnteRun, offerId: string): number {
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer) return 0;
  const listedPrice = run.rerolls === 0 && run.shopInitialOfferIds.includes(offerId) ? 0 : offer.price;
  return ticketMerchandisePrice(listedPrice, run.ticketsOwned);
}
export function packOfferPrice(run: Pick<AnteRun, 'shopFreePackSlotIds' | 'packSlots' | 'ticketsOwned'>, slotId: string): number {
  const slot = run.packSlots.find((candidate) => candidate.id === slotId);
  if (!slot) return 0;
  const listedPrice = run.shopFreePackSlotIds.includes(slotId) ? 0 : slot.price;
  return ticketMerchandisePrice(listedPrice, run.ticketsOwned);
}

export function rerollShop(run: AnteRun): AnteRun {
  const freshMarketFree = run.freshMarketRerollAvailable;
  const cost = freshMarketFree ? 0 : shopRerollCost(run);
  if (run.phase !== 'shop' || run.cash < cost) return run;
  const rerolls = run.rerolls + 1;
  const generated = offersForShop(run, rerolls);
  const discarded = run.shopSkipMasterCardOfferIds.filter((id) => run.pendingSkipMasterCardOfferIds.includes(id));
  const enchanted = bindEnchantedMasterOffer(run, generated.offers);
  let paid: AnteRun = { ...run, cash: run.cash - cost, rerolls, offers: enchanted.offers, skipTagReceipts: enchanted.receipts, randomCounters: generated.randomCounters, purchasedThisShop: [], freshMarketRerollAvailable: false, paidRerollsThisShop: run.paidRerollsThisShop + (cost > 0 ? 1 : 0),
    pendingSkipMasterCardOfferIds: run.pendingSkipMasterCardOfferIds.filter((id) => !discarded.includes(id)), shopSkipMasterCardOfferIds: [], consumedSkipMasterCardOfferIds: [...run.consumedSkipMasterCardOfferIds, ...discarded.filter((id) => !run.consumedSkipMasterCardOfferIds.includes(id))], shopInitialOfferIds: [] };
  if (cost > 0) paid = updateOwnedCardProgress(paid, 'shopkeepers-favor', (progress) => ({ kind: 'shopkeepers-favor', rerollCashSpent: (progress?.kind === 'shopkeepers-favor' ? progress.rerollCashSpent : 0) + cost }));
  const updated = paid;
  return { ...updated, message: `Regular offers rerolled for $${cost}${freshMarketFree ? ' with Fresh Market' : ''}${discarded.length ? `; ${discarded.length} visible free Master Card Skip Tag reward(s) were discarded and will not regenerate` : ''}. Both pack offers stayed in place; next reroll costs $${shopRerollCost(updated)}.` };
}
export function shopRerollCost(run: AnteRun): number {
  const discount = run.paidRerollsThisShop === 0 && hasActiveMasterCard(run, 'bargain-hunter') ? 1 : 0;
  const base = Math.max(0, rerollBaseCostFor(run.ticketsOwned) + run.rerolls);
  return discount ? Math.max(1, base - discount) : base;
}

export function buyVoucher(run: AnteRun): AnteRun {
  return buyVoucherOffer(run, VOUCHER_OFFER.id);
}
export function buyVoucherOffer(run: AnteRun, offerId: string): AnteRun {
  if (run.phase !== 'shop') return run;
  const selected = getAnteVoucherOffer(run);
  if (!selected || run.anteVoucherSold || (offerId !== selected.id && offerId !== selected.id.split(':ante:')[0])) return run;
  const baseId = selected.id.split(':ante:')[0];
  if (catalogStatusFor(`voucher:${baseId}`).status !== 'eligible') return { ...run, message: `${selected.name} is blocked: its source effect and eligibility are unresolved.` };
  if (baseId === VOUCHER_OFFER.id) {
    if (run.voucherRedeemed || run.cash < VOUCHER_OFFER.price) return run;
    return { ...run, cash: run.cash - VOUCHER_OFFER.price, voucherRedeemed: true, anteVoucherSold: true, message: 'Savings Mark redeemed. Future match interest cap is $4.' };
  }
  if (baseId === CASHOUT_VOUCHER_OFFER.id) {
    if (run.cashoutVoucherRedeemed || run.cash < CASHOUT_VOUCHER_OFFER.price) return run;
    return { ...run, cash: run.cash - CASHOUT_VOUCHER_OFFER.price, cashoutVoucherRedeemed: true, cashoutVoucherPending: true, anteVoucherSold: true,
      message: 'Match Purse redeemed. The next successful match cash-out gains $3; this voucher is one-use.' };
  }
  return run;
}

function sampleWithoutReplacement<T>(seed: string, counters: AnteRun['randomCounters'], domain: keyof AnteRun['randomCounters'], source: readonly T[], count: number): { items: T[]; randomCounters: AnteRun['randomCounters'] } {
  const pool = [...source];
  const items: T[] = [];
  let randomCounters = counters;
  while (items.length < count && pool.length) {
    const draw = consumeSeed(seed, randomCounters, domain);
    randomCounters = draw.counters;
    const index = Math.min(pool.length - 1, Math.floor(draw.value * pool.length));
    items.push(pool.splice(index, 1)[0]);
  }
  return { items, randomCounters };
}

function sampleConsumablesWithAscension(seed: string, counters: AnteRun['randomCounters'], pool: readonly Consumable[], count: number): { items: Consumable[]; randomCounters: AnteRun['randomCounters'] } {
  const remaining = pool.filter((card) => card !== 'Cards of Chess: Ascension');
  let ascensionAvailable = pool.includes('Cards of Chess: Ascension');
  let randomCounters = counters;
  const items: Consumable[] = [];
  while (items.length < count && (remaining.length || ascensionAvailable)) {
    const ascensionRoll = consumeSeed(seed, randomCounters, 'pack-ascension');
    randomCounters = ascensionRoll.counters;
    if (ascensionAvailable && ascensionRoll.value < 0.003) {
      items.push('Cards of Chess: Ascension');
      ascensionAvailable = false;
    } else if (remaining.length) {
      const draw = sampleWithoutReplacement(seed, randomCounters, 'pack', remaining, 1);
      randomCounters = draw.randomCounters;
      const chosen = draw.items[0];
      items.push(chosen);
      remaining.splice(remaining.indexOf(chosen), 1);
    } else if (ascensionAvailable) {
      // Ascension is eligible but its special roll failed and no ordinary item remains.
      break;
    }
  }
  return { items, randomCounters };
}

function drawMasterPackCard(seed: string, counters: AnteRun['randomCounters'], pool: readonly MasterCardId[]): { cardId: MasterCardId; randomCounters: AnteRun['randomCounters'] } | null {
  const availableRarities = (['common', 'uncommon', 'rare'] as const).filter((rarity) => pool.some((id) => MASTER_CARD_REGISTRY[id].rarity === rarity));
  if (!availableRarities.length) return null;
  const rarityDraw = consumeSeed(seed, counters, 'pack');
  const rarity = weighted(availableRarities, (candidate) => SHOP_RARITY_WEIGHTS['master-card'][candidate], rarityDraw.value)!;
  const identities = pool.filter((id) => MASTER_CARD_REGISTRY[id].rarity === rarity);
  if (!identities.length) return null;
  const identityDraw = consumeSeed(seed, rarityDraw.counters, 'pack');
  const cardId = identities[Math.min(identities.length - 1, Math.floor(identityDraw.value * identities.length))];
  return { cardId, randomCounters: identityDraw.counters };
}

export function buyPack(run: AnteRun, offerInstanceId: string): AnteRun {
  const block = packOfferBlockReason(run, offerInstanceId);
  if (block) return run.phase === 'shop' ? { ...run, message: block } : run;
  const slot = run.packSlots.find((offer) => offer.id === offerInstanceId);
  const size = slot && packSizeForSlot(slot);
  if (!slot || !size) return run;
  const price = packOfferPrice(run, slot.id);
  let randomCounters = run.randomCounters;
  if (slot.family === 'master-cards') {
    const cards = [...eligibleMasterPackCards(run.masterCards.map((card) => card.cardId))];
    if (!cards.length) return run;
    const masterOffers: MasterCardPackOffer[] = [];
    for (let index = 0; index < size.offerCount && cards.length; index++) {
      const draw = drawMasterPackCard(run.seed, randomCounters, cards);
      if (!draw) break;
      randomCounters = draw.randomCounters;
      masterOffers.push({ id: `${slot.id}:master:${index}`, cardId: draw.cardId });
      cards.splice(cards.indexOf(draw.cardId), 1);
    }
    const packSlots = run.packSlots.map((candidate) => candidate.id === slot.id ? { ...candidate, status: 'open' as const, offers: [], choice: null, choices: [], masterOffers, masterChoice: null, masterChoices: [] } : candidate);
    return { ...withPackAliases(run, packSlots, slot.id), phase: 'pack', packReturnPhase: run.packReturnPhase ?? 'shop', randomCounters, cash: run.cash - price,
      message: `${size.name} Master Pack purchased for $${price}. Choose ${size.chooseCount} Master Card(s) or skip; this slot is already paid.` };
  }
  if (slot.family === 'piece-pack') {
    const pieces = sampleWithoutReplacement(run.seed, randomCounters, 'pack', eligiblePiecePackTypes(), size.offerCount);
    randomCounters = pieces.randomCounters;
    const pieceOffers: PiecePackOffer[] = [];
    for (let index = 0; index < pieces.items.length; index++) pieceOffers.push({ id: `${slot.id}:piece:${index}`, pieceType: pieces.items[index] });
    const packSlots = run.packSlots.map((candidate) => candidate.id === slot.id ? { ...candidate, status: 'open' as const, offers: [], choice: null, choices: [], pieceOffers, pieceChoice: null, pieceChoices: [] } : candidate);
    return { ...withPackAliases(run, packSlots, slot.id), phase: 'pack', packReturnPhase: run.packReturnPhase ?? 'shop', randomCounters, cash: run.cash - price,
      message: `${size.name} Piece Pack purchased for $${price}. Choose ${size.chooseCount} piece(s) and a distinct legal setup square for each, or skip; this pack is already paid.` };
  }
  let reveal: Consumable[] = [];
  if (slot.sizeId === 'legacy') {
    const choices = PACK_FAMILY_DEFINITIONS[slot.family].reveals;
    const draw = consumeSeed(run.seed, randomCounters, 'pack'); randomCounters = draw.counters;
    reveal = [...choices[Math.floor(draw.value * choices.length)]];
  } else {
    const cards = eligiblePackConsumables(slot.family, run.discoveredSecretCheckCategories).filter((card) => !run.consumables.includes(card));
    if (!cards.length) return run;
    const guaranteedStudy = slot.family === 'chessvolution' && (run.ticketsOwned.includes('chess-psychic') || run.ticketsOwned.includes('check-theorist'))
      ? mostPlayedEligibleChessvolutionStudy(run) : null;
    if (guaranteedStudy && cards.includes(guaranteedStudy)) {
      const remainder = cards.filter((card) => card !== guaranteedStudy);
      const sampled = sampleWithoutReplacement(run.seed, randomCounters, 'pack', remainder, Math.max(0, size.offerCount - 1));
      randomCounters = sampled.randomCounters;
      reveal = [guaranteedStudy, ...sampled.items];
    } else {
      const sampled = slot.family === 'cards-of-chess' || slot.family === 'chaturanga'
        ? sampleConsumablesWithAscension(run.seed, randomCounters, cards, size.offerCount)
        : sampleWithoutReplacement(run.seed, randomCounters, 'pack', cards, size.offerCount);
      randomCounters = sampled.randomCounters;
      reveal = sampled.items;
    }
  }
  const packSlots = run.packSlots.map((candidate) => candidate.id === slot.id ? { ...candidate, status: 'open' as const, offers: reveal } : candidate);
  return { ...withPackAliases(run, packSlots, slot.id), phase: 'pack', packReturnPhase: run.packReturnPhase ?? 'shop', randomCounters, cash: run.cash - price,
    message: `${size.name} ${PACK_FAMILY_DEFINITIONS[slot.family].name} purchased for $${price}. Choose ${size.chooseCount} item(s) or skip; this slot stays sold and is not refunded.` };
}
function skipTagPackRewardSpec(tagId: SkipTagId): { family: PackFamily; sizeId: PackSizeId } | null {
  if (tagId === 'masterclass') return { family: 'master-cards', sizeId: 'mega' };
  if (tagId === 'reinforcements') return { family: 'piece-pack', sizeId: 'mega' };
  if (tagId === 'chaturanga-pack') return { family: 'chaturanga', sizeId: 'mega' };
  if (tagId === 'evolution-pack') return { family: 'chessvolution', sizeId: 'mega' };
  if (tagId === 'ancient-knowledge') return { family: 'cards-of-chess', sizeId: 'normal' };
  return null;
}
function canOpenSkipPackReward(offer: SkipTagOffer): boolean {
  const spec = skipTagPackRewardSpec(offer.tagId);
  if (!spec || catalogStatusFor(spec.family).status !== 'eligible' || !PACK_SIZE_DEFINITIONS.some((candidate) => candidate.id === spec.sizeId)) return false;
  const contentCount = spec.family === 'master-cards' ? eligibleMasterPackCards().length : spec.family === 'piece-pack' ? eligiblePiecePackTypes().length : eligiblePackConsumables(spec.family).length;
  return contentCount > 0;
}
function openSkipPackReward(run: AnteRun, offer: SkipTagOffer): AnteRun | null {
  const spec = skipTagPackRewardSpec(offer.tagId);
  if (!spec || !canOpenSkipPackReward(offer)) return null;
  const { family } = spec;
  const size = PACK_SIZE_DEFINITIONS.find((candidate) => candidate.id === spec.sizeId);
  if (!size) return null;
  const id = `${run.seed}:skip-pack:${offer.id}`;
  const slot: ProtectedPackSlot = { id, family, sizeId: size.id, price: size.price, status: 'sealed', offers: [], choice: null, choices: [] };
  const rewardRun = withPackAliases({ ...run, phase: 'shop', packReturnPhase: 'prep', skipPackRewardOfferId: offer.id,
    shopFreePackSlotIds: [id], packSlots: [slot] }, [slot], null);
  const opened = buyPack(rewardRun, id);
  if (opened.phase !== 'pack') return null;
  const name = SKIP_TAG_DEFINITIONS[offer.tagId].name;
  return { ...opened, message: `${name} Skip Tag reward · free ${size.name} ${PACK_FAMILY_DEFINITIONS[family].name}. ${size.offerCount} revealed; choose ${size.chooseCount} or skip, then continue to prep.` };
}
export function choosePackConsumables(run: AnteRun, offerInstanceId: string, selected: readonly Consumable[]): AnteRun {
  const slot = run.packSlots.find((offer) => offer.id === offerInstanceId);
  const size = slot && packSizeForSlot(slot);
  if (run.phase !== 'pack' || !slot || !size || slot.family === 'master-cards' || slot.status !== 'open' || offerInstanceId !== run.activePackId) return run;
  if (selected.length) {
    const familyCards = eligiblePackConsumables(slot.family, run.discoveredSecretCheckCategories);
    if (catalogStatusFor(slot.family).status !== 'eligible' || selected.some((item) => catalogStatusFor(item).status !== 'eligible' || !familyCards.includes(item))) return run;
  }
  if (selected.length !== 0 && selected.length !== size.chooseCount) return run;
  if (run.consumables.length + selected.length > consumableCapacity(run)) return run;
  const remaining = [...slot.offers];
  for (const card of selected) { const index = remaining.indexOf(card); if (index < 0) return run; remaining.splice(index, 1); }
  let heldRun: Pick<AnteRun, 'consumables' | 'heldConsumableIds' | 'nextHeldConsumableSerial'> = { consumables: run.consumables, heldConsumableIds: run.heldConsumableIds, nextHeldConsumableSerial: run.nextHeldConsumableSerial };
  for (const card of selected) heldRun = { ...heldRun, ...addHeldConsumable({ ...run, ...heldRun }, card) };
  const packSlots = run.packSlots.map((candidate) => candidate.id === offerInstanceId ? { ...candidate, status: 'sold' as const, choice: selected[0] ?? null, choices: [...selected] } : candidate);
  return finishPackChoice(withPackAliases(run, packSlots, null), { consumables: heldRun.consumables, heldConsumableIds: heldRun.heldConsumableIds, nextHeldConsumableSerial: heldRun.nextHeldConsumableSerial,
    message: selected.length ? `${selected.join(' and ')} added to held consumables.` : 'Pack skipped; no consumable was added.' });
}
export function chooseMasterPackCards(run: AnteRun, offerInstanceId: string, selected: readonly MasterCardPackOffer[]): AnteRun {
  const slot = run.packSlots.find((offer) => offer.id === offerInstanceId);
  const size = slot && packSizeForSlot(slot);
  const reject = (reason: string) => ({ ...run, message: `Master Pack choice rejected: ${reason} No Master Cards were added.` });
  if (run.phase !== 'pack' || !slot || !size || slot.family !== 'master-cards' || slot.status !== 'open' || offerInstanceId !== run.activePackId) return reject('this offer is not the active open Master Pack.');
  if (selected.length && selected.length !== size.chooseCount) return reject(`select exactly ${size.chooseCount} card(s), or skip.`);
  const masterOffers = slot.masterOffers ?? [];
  if (selected.some((selectedOffer) => !masterOffers.some((offer) => offer.id === selectedOffer.id && offer.cardId === selectedOffer.cardId))) return reject('one selection is not in this pack.');
  if (new Set(selected.map((offer) => offer.id)).size !== selected.length || new Set(selected.map((offer) => offer.cardId)).size !== selected.length) return reject('the same Master Card cannot be selected twice.');
  const eligible = new Set(eligibleMasterPackCards());
  if (selected.some((offer) => !eligible.has(offer.cardId) || !MASTER_CARD_REGISTRY[offer.cardId].packEligible)) return reject('one selection is blocked or no longer eligible.');
  const existing = new Set(run.masterCards.map((owned) => owned.cardId));
  const alreadyOwned = selected.find((offer) => existing.has(offer.cardId));
  if (alreadyOwned) return reject(`${MASTER_CARD_REGISTRY[alreadyOwned.cardId].name} is already owned.`);
  if (run.masterCards.length + selected.length > masterCardCapacity(run)) return reject(`Master Card capacity is ${run.masterCards.length}/${masterCardCapacity(run)} and this choice needs ${selected.length} free slot(s).`);
  const added = selected.map((offer) => ({ id: `${offer.cardId}:pack:${offer.id}`, cardId: offer.cardId }));
  const packSlots = run.packSlots.map((candidate) => candidate.id === offerInstanceId
    ? { ...candidate, status: 'sold' as const, masterChoice: selected[0] ?? null, masterChoices: [...selected] }
    : candidate);
  return finishPackChoice(withPackAliases(run, packSlots, null), { masterCards: [...run.masterCards, ...added],
    message: selected.length ? `${selected.map((offer) => MASTER_CARD_REGISTRY[offer.cardId].name).join(' and ')} added from the Master Pack reward.` : 'Master Pack skipped; no card was added.' });
}
function piecePackOpponentAdditions(run: AnteRun) {
  if (run.packReturnPhase === 'prep') return bossOpponentPieces(run.boss?.id, run.encounterIndex);
  const next = nextRunEncounter(run, run.encounterIndex);
  if (!next) return [];
  const startsNextAnte = next.physicalAnte !== run.ante;
  const boss = startsNextAnte ? bossForEffectiveVisit(run.seed, run.bossOrdinal, next.ante, run.bossHistory, run.bossOrderOverrides) : run.boss;
  return bossOpponentPieces(boss?.id, next.index);
}
export function legalPiecePackSquares(run: AnteRun, pieceType: PackPieceType, otherPlacements: readonly { pieceType: PackPieceType; square: Square }[] = []): Square[] {
  const opponentAdditions = piecePackOpponentAdditions(run);
  const squares: Square[] = [];
  for (const rank of ['1', '2', '3'] as const) for (let file = 0; file < 8; file++) {
    const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
    if (run.army.lineup[square] || otherPlacements.some((item) => item.square === square)) continue;
    const result = addPackPiecesAt(run.army, [...otherPlacements, { pieceType, square }].map(({ pieceType: type, square: target }) => ({ type, square: target })), opponentAdditions);
    if (!('error' in result)) squares.push(square);
  }
  return squares;
}
export function choosePiecePackPieces(run: AnteRun, offerInstanceId: string, selected: readonly PiecePackSelection[]): AnteRun {
  const slot = run.packSlots.find((offer) => offer.id === offerInstanceId);
  const size = slot && packSizeForSlot(slot);
  const reject = (reason: string) => ({ ...run, message: `Piece Pack choice rejected: ${reason} No pieces or setup changes were made.` });
  if (run.phase !== 'pack' || !slot || !size || slot.family !== 'piece-pack' || slot.status !== 'open' || offerInstanceId !== run.activePackId) return reject('this offer is not the active open Piece Pack.');
  if (selected.length && selected.length !== size.chooseCount) return reject(`select exactly ${size.chooseCount} piece(s) and square(s), or skip.`);
  const offers = slot.pieceOffers ?? [];
  if (selected.some(({ offer }) => !offers.some((candidate) => candidate.id === offer.id && candidate.pieceType === offer.pieceType))) return reject('one selection is not in this pack.');
  if (new Set(selected.map(({ offer }) => offer.id)).size !== selected.length) return reject('select distinct revealed offers.');
  if (new Set(selected.map(({ square }) => square)).size !== selected.length) return reject('each piece needs a distinct setup square.');
  if (selected.some(({ offer }) => !eligiblePiecePackTypes().includes(offer.pieceType))) return reject('one selected piece type is unavailable.');
  if (!selected.length) {
    const packSlots = run.packSlots.map((candidate) => candidate.id === offerInstanceId ? { ...candidate, status: 'sold' as const, pieceChoice: null, pieceChoices: [] } : candidate);
    return finishPackChoice(withPackAliases(run, packSlots, null), { message: run.packReturnPhase === 'prep' ? 'Piece Pack reward skipped; no pieces were added. Continue to prep.' : 'Piece Pack skipped; its purchase was not refunded and no pieces were added.' });
  }
  const opponentAdditions = piecePackOpponentAdditions(run);
  const added = addPackPiecesAt(run.army, selected.map(({ offer, square }) => ({ type: offer.pieceType, square })), opponentAdditions);
  if ('error' in added) return reject(added.error);
  const next = nextRunEncounter(run, run.encounterIndex);
  const position = buildEncounterPosition(added.army, run.packReturnPhase === 'prep' ? run.encounterIndex : next?.index ?? run.encounterIndex, opponentAdditions);
  if ('reason' in position) return reject(position.reason);
  const packSlots = run.packSlots.map((candidate) => candidate.id === offerInstanceId ? { ...candidate, status: 'sold' as const, pieceChoice: selected[0] ?? null, pieceChoices: [...selected] } : candidate);
  return finishPackChoice(withPackAliases(run, packSlots, null), { army: added.army, encounterStartFen: position.fen, currentBoardFen: position.fen,
    encounterStartBoardIds: position.boardIds, boardIds: position.boardIds,
    message: `${selected.map(({ offer, square }, index) => `${offer.pieceType.toUpperCase()} · ${added.pieces[index].id} placed on ${square}`).join('; ')} from the Piece Pack reward.` });
}
export function choosePackConsumable(run: AnteRun, offerInstanceId: string, consumable: Consumable | null): AnteRun {
  return choosePackConsumables(run, offerInstanceId, consumable ? [consumable] : []);
}

export function useConsumable(run: AnteRun, indexOrHeldId: number | string, targetPieceId?: string | readonly string[], confirmed = false, eventId?: string, heldInstanceId?: string): AnteRun {
  const index = typeof indexOrHeldId === 'number' ? indexOrHeldId : (run.heldConsumableIds ?? []).indexOf(indexOrHeldId);
  if (!Number.isInteger(index) || index < 0 || !run.consumables[index]) return run;
  const heldId = heldConsumableId(run, index);
  if (typeof indexOrHeldId === 'string' && indexOrHeldId !== heldId) return run;
  if (heldInstanceId && heldInstanceId !== heldId) return run;
  const transactionId = eventId || `consume-held:${heldId}`;
  if (run.processedEventIds.includes(transactionId) || consumableUseReason(run, run.consumables[index])) return run;
  const consumable = run.consumables[index];
  if (catalogStatusFor(consumable).status !== 'eligible') return { ...run, message: `${consumable} is held for compatibility; its acquisition/effect status does not permit use.` };
  const finish = (next: AnteRun): AnteRun => {
    const consumed = run.consumables[index];
    const trackLastUsed = (consumed.startsWith('Chaturanga: ') && consumed !== 'Chaturanga: The Copier') || consumed.startsWith('Chessvolution: ');
    return withEvent({ ...next, ...(trackLastUsed ? { lastUsedConsumable: consumed } : {}), consumables: run.consumables.filter((_, i) => i !== index), heldConsumableIds: run.consumables.map((_, i) => heldConsumableId(run, i)).filter((_, i) => i !== index) }, transactionId);
  };
  if (consumable === 'Cards of Chess: Ascension') {
    const eligible = eligibleAscensionLegendaryCards(run.masterCards.map((card) => card.cardId));
    if (run.masterCards.length >= masterCardCapacity(run) || !eligible.length) return { ...run, message: run.masterCards.length >= masterCardCapacity(run) ? 'Ascension needs one open Master Card slot; the card and random state were preserved.' : 'No eligible unowned Legendary is available; Ascension and random state were preserved.' };
    const draw = consumeSeed(run.seed, run.randomCounters, 'effects');
    const cardId = eligible[Math.min(eligible.length - 1, Math.floor(draw.value * eligible.length))];
    const instance: MasterCardInstance = { id: `${run.seed}:ascension:${run.encounterIndex}:${transactionId}:${cardId}`, cardId };
    return finish({ ...run, masterCards: [...run.masterCards, instance], randomCounters: draw.counters, message: `Ascension created ${MASTER_CARD_REGISTRY[cardId].name} as a fresh Legendary Master Card.` });
  }
  if (consumable === 'Cards of Chess: Royalty') {
    if (!confirmed || !Array.isArray(targetPieceId) || targetPieceId.length !== 2) return run;
    const [queenSquare, rookSquare] = targetPieceId;
    if (!queenSquare || !rookSquare || queenSquare === rookSquare || !/^[a-h][123]$/.test(queenSquare) || !/^[a-h][123]$/.test(rookSquare) || run.army.lineup[queenSquare as Square] || run.army.lineup[rookSquare as Square]) return run;
    const candidates = Object.values(run.army.pieces).filter((piece) => piece.type !== 'k' && !['destroyed', 'sold'].includes(piece.status)).sort((a, b) => a.id.localeCompare(b.id));
    if (!candidates.length || rosterCount(run.army) + 1 > run.army.rosterCapacity) return run;
    let randomCounters = run.randomCounters;
    const sacrificeDraw = consumeSeed(run.seed, randomCounters, 'effects'); randomCounters = sacrificeDraw.counters;
    const sacrificed = candidates[Math.min(candidates.length - 1, Math.floor(sacrificeDraw.value * candidates.length))];
    const queenDraw = consumeSeed(run.seed, randomCounters, 'effects'); randomCounters = queenDraw.counters;
    const queenModifier = ROYALTY_MODIFIER_POOL[Math.min(ROYALTY_MODIFIER_POOL.length - 1, Math.floor(queenDraw.value * ROYALTY_MODIFIER_POOL.length))];
    const rookDraw = consumeSeed(run.seed, randomCounters, 'effects'); randomCounters = rookDraw.counters;
    const rookModifier = ROYALTY_MODIFIER_POOL[Math.min(ROYALTY_MODIFIER_POOL.length - 1, Math.floor(rookDraw.value * ROYALTY_MODIFIER_POOL.length))];
    const pieces = { ...run.army.pieces, [sacrificed.id]: { ...sacrificed, status: 'destroyed' as const } };
    const sacrificedArmy: Army = { ...run.army, pieces, lineup: Object.fromEntries(Object.entries(run.army.lineup).filter(([, id]) => id !== sacrificed.id)), reserveIds: run.army.reserveIds.filter((id) => id !== sacrificed.id), capturedIds: run.army.capturedIds.filter((id) => id !== sacrificed.id), destroyedIds: [...new Set([...run.army.destroyedIds, sacrificed.id])] };
    const added = addPackPiecesAt(sacrificedArmy, [{ type: 'q', square: queenSquare as Square }, { type: 'r', square: rookSquare as Square }], bossOpponentPieces(run.boss?.id, run.encounterIndex));
    if ('error' in added || !validateArmy(added.army).valid) return run;
    const applyModifier = (piece: typeof added.pieces[number], modifier: RoyaltyModifier) => modifier.slot === 'edition'
      ? { ...piece, editionId: modifier.id }
      : modifier.slot === 'aura' ? { ...piece, auraId: modifier.id } : { ...piece, headId: modifier.id };
    const modifiedArmy: Army = { ...added.army, pieces: { ...added.army.pieces,
      [added.pieces[0].id]: { ...applyModifier(added.pieces[0], queenModifier), provenance: 'consumable' },
      [added.pieces[1].id]: { ...applyModifier(added.pieces[1], rookModifier), provenance: 'consumable' },
    } };
    if (!validateArmy(modifiedArmy).valid) return run;
    const prepared = preparedArmyUpdate({ ...run, randomCounters }, modifiedArmy, `Royalty sacrificed ${sacrificed.id}; a Queen (${queenModifier.slot} · ${queenModifier.id}) and Rook (${rookModifier.slot} · ${rookModifier.id}) were added at ${queenSquare} and ${rookSquare}.`);
    if (prepared.army !== modifiedArmy) return run;
    return finish(recordPermanentWhitePieceDestructions(prepared, [sacrificed.id]));
  }
  if (consumable === 'Cards of Chess: Double Trouble') {
    if (!run.masterCards.length || run.masterCards.length >= masterCardCapacity(run)) return run;
    const draw = consumeSeed(run.seed, run.randomCounters, 'effects');
    const selected = run.masterCards[Math.min(run.masterCards.length - 1, Math.floor(draw.value * run.masterCards.length))];
    let copyId = `${run.seed}:double-trouble:${run.encounterIndex}:${transactionId}:${selected.id}:copy`;
    let copySerial = 1;
    while (run.masterCards.some((card) => card.id === copyId)) copyId = `${run.seed}:double-trouble:${run.encounterIndex}:${transactionId}:${selected.id}:copy:${copySerial++}`;
    const clone: MasterCardInstance = { id: copyId, cardId: selected.cardId, ...(selected.auraId ? { auraId: selected.auraId } : {}), ...(selected.progress ? { progress: structuredClone(selected.progress) } : {}) };
    const masterCards = [selected, clone];
    const disabledMasterCardId = run.boss?.disabledMasterCardId && masterCards.some((card) => card.id === run.boss!.disabledMasterCardId) ? run.boss.disabledMasterCardId : null;
    const boss = run.boss ? { ...run.boss, disabledMasterCardId } : run.boss;
    return finish({ ...run, masterCards, boss, randomCounters: draw.counters, message: `Double Trouble kept ${MASTER_CARD_REGISTRY[selected.cardId].name}, created an independent copy, and destroyed the other held Master Cards.` });
  }
  if (consumable === 'Cards of Chess: Cassia the God of Chess') {
    const levels = { ...run.levels };
    for (const category of CHECK_CATEGORIES) levels[category.name] = (levels[category.name] ?? 1) + 1;
    levels['Capture Bonus'] = (levels['Capture Bonus'] ?? 1) + 1;
    return finish({ ...run, levels, message: 'Cassia raised all ten check-category levels and the independent Capture Bonus by one.' });
  }
  if (consumable === 'Chaturanga: Spanish Royal Coffers') {
    const payout = run.masterCards.reduce((total, owned) => total + MASTER_CARD_REGISTRY[owned.cardId].sellPrice, 0);
    return finish({ ...run, cash: run.cash + payout, message: `Spanish Royal Coffers added $${payout} in held Master Card sell value; no cards were sold.` });
  }
  if (consumable === 'Chaturanga: Swiss Gold Reserves') {
    const payout = Math.min(15, run.cash);
    return finish({ ...run, cash: run.cash + payout, message: `Swiss Gold Reserves added $${payout}.` });
  }
  if (consumable === 'Chaturanga: The Copier') {
    const last = run.lastUsedConsumable;
    const eligible = last && last !== consumable && catalogStatusFor(last).status === 'eligible' && (last.startsWith('Chaturanga: ') || last.startsWith('Chessvolution: '));
    if (!eligible) return run;
    const prepared = { ...run, consumables: run.consumables.filter((_, i) => i !== index), heldConsumableIds: run.consumables.map((_, i) => heldConsumableId(run, i)).filter((_, i) => i !== index) };
    const added = addHeldConsumable(prepared, last);
    return withEvent({ ...prepared, ...added, message: `The Copier created ${last}.` }, transactionId);
  }
  if (consumable === 'Chaturanga: The Prodigy') {
    if (run.masterCards.length >= masterCardCapacity(run)) return run;
    const pool = eligibleMasterPackCards();
    if (!pool.length) return run;
    const draw = consumeSeed(run.seed, run.randomCounters, 'effects');
    const cardId = pool[Math.min(pool.length - 1, Math.floor(draw.value * pool.length))];
    if (run.masterCards.some((card) => card.cardId === cardId)) return run;
    const id = `${run.seed}:prodigy:${run.encounterIndex}:${transactionId}:${cardId}`;
    if (run.masterCards.some((card) => card.id === id)) return run;
    const created: MasterCardInstance = { id, cardId };
    return finish({ ...run, masterCards: [...run.masterCards, created], randomCounters: draw.counters, message: `The Prodigy created ${MASTER_CARD_REGISTRY[cardId].name} as a fresh Master Card instance.` });
  }
  if (consumable === 'Chaturanga: Sissa the Inventor' || consumable === 'Chaturanga: Time') {
    const family = consumable === 'Chaturanga: Sissa the Inventor' ? 'chaturanga' : 'chessvolution';
    const pool = eligibleRandomConsumableRewards(family, run.discoveredSecretCheckCategories).filter((card) => !run.consumables.includes(card));
    if (!pool.length || pool.some((card) => catalogStatusFor(card).status !== 'eligible')) return run;
    const spaceAfterConsumption = consumableCapacity(run) - (run.consumables.length - 1);
    const drawCount = Math.min(2, spaceAfterConsumption, pool.length);
    if (drawCount < 1) return run;
    const sampled = sampleWithoutReplacement(run.seed, run.randomCounters, 'effects', pool, drawCount);
    const created = sampled.items;
    const prepared: AnteRun = { ...run, randomCounters: sampled.randomCounters, consumables: run.consumables.filter((_, i) => i !== index), heldConsumableIds: run.consumables.map((_, i) => heldConsumableId(run, i)).filter((_, i) => i !== index) };
    let next = prepared;
    for (const createdCard of created) next = { ...next, ...addHeldConsumable(next, createdCard) };
    return withEvent({ ...next, randomCounters: sampled.randomCounters, lastUsedConsumable: consumable, message: `${consumable} created ${created.join(' and ')}.` }, transactionId);
  }
  if (consumable === 'Chaturanga: Knight Drill') return finish({ ...run, permanentPieceChipBonus: { ...run.permanentPieceChipBonus, knight: run.permanentPieceChipBonus.knight + 2 }, message: 'Knight Drill used. Checking knights gain +2 provisional chips.' });
  if (consumable === 'Chaturanga: Tempered Training') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.editionId) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, editionId: 'tempered' as const, modifierIds: piece.modifierIds.filter((id) => id !== 'tempered') } } };
    return finish({ ...run, army, message: `Tempered Training applied to ${piece.id}; that piece gains +2 checker chips.` });
  }
  if (consumable === 'Chaturanga: Laminated Polish') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.auraId) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, auraId: 'laminated' as const } } };
    return finish({ ...run, army, message: `Laminated Polish applied to ${piece.id}; that piece adds +10 multiplier when checking.` });
  }
  if (consumable === 'Chaturanga: The Princess') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.editionId) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, editionId: 'glass' as const } } };
    return finish({ ...run, army, message: `The Princess applied the Glass edition to ${piece.id}.` });
  }
  if (consumable === 'Chaturanga: King Shirham' || consumable === 'Chaturanga: The Turk' || consumable === 'Chaturanga: The Gambler' || consumable === 'Chaturanga: Magnetic') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.editionId || piece.modifierIds.includes('tempered')) return run;
    const editionId = consumable === 'Chaturanga: King Shirham' ? 'gold' as const
      : consumable === 'Chaturanga: The Turk' ? 'metal' as const
        : consumable === 'Chaturanga: The Gambler' ? 'glitched' as const : 'magnetic' as const;
    const label = PIECE_EDITIONS[editionId].label;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, editionId } } };
    return finish({ ...run, army, message: `${consumable} applied the ${label} edition to ${piece.id}.` });
  }
  if (consumable === 'Chaturanga: Pollution') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.editionId || piece.modifierIds.includes('tempered')) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, editionId: 'plastic' as const } } };
    return finish({ ...run, army, message: `Pollution applied the Plastic edition (+15 checker chips) to ${piece.id}.` });
  }
  if (consumable === 'Chaturanga: The Wheat and Chessboard Problem') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.editionId || piece.modifierIds.includes('tempered')) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, editionId: 'ancient' as const } } };
    return finish({ ...run, army, message: `The Wheat and Chessboard Problem applied the Ancient edition to ${piece.id}.` });
  }
  if (consumable === 'Cards of Chess: Sacrifice!' || consumable === 'Cards of Chess: Talent') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.headId) return run;
    const headId = consumable === 'Cards of Chess: Sacrifice!' ? 'purple' as const : 'blue' as const;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, headId } } };
    const effect = headId === 'purple' ? 'creates one random eligible Chaturanga card if Black captures it' : 'creates one random visible Chessvolution card for that surviving live piece on a genuine win';
    return finish({ ...run, army, message: `${consumable} applied the ${headId === 'purple' ? 'Purple' : 'Blue'} Head to ${piece.id}; it ${effect}.` });
  }
  if (consumable === 'Cards of Chess: Deja Vu') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.headId) return run;
    const headId = 'red' as const;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, headId } } };
    return finish({ ...run, army, message: `Deja Vu applied the Red Head to ${piece.id}.` });
  }
  if (consumable === 'Cards of Chess: Gold') {
    const pieceId = typeof targetPieceId === 'string' ? targetPieceId : undefined;
    const piece = pieceId ? run.army.pieces[pieceId] : undefined;
    if (!piece || piece.type === 'k' || ['destroyed', 'sold'].includes(piece.status) || piece.headId) return run;
    const army = { ...run.army, pieces: { ...run.army.pieces, [pieceId!]: { ...piece, headId: 'gold' as const } } };
    return finish({ ...run, army, message: `Cards of Chess Gold applied the Gold Head to ${piece.id}.` });
  }
  if (consumable === 'Cards of Chess: Greed') {
    const candidates = Object.values(run.army.pieces).filter((piece) => piece.type !== 'k' && piece.status === 'deployed' && Object.values(run.army.lineup).includes(piece.id)).sort((a, b) => a.id.localeCompare(b.id));
    if (candidates.length < 3) return run;
    let randomCounters = run.randomCounters;
    const pool = [...candidates];
    const chosen = [] as typeof candidates;
    for (let n = 0; n < 3; n++) {
      const draw = consumeSeed(run.seed, randomCounters, 'effects'); randomCounters = draw.counters;
      const index = Math.min(pool.length - 1, Math.floor(draw.value * pool.length));
      chosen.push(pool.splice(index, 1)[0]);
    }
    const removedIds = new Set(chosen.map((piece) => piece.id));
    const lineup = Object.fromEntries(Object.entries(run.army.lineup).filter(([, id]) => !removedIds.has(id)));
    const pieces = { ...run.army.pieces, ...Object.fromEntries(chosen.map((piece) => [piece.id, { ...piece, status: 'destroyed' as const }])) };
    const army = { ...run.army, lineup, pieces, destroyedIds: [...new Set([...run.army.destroyedIds, ...removedIds])] };
    const position = buildEncounterPosition(army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex));
    if ('reason' in position || !validateArmy(army).valid) return run;
    const prepared = { ...run, army, cash: run.cash + 25, randomCounters, encounterStartFen: position.fen, currentBoardFen: position.fen, boardIds: position.boardIds };
    const withGrowth = recordPermanentWhitePieceDestructions(prepared, chosen.map((piece) => piece.id));
    return finish({ ...withGrowth, message: `Greed destroyed three non-kings (${chosen.map((piece) => piece.id).join(', ')}) and paid $25 total.` });
  }
  if (consumable === 'Cards of Chess: Sacrifice Pair') {
    return { ...run, message: 'Sacrifice Pair is unavailable because reserve pieces are not part of the approved army rules. The card was kept.' };
  }
  if (consumable === 'Cards of Chess: Sacrifice Trio') {
    return { ...run, message: 'Sacrifice Trio is unavailable because reserve pieces are not part of the approved army rules. The card was kept.' };
  }
  if (consumable === 'Cards of Chess: Apocalypse') {
    if (!confirmed) return run;
    const sourceId = typeof targetPieceId === 'string' ? targetPieceId : Array.isArray(targetPieceId) ? targetPieceId[0] : undefined;
    if (!sourceId) return run;
    const vacantSquares = (Array.isArray(targetPieceId) && targetPieceId.length === 3 ? targetPieceId.slice(1) : Array.from({ length: 24 }, (_, n) => `${String.fromCharCode(97 + n % 8)}${1 + Math.floor(n / 8)}`).filter((square) => !run.army.lineup[square as Square])).map((square) => square as Square);
    if (vacantSquares.length !== 2) return run;
    const [firstSquare, secondSquare] = vacantSquares;
    const source = run.army.pieces[sourceId];
    if (!source || source.type === 'k' || ['destroyed', 'sold'].includes(source.status)) return run;
    const cloned = clonePiecesAt(run.army, sourceId, [firstSquare, secondSquare]);
    if ('error' in cloned) return { ...run, message: cloned.error };
    const prepared = preparedArmyUpdate({ ...run, army: cloned.army }, cloned.army, `Apocalypse created ${cloned.pieces[0].id} and ${cloned.pieces[1].id} at ${firstSquare} and ${secondSquare}.`);
    if (prepared.army !== cloned.army) return run;
    return finish(prepared);
  }
  if (consumable === 'Recruitment: Tempered Rook') {
    const square = typeof targetPieceId === 'string' ? targetPieceId as Square : undefined;
    const recruited = recruitTemperedRook(run.army, square);
    if ('error' in recruited) return run;
    return finish(preparedArmyUpdate({ ...run, army: recruited.army }, recruited.army, `${TEMPERED_ROOK.displayName} placed on ${square} as ${recruited.piece.id}.`));
  }
  if (consumable === 'Recruitment: Reserve Knight') {
    return { ...run, message: 'Reserve Knight recruitment is unavailable under the approved no-reserve rules. The card was kept.' };
  }
  const strategyCards: Partial<Record<Consumable, MasterCardInstance['cardId']>> = {
    'Strategy: Rook Tempering': 'rook-tempering', 'Strategy: Knight Drill': 'knight-drill', 'Strategy: File Scholar': 'file-scholar', 'Strategy: Capture Focus': 'capture-focus',
  };
  const strategyCard = strategyCards[consumable];
  if (strategyCard) {
    if (run.masterCards.length >= masterCardCapacity(run) || run.masterCards.some((card) => card.cardId === strategyCard)) return run;
    const instance = { id: `${strategyCard}:study:${run.encounterIndex}:${run.processedEventIds.length}:${run.masterCards.length}`, cardId: strategyCard };
    return finish({ ...run, masterCards: [...run.masterCards, instance], message: `${MASTER_CARD_DEFINITIONS[strategyCard].name} added to your Master Card inventory.` });
  }
  if (consumable === 'Chessvolution: Chaturanga') {
    const level = (run.levels['Capture Bonus'] ?? 1) + 1;
    return finish({ ...recordEvolutionUse(run), levels: { ...run.levels, 'Capture Bonus': level, 'Capture Check': level }, message: `Chaturanga raised the Capture bonus to level ${level}.` });
  }
  const mappedCategory = CHESSVOLUTION_CARDS.find(({ name }) => consumable === `Chessvolution: ${name} Study`)?.category
    ?? SECRET_CHESSVOLUTION_CARDS.find(({ name }) => consumable === `Chessvolution: ${name} Study`)?.category;
  if (mappedCategory === 'Capture Bonus') {
    const level = (run.levels['Capture Bonus'] ?? 1) + 1;
    return finish({ ...recordEvolutionUse(run), levels: { ...run.levels, 'Capture Bonus': level }, message: `${consumable} used. Capture bonus is now level ${level}.` });
  }
  const category = consumable === 'Chaturanga: Direct Study' ? 'Direct Check'
    : consumable === 'Chaturanga: Capture Study' ? 'Capture Check'
      : mappedCategory ?? (consumable.startsWith('Chessvolution: ') ? consumable.slice('Chessvolution: '.length, -' Study'.length) : null);
  if (!category || !CHECK_CATEGORIES.some((item) => item.name === category)) return run;
  const level = (run.levels[category] ?? 1) + 1;
  return finish({ ...(mappedCategory ? recordEvolutionUse(run) : run), levels: { ...run.levels, [category]: level }, message: `${consumable} used. ${category} is now level ${level}.` });
}

/** Reasons an owned consumable cannot be activated in the current run phase/turn. */
export function consumableUseReason(run: AnteRun, consumable: Consumable): string | null {
  if (run.phase === 'prep' || run.phase === 'shop') return null;
  if (run.phase === 'playing') {
    if (run.turn !== 'player') return 'Wait for a safe White turn before using this item.';
    if (consumable.startsWith('Recruitment:') || ['Cards of Chess: Greed', 'Cards of Chess: Apocalypse', 'Cards of Chess: Royalty', 'Cards of Chess: Double Trouble', 'Cards of Chess: Sacrifice Pair', 'Cards of Chess: Sacrifice Trio'].includes(consumable)) return 'This item changes the roster or held Master Card inventory; use it during prep or in the market.';
    return null;
  }
  return `Consumables are unavailable during the ${run.phase} screen.`;
}

/** Human-readable transaction blocker shared by the reducer and market UI. */
export function shopOfferBlockReason(run: AnteRun, offerId: string, targetSquare?: Square): string | null {
  if (run.phase !== 'shop') return 'Shop is not open; no purchase was made.';
  if (run.purchasedThisShop.includes(offerId)) return 'Already purchased this shop; the offer slot stays empty until reroll.';
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer) return 'This offer is no longer available; reroll to refresh it.';
  if (!catalogAllowsOffer(offer, run)) return 'This saved offer is blocked because source/owner provenance is unresolved.';
  const reasons: string[] = [];
  const price = shopOfferPrice(run, offer.id);
  if (run.cash < price) reasons.push(`Need $${price}; you have $${run.cash}.`);
  if (offer.kind === 'piece-bonus') {
    const cardId: MasterCardInstance['cardId'] = offer.cardId ?? (offer.piece === 'rook' ? 'rook-tempering' : 'knight-drill');
    if (run.masterCards.length >= masterCardCapacity(run)) reasons.push(`Master Card inventory is full (${masterCardCapacity(run)}/${masterCardCapacity(run)}).`);
    if (run.masterCards.some((card) => card.cardId === cardId)) reasons.push('Already owned; cash and inventory are unchanged.');
  }
  if (offer.kind === 'master-card') {
    if (run.masterCards.length >= masterCardCapacity(run)) reasons.push(`Master Card inventory is full (${masterCardCapacity(run)}/${masterCardCapacity(run)}).`);
    if (run.masterCards.some((card) => card.cardId === offer.cardId)) reasons.push('Already owned; cash and inventory are unchanged.');
  }
  if (offer.kind === 'recruit') {
    const count = rosterCount(run.army);
    if (count >= run.army.rosterCapacity) reasons.push(`Roster capacity is full (${count}/${run.army.rosterCapacity}).`);
    else if (!targetSquare) reasons.push('Choose a vacant legal setup square before buying this piece.');
    else {
      const recruited = recruitTemperedRook(run.army, targetSquare);
      if ('error' in recruited) reasons.push(`${recruited.error} No purchase was made.`);
      else {
        const position = buildEncounterPosition(recruited.army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex));
        if ('reason' in position) reasons.push(`${position.reason} No purchase was made.`);
      }
    }
  }
  if (offer.kind === 'category' && !CHECK_CATEGORIES.some((category) => category.name === offer.category)) return 'This category is unavailable under the current catalog provenance.';
  if (offer.kind === 'consumable' && run.consumables.length >= consumableCapacity(run)) reasons.push(`Held-consumable capacity is full (${consumableCapacity(run)}/${consumableCapacity(run)}).`);
  return reasons.length ? reasons.join(' ') : null;
}

export function packOfferBlockReason(run: AnteRun, offerInstanceId: string): string | null {
  if (run.phase !== 'shop') return 'Shop is not open; this pack cannot be purchased.';
  const slot = run.packSlots.find((offer) => offer.id === offerInstanceId);
  if (!slot) return 'This pack offer is no longer available.';
  if (slot.status !== 'sealed') return slot.status === 'sold' ? 'This pack is already sold.' : 'This pack is already open.';
  if (catalogStatusFor(slot.family).status !== 'eligible') return 'This pack is blocked because its family/output provenance is unresolved.';
  const cards = slot.family === 'master-cards' ? eligibleMasterPackCards(run.masterCards.map((card) => card.cardId))
    : slot.family === 'piece-pack' ? eligiblePiecePackTypes()
      : eligiblePackConsumables(slot.family, run.discoveredSecretCheckCategories).filter((card) => !run.consumables.includes(card));
  if (!cards.length) return 'This pack output type is unresolved; no charge or reveal was made.';
  const price = packOfferPrice(run, slot.id);
  return run.cash < price ? `Need $${price}; you have $${run.cash}.` : null;
}

export function purchaseRecruitAt(run: AnteRun, offerId: string, targetSquare: Square, eventId: string): AnteRun {
  if (!eventId || run.processedEventIds.includes(eventId)) return run;
  const block = shopOfferBlockReason(run, offerId, targetSquare);
  if (block) return { ...run, message: block };
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer || offer.kind !== 'recruit' || offer.definitionId !== TEMPERED_ROOK.definitionId || offer.price !== TEMPERED_ROOK.price) return { ...run, message: 'This offer is unavailable; no purchase was made.' };
  const recruited = recruitTemperedRook(run.army, targetSquare);
  if ('error' in recruited) return { ...run, message: `${recruited.error} No purchase was made.` };
  const position = buildEncounterPosition(recruited.army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex));
  if ('reason' in position) return { ...run, message: `${position.reason} No purchase was made.` };
  const price = shopOfferPrice(run, offer.id);
  return withEvent({ ...run, cash: run.cash - price, army: recruited.army, encounterStartFen: position.fen, currentBoardFen: position.fen, boardIds: position.boardIds, purchasedThisShop: [...run.purchasedThisShop, offer.id], message: `${recruited.piece.id} · ${TEMPERED_ROOK.displayName} recruited onto ${targetSquare} for $${price}.` }, eventId);
}

export function purchaseShopOffer(run: AnteRun, offerId: string, targetSquare?: Square): AnteRun {
  const block = shopOfferBlockReason(run, offerId, targetSquare);
  if (block) return run.phase === 'shop' ? { ...run, message: block } : run;
  const offer = run.offers.find((candidate) => candidate.id === offerId);
  if (!offer) return run;
  const price = shopOfferPrice(run, offer.id);
  const purchasedThisShop = [...run.purchasedThisShop, offer.id];
  if (offer.kind === 'category') {
    const level = (run.levels[offer.category] ?? 1) + 1;
    return { ...run, cash: run.cash - price, levels: { ...run.levels, [offer.category]: level }, purchasedThisShop,
      message: `${offer.name} purchased for $${price}. ${offer.category} is now level ${level}.` };
  }
  if (offer.kind === 'consumable') return { ...run, cash: run.cash - price, ...addHeldConsumable(run, offer.consumable), purchasedThisShop,
    message: `${offer.name} purchased for $${price} and added to held consumables.` };
  if (offer.kind === 'recruit') {
    return targetSquare ? purchaseRecruitAt(run, offerId, targetSquare, `shop-recruit:${run.encounterIndex}:${offerId}`) : run;
  }
  if (offer.kind === 'master-card') {
    if (run.masterCards.length >= masterCardCapacity(run) || run.masterCards.some((card) => card.cardId === offer.cardId)) return { ...run, message: 'Master Card inventory is full or already owns that effect.' };
    const card: MasterCardInstance = { id: `${offer.cardId}:${run.encounterIndex}:${offerId}`, cardId: offer.cardId, ...(offer.auraId ? { auraId: offer.auraId } : {}) };
    const receiptId = offer.skipTagRewardOfferId;
    const auraReceiptId = offer.skipTagAuraRewardOfferId;
    return { ...run, cash: run.cash - price, masterCards: [...run.masterCards, card], purchasedThisShop: [...run.purchasedThisShop, offerId],
      pendingSkipMasterCardOfferIds: receiptId ? run.pendingSkipMasterCardOfferIds.filter((id) => id !== receiptId) : run.pendingSkipMasterCardOfferIds,
      pendingEnchantedMasterOfferIds: auraReceiptId ? run.pendingEnchantedMasterOfferIds.filter((id) => id !== auraReceiptId) : run.pendingEnchantedMasterOfferIds,
      shopSkipMasterCardOfferIds: run.shopSkipMasterCardOfferIds,
      consumedSkipMasterCardOfferIds: receiptId && !run.consumedSkipMasterCardOfferIds.includes(receiptId) ? [...run.consumedSkipMasterCardOfferIds, receiptId] : run.consumedSkipMasterCardOfferIds,
      consumedEnchantedMasterOfferIds: auraReceiptId && !run.consumedEnchantedMasterOfferIds.includes(auraReceiptId) ? [...run.consumedEnchantedMasterOfferIds, auraReceiptId] : run.consumedEnchantedMasterOfferIds,
      message: `${offer.name} added to your ordered Master Card inventory for $${price}.` };
  }
  const cardId: MasterCardInstance['cardId'] = offer.cardId ?? (offer.piece === 'rook' ? 'rook-tempering' : 'knight-drill');
  const definition = MASTER_CARD_REGISTRY[cardId];
  const auraReceiptId = offer.skipTagAuraRewardOfferId;
  const instanceId = offer.auraId ? `${cardId}:${run.encounterIndex}:${offerId}` : `${cardId}:${run.encounterIndex}`;
  return { ...run, cash: run.cash - price, masterCards: [...run.masterCards, { id: instanceId, cardId, ...(offer.auraId ? { auraId: offer.auraId } : {}) }], purchasedThisShop,
    pendingEnchantedMasterOfferIds: auraReceiptId ? run.pendingEnchantedMasterOfferIds.filter((id) => id !== auraReceiptId) : run.pendingEnchantedMasterOfferIds,
    consumedEnchantedMasterOfferIds: auraReceiptId && !run.consumedEnchantedMasterOfferIds.includes(auraReceiptId) ? [...run.consumedEnchantedMasterOfferIds, auraReceiptId] : run.consumedEnchantedMasterOfferIds,
    message: `${offer.name} purchased for $${price}. ${definition.description}${offer.auraId ? ` Enchanted Master applied ${offer.auraId} Aura.` : ''}` };
}

function advanceToNextEncounter(run: AnteRun): AnteRun {
  const next = nextRunEncounter(run, run.encounterIndex);
  const skipTagReceipts = run.skipTagReceipts.map((receipt) => run.pendingEnchantedMasterOfferIds.includes(receipt.offerId) ? { ...receipt, assignedShopOfferId: undefined } : receipt);
  if (!next) return { ...run, skipTagReceipts, phase: 'won', shopRoyalFavorOfferIds: [], shopFreshMarketOfferIds: [], shopInitialOfferIds: [], shopFreePackSlotIds: [], shopRoyalFavorApplicationCount: 0, freshMarketRerollAvailable: false, anteTicketOfferId: null, anteTicketOfferAnte: null, anteTicketOfferSold: false, message: `Run complete! Final cash: $${run.cash}. You cleared the effective Ante ${CONFIGURED_ANTE_COUNT} Boss.` };
  const recovery = recoverCapturedPieces(run.army);
  const startsNextAnte = next.physicalAnte !== run.ante;
  const bossOrdinal = run.bossOrdinal;
  const selectedBoss = startsNextAnte ? bossForEffectiveVisit(run.seed, bossOrdinal, next.ante, run.bossHistory, run.bossOrderOverrides) : null;
  const boss = selectedBoss ? initialBossState(selectedBoss.id) : run.boss;
  const goal = next.slot === 2 ? bossGoalForEncounter(next.index, boss?.id, false, next.ante) : next.goal;
  const moveAllowance = runMoveAllowance(run, next.index, boss?.id);
  const position = buildEncounterPosition(recovery.army, next.index, bossOpponentPieces(boss?.id, next.index));
  if ('reason' in position) return { ...run, message: `Army needs rearranging before the next encounter: ${position.reason}` };
  const advanced: AnteRun = { ...run, skipTagReceipts, boss, bossHistory: selectedBoss ? [...run.bossHistory, selectedBoss.id] : run.bossHistory, bossModifiersSuppressed: false, clock: null, punisherCyclePosition: 0,
    packReturnPhase: null, skipPackRewardOfferId: null,
    shopRoyalFavorOfferIds: [], shopFreshMarketOfferIds: [], shopSkipMasterCardOfferIds: [], shopInitialOfferIds: [], shopFreePackSlotIds: [], shopRoyalFavorApplicationCount: 0, freshMarketRerollAvailable: false, paidRerollsThisShop: 0,
    pendingSkipBountyOfferIds: startsNextAnte ? [] : run.pendingSkipBountyOfferIds,
    bossOrdinal: run.bossOrdinal + (startsNextAnte ? 1 : 0), bossRerollsUsedThisAnte: startsNextAnte ? 0 : run.bossRerollsUsedThisAnte, bossRerollSeenThisAnte: startsNextAnte ? [] : run.bossRerollSeenThisAnte, army: recovery.army, boardIds: position.boardIds, encounterStartFen: position.fen, currentBoardFen: position.fen, encounterIndex: next.index, ante: next.physicalAnte, match: MATCHES[next.slot], phase: 'prep', turn: 'done', score: 0, checksLeft: runCheckAllowance({ ...run, encounterIndex: next.index, boss, bossModifiersSuppressed: false }, next.index, boss?.id, false), goal, movesLeft: moveAllowance, moveAllowance, lastCheckingWhiteMoveNumber: null, whiteCheckHistoryComplete: true,
    captureCashEarned: 0, glitchedCashEarned: 0, glitchedCashEventIds: [], captureRebateEarned: 0, captureRebateEventIds: [], cashOut: 0, cashOutBreakdown: null, cashOutCollected: false, glassShatterMutations: [], offers: [], purchasedThisShop: [], rerolls: 0, packOffers: [], packMasterOffers: [], packPieceOffers: [], packOfferId: `${run.seed}:pack:${next.index}`, packOfferSold: false, packSlots: [], activePackId: null, lastScore: null,
    message: `Ante ${next.ante}${next.ante !== next.physicalAnte ? ` (physical set ${next.physicalAnte})` : ''} · ${MATCHES[next.slot]} preview. Quota ${goal} points from the approved point curve · ${moveAllowance} White moves. ${recovery.recoveredIds.length ? `${recovery.recoveredIds.length} captured piece(s) recovered automatically.` : ''} Begin when ready.` };
  return refreshCurrentChangeOpponentOffer(advanced);
}

export function leaveShop(run: AnteRun): AnteRun {
  if (run.phase !== 'shop') return run;
  return advanceToNextEncounter(run);
}

export function skipBlind(run: AnteRun, eventId = ''): AnteRun {
  if (run.phase !== 'prep') return run;
  const offer = skipTagOfferFor(run, run.encounterIndex);
  if (run.match === 'Boss' || run.encounterIndex % 3 === 2) return { ...run, message: 'Boss encounters cannot be skipped.' };
  if (!offer) return { ...run, message: 'This ordinary encounter has no valid saved Skip Tag offer; no state changed.' };
  if (run.skipTagReceipts.some((receipt) => receipt.offerId === offer.id)) return run;
  const transactionId = eventId || `skip:${offer.id}`;
  if (run.processedEventIds.includes(transactionId)) return run;
  if (offer.tagId === 'check-scholar' && !isSkipTagCategory(offer.category)) return { ...run, message: 'Check Scholar has no valid saved category; no state changed.' };
  if (offer.tagId === 'change-opponent' && (!offer.replacementBossId || !replaceCurrentBossInOrder(run, offer.replacementBossId))) return { ...run, message: 'Change of Opponent has no valid same-tier replacement; no state changed.' };
  const rewardSpec = skipTagPackRewardSpec(offer.tagId);
  if (rewardSpec && !canOpenSkipPackReward(offer)) return { ...run, message: `${SKIP_TAG_DEFINITIONS[offer.tagId].name} could not open its free pack; no skip or reward was consumed. Try again later.` };
  const cashDelta = offer.tagId === 'fast-track' ? 5 * (run.skippedEncounters + 1) : offer.tagId === 'treasury' ? Math.min(run.cash, 40) : 0;
  const masterCardRewardId = offer.tagId === 'rising-star' || offer.tagId === 'grandmaster' ? skipTagMasterCardReward(run.seed, offer.id, offer.tagId) : null;
  if ((offer.tagId === 'rising-star' || offer.tagId === 'grandmaster') && !masterCardRewardId) return { ...run, message: 'No eligible Master Card exists for this reward; no skip or reward was consumed.' };
  const auraId = offer.tagId === 'enchanted-master' ? skipTagMasterAura(run.seed, offer.id) : undefined;
  const receipt: SkipTagReceipt = { offerId: offer.id, encounterIndex: run.encounterIndex, tagId: offer.tagId, cashBefore: run.cash, cashDelta, bountyEarned: offer.tagId === 'bounty', ...(offer.category ? { category: offer.category } : {}), ...(offer.replacementBossId ? { replacementBossId: offer.replacementBossId } : {}), ...(masterCardRewardId ? { masterCardRewardId } : {}), ...(auraId ? { auraId } : {}) };
  const opponentChanged = offer.tagId === 'change-opponent' && offer.replacementBossId ? replaceCurrentBossInOrder(run, offer.replacementBossId)! : run;
  const scholarLevels = offer.tagId === 'check-scholar' && offer.category ? { ...run.levels, [offer.category]: (run.levels[offer.category] ?? 1) + 3 } : run.levels;
  const paid: AnteRun = withEvent({ ...opponentChanged, levels: scholarLevels, cash: run.cash + cashDelta, skippedEncounters: run.skippedEncounters + 1,
    skipTagReceipts: [...run.skipTagReceipts, receipt],
    pendingSkipBountyOfferIds: offer.tagId === 'bounty' ? [...run.pendingSkipBountyOfferIds, offer.id] : run.pendingSkipBountyOfferIds,
    pendingRoyalFavorOfferIds: offer.tagId === 'royal-favor' ? [...run.pendingRoyalFavorOfferIds, offer.id] : run.pendingRoyalFavorOfferIds,
    pendingFreshMarketOfferIds: offer.tagId === 'fresh-market' ? [...run.pendingFreshMarketOfferIds, offer.id] : run.pendingFreshMarketOfferIds,
    pendingSkipMasterCardOfferIds: masterCardRewardId ? [...run.pendingSkipMasterCardOfferIds, offer.id] : run.pendingSkipMasterCardOfferIds,
    pendingEnchantedMasterOfferIds: auraId ? [...run.pendingEnchantedMasterOfferIds, offer.id] : run.pendingEnchantedMasterOfferIds,
  }, transactionId);
  const next = advanceToNextEncounter(paid);
  if (next.encounterIndex === run.encounterIndex) return { ...run, message: next.message };
  if (rewardSpec) {
    const opened = openSkipPackReward(next, offer);
    if (opened?.phase === 'pack') return { ...opened, message: `Skipped ${run.match} · ${SKIP_TAG_DEFINITIONS[offer.tagId].name}. ${opened.message}` };
    return { ...run, message: `${SKIP_TAG_DEFINITIONS[offer.tagId].name} could not open its free pack; no skip or reward was consumed. Try again later.` };
  }
  return { ...next, message: `Skipped ${run.match} · ${SKIP_TAG_DEFINITIONS[offer.tagId].name}: ${skipTagRewardPreview(run, offer)} ${next.message}` };
}
