import { Chess } from 'chess.js';
import { createGame, pgnSanTokens, replayPgnWithMutations } from '../game';
import { CONSUMABLE_DEFINITIONS, runCheckAllowance, runEncounterAt, ordinaryShopOfferCapacity, eligibleMasterPackCards, eligiblePiecePackTypes, PACK_FAMILY_DEFINITIONS, PACK_SIZE_DEFINITIONS, MOVES_PER_ANTE, seededPackFamily, SECRET_CHESSVOLUTION_CARDS, type AnteRun, type Consumable, type MasterCardPackOffer, type PiecePackOffer, type PiecePackSelection, type ProtectedPackSlot, type ShopOffer, createSkipTagOffers, SKIP_TAG_DEFINITIONS, isSkipTagCategory, isSkipTagId } from './anteRun';
import { encounterAt, encounterAtEffectiveDifficulty, MAX_PHYSICAL_ENCOUNTER_COUNT } from './progression';
import { activeBoardIds, armyAtEncounterStart, buildEncounterPosition, createInitialArmy, deriveBoardIdsFromHistory, migrateReservePiecesToSetup, validateArmy, applyMoveIdentity, PIECE_BASE_CHIPS } from './army';
import { BOSS_REGISTRY, bossCheckAllowance, bossForOrdinal, bossForRunOrdinal, bossForEffectiveVisit, bossGoalForEncounter, bossMoveAllowance, bossOpponentPieces, bossPoolForOrdinal, initialBossState, type BossId, type BossOrderOverride, type BossTactic } from './bosses';
import { MASTER_CARD_REGISTRY, isMasterCardId } from './scoreEngine';
import { isValidEncounterClock } from './clock';
import { TICKET_DEFINITIONS, effectiveAnteReductionFor, type TicketId } from './tickets';

export const SAVE_VERSION = 45;
export const SAVE_KEY = 'checkmate.ante-run.v45';
export const FORTY_FOURTH_SAVE_KEY = 'checkmate.ante-run.v44';
export const FORTY_THIRD_SAVE_KEY = 'checkmate.ante-run.v43';
export const FORTY_SECOND_SAVE_KEY = 'checkmate.ante-run.v42';
export const FORTY_FIRST_SAVE_KEY = 'checkmate.ante-run.v41';
export const FORTIETH_SAVE_KEY = 'checkmate.ante-run.v40';
export const THIRTY_NINTH_SAVE_KEY = 'checkmate.ante-run.v39';
export const THIRTY_EIGHTH_SAVE_KEY = 'checkmate.ante-run.v38';
export const THIRTY_SEVENTH_SAVE_KEY = 'checkmate.ante-run.v37';
export const THIRTY_SIXTH_SAVE_KEY = 'checkmate.ante-run.v36';
export const THIRTY_FIFTH_SAVE_KEY = 'checkmate.ante-run.v35';
export const THIRTY_FOURTH_SAVE_KEY = 'checkmate.ante-run.v34';
export const THIRTY_THIRD_SAVE_KEY = 'checkmate.ante-run.v33';
export const THIRTY_SECOND_SAVE_KEY = 'checkmate.ante-run.v32';
export const THIRTY_FIRST_SAVE_KEY = 'checkmate.ante-run.v31';
export const THIRTIETH_SAVE_KEY = 'checkmate.ante-run.v30';
export const TWENTY_NINTH_SAVE_KEY = 'checkmate.ante-run.v29';
export const TWENTY_EIGHTH_SAVE_KEY = 'checkmate.ante-run.v28';
export const TWENTY_SEVENTH_SAVE_KEY = 'checkmate.ante-run.v27';
export const TWENTY_SIXTH_SAVE_KEY = 'checkmate.ante-run.v26';
export const TWENTY_FIFTH_SAVE_KEY = 'checkmate.ante-run.v25';
export const TWENTY_FOURTH_SAVE_KEY = 'checkmate.ante-run.v24';
export const TWENTY_THIRD_SAVE_KEY = 'checkmate.ante-run.v23';
export const TWENTY_SECOND_SAVE_KEY = 'checkmate.ante-run.v22';
export const TWENTY_FIRST_SAVE_KEY = 'checkmate.ante-run.v21';
export const TWENTIETH_SAVE_KEY = 'checkmate.ante-run.v20';
export const NINETEENTH_SAVE_KEY = 'checkmate.ante-run.v19';
export const SAVE_FALLBACK_KEYS = [FORTY_FOURTH_SAVE_KEY, FORTY_THIRD_SAVE_KEY, FORTY_SECOND_SAVE_KEY, FORTY_FIRST_SAVE_KEY, FORTIETH_SAVE_KEY, THIRTY_NINTH_SAVE_KEY, THIRTY_EIGHTH_SAVE_KEY, THIRTY_SEVENTH_SAVE_KEY, THIRTY_SIXTH_SAVE_KEY, THIRTY_FIFTH_SAVE_KEY, THIRTY_FOURTH_SAVE_KEY, THIRTY_THIRD_SAVE_KEY, THIRTY_SECOND_SAVE_KEY, THIRTY_FIRST_SAVE_KEY, THIRTIETH_SAVE_KEY, TWENTY_NINTH_SAVE_KEY, TWENTY_EIGHTH_SAVE_KEY, TWENTY_SEVENTH_SAVE_KEY, TWENTY_SIXTH_SAVE_KEY, TWENTY_FIFTH_SAVE_KEY, TWENTY_FOURTH_SAVE_KEY, TWENTY_THIRD_SAVE_KEY, TWENTY_SECOND_SAVE_KEY, TWENTY_FIRST_SAVE_KEY, TWENTIETH_SAVE_KEY, NINETEENTH_SAVE_KEY, 'checkmate.ante-run.v18', 'checkmate.ante-run.v17', 'checkmate.ante-run.v16', 'checkmate.ante-run.v15', 'checkmate.ante-run.v14', 'checkmate.ante-run.v13', 'checkmate.ante-run.v12', 'checkmate.ante-run.v11', 'checkmate.ante-run.v10', 'checkmate.ante-run.v9', 'checkmate.ante-run.v8', 'checkmate.ante-run.v7', 'checkmate.ante-run.v6', 'checkmate.ante-run.v5', 'checkmate.ante-run.v4', 'checkmate.ante-run.v3', 'checkmate.ante-run.v2', 'checkmate.ante-run.v1'] as const;
export const EIGHTEENTH_SAVE_KEY = 'checkmate.ante-run.v18';
export const SEVENTEENTH_SAVE_KEY = 'checkmate.ante-run.v17';
export const SIXTEENTH_SAVE_KEY = 'checkmate.ante-run.v16';
export const FIFTEENTH_SAVE_KEY = 'checkmate.ante-run.v15';
export const FOURTEENTH_SAVE_KEY = 'checkmate.ante-run.v14';
export const THIRTEENTH_SAVE_KEY = 'checkmate.ante-run.v13';
export const TWELFTH_SAVE_KEY = 'checkmate.ante-run.v12';
export const ELEVENTH_SAVE_KEY = 'checkmate.ante-run.v11';
export const TENTH_SAVE_KEY = 'checkmate.ante-run.v10';
export const LEGACY_SAVE_KEY = 'checkmate.ante-run.v1';
export const PREVIOUS_SAVE_KEY = 'checkmate.ante-run.v9';
export const OLDER_SAVE_KEY = 'checkmate.ante-run.v8';
export const THIRD_SAVE_KEY = 'checkmate.ante-run.v7';
export const FOURTH_SAVE_KEY = 'checkmate.ante-run.v6';
export const FIFTH_SAVE_KEY = 'checkmate.ante-run.v5';
export const SIXTH_SAVE_KEY = 'checkmate.ante-run.v4';
export const SEVENTH_SAVE_KEY = 'checkmate.ante-run.v3';
export const EIGHTH_SAVE_KEY = 'checkmate.ante-run.v2';
export interface SavedRun { schema: typeof SAVE_VERSION; savedAt: number; run: AnteRun; pgn: string; pgnStartFen: string }
export type SaveRead = { kind: 'empty' } | { kind: 'valid'; value: SavedRun; migrated?: boolean } | { kind: 'invalid'; reason: string };
export function readStoredSave(getItem: (key: string) => string | null): SaveRead {
  for (const key of [SAVE_KEY, ...SAVE_FALLBACK_KEYS]) {
    const raw = getItem(key);
    if (raw !== null) return readSave(raw);
  }
  return { kind: 'empty' };
}

const phases = new Set(['prep', 'playing', 'cashout', 'shop', 'pack', 'won', 'lost']);
const turns = new Set(['player', 'engine', 'engine-error', 'done']);
const consumableIds = new Set<Consumable>(Object.keys(CONSUMABLE_DEFINITIONS) as Consumable[]);
const ticketIds = new Set(TICKET_DEFINITIONS.map((ticket) => ticket.id));
const packFamilyIds = new Set(Object.keys(PACK_FAMILY_DEFINITIONS));
function validMasterCardProgress(card: AnteRun['masterCards'][number]): boolean {
  const progress = card.progress;
  if (progress === undefined) return true;
  if (!progress || typeof progress !== 'object') return false;
  if (card.cardId === 'evolutionary-scholar') return progress.kind === 'evolutionary-scholar' && Number.isSafeInteger(progress.chessvolutionUses) && progress.chessvolutionUses >= 0 && progress.chessvolutionUses <= 15;
  if (card.cardId === 'checkmate-collector') return progress.kind === 'checkmate-collector' && Number.isSafeInteger(progress.winningMates) && progress.winningMates >= 0 && progress.winningMates <= 7;
  if (card.cardId === 'opening-book') return progress.kind === 'opening-book' && Number.isSafeInteger(progress.growth) && progress.growth >= 0 && progress.growth <= 16 && (progress.lastEncounterIndex === null || (Number.isSafeInteger(progress.lastEncounterIndex) && progress.lastEncounterIndex >= 0 && progress.lastEncounterIndex < MAX_PHYSICAL_ENCOUNTER_COUNT));
  if (card.cardId === 'shopkeepers-favor') return progress.kind === 'shopkeepers-favor' && Number.isSafeInteger(progress.rerollCashSpent) && progress.rerollCashSpent >= 0;
  if (card.cardId === 'shattered-crown') return progress.kind === 'shattered-crown' && Array.isArray(progress.destroyedWhitePieceIds) && progress.destroyedWhitePieceIds.length <= 128 && progress.destroyedWhitePieceIds.every((id) => typeof id === 'string' && !!id) && new Set(progress.destroyedWhitePieceIds).size === progress.destroyedWhitePieceIds.length;
  if (card.cardId === 'bounty-hunter-tally') return progress.kind === 'bounty-hunter-tally' && Array.isArray(progress.capturedBlackPieceIds) && progress.capturedBlackPieceIds.length <= 25 && progress.capturedBlackPieceIds.every((id) => typeof id === 'string' && !!id) && new Set(progress.capturedBlackPieceIds).size === progress.capturedBlackPieceIds.length;
  if (card.cardId === 'dagger-of-greater-good') return progress.kind === 'dagger-of-greater-good' && Array.isArray(progress.sacrificedCardIds) && progress.sacrificedCardIds.every((id) => typeof id === 'string' && !!id) && new Set(progress.sacrificedCardIds).size === progress.sacrificedCardIds.length && Number.isSafeInteger(progress.sacrificedSellValue) && progress.sacrificedSellValue >= 0;
  if (card.cardId === 'ian-nepomniatchi') return progress.kind === 'nepomniatchi-scaling' && Number.isSafeInteger(progress.additiveMultiplier) && progress.additiveMultiplier >= 0;
  if (card.cardId === 'garry-kasparov') return progress.kind === 'kasparov-growth' && Number.isFinite(progress.multiplierFactor) && progress.multiplierFactor >= 1.5 && progress.multiplierFactor <= 1000 && Math.abs((progress.multiplierFactor - 1.5) * 4 - Math.round((progress.multiplierFactor - 1.5) * 4)) < 1e-8;
  if (card.cardId === 'hikaru-nakamura') return progress.kind === 'nakamura-growth' && Number.isFinite(progress.chipsFactor) && progress.chipsFactor >= 1.25 && progress.chipsFactor <= 1000 && Math.abs((progress.chipsFactor - 1.25) * 4 - Math.round((progress.chipsFactor - 1.25) * 4)) < 1e-8 && Number.isSafeInteger(progress.lastEncounterIndex) && progress.lastEncounterIndex >= 0 && progress.lastEncounterIndex < MAX_PHYSICAL_ENCOUNTER_COUNT && Number.isSafeInteger(progress.lastScoredCheckWhiteMoveNumber) && progress.lastScoredCheckWhiteMoveNumber >= 1 && progress.lastScoredCheckWhiteMoveNumber <= 100;
  if (card.cardId === 'viswanathan-anand') return progress.kind === 'anand-growth' && Number.isSafeInteger(progress.multiplierBonus) && progress.multiplierBonus >= 15 && progress.multiplierBonus <= 1_000_000 && (progress.multiplierBonus - 15) % 8 === 0 && Number.isSafeInteger(progress.encounterIndex) && progress.encounterIndex >= 0 && progress.encounterIndex < MAX_PHYSICAL_ENCOUNTER_COUNT && Array.isArray(progress.categories) && progress.categories.length <= 10 && progress.categories.every((category) => typeof category === 'string' && !!category && category !== 'Direct Check') && new Set(progress.categories).size === progress.categories.length;
  if (card.cardId === 'javokhir-sindarov') return progress.kind === 'sindarov-win-growth' && Number.isFinite(progress.multiplierBonus) && progress.multiplierBonus >= 0 && progress.multiplierBonus <= 1000 && Math.abs(progress.multiplierBonus * 4 - Math.round(progress.multiplierBonus * 4)) < 1e-8;
  return false;
}
function validMasterCardAura(card: AnteRun['masterCards'][number]): boolean {
  return card.auraId === undefined || card.auraId === 'natural' || card.auraId === 'laminated' || card.auraId === 'rainbow';
}
function previousQuotaForEncounter(index: number): number {
  return Math.round([60, 90, 125][index % 3] * Math.pow(1.45, Math.floor(index / 3)));
}
function priorCurrentQuotaForEncounter(index: number): number {
  return Math.round([70, 105, 150][index % 3] * Math.pow(1.45, Math.floor(index / 3)));
}
function goalValidForEncounter(goal: number, index: number, bossId?: string, suppressBossModifiers = false): boolean {
  // Preserve any active quota emitted by either prior point-curve revision;
  // newly begun encounters always receive encounterAt(index).goal.
  const allowed = index < 24 ? [encounterAt(index).goal, previousQuotaForEncounter(index), priorCurrentQuotaForEncounter(index)] : [];
  for (let reduction = 0; reduction <= 2; reduction++) {
    try {
      const encounter = encounterAtEffectiveDifficulty(index, reduction);
      allowed.push(encounter.goal);
      if (!suppressBossModifiers) allowed.push(bossGoalForEncounter(index, bossId, false, encounter.ante));
    } catch { /* This reduction cannot describe a configured effective difficulty. */ }
  }
  return Number.isSafeInteger(goal) && goal > 0 && allowed.includes(goal);
}
function validOffer(value: unknown): value is ShopOffer {
  if (!value || typeof value !== 'object') return false;
  const offer = value as Partial<ShopOffer>;
  if (typeof offer.id !== 'string' || !offer.id || typeof offer.name !== 'string' || typeof offer.description !== 'string' || !Number.isFinite(offer.price) || (offer.price ?? -1) < 0) return false;
  if (offer.kind === 'category') return offer.category === 'Direct Check' || offer.category === 'Capture Check';
  if (offer.kind === 'piece-bonus') return (offer.piece === 'rook' || offer.piece === 'knight') && Number.isFinite(offer.bonus) && (offer.bonus ?? -1) >= 0 && (offer.cardId === undefined || isMasterCardId(offer.cardId)) && (offer.auraId === undefined || offer.auraId === 'natural' || offer.auraId === 'laminated' || offer.auraId === 'rainbow') && (offer.skipTagAuraRewardOfferId === undefined || typeof offer.skipTagAuraRewardOfferId === 'string' && !!offer.skipTagAuraRewardOfferId);
  if (offer.kind === 'recruit') return offer.definitionId === 'tempered-rook';
  if (offer.kind === 'master-card') return isMasterCardId(offer.cardId) && (offer.skipTagRewardOfferId === undefined || (typeof offer.skipTagRewardOfferId === 'string' && offer.skipTagRewardOfferId.length > 0)) && (offer.auraId === undefined || offer.auraId === 'natural' || offer.auraId === 'laminated' || offer.auraId === 'rainbow') && (offer.skipTagAuraRewardOfferId === undefined || typeof offer.skipTagAuraRewardOfferId === 'string' && !!offer.skipTagAuraRewardOfferId);
  return offer.kind === 'consumable' && consumableIds.has(offer.consumable as Consumable);
}
function validSavedShopOfferCount(run: AnteRun): boolean {
  const validCounts = new Set([ordinaryShopOfferCapacity(run)]);
  const ticketBoughtInThisShop = run.anteTicketOfferSold && run.anteTicketOfferId !== null
    && run.purchasedThisShop.includes(run.anteTicketOfferId)
    && ((run.match === 'Boss' && run.anteTicketOfferAnte === run.ante + 1)
      || ((run.match === 'Your Friend' || run.match === 'Your Enemy') && run.anteTicketOfferAnte === run.ante));
  const purchasedCapacityTicket = ticketBoughtInThisShop
    && (run.anteTicketOfferId === 'distributor' || run.anteTicketOfferId === 'manufacturer')
    && run.ticketsOwned.includes(run.anteTicketOfferId);
  if (purchasedCapacityTicket) {
    // The protected Ticket is bought without redrawing ordinary offers. Until
    // the next reroll, the current shop may still contain its prior capacity.
    const beforeTicketPurchase = { ...run, ticketsOwned: run.ticketsOwned.filter((id) => id !== run.anteTicketOfferId) };
    validCounts.add(ordinaryShopOfferCapacity(beforeTicketPurchase));
  }
  return validCounts.has(run.offers.length);
}
function validMasterPackOffer(value: unknown): value is MasterCardPackOffer {
  if (!value || typeof value !== 'object') return false;
  const offer = value as Partial<MasterCardPackOffer>;
  return typeof offer.id === 'string' && !!offer.id && isMasterCardId(offer.cardId) && eligibleMasterPackCards().includes(offer.cardId);
}
function validPiecePackOffer(value: unknown): value is PiecePackOffer {
  if (!value || typeof value !== 'object') return false;
  const offer = value as Partial<PiecePackOffer>;
  return typeof offer.id === 'string' && !!offer.id && eligiblePiecePackTypes().includes(offer.pieceType as PiecePackOffer['pieceType']);
}
function validEditionShatterMutations(run: AnteRun): boolean {
  if (!Array.isArray(run.glassShatterMutations) || !run.army || !Array.isArray(run.army.destroyedIds)) return false;
  if (new Set(run.glassShatterMutations.map((mutation) => mutation?.pieceId)).size !== run.glassShatterMutations.length) return false;
  return run.glassShatterMutations.every((mutation) => {
    if (!mutation || typeof mutation.eventId !== 'string' || !mutation.eventId || typeof mutation.pieceId !== 'string' || !mutation.pieceId || !/^[a-h][1-8]$/.test(mutation.square) || !/^[a-h][123]$/.test(mutation.startSquare) || !Number.isInteger(mutation.ply) || mutation.ply < 1 || !run.army.destroyedIds.includes(mutation.pieceId)) return false;
    const edition = run.army.pieces?.[mutation.pieceId]?.editionId;
    return (edition === 'glass' || edition === 'ancient') && (mutation.editionId === undefined || mutation.editionId === edition);
  });
}
function validPiecePackSelection(value: unknown): value is PiecePackSelection {
  if (!value || typeof value !== 'object') return false;
  const selection = value as Partial<PiecePackSelection>;
  return validPiecePackOffer(selection.offer) && typeof selection.square === 'string' && /^[a-h][123]$/.test(selection.square);
}
function validPackSlot(value: unknown): value is ProtectedPackSlot {
  if (!value || typeof value !== 'object') return false;
  const slot = value as Partial<ProtectedPackSlot>;
  if (typeof slot.id !== 'string' || !slot.id || typeof slot.family !== 'string' || !packFamilyIds.has(slot.family) || !Number.isFinite(slot.price) || !(PACK_SIZE_DEFINITIONS.some((size) => size.id === slot.sizeId && size.price === slot.price) || (slot.sizeId === 'legacy' && slot.price === PACK_FAMILY_DEFINITIONS[slot.family as keyof typeof PACK_FAMILY_DEFINITIONS].price))) return false;
  if (!['sealed', 'open', 'sold'].includes(String(slot.status)) || !Array.isArray(slot.offers) || !Array.isArray(slot.choices)) return false;
  const size = PACK_SIZE_DEFINITIONS.find((item) => item.id === slot.sizeId);
  const expectedCount = size?.offerCount ?? 2;
  if (slot.family === 'master-cards') {
    const offers = slot.masterOffers ?? [];
    const choices = slot.masterChoices ?? [];
    const choice = slot.masterChoice ?? null;
    if (slot.offers.length || slot.choice !== null || slot.choices.length || (slot.pieceOffers?.length ?? 0) || (slot.pieceChoices?.length ?? 0) || (slot.pieceChoice ?? null) !== null || !Array.isArray(offers) || offers.some((offer) => !validMasterPackOffer(offer)) || new Set(offers.map((offer) => offer.id)).size !== offers.length || !Array.isArray(choices) || choices.some((offer) => !validMasterPackOffer(offer)) || !(choice === null || validMasterPackOffer(choice))) return false;
    if (slot.status === 'sealed') return offers.length === 0 && choice === null && choices.length === 0;
    if (slot.status === 'open') return offers.length === expectedCount && choice === null && choices.length === 0;
    if (!(offers.length === 0 || offers.length === expectedCount)) return false;
    if (!choices.length) return choice === null;
    if (choices.length !== (size?.chooseCount ?? 1) || choice?.id !== choices[0].id || !offers.length || new Set(choices.map((offer) => offer.id)).size !== choices.length || new Set(choices.map((offer) => offer.cardId)).size !== choices.length) return false;
    return choices.every((selected) => offers.some((offer) => offer.id === selected.id && offer.cardId === selected.cardId));
  }
  if (slot.family === 'piece-pack') {
    const offers = slot.pieceOffers ?? [];
    const choices = slot.pieceChoices ?? [];
    const choice = slot.pieceChoice ?? null;
    if (slot.offers.length || slot.choice !== null || slot.choices.length || (slot.masterOffers?.length ?? 0) || (slot.masterChoices?.length ?? 0) || (slot.masterChoice ?? null) !== null || !Array.isArray(offers) || offers.some((offer) => !validPiecePackOffer(offer)) || new Set(offers.map((offer) => offer.id)).size !== offers.length || !Array.isArray(choices) || choices.some((item) => !validPiecePackSelection(item)) || !(choice === null || validPiecePackSelection(choice))) return false;
    if (slot.status === 'sealed') return offers.length === 0 && choice === null && choices.length === 0;
    if (slot.status === 'open') return offers.length === expectedCount && choice === null && choices.length === 0;
    if (!(offers.length === 0 || offers.length === expectedCount)) return false;
    if (!choices.length) return choice === null;
    if (choices.length !== (size?.chooseCount ?? 1) || !choice || choice.offer.id !== choices[0].offer.id || choice.square !== choices[0].square || !offers.length || new Set(choices.map((item) => item.offer.id)).size !== choices.length || new Set(choices.map((item) => item.square)).size !== choices.length) return false;
    return choices.every((selected) => offers.some((offer) => offer.id === selected.offer.id && offer.pieceType === selected.offer.pieceType));
  }
  if ((slot.masterOffers?.length ?? 0) || (slot.masterChoices?.length ?? 0) || (slot.masterChoice ?? null) !== null || (slot.pieceOffers?.length ?? 0) || (slot.pieceChoices?.length ?? 0) || (slot.pieceChoice ?? null) !== null || slot.offers.some((card) => !consumableIds.has(card)) || !(slot.choice === null || consumableIds.has(slot.choice as Consumable)) || slot.choices.some((card) => !consumableIds.has(card))) return false;
  // Preserve old pack IDs/offers exactly; reducer acquisition gates reject unsupported
  // selections. Save validation must not erase or relabel effects already present in a save.
  if (slot.status === 'sealed') return slot.offers.length === 0 && slot.choice === null && slot.choices.length === 0;
  if (slot.status === 'open') return (slot.offers.length === expectedCount || slot.sizeId === 'legacy' && [2, 3, 5].includes(slot.offers.length)) && slot.choice === null && slot.choices.length === 0;
  const requiredPicks = size?.chooseCount ?? 1;
  if (!(slot.offers.length === 0 || slot.offers.length === expectedCount || slot.sizeId === 'legacy' && [2, 3, 5].includes(slot.offers.length))) return false;
  if (slot.choices.length === 0) return slot.choice === null;
  if (slot.choices.length !== requiredPicks || slot.choice !== slot.choices[0] || !slot.offers.length) return false;
  const remaining = [...slot.offers];
  for (const card of slot.choices) { const index = remaining.indexOf(card); if (index < 0) return false; remaining.splice(index, 1); }
  return true;
}
export function createSave(run: AnteRun, game: { pgn(): string; initialFen(): string }): SavedRun {
  const copy = structuredClone(run);
  if (copy.phase !== 'playing') {
    // The encounter replay remains immutable in pgn/pgnStartFen. Persist a separate,
    // legal next-encounter setup after shatter or shop roster edits.
    const setup = buildEncounterPosition(armyAtEncounterStart(copy.army), copy.encounterIndex, bossOpponentPieces(copy.boss?.id, copy.encounterIndex, copy.bossModifiersSuppressed));
    if ('reason' in setup) throw new Error(`Cannot save an invalid non-playing setup: ${setup.reason}`);
    copy.encounterStartFen = setup.fen;
    copy.boardIds = setup.boardIds;
  }
  if (!Array.isArray(copy.heldConsumableIds) || copy.heldConsumableIds.length !== copy.consumables.length) copy.heldConsumableIds = copy.consumables.map((card, index) => `${copy.seed}:held:${index}:${card}`);
  if (!Number.isInteger(copy.nextHeldConsumableSerial) || copy.nextHeldConsumableSerial < copy.heldConsumableIds.length) copy.nextHeldConsumableSerial = copy.heldConsumableIds.length;
  return { schema: SAVE_VERSION, savedAt: Date.now(), run: copy, pgn: game.pgn(), pgnStartFen: game.initialFen() };
}
export function serializeSave(save: SavedRun): string { return JSON.stringify(save); }

function migratedChecksLeft(pgn: string): number {
  const chess = new Chess();
  if (pgn) chess.loadPgn(pgn);
  const checks = chess.history({ verbose: true }).filter((move) => move.color === 'w' && new Chess(move.after).isCheck()).length;
  return Math.max(0, 4 - checks);
}
function migrateVersionOne(value: Record<string, unknown>): SavedRun {
  const oldRun = value.run as (Record<string, unknown> & Partial<AnteRun>) | undefined;
  if (!oldRun || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const encounterIndex = Number.isInteger(oldRun.encounterIndex) ? Number(oldRun.encounterIndex) : Number(oldRun.matchIndex);
  const encounter = encounterAt(encounterIndex);
  const army = createInitialArmy();
  const start = buildEncounterPosition(army, encounterIndex);
  if ('reason' in start) throw new Error(start.reason);
  const isPlaying = oldRun.phase === 'playing';
  const history = isPlaying ? value.pgn : '';
  const identity = isPlaying ? deriveBoardIdsFromHistory(history, encounterIndex, army) : { army, boardIds: activeBoardIds(army, encounterIndex) };
  // A v1 save may carry an in-progress score under the prior quota table.
  // Keep that saved goal; only reconstruct it when the old payload omitted it.
  const legacyGoal = Number.isSafeInteger(oldRun.goal) && Number(oldRun.goal) > 0
    ? Number(oldRun.goal)
    : previousQuotaForEncounter(encounterIndex);
  const run = migrateRunData({ ...oldRun, encounterIndex, ante: encounter.ante, match: encounter.name, goal: legacyGoal, army: identity.army, boardIds: identity.boardIds, encounterStartFen: start.fen }, history);
  delete (run as unknown as Record<string, unknown>).matchIndex;
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: history, pgnStartFen: inferPgnStartFen(history) };
}

function migrateRunData(input: Record<string, unknown>, pgn = ''): AnteRun {
  const run = structuredClone(input) as unknown as AnteRun;
  const hasSavedSecretDiscoveries = Array.isArray(run.discoveredSecretCheckCategories);
  const secretCategories = new Set(SECRET_CHESSVOLUTION_CARDS.map((card) => card.category));
  run.discoveredSecretCheckCategories = Array.isArray(run.discoveredSecretCheckCategories)
    ? [...new Set(run.discoveredSecretCheckCategories.filter((category): category is AnteRun['discoveredSecretCheckCategories'][number] => typeof category === 'string' && secretCategories.has(category as AnteRun['discoveredSecretCheckCategories'][number])))]
    : [];
  run.bossModifiersSuppressed = run.bossModifiersSuppressed === true;
  run.currentBoardFen = typeof run.currentBoardFen === 'string' ? run.currentBoardFen : null;
  run.clock = run.clock === null || isValidEncounterClock(run.clock) ? run.clock : null;
  run.skipTagOfferVersion = run.skipTagOfferVersion === 8 ? 8 : run.skipTagOfferVersion === 7 ? 7 : run.skipTagOfferVersion === 6 ? 6 : run.skipTagOfferVersion === 5 ? 5 : run.skipTagOfferVersion === 4 ? 4 : run.skipTagOfferVersion === 3 ? 3 : run.skipTagOfferVersion === 2 ? 2 : 1;
  run.skipTagOffers = Array.isArray(run.skipTagOffers) ? run.skipTagOffers as AnteRun['skipTagOffers'] : createSkipTagOffers(run.seed, 1);
  run.bossOrderOverrides = Array.isArray(run.bossOrderOverrides) ? run.bossOrderOverrides as BossOrderOverride[] : [];
  run.bossHistory = Array.isArray(run.bossHistory) ? run.bossHistory.filter((id): id is BossId => typeof id === 'string' && BOSS_REGISTRY.some((boss) => boss.id === id)) : [];
  if (!run.bossHistory.length) {
    const visits = Math.floor(run.encounterIndex / 3) + 1;
    run.bossHistory = Array.from({ length: visits }, (_, i) => bossForRunOrdinal(run.seed, i, run.bossOrderOverrides).id);
    if (run.boss && run.bossHistory.length) run.bossHistory[run.bossHistory.length - 1] = run.boss.id;
  }
  run.bossRerollsUsedThisAnte = Number.isSafeInteger(run.bossRerollsUsedThisAnte) && run.bossRerollsUsedThisAnte >= 0 ? run.bossRerollsUsedThisAnte : 0;
  run.bossRerollSeenThisAnte = Array.isArray(run.bossRerollSeenThisAnte) ? [...new Set(run.bossRerollSeenThisAnte.filter((id): id is BossId => typeof id === 'string' && BOSS_REGISTRY.some((boss) => boss.id === id)))] : [];
  run.skipTagReceipts = Array.isArray(run.skipTagReceipts) ? run.skipTagReceipts as AnteRun['skipTagReceipts'] : [];
  run.pendingSkipBountyOfferIds = Array.isArray(run.pendingSkipBountyOfferIds) ? run.pendingSkipBountyOfferIds as string[] : [];
  run.pendingRoyalFavorOfferIds = Array.isArray(run.pendingRoyalFavorOfferIds) ? run.pendingRoyalFavorOfferIds as string[] : [];
  run.pendingFreshMarketOfferIds = Array.isArray(run.pendingFreshMarketOfferIds) ? run.pendingFreshMarketOfferIds as string[] : [];
  run.pendingSkipMasterCardOfferIds = Array.isArray(run.pendingSkipMasterCardOfferIds) ? run.pendingSkipMasterCardOfferIds as string[] : [];
  run.shopSkipMasterCardOfferIds = Array.isArray(run.shopSkipMasterCardOfferIds) ? run.shopSkipMasterCardOfferIds as string[] : [];
  run.consumedSkipMasterCardOfferIds = Array.isArray(run.consumedSkipMasterCardOfferIds) ? run.consumedSkipMasterCardOfferIds as string[] : [];
  run.pendingEnchantedMasterOfferIds = Array.isArray(run.pendingEnchantedMasterOfferIds) ? run.pendingEnchantedMasterOfferIds as string[] : [];
  run.consumedEnchantedMasterOfferIds = Array.isArray(run.consumedEnchantedMasterOfferIds) ? run.consumedEnchantedMasterOfferIds as string[] : [];
  run.shopRoyalFavorOfferIds = Array.isArray(run.shopRoyalFavorOfferIds) ? run.shopRoyalFavorOfferIds as string[] : [];
  run.shopFreshMarketOfferIds = Array.isArray(run.shopFreshMarketOfferIds) ? run.shopFreshMarketOfferIds as string[] : [];
  run.shopInitialOfferIds = Array.isArray(run.shopInitialOfferIds) ? run.shopInitialOfferIds as string[] : [];
  run.shopFreePackSlotIds = Array.isArray(run.shopFreePackSlotIds) ? run.shopFreePackSlotIds as string[] : [];
  run.shopRoyalFavorApplicationCount = run.shopRoyalFavorApplicationCount === 1 ? 1 : 0;
  run.freshMarketRerollAvailable = run.freshMarketRerollAvailable === true;
  run.paidRerollsThisShop = Number.isSafeInteger(run.paidRerollsThisShop) && Number(run.paidRerollsThisShop) >= 0 ? Number(run.paidRerollsThisShop) : (Number.isSafeInteger(run.rerolls) ? run.rerolls : 0);
  run.packReturnPhase = run.packReturnPhase === 'prep' || run.packReturnPhase === 'shop' ? run.packReturnPhase : run.phase === 'pack' ? 'shop' : null;
  run.skipPackRewardOfferId = typeof run.skipPackRewardOfferId === 'string' ? run.skipPackRewardOfferId : null;
  run.skippedEncounters = Number.isSafeInteger(run.skippedEncounters) && Number(run.skippedEncounters) >= 0 ? Number(run.skippedEncounters) : 0;
  run.masterCards = Array.isArray(run.masterCards) ? run.masterCards.map((card) => ({ ...card })) : [];
  run.randomCounters = run.randomCounters ?? {};
  run.encounterStartBoardIds = run.encounterStartBoardIds && typeof run.encounterStartBoardIds === 'object' ? run.encounterStartBoardIds : (run.phase === 'playing' ? null : { ...run.boardIds });
  run.blackMovedPieceIds = Array.isArray(run.blackMovedPieceIds) ? [...new Set(run.blackMovedPieceIds.filter((id): id is string => typeof id === 'string' && id.startsWith('black:')))] : (run.phase === 'playing' ? null : []);
  // New history effects fail closed for an already active save whose earlier moves cannot be reconstructed authoritatively.
  run.lastScoredCheckPieceType = ['p','n','b','r','q','k'].includes(String(run.lastScoredCheckPieceType)) ? run.lastScoredCheckPieceType : null;
  run.houYifanSwitchCount = Number.isSafeInteger(run.houYifanSwitchCount) && run.houYifanSwitchCount! >= 0 && run.houYifanSwitchCount! <= 4 ? run.houYifanSwitchCount : (run.phase === 'playing' ? null : 0);
  run.ordinaryQuietWhiteMovesThisEncounter = Number.isSafeInteger(run.ordinaryQuietWhiteMovesThisEncounter) && run.ordinaryQuietWhiteMovesThisEncounter! >= 0 ? run.ordinaryQuietWhiteMovesThisEncounter : (run.phase === 'playing' ? null : 0);
  run.whitePieceLossesThisEncounter = Number.isSafeInteger(run.whitePieceLossesThisEncounter) && run.whitePieceLossesThisEncounter! >= 0 ? run.whitePieceLossesThisEncounter : (run.phase === 'playing' ? null : 0);
  run.whitePieceLossEventIds = Array.isArray(run.whitePieceLossEventIds) ? [...new Set(run.whitePieceLossEventIds.filter((id): id is string => typeof id === 'string' && !!id))].slice(-128) : [];
  run.cashoutVoucherRedeemed = typeof run.cashoutVoucherRedeemed === 'boolean' ? run.cashoutVoucherRedeemed : false;
  run.cashoutVoucherPending = typeof run.cashoutVoucherPending === 'boolean' ? run.cashoutVoucherPending : false;
  run.captureCashEarned = Number.isFinite(run.captureCashEarned) ? run.captureCashEarned : null;
  run.glitchedCashEarned = Number.isSafeInteger(run.glitchedCashEarned) && run.glitchedCashEarned >= 0 ? run.glitchedCashEarned : 0;
  run.glitchedCashEventIds = Array.isArray(run.glitchedCashEventIds) ? [...new Set(run.glitchedCashEventIds.filter((id): id is string => typeof id === 'string' && !!id))].slice(-128) : [];
  run.checkTaxEarned = Number.isSafeInteger(run.checkTaxEarned) && run.checkTaxEarned >= 0 ? run.checkTaxEarned : 0;
  run.checkTaxEventIds = Array.isArray(run.checkTaxEventIds) ? [...new Set(run.checkTaxEventIds.filter((id): id is string => typeof id === 'string' && !!id))] : [];
  run.captureRebateEarned = Number.isSafeInteger(run.captureRebateEarned) && run.captureRebateEarned >= 0 && run.captureRebateEarned <= 5 ? run.captureRebateEarned : 0;
  run.captureRebateEventIds = Array.isArray(run.captureRebateEventIds) ? [...new Set(run.captureRebateEventIds.filter((id): id is string => typeof id === 'string' && !!id))].slice(0, 5) : [];
  // Do not synthesize a new voucher identity while migrating an old save.
  run.anteVoucherOfferId = typeof run.anteVoucherOfferId === 'string' ? run.anteVoucherOfferId : '';
  run.anteVoucherSold = typeof run.anteVoucherSold === 'boolean' ? run.anteVoucherSold : Boolean(run.voucherRedeemed || run.cashoutVoucherRedeemed);
  run.ticketsOwned = Array.isArray(run.ticketsOwned) ? [...new Set(run.ticketsOwned.filter((id): id is TicketId => typeof id === 'string' && ticketIds.has(id as TicketId)))] : [];
  run.anteTicketOfferId = typeof run.anteTicketOfferId === 'string' && ticketIds.has(run.anteTicketOfferId) ? run.anteTicketOfferId as AnteRun['anteTicketOfferId'] : null;
  run.anteTicketOfferAnte = Number.isSafeInteger(run.anteTicketOfferAnte) && run.anteTicketOfferAnte! >= 1 && run.anteTicketOfferAnte! <= 10 ? run.anteTicketOfferAnte : null;
  run.anteTicketOfferSold = run.anteTicketOfferId ? run.anteTicketOfferSold === true : false;
  run.purchasedThisShop = Array.isArray(run.purchasedThisShop) ? [...new Set(run.purchasedThisShop.filter((id): id is string => typeof id === 'string'))] : [];
  const ticketAppliesToCurrentShop = run.phase === 'shop' && run.anteTicketOfferSold && run.anteTicketOfferId !== null
    && ((run.match === 'Boss' && run.anteTicketOfferAnte === run.ante + 1)
      || ((run.match === 'Your Friend' || run.match === 'Your Enemy') && run.anteTicketOfferAnte === run.ante));
  if (ticketAppliesToCurrentShop && (run.anteTicketOfferId === 'distributor' || run.anteTicketOfferId === 'manufacturer')
    && run.ticketsOwned.includes(run.anteTicketOfferId)) {
    const priorCapacity = ordinaryShopOfferCapacity({ ...run, ticketsOwned: run.ticketsOwned.filter((id) => id !== run.anteTicketOfferId) });
    if (run.offers?.length === priorCapacity && !run.purchasedThisShop.includes(run.anteTicketOfferId)) run.purchasedThisShop.push(run.anteTicketOfferId);
  }
  run.cashOutCollected = typeof run.cashOutCollected === 'boolean' ? run.cashOutCollected : ['shop', 'pack', 'won'].includes(run.phase);
  run.glassShatterMutations = Array.isArray(run.glassShatterMutations) ? run.glassShatterMutations : [];
  delete (run as unknown as Record<string, unknown>).glassPendingIds;
  delete (run as unknown as Record<string, unknown>).glassShatteredPendingIds;
  run.heldConsumableIds = Array.isArray(run.heldConsumableIds) && run.heldConsumableIds.length === run.consumables?.length ? run.heldConsumableIds : (run.consumables ?? []).map((card, index) => `${run.seed}:migrated-held:${index}:${card}`);
  run.lastUsedConsumable = typeof run.lastUsedConsumable === 'string' && consumableIds.has(run.lastUsedConsumable as Consumable) && (run.lastUsedConsumable.startsWith('Chaturanga: ') || run.lastUsedConsumable.startsWith('Chessvolution: ')) && run.lastUsedConsumable !== 'Chaturanga: The Copier' ? run.lastUsedConsumable as Consumable : null;
  run.nextHeldConsumableSerial = Number.isInteger(run.nextHeldConsumableSerial) && run.nextHeldConsumableSerial >= 0 ? run.nextHeldConsumableSerial : run.heldConsumableIds.length;
  if (run.checksLeft === undefined) run.checksLeft = run.phase === 'playing' ? migratedChecksLeft(pgn) : runCheckAllowance(run);
  if (run.levels && Number.isInteger(run.levels['Capture Check']) && !run.levels['Capture Bonus']) run.levels['Capture Bonus'] = run.levels['Capture Check'];
  if (run.levels) delete run.levels['Capture Check'];
  run.lastScore = run.lastScore ?? null;
  const storedCategoryCounts = run.categoryPlayCounts as unknown;
  run.categoryPlayCounts = storedCategoryCounts && typeof storedCategoryCounts === 'object' && !Array.isArray(storedCategoryCounts)
    ? Object.fromEntries(Object.entries(storedCategoryCounts).filter(([, count]) => Number.isSafeInteger(count) && Number(count) >= 0).map(([category, count]) => [category, Number(count)]))
    : {};
  run.categoryCountsComplete = typeof run.categoryCountsComplete === 'boolean' ? run.categoryCountsComplete : false;
  run.scoredCaptureChecks = Number.isSafeInteger(run.scoredCaptureChecks) && run.scoredCaptureChecks >= 0 ? run.scoredCaptureChecks : 0;
  run.scoredCaptureChecksComplete = typeof run.scoredCaptureChecksComplete === 'boolean' ? run.scoredCaptureChecksComplete : false;
  if (!hasSavedSecretDiscoveries) run.discoveredSecretCheckCategories = SECRET_CHESSVOLUTION_CARDS
    .filter((card) => (run.categoryPlayCounts[card.category] ?? 0) > 0 || run.lastScore?.category === card.category)
    .map((card) => card.category);
  if (run.army?.pieces) for (const piece of Object.values(run.army.pieces)) {
    if (!piece.modifierIds) piece.modifierIds = [];
    if (piece.type in PIECE_BASE_CHIPS) piece.baseChips = PIECE_BASE_CHIPS[piece.type];
    if (!piece.editionId && piece.modifierIds.includes('tempered')) piece.editionId = 'tempered';
  }
  if (run.army) {
    const migratedArmy = migrateReservePiecesToSetup(run.army);
    if ('error' in migratedArmy) throw new Error(migratedArmy.error);
    run.army = migratedArmy.army;
    if (run.phase !== 'playing') {
      const position = buildEncounterPosition(armyAtEncounterStart(run.army), run.encounterIndex);
      if (!('reason' in position)) { run.encounterStartFen = position.fen; run.boardIds = position.boardIds; }
    }
  }
  if (!Array.isArray(run.packSlots)) {
    const packOfferId = typeof run.packOfferId === 'string' && run.packOfferId ? run.packOfferId : `${run.seed}:pack:${run.encounterIndex}`;
    const packOfferSold = run.packOfferSold === true;
    const oldPackOffers = Array.isArray(run.packOffers) ? run.packOffers : [];
    const firstStatus: ProtectedPackSlot['status'] = run.phase === 'pack' && packOfferSold ? 'open' : packOfferSold ? 'sold' : 'sealed';
    const family = seededPackFamily(run.seed, run.randomCounters);
    const first: ProtectedPackSlot = { id: packOfferId, family: 'chaturanga', sizeId: 'legacy', price: PACK_FAMILY_DEFINITIONS.chaturanga.price, status: firstStatus,
      offers: firstStatus === 'open' ? oldPackOffers : [], choice: null, choices: [] };
    const second: ProtectedPackSlot = { id: `${packOfferId}:second:${family.family}`, family: family.family,
      sizeId: 'legacy', price: PACK_FAMILY_DEFINITIONS[family.family].price, status: 'sealed', offers: [], choice: null, choices: [] };
    run.packSlots = [first, second];
    run.packOfferId = first.id;
    run.packOfferSold = packOfferSold;
    run.packOffers = firstStatus === 'open' ? [...first.offers] : [];
    run.activePackId = firstStatus === 'open' ? first.id : null;
    run.randomCounters = family.randomCounters;
  }
  if (run.packSlots) run.packSlots = run.packSlots.map((slot) => ({ ...slot, sizeId: slot.sizeId ?? 'legacy', choices: slot.choices ?? (slot.choice ? [slot.choice] : []) }));
  run.packMasterOffers = Array.isArray(run.packMasterOffers) ? run.packMasterOffers : [];
  run.packPieceOffers = Array.isArray(run.packPieceOffers) ? run.packPieceOffers : [];
  if (run.activePackId === undefined) run.activePackId = null;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.cashoutVoucherBonus === undefined) run.cashOutBreakdown.cashoutVoucherBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.bossBonus === undefined) run.cashOutBreakdown.bossBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.captureCashEarned === undefined) run.cashOutBreakdown.captureCashEarned = null;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.pawnBrokerBonus === undefined) run.cashOutBreakdown.pawnBrokerBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.dividendBonus === undefined) run.cashOutBreakdown.dividendBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.goldEditionBonus === undefined) run.cashOutBreakdown.goldEditionBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.goldHeadBonus === undefined) run.cashOutBreakdown.goldHeadBonus = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.glitchedEditionCashEarned === undefined) run.cashOutBreakdown.glitchedEditionCashEarned = 0;
  if (run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.skipTagBountyBonus === undefined) run.cashOutBreakdown.skipTagBountyBonus = 0;
  if (run.castledThisEncounter === undefined) run.castledThisEncounter = null;
  if (run.promotedWhitePieceIds === undefined) run.promotedWhitePieceIds = null;
  if (run.shatterInsurancePaidEncounterIndex === undefined) run.shatterInsurancePaidEncounterIndex = null;
  if (!Number.isInteger(run.bossOrdinal) || run.bossOrdinal < 0) run.bossOrdinal = 0;
  if (!['won', 'lost'].includes(run.phase)) run.bossOrdinal = Math.max(run.bossOrdinal, Math.floor(run.encounterIndex / 3) + 1);
  if (!run.boss || typeof run.boss !== 'object') run.boss = !['won', 'lost'].includes(run.phase) ? initialBossState(bossForOrdinal(run.seed, Math.floor(run.encounterIndex / 3)).id) : null;
  if (run.boss) run.boss = {
    ...run.boss,
    counters: { capture: Number.isInteger(run.boss.counters?.capture) ? run.boss.counters.capture : 0, castle: Number.isInteger(run.boss.counters?.castle) ? run.boss.counters.castle : 0, quiet: Number.isInteger(run.boss.counters?.quiet) ? run.boss.counters.quiet : 0 },
    awarded: run.boss.awarded === true,
    stubbornCategory: typeof run.boss.stubbornCategory === 'string' ? run.boss.stubbornCategory : null,
    scoredCategories: Array.isArray(run.boss.scoredCategories) ? [...new Set(run.boss.scoredCategories.filter((category): category is string => typeof category === 'string'))] : [],
    disabledMasterCardId: typeof run.boss.disabledMasterCardId === 'string' && run.masterCards.some((card) => card.id === run.boss!.disabledMasterCardId) ? run.boss.disabledMasterCardId : null,
  };
  const pgnWhiteMoves = (() => { const chess = new Chess(); if (pgn) chess.loadPgn(pgn); return chess.history({ verbose: true }).filter((move) => move.color === 'w').length; })();
  if (run.phase === 'playing') {
    // Previous playable saves had a 50-White-move allowance. Preserve a stored
    // remainder exactly; reconstruct it from PGN only when the field is missing.
    run.moveAllowance = Number.isInteger(run.moveAllowance) ? run.moveAllowance : 50;
    if (!Number.isInteger(run.movesLeft)) run.movesLeft = Math.max(0, run.moveAllowance - pgnWhiteMoves);
  } else if (run.phase === 'prep') {
    run.moveAllowance = Number.isInteger(run.moveAllowance) ? run.moveAllowance : bossMoveAllowance(run.encounterIndex, run.boss?.id);
    if (!Number.isInteger(run.movesLeft)) run.movesLeft = run.moveAllowance;
  } else {
    run.moveAllowance = Number.isInteger(run.moveAllowance) ? run.moveAllowance : MOVES_PER_ANTE;
    if (!Number.isInteger(run.movesLeft)) run.movesLeft = 0;
  }
  const committedWhiteMoves = Math.max(0, run.moveAllowance - run.movesLeft);
  if (typeof run.whiteCheckHistoryComplete !== 'boolean' || !(run.lastCheckingWhiteMoveNumber === null || (Number.isSafeInteger(run.lastCheckingWhiteMoveNumber) && run.lastCheckingWhiteMoveNumber >= 1 && run.lastCheckingWhiteMoveNumber <= committedWhiteMoves))) {
    const history = deriveWhiteCheckHistory(pgn);
    run.whiteCheckHistoryComplete = run.phase === 'playing' && history.complete && history.whiteMoves === committedWhiteMoves;
    run.lastCheckingWhiteMoveNumber = run.whiteCheckHistoryComplete ? history.lastCheck : null;
  }
  if (run.punisherCyclePosition === undefined) run.punisherCyclePosition = 0;
  if (run.phase !== 'playing' && run.boss) { const position = buildEncounterPosition(armyAtEncounterStart(run.army), run.encounterIndex, bossOpponentPieces(run.boss.id, run.encounterIndex, run.bossModifiersSuppressed)); if (!('reason' in position)) { run.encounterStartFen = position.fen; run.boardIds = position.boardIds; } }
  return run;
}

function migrateVersionFourteen(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}
function migrateVersionFifteen(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function migrateVersionSixteen(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}

function migrateVersionTwo(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}

function migrateVersionThree(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}
function migrateVersionFour(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}
function migrateVersionFive(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: migrateRunData(value.run as Record<string, unknown>, value.pgn), pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}
function migrateVersionSix(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const prior = value.run as Record<string, unknown>;
  const run = migrateRunData(prior, value.pgn);
  // Schema 6 could defer capture/shatter decisions. Capture is now normal recovery;
  // only IDs already explicitly destroyed remain destroyed. No cash is minted.
  delete (run as unknown as Record<string, unknown>).glassPendingIds;
  delete (run as unknown as Record<string, unknown>).glassShatteredPendingIds;
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: value.pgn, pgnStartFen: inferPgnStartFen(value.pgn) };
}

function reconstructPlayingRun(run: AnteRun, pgn: string): { chess: Chess; army: AnteRun['army']; boardIds: AnteRun['boardIds'] } {
  const mutations = [...run.glassShatterMutations].sort((a, b) => a.ply - b.ply);
  const mutatedIds = new Set(mutations.map((m) => m.pieceId));
  let army = armyAtEncounterStart(run.army);
  const pieces = { ...army.pieces };
  const lineup = { ...army.lineup };
  for (const mutation of mutations) {
    const piece = pieces[mutation.pieceId];
    if (!piece || piece.status !== 'destroyed' || piece.editionId !== 'glass' && piece.editionId !== 'ancient') throw new Error('Saved edition shatter mutation identity is not permanently destroyed.');
    pieces[mutation.pieceId] = { ...piece, status: 'deployed' };
    lineup[mutation.startSquare] = mutation.pieceId;
  }
  army = { ...army, pieces, lineup, destroyedIds: army.destroyedIds.filter((id) => !mutatedIds.has(id)) };
  let boardIds = activeBoardIds(army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, run.bossModifiersSuppressed));
  const identityChess = new Chess(run.encounterStartFen);
  let mutationIndex = 0;
  let replayPly = 0;
  const applyIdentityMutations = () => {
    while (mutations[mutationIndex]?.ply === replayPly) {
      const mutation = mutations[mutationIndex++];
      if (boardIds[mutation.square] !== mutation.pieceId || identityChess.remove(mutation.square) === undefined) throw new Error('Saved Glass mutation has a mismatched legal piece ID.');
      const nextIds = { ...boardIds }; delete nextIds[mutation.square];
      const nextPieces = { ...army.pieces, [mutation.pieceId]: { ...army.pieces[mutation.pieceId], status: 'destroyed' as const } };
      const nextLineup = { ...army.lineup }; delete nextLineup[mutation.startSquare];
      boardIds = nextIds;
      army = { ...army, pieces: nextPieces, lineup: nextLineup, destroyedIds: [...new Set([...army.destroyedIds, mutation.pieceId])] };
    }
  };
  applyIdentityMutations();
  for (const token of pgnSanTokens(pgn)) {
    const move = identityChess.move(token);
    replayPly++;
    const identity = applyMoveIdentity(army, boardIds, move);
    if (!identity) throw new Error('Saved move history cannot be paired with tracked pieces.');
    army = identity.army;
    boardIds = identity.boardIds;
    applyIdentityMutations();
  }
  if (mutationIndex !== mutations.length) throw new Error('Saved Glass mutation does not match the replayed move count.');
  const chess = replayPgnWithMutations(new Chess(run.encounterStartFen), pgn, mutations);
  return { chess, army, boardIds };
}

function migrateVersionSeven(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const run = migrateRunData(value.run as Record<string, unknown>, value.pgn);
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function migrateVersionEight(value: Record<string, unknown>): SavedRun { return migrateVersionSeven(value); }
function migrateVersionNine(value: Record<string, unknown>): SavedRun { return migrateVersionSeven(value); }
function migrateVersionTen(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const run = migrateRunData(value.run as Record<string, unknown>, value.pgn) as unknown as Record<string, unknown>;
  run.categoryPlayCounts = {};
  run.categoryCountsComplete = false;
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run: run as unknown as AnteRun, pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function migrateVersionEleven(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const run = migrateRunData(value.run as Record<string, unknown>, value.pgn);
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function migrateVersionTwelve(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const run = migrateRunData(value.run as Record<string, unknown>, value.pgn);
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function migrateVersionThirteen(value: Record<string, unknown>): SavedRun {
  if (!value.run || typeof value.run !== 'object' || typeof value.pgn !== 'string') throw new Error('The prior run payload is incomplete.');
  const run = migrateRunData(value.run as Record<string, unknown>, value.pgn);
  return { schema: SAVE_VERSION, savedAt: Number.isFinite(value.savedAt) ? Number(value.savedAt) : Date.now(), run, pgn: value.pgn, pgnStartFen: typeof value.pgnStartFen === 'string' ? value.pgnStartFen : inferPgnStartFen(value.pgn) };
}
function inferPgnStartFen(pgn: string): string {
  const fenHeader = pgn.match(/^\[FEN "([^"]+)"\]$/m)?.[1];
  return fenHeader ?? new Chess().fen();
}
function deriveWhiteCheckHistory(pgn: string): { complete: boolean; whiteMoves: number; lastCheck: number | null } {
  try {
    const chess = new Chess(inferPgnStartFen(pgn));
    let whiteMoves = 0;
    let lastCheck: number | null = null;
    for (const token of pgnSanTokens(pgn)) {
      const move = chess.move(token);
      if (move.color === 'w') {
        whiteMoves++;
        if (chess.isCheck()) lastCheck = whiteMoves;
      }
    }
    return { complete: true, whiteMoves, lastCheck };
  } catch {
    return { complete: false, whiteMoves: 0, lastCheck: null };
  }
}

function validBossOrderOverrides(run: AnteRun): boolean {
  if (!Array.isArray(run.bossOrderOverrides)) return false;
  const seenOrdinals = new Set<number>();
  for (const entry of run.bossOrderOverrides) {
    if (!entry || !Number.isInteger(entry.ordinal) || entry.ordinal < 0 || entry.ordinal > 9 || seenOrdinals.has(entry.ordinal)) return false;
    const boss = BOSS_REGISTRY.find((candidate) => candidate.id === entry.bossId);
    if (!boss || (entry.ordinal < 7 && !bossPoolForOrdinal(entry.ordinal).some((candidate) => candidate.id === boss.id)) || (entry.ordinal === 7 && boss.pool !== 'final' && boss.pool !== 'regular')) return false;
    seenOrdinals.add(entry.ordinal);
  }
  const regular = Array.from({ length: 7 }, (_, ordinal) => bossForRunOrdinal(run.seed, ordinal, run.bossOrderOverrides).id);
  return new Set(regular).size === regular.length;
}

function validSkipTagState(run: AnteRun): boolean {
  if (run.skipTagOfferVersion !== 1 && run.skipTagOfferVersion !== 2 && run.skipTagOfferVersion !== 3 && run.skipTagOfferVersion !== 4 && run.skipTagOfferVersion !== 5 && run.skipTagOfferVersion !== 6 && run.skipTagOfferVersion !== 7 && run.skipTagOfferVersion !== 8) return false;
  const expected = createSkipTagOffers(run.seed, run.skipTagOfferVersion);
  if (!Array.isArray(run.skipTagOffers) || run.skipTagOffers.length !== expected.length) return false;
  const offers = new Map<string, AnteRun['skipTagOffers'][number]>();
  for (let i = 0; i < expected.length; i++) {
    const actual = run.skipTagOffers[i]; const baseline = expected[i];
    if (!actual || actual.id !== baseline.id || actual.encounterIndex !== baseline.encounterIndex || actual.tagId !== baseline.tagId || !isSkipTagId(actual.tagId)) return false;
    if (actual.category !== baseline.category || (actual.category !== undefined && !isSkipTagCategory(actual.category))) return false;
    if (actual.tagId === 'change-opponent') {
      const replacement = actual.replacementBossId && BOSS_REGISTRY.find((boss) => boss.id === actual.replacementBossId);
      const physicalAnte = Math.floor(actual.encounterIndex / 3) + 1;
      const scheduledAnte = actual.encounterIndex === run.encounterIndex ? Math.max(1, physicalAnte - effectiveAnteReductionFor(run.ticketsOwned)) : physicalAnte;
      const expectedPool = scheduledAnte === 8 ? 'final' : 'regular';
      if (!replacement || (replacement.pool === 'final' ? 'final' : 'regular') !== expectedPool) return false;
      if (actual.encounterIndex === run.encounterIndex && run.boss && replacement.id === run.boss.id) return false;
    } else if (actual.replacementBossId !== undefined) return false;
    offers.set(actual.id, actual);
  }
  if (!validBossOrderOverrides(run)) return false;
  if (!Array.isArray(run.skipTagReceipts) || run.skipTagReceipts.length > expected.length || !Array.isArray(run.pendingSkipBountyOfferIds) || new Set(run.pendingSkipBountyOfferIds).size !== run.pendingSkipBountyOfferIds.length || !Number.isSafeInteger(run.skippedEncounters) || run.skippedEncounters !== run.skipTagReceipts.length) return false;
  const receipts = new Map<string, AnteRun['skipTagReceipts'][number]>();
  for (let i = 0; i < run.skipTagReceipts.length; i++) {
    const receipt = run.skipTagReceipts[i];
    const offer = receipt && offers.get(receipt.offerId);
    if (!offer || receipts.has(receipt.offerId) || receipt.encounterIndex !== offer.encounterIndex || receipt.tagId !== offer.tagId || !isSkipTagId(receipt.tagId) || !Number.isSafeInteger(receipt.cashBefore) || receipt.cashBefore < 0 || !Number.isSafeInteger(receipt.cashDelta) || receipt.cashDelta < 0 || receipt.bountyEarned !== (receipt.tagId === 'bounty')) return false;
    if (receipt.category !== offer.category || receipt.replacementBossId !== offer.replacementBossId) return false;
    const needsMasterReward = receipt.tagId === 'rising-star' || receipt.tagId === 'grandmaster';
    if (needsMasterReward !== (receipt.masterCardRewardId !== undefined)) return false;
    const needsAura = receipt.tagId === 'enchanted-master';
    if (needsAura !== (receipt.auraId !== undefined) || (!needsAura && receipt.assignedShopOfferId !== undefined) || (receipt.assignedShopOfferId !== undefined && (typeof receipt.assignedShopOfferId !== 'string' || !receipt.assignedShopOfferId))) return false;
    if (receipt.auraId !== undefined && receipt.auraId !== 'natural' && receipt.auraId !== 'laminated' && receipt.auraId !== 'rainbow') return false;
    if (receipt.masterCardRewardId !== undefined) {
      if (!isMasterCardId(receipt.masterCardRewardId)) return false;
      const rewardDefinition = MASTER_CARD_REGISTRY[receipt.masterCardRewardId];
      const expectedRarity = receipt.tagId === 'rising-star' ? 'uncommon' : 'rare';
      if (rewardDefinition.rarity !== expectedRarity || !rewardDefinition.packEligible || rewardDefinition.status !== 'eligible') return false;
    }
    const validFastTrackDelta = run.skipTagOfferVersion === 1
      ? receipt.cashDelta === 5 || receipt.cashDelta === 5 * (i + 1)
      : receipt.cashDelta === 5 * (i + 1);
    const expectedDelta = receipt.tagId === 'fast-track' ? validFastTrackDelta : receipt.tagId === 'treasury' ? receipt.cashDelta === Math.min(receipt.cashBefore, 40) : receipt.cashDelta === 0;
    if (!expectedDelta) return false;
    receipts.set(receipt.offerId, receipt);
  }
  const validPending = (ids: readonly string[], tagId: 'bounty' | 'royal-favor' | 'fresh-market') => new Set(ids).size === ids.length && ids.every((id) => receipts.get(id)?.tagId === tagId);
  const activeReceipts = (ids: readonly string[], tagId: 'royal-favor' | 'fresh-market') => new Set(ids).size === ids.length && ids.every((id) => receipts.get(id)?.tagId === tagId);
  const offerIds = new Set(run.offers.map((offer) => offer.id));
  const packIds = new Set(run.packSlots.map((slot) => slot.id));
  if (!Array.isArray(run.pendingRoyalFavorOfferIds) || !Array.isArray(run.pendingFreshMarketOfferIds) || !Array.isArray(run.pendingSkipMasterCardOfferIds) || !Array.isArray(run.shopSkipMasterCardOfferIds) || !Array.isArray(run.consumedSkipMasterCardOfferIds) || !Array.isArray(run.pendingEnchantedMasterOfferIds) || !Array.isArray(run.consumedEnchantedMasterOfferIds) || !Array.isArray(run.shopRoyalFavorOfferIds) || !Array.isArray(run.shopFreshMarketOfferIds) || !Array.isArray(run.shopInitialOfferIds) || !Array.isArray(run.shopFreePackSlotIds)) return false;
  if (!validPending(run.pendingSkipBountyOfferIds, 'bounty') || !validPending(run.pendingRoyalFavorOfferIds, 'royal-favor') || !validPending(run.pendingFreshMarketOfferIds, 'fresh-market')) return false;
  const masterReceiptIds = new Set(run.skipTagReceipts.filter((receipt) => receipt.tagId === 'rising-star' || receipt.tagId === 'grandmaster').map((receipt) => receipt.offerId));
  const uniqueValidMasterIds = (ids: readonly string[]) => new Set(ids).size === ids.length && ids.every((id) => masterReceiptIds.has(id));
  if (!uniqueValidMasterIds(run.pendingSkipMasterCardOfferIds) || !uniqueValidMasterIds(run.shopSkipMasterCardOfferIds) || !uniqueValidMasterIds(run.consumedSkipMasterCardOfferIds) || run.pendingSkipMasterCardOfferIds.some((id) => run.consumedSkipMasterCardOfferIds.includes(id))) return false;
  const enchantedReceiptIds = new Set(run.skipTagReceipts.filter((receipt) => receipt.tagId === 'enchanted-master').map((receipt) => receipt.offerId));
  const uniqueValidEnchantedIds = (ids: readonly string[]) => new Set(ids).size === ids.length && ids.every((id) => enchantedReceiptIds.has(id));
  if (!uniqueValidEnchantedIds(run.pendingEnchantedMasterOfferIds) || !uniqueValidEnchantedIds(run.consumedEnchantedMasterOfferIds) || run.pendingEnchantedMasterOfferIds.some((id) => run.consumedEnchantedMasterOfferIds.includes(id))) return false;
  for (const receipt of run.skipTagReceipts.filter((candidate) => candidate.tagId === 'enchanted-master')) {
    const isPending = run.pendingEnchantedMasterOfferIds.includes(receipt.offerId);
    const visible = run.offers.find((offer) => offer.id === receipt.assignedShopOfferId && (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && 'skipTagAuraRewardOfferId' in offer && offer.skipTagAuraRewardOfferId === receipt.offerId && offer.auraId === receipt.auraId);
    if (isPending && run.phase === 'shop' && receipt.assignedShopOfferId !== undefined && !visible) return false;
    if (isPending && run.phase !== 'shop' && receipt.assignedShopOfferId !== undefined) return false;
  }
  const visibleAuraOffers = run.offers.filter((offer) => (offer.kind === 'master-card' || offer.kind === 'piece-bonus') && 'skipTagAuraRewardOfferId' in offer && offer.skipTagAuraRewardOfferId !== undefined);
  if (visibleAuraOffers.length > 1) return false;
  for (const offer of visibleAuraOffers) {
    if (offer.kind !== 'master-card' && offer.kind !== 'piece-bonus') return false;
    const receipt = receipts.get(offer.skipTagAuraRewardOfferId!);
    const definition = MASTER_CARD_REGISTRY[offer.cardId ?? (offer.kind === 'piece-bonus' ? offer.piece === 'rook' ? 'rook-tempering' : 'knight-drill' : 'file-scholar')];
    const auraName = offer.auraId ? offer.auraId[0].toUpperCase() + offer.auraId.slice(1) : '';
    const pending = !!receipt && run.pendingEnchantedMasterOfferIds.includes(receipt.offerId);
    const purchased = !!receipt && run.consumedEnchantedMasterOfferIds.includes(receipt.offerId) && run.purchasedThisShop.includes(offer.id);
    if (!receipt || receipt.tagId !== 'enchanted-master' || (!pending && !purchased) || receipt.assignedShopOfferId !== offer.id || receipt.auraId !== offer.auraId || offer.price !== 0 || offer.name !== `Master Card · ${definition.name}` || offer.description !== `${definition.description} Enchanted Master: free with ${auraName} Aura.`) return false;
  }
  const visibleMasterOffers = run.offers.filter((offer): offer is Extract<ShopOffer, { kind: 'master-card' }> => offer.kind === 'master-card' && !!offer.skipTagRewardOfferId);
  if (run.shopSkipMasterCardOfferIds.length > 2 || run.shopSkipMasterCardOfferIds.length !== visibleMasterOffers.length) return false;
  for (let i = 0; i < visibleMasterOffers.length; i++) {
    const visible = visibleMasterOffers[i];
    const receiptId = run.shopSkipMasterCardOfferIds[i];
    const receipt = receipts.get(receiptId);
    const tagId = receipt?.tagId;
    if (!receipt || (tagId !== 'rising-star' && tagId !== 'grandmaster')) return false;
    const expectedId = `${run.seed}:skip-master:${receiptId}`;
    const cardId = receipt.masterCardRewardId;
    if (!cardId || !isMasterCardId(cardId)) return false;
    const rewardDefinition = MASTER_CARD_REGISTRY[cardId];
    if (rewardDefinition.rarity !== (tagId === 'rising-star' ? 'uncommon' : 'rare') || !rewardDefinition.packEligible || rewardDefinition.status !== 'eligible') return false;
    if (visible.id !== expectedId || visible.skipTagRewardOfferId !== receiptId || visible.cardId !== cardId || visible.price !== 0 || visible.name !== `${SKIP_TAG_DEFINITIONS[tagId].name} · Master Card · ${cardId ? MASTER_CARD_REGISTRY[cardId].name : ''}` || visible.description !== `${cardId ? MASTER_CARD_REGISTRY[cardId].description : ''} Free Skip Tag reward. Normal ownership and capacity checks apply.`) return false;
  }
  if (!activeReceipts(run.shopRoyalFavorOfferIds, 'royal-favor') || !activeReceipts(run.shopFreshMarketOfferIds, 'fresh-market')) return false;
  if (run.shopRoyalFavorApplicationCount !== (run.shopRoyalFavorOfferIds.length ? 1 : 0) || (run.freshMarketRerollAvailable && !run.shopFreshMarketOfferIds.length)) return false;
  if (new Set(run.shopInitialOfferIds).size !== run.shopInitialOfferIds.length || new Set(run.shopFreePackSlotIds).size !== run.shopFreePackSlotIds.length) return false;
  if (run.rerolls === 0 && !run.shopInitialOfferIds.every((id) => offerIds.has(id))) return false;
  if (!run.shopFreePackSlotIds.every((id) => packIds.has(id))) return false;
  if (!Number.isSafeInteger(run.paidRerollsThisShop) || run.paidRerollsThisShop < 0 || run.paidRerollsThisShop > run.rerolls) return false;
  if (!(run.packReturnPhase === null || run.packReturnPhase === 'shop' || run.packReturnPhase === 'prep') || !(run.skipPackRewardOfferId === null || typeof run.skipPackRewardOfferId === 'string')) return false;
  if (run.packReturnPhase === 'prep') {
    const reward = run.skipPackRewardOfferId && receipts.get(run.skipPackRewardOfferId);
    const slot = run.packSlots.length === 1 ? run.packSlots[0] : undefined;
    const spec = reward?.tagId === 'masterclass' ? { family: 'master-cards', sizeId: 'mega' }
      : reward?.tagId === 'reinforcements' ? { family: 'piece-pack', sizeId: 'mega' }
        : reward?.tagId === 'chaturanga-pack' ? { family: 'chaturanga', sizeId: 'mega' }
          : reward?.tagId === 'evolution-pack' ? { family: 'chessvolution', sizeId: 'mega' }
            : reward?.tagId === 'ancient-knowledge' ? { family: 'cards-of-chess', sizeId: 'normal' } : null;
    if (!reward || !spec || !slot || slot.id !== `${run.seed}:skip-pack:${reward.offerId}` || slot.family !== spec.family || slot.sizeId !== spec.sizeId || (run.phase === 'pack' && (slot.status !== 'open' || run.activePackId !== slot.id)) || ((run.phase === 'prep' || run.phase === 'playing') && (slot.status !== 'sold' || run.activePackId !== null)) || (run.phase !== 'pack' && run.phase !== 'prep' && run.phase !== 'playing')) return false;
  } else if (run.skipPackRewardOfferId !== null || (run.phase !== 'pack' && run.packReturnPhase === 'shop')) return false;
  return true;
}

export function readSave(raw: string | null): SaveRead {
  if (raw === null) return { kind: 'empty' };
  try {
    let value = JSON.parse(raw) as Partial<SavedRun> & Record<string, unknown>;
    let migrated = false;
    if ((value as Record<string, unknown>).schema === 1) { value = migrateVersionOne(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 2) { value = migrateVersionTwo(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 3) { value = migrateVersionThree(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 4) { value = migrateVersionFour(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 5) { value = migrateVersionFive(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 6) { value = migrateVersionSix(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 7) { value = migrateVersionSeven(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 8) { value = migrateVersionEight(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 9) { value = migrateVersionNine(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 10) { value = migrateVersionTen(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 11) { value = migrateVersionEleven(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 12) { value = migrateVersionTwelve(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 13) { value = migrateVersionThirteen(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 44 || (value as Record<string, unknown>).schema === 43 || (value as Record<string, unknown>).schema === 42 || (value as Record<string, unknown>).schema === 41 || (value as Record<string, unknown>).schema === 40) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 31) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 39) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 38 || (value as Record<string, unknown>).schema === 37 || (value as Record<string, unknown>).schema === 36 || (value as Record<string, unknown>).schema === 35 || (value as Record<string, unknown>).schema === 34 || (value as Record<string, unknown>).schema === 33 || (value as Record<string, unknown>).schema === 32) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 30) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 29) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 28) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 27) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 26) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 25) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 24) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 23) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 22) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 21) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 20) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 19) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 18) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 17) { const prior = value.run as unknown as Record<string, unknown>; value = { ...value, schema: SAVE_VERSION, run: migrateRunData(prior, typeof value.pgn === 'string' ? value.pgn : '') } as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 16) { value = migrateVersionSixteen(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 15) { value = migrateVersionFifteen(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    else if ((value as Record<string, unknown>).schema === 14) { value = migrateVersionFourteen(value as Record<string, unknown>) as Partial<SavedRun> & Record<string, unknown>; migrated = true; }
    if (typeof value.pgnStartFen !== 'string' && typeof value.pgn === 'string') value.pgnStartFen = inferPgnStartFen(value.pgn);
    if (value.schema !== SAVE_VERSION) return { kind: 'invalid', reason: `Save version ${String(value.schema)} is unsupported; the saved copy was preserved.` };
    const run = value.run as AnteRun | undefined;
    if (run && run.captureCashEarned === undefined) run.captureCashEarned = null;
    if (run && run.lastUsedConsumable === undefined) run.lastUsedConsumable = null;
    if (run?.boss) run.boss = { ...run.boss, counters: { capture: run.boss.counters?.capture ?? 0, castle: run.boss.counters?.castle ?? 0, quiet: run.boss.counters?.quiet ?? 0 }, awarded: run.boss.awarded === true, stubbornCategory: run.boss.stubbornCategory ?? null, scoredCategories: run.boss.scoredCategories ?? [], disabledMasterCardId: run.boss.disabledMasterCardId ?? null };
    if (run && run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.captureCashEarned === undefined) run.cashOutBreakdown.captureCashEarned = null;
    if (run && run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.goldEditionBonus === undefined) run.cashOutBreakdown.goldEditionBonus = 0;
    if (run && run.phase === 'cashout' && run.cashOutBreakdown && run.cashOutBreakdown.goldHeadBonus === undefined) run.cashOutBreakdown.goldHeadBonus = 0;
    if (run && ['Small Blind', 'Big Blind', 'Boss Blind'].includes(run.match as string)) run.match = encounterAt(run.encounterIndex).name as AnteRun['match'];
    // Schema 10 predates the owner-approved ante-start draw. Preserve existing
    // saves while deterministically filling that missing current-ante identity.
    if (run && !run.boss && !['won', 'lost'].includes(run.phase)) {
      run.boss = initialBossState(bossForOrdinal(run.seed, Math.floor(run.encounterIndex / 3)).id);
      run.bossOrdinal = Math.max(Number.isInteger(run.bossOrdinal) && run.bossOrdinal >= 0 ? run.bossOrdinal : 0, Math.floor(run.encounterIndex / 3) + 1);
    }
    const bossIds = new Set(BOSS_REGISTRY.map((boss) => boss.id));
    if (run && !validSkipTagState(run)) return { kind: 'invalid', reason: 'Saved Skip Tag payload or Boss order is invalid; the saved copy was preserved.' };
    const bossValid = Array.isArray(run?.bossHistory) && run.bossHistory.every((id) => bossIds.has(id)) && run.bossHistory.length >= 1 && (!run.boss || run.bossHistory.at(-1) === run.boss.id) && (run.boss === null || (!!run.boss && bossIds.has(run.boss.id) && typeof run.boss.awarded === 'boolean' && (run.boss.stubbornCategory === null || typeof run.boss.stubbornCategory === 'string') && Array.isArray(run.boss.scoredCategories) && run.boss.scoredCategories.every((category) => typeof category === 'string') && (run.boss.disabledMasterCardId === null || typeof run.boss.disabledMasterCardId === 'string') && ['capture','castle','quiet'].every((key) => Number.isInteger(run.boss!.counters[key as BossTactic]) && run.boss!.counters[key as BossTactic] >= 0)));
    if (!Number.isFinite(value.savedAt) || !run || typeof run !== 'object' || !(run.lastUsedConsumable === null || typeof run.lastUsedConsumable === 'string' && consumableIds.has(run.lastUsedConsumable) && (run.lastUsedConsumable.startsWith('Chaturanga: ') || run.lastUsedConsumable.startsWith('Chessvolution: ')) && run.lastUsedConsumable !== 'Chaturanga: The Copier') || typeof run.bossModifiersSuppressed !== 'boolean' || !Number.isInteger(run.punisherCyclePosition) || run.punisherCyclePosition < 0 || run.punisherCyclePosition > 4 || typeof run.cashOutCollected !== 'boolean' || !run.categoryPlayCounts || typeof run.categoryPlayCounts !== 'object' || Array.isArray(run.categoryPlayCounts) || Object.entries(run.categoryPlayCounts).some(([category, count]) => !category || !Number.isSafeInteger(count) || count < 0) || typeof run.categoryCountsComplete !== 'boolean' || typeof run.scoredCaptureChecksComplete !== 'boolean' || !Number.isSafeInteger(run.scoredCaptureChecks) || run.scoredCaptureChecks < 0 || !Number.isSafeInteger(run.bossRerollsUsedThisAnte) || run.bossRerollsUsedThisAnte < 0 || !Array.isArray(run.bossRerollSeenThisAnte) || run.bossRerollSeenThisAnte.some((id) => !bossIds.has(id)) || new Set(run.bossRerollSeenThisAnte).size !== run.bossRerollSeenThisAnte.length || !Array.isArray(run.discoveredSecretCheckCategories) || run.discoveredSecretCheckCategories.some((category) => !SECRET_CHESSVOLUTION_CARDS.some((secret) => secret.category === category)) || new Set(run.discoveredSecretCheckCategories).size !== run.discoveredSecretCheckCategories.length || !bossValid || !validSkipTagState(run) || !(run.clock === null || isValidEncounterClock(run.clock)) || (run.match === 'Boss' && run.encounterIndex % 3 === 2 && run.boss?.id === 'the-clock' && !run.bossModifiersSuppressed && run.phase === 'playing' && run.clock === null) || (run.clock !== null && (run.match !== 'Boss' || run.encounterIndex % 3 !== 2 || run.boss?.id !== 'the-clock' || run.bossModifiersSuppressed || (run.phase === 'playing' ? run.clock.activeSide !== (run.turn === 'player' ? 'white' : run.turn === 'engine' || run.turn === 'engine-error' ? 'black' : null) : run.clock.activeSide !== null))) || !validEditionShatterMutations(run) || !Array.isArray(run.glassShatterMutations) || new Set(run.glassShatterMutations.map((m) => m.pieceId)).size !== run.glassShatterMutations.length || run.glassShatterMutations.some((m) => !m || typeof m.eventId !== 'string' || !m.eventId || typeof m.pieceId !== 'string' || !m.pieceId || !/^[a-h][1-8]$/.test(m.square) || !/^[a-h][123]$/.test(m.startSquare) || !Number.isInteger(m.ply) || m.ply < 1 || !run.army?.destroyedIds.includes(m.pieceId) || (run.army.pieces[m.pieceId]?.editionId !== 'glass' && run.army.pieces[m.pieceId]?.editionId !== 'ancient')) || !Array.isArray(run.ticketsOwned) || run.ticketsOwned.some((id) => !ticketIds.has(id)) || new Set(run.ticketsOwned).size !== run.ticketsOwned.length || !(run.anteTicketOfferId === null || ticketIds.has(run.anteTicketOfferId)) || !(run.anteTicketOfferAnte === null || Number.isSafeInteger(run.anteTicketOfferAnte) && run.anteTicketOfferAnte >= 1 && run.anteTicketOfferAnte <= 10) || typeof run.anteTicketOfferSold !== 'boolean' || !Array.isArray(run.heldConsumableIds) || run.heldConsumableIds.length !== run.consumables.length || new Set(run.heldConsumableIds).size !== run.heldConsumableIds.length || !Number.isInteger(run.nextHeldConsumableSerial) || run.nextHeldConsumableSerial < 0 || !Number.isInteger(run.bossOrdinal) || run.bossOrdinal < 0 || !Number.isInteger(run.encounterIndex) || run.encounterIndex < 0 || run.encounterIndex >= MAX_PHYSICAL_ENCOUNTER_COUNT || !Number.isInteger(run.ante) || run.ante !== Math.floor(run.encounterIndex / 3) + 1 || !phases.has(run.phase) || !turns.has(run.turn) || !Number.isInteger(run.checksLeft) || run.checksLeft < 0 || run.checksLeft > 6 || !Number.isInteger(run.movesLeft) || run.movesLeft < 0 || !Number.isInteger(run.moveAllowance) || run.moveAllowance < 50 || run.moveAllowance > 120 || run.movesLeft > run.moveAllowance || !Number.isFinite(run.cash) || run.cash < 0 || !Number.isFinite(run.score) || run.score < 0 || !Array.isArray(run.processedEventIds) || run.processedEventIds.length > 128 || run.processedEventIds.some((id) => typeof id !== 'string') || !Array.isArray(run.masterCards) || run.masterCards.some((card) => !card || typeof card.id !== 'string' || !card.id || !isMasterCardId(card.cardId) || !validMasterCardProgress(card) || !validMasterCardAura(card)) || new Set(run.masterCards.map((card) => card.id)).size !== run.masterCards.length || !Array.isArray(run.consumables) || run.consumables.some((card) => !consumableIds.has(card)) || !Array.isArray(run.heldConsumableIds) || run.heldConsumableIds.length !== run.consumables.length || new Set(run.heldConsumableIds).size !== run.heldConsumableIds.length || !Number.isInteger(run.nextHeldConsumableSerial) || run.nextHeldConsumableSerial < 0 || !validEditionShatterMutations(run) || !Array.isArray(run.glassShatterMutations) || new Set(run.glassShatterMutations.map((mutation) => mutation.pieceId)).size !== run.glassShatterMutations.length || run.glassShatterMutations.some((mutation) => !mutation || typeof mutation.eventId !== 'string' || !mutation.eventId || typeof mutation.pieceId !== 'string' || !mutation.pieceId || !/^[a-h][1-8]$/.test(mutation.square) || !/^[a-h][123]$/.test(mutation.startSquare) || !Number.isInteger(mutation.ply) || mutation.ply < 1 || !run.army?.destroyedIds.includes(mutation.pieceId) || (run.army.pieces[mutation.pieceId]?.editionId !== 'glass' && run.army.pieces[mutation.pieceId]?.editionId !== 'ancient')) || !run.seed || !run.randomCounters || Object.values(run.randomCounters).some((counter) => !Number.isInteger(counter) || (counter as number) < 0) || !run.levels || Object.values(run.levels).some((level) => !Number.isInteger(level) || (level as number) < 1) || typeof run.voucherRedeemed !== 'boolean' || typeof run.anteVoucherOfferId !== 'string' || typeof run.anteVoucherSold !== 'boolean' || typeof run.cashoutVoucherRedeemed !== 'boolean' || typeof run.cashoutVoucherPending !== 'boolean' || (run.cashoutVoucherPending && !run.cashoutVoucherRedeemed) || !run.packSlots || !Array.isArray(run.packSlots) || (run.packSlots.length !== 0 && run.packSlots.length !== 2 && !(run.packSlots.length === 1 && run.packReturnPhase === 'prep' && typeof run.skipPackRewardOfferId === 'string')) || run.packSlots.some((slot) => !validPackSlot(slot)) || !(run.activePackId === null || typeof run.activePackId === 'string') || !run.permanentPieceChipBonus || !Number.isFinite(run.permanentPieceChipBonus.rook) || run.permanentPieceChipBonus.rook < 0 || !Number.isFinite(run.permanentPieceChipBonus.knight) || run.permanentPieceChipBonus.knight < 0 || typeof run.packOfferId !== 'string' || typeof run.packOfferSold !== 'boolean' || !Array.isArray(run.packOffers) || run.packOffers.some((card) => !consumableIds.has(card)) || !Array.isArray(run.packMasterOffers) || run.packMasterOffers.some((offer) => !validMasterPackOffer(offer)) || new Set(run.packMasterOffers.map((offer) => offer.id)).size !== run.packMasterOffers.length || !Array.isArray(run.packPieceOffers) || run.packPieceOffers.some((offer) => !validPiecePackOffer(offer)) || new Set(run.packPieceOffers.map((offer) => offer.id)).size !== run.packPieceOffers.length || !Array.isArray(run.purchasedThisShop) || run.purchasedThisShop.some((id) => typeof id !== 'string') || !Array.isArray(run.offers) || run.offers.some((offer) => !validOffer(offer)) || typeof value.pgn !== 'string' || !goalValidForEncounter(run.goal, run.encounterIndex, run.boss?.id, run.bossModifiersSuppressed) || run.match !== runEncounterAt(run, run.encounterIndex).name || !run.army || !run.boardIds || typeof run.boardIds !== 'object' || Array.isArray(run.boardIds) || Object.entries(run.boardIds).some(([square, id]) => !/^[a-h][1-8]$/.test(square) || typeof id !== 'string' || !id) || new Set(Object.values(run.boardIds)).size !== Object.values(run.boardIds).length || typeof run.encounterStartFen !== 'string' || !(run.encounterStartBoardIds === null || !!run.encounterStartBoardIds && typeof run.encounterStartBoardIds === 'object' && !Array.isArray(run.encounterStartBoardIds) && Object.entries(run.encounterStartBoardIds).every(([square, id]) => /^[a-h][1-8]$/.test(square) && typeof id === 'string')) || !(run.blackMovedPieceIds === null || Array.isArray(run.blackMovedPieceIds) && run.blackMovedPieceIds.every((id) => typeof id === 'string' && id.startsWith('black:')))) return { kind: 'invalid', reason: 'Save data failed validation; the saved copy was preserved.' };
    if (!(run.captureCashEarned === null || (Number.isFinite(run.captureCashEarned) && run.captureCashEarned >= 0))) return { kind: 'invalid', reason: 'Saved capture cash ledger is invalid; the saved copy was preserved.' };
    if (!Number.isSafeInteger(run.glitchedCashEarned) || run.glitchedCashEarned < 0 || run.glitchedCashEarned % 15 !== 0 || !Array.isArray(run.glitchedCashEventIds) || run.glitchedCashEventIds.length > 128 || new Set(run.glitchedCashEventIds).size !== run.glitchedCashEventIds.length || run.glitchedCashEventIds.some((id) => typeof id !== 'string' || !id) || run.glitchedCashEventIds.length > run.glitchedCashEarned / 15) return { kind: 'invalid', reason: 'Saved Glitched Edition cash ledger is invalid; the saved copy was preserved.' };
    const carlsenHeld = run.masterCards.some((card) => card.cardId === 'magnus-carlsen');
    if (run.bossModifiersSuppressed && (run.encounterIndex % 3 !== 2 || run.match !== 'Boss' || !['playing', 'cashout', 'shop', 'pack', 'won', 'lost'].includes(run.phase) || run.phase === 'playing' && !carlsenHeld)) return { kind: 'invalid', reason: 'Saved Boss suppression has no valid committed Boss encounter; the saved copy was preserved.' };
    if (run.currentBoardFen !== null) { try { new Chess(run.currentBoardFen); } catch { return { kind: 'invalid', reason: 'Saved current board snapshot is invalid; the saved copy was preserved.' }; } }
    if (!Number.isSafeInteger(run.checkTaxEarned) || run.checkTaxEarned < 0 || run.checkTaxEarned > 2400 || !Array.isArray(run.checkTaxEventIds) || run.checkTaxEventIds.length !== run.checkTaxEarned || new Set(run.checkTaxEventIds).size !== run.checkTaxEarned || run.checkTaxEventIds.some((id) => typeof id !== 'string' || !id) || !Number.isSafeInteger(run.captureRebateEarned) || run.captureRebateEarned < 0 || run.captureRebateEarned > 5 || !Array.isArray(run.captureRebateEventIds) || run.captureRebateEventIds.length !== run.captureRebateEarned || new Set(run.captureRebateEventIds).size !== run.captureRebateEarned || run.captureRebateEventIds.some((id) => typeof id !== 'string' || !id)) return { kind: 'invalid', reason: 'Saved Master Card cash ledger is invalid; the saved copy was preserved.' };
    if (typeof run.whiteCheckHistoryComplete !== 'boolean' || !(run.lastCheckingWhiteMoveNumber === null || (Number.isSafeInteger(run.lastCheckingWhiteMoveNumber) && run.lastCheckingWhiteMoveNumber >= 1 && run.lastCheckingWhiteMoveNumber <= run.moveAllowance - run.movesLeft))) return { kind: 'invalid', reason: 'Saved White check history is invalid; the saved copy was preserved.' };
    if (!(run.castledThisEncounter === null || typeof run.castledThisEncounter === 'boolean') || !(run.promotedWhitePieceIds === null || Array.isArray(run.promotedWhitePieceIds) && run.promotedWhitePieceIds.length <= 64 && run.promotedWhitePieceIds.every((id) => typeof id === 'string' && !!id) && new Set(run.promotedWhitePieceIds).size === run.promotedWhitePieceIds.length) || !(run.shatterInsurancePaidEncounterIndex === null || Number.isSafeInteger(run.shatterInsurancePaidEncounterIndex) && run.shatterInsurancePaidEncounterIndex >= 0 && run.shatterInsurancePaidEncounterIndex < MAX_PHYSICAL_ENCOUNTER_COUNT)) return { kind: 'invalid', reason: 'Saved Master Card event history is invalid; the saved copy was preserved.' };
    const armyResult = validateArmy(run.army);
    if ('reason' in armyResult) return { kind: 'invalid', reason: `Saved army is invalid (${armyResult.reason}); the saved copy was preserved.` };
    const setupArmy = armyAtEncounterStart(run.army);
    if (run.phase === 'playing' && run.glassShatterMutations.length) {
      const pieces = { ...setupArmy.pieces }; const lineup = { ...setupArmy.lineup };
      for (const mutation of run.glassShatterMutations) { pieces[mutation.pieceId] = { ...pieces[mutation.pieceId], status: 'deployed' }; lineup[mutation.startSquare] = mutation.pieceId; }
      setupArmy.pieces = pieces; setupArmy.lineup = lineup;
      const mutatedIds = new Set(run.glassShatterMutations.map((mutation) => mutation.pieceId));
      setupArmy.destroyedIds = setupArmy.destroyedIds.filter((id) => !mutatedIds.has(id));
    }
    const encounterPosition = buildEncounterPosition(setupArmy, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, run.bossModifiersSuppressed));
    if ('reason' in encounterPosition || encounterPosition.fen !== run.encounterStartFen) return { kind: 'invalid', reason: 'Saved army does not match its legal encounter setup; the saved copy was preserved.' };
    if (typeof value.pgnStartFen !== 'string' || run.phase === 'playing' && new Chess(value.pgnStartFen).fen() !== new Chess(run.encounterStartFen).fen()) return { kind: 'invalid', reason: 'Saved encounter replay start does not match its active board; the saved copy was preserved.' };
    const chess = run.phase === 'playing' ? reconstructPlayingRun(run, value.pgn).chess : replayPgnWithMutations(new Chess(value.pgnStartFen), value.pgn, run.glassShatterMutations);
    if (run.phase === 'playing' && ((run.turn === 'engine' || run.turn === 'engine-error') !== (chess.turn() === 'b') || (run.turn === 'player' && chess.turn() !== 'w') || run.turn === 'done')) return { kind: 'invalid', reason: `Saved board (${chess.turn()} to move) and pending turn (${run.turn}) disagree; the saved copy was preserved.` };
    if (run.phase === 'playing') {
      const reconstructed = reconstructPlayingRun(run, value.pgn);
      if (JSON.stringify(Object.entries(reconstructed.boardIds).sort()) !== JSON.stringify(Object.entries(run.boardIds).sort())) return { kind: 'invalid', reason: 'Saved board and piece identities disagree; the saved copy was preserved.' };
      if (JSON.stringify(Object.entries(reconstructed.army.pieces).sort()) !== JSON.stringify(Object.entries(run.army.pieces).sort()) || JSON.stringify(reconstructed.army.capturedIds) !== JSON.stringify(run.army.capturedIds)) return { kind: 'invalid', reason: 'Saved piece capture states disagree with legal move history; the saved copy was preserved.' };
    }
    if (run.packSlots.length === 2) {
      const first = run.packSlots[0];
      const openSlots = run.packSlots.filter((slot) => slot.status === 'open');
      if (new Set(run.packSlots.map((slot) => slot.id)).size !== 2 || run.packOfferId !== first.id || run.packOfferSold !== (first.status !== 'sealed')) return { kind: 'invalid', reason: 'Saved protected pack identities disagree; the saved copy was preserved.' };
      if (run.phase === 'pack') {
        const active = run.packSlots.find((slot) => slot.id === run.activePackId);
        const aliasesMatch = active?.family === 'master-cards'
          ? JSON.stringify(run.packMasterOffers) === JSON.stringify(active.masterOffers ?? []) && run.packOffers.length === 0
          : active?.family === 'piece-pack'
            ? JSON.stringify(run.packPieceOffers) === JSON.stringify(active.pieceOffers ?? []) && run.packOffers.length === 0 && run.packMasterOffers.length === 0
            : !!active && JSON.stringify(run.packOffers) === JSON.stringify(active.offers) && run.packMasterOffers.length === 0 && run.packPieceOffers.length === 0;
        if (openSlots.length !== 1 || !active || active.status !== 'open' || !aliasesMatch) return { kind: 'invalid', reason: 'Saved open pack choice is incomplete; the saved copy was preserved.' };
      } else if (run.activePackId !== null || openSlots.length !== 0 || run.packOffers.length !== 0 || run.packMasterOffers.length !== 0 || run.packPieceOffers.length !== 0) return { kind: 'invalid', reason: 'Saved pack is open in the wrong phase; the saved copy was preserved.' };
    } else if (run.packSlots.length === 1 && run.packReturnPhase === 'prep' && run.skipPackRewardOfferId) {
      const slot = run.packSlots[0];
      const openSlots = run.packSlots.filter((candidate) => candidate.status === 'open');
      if (slot.id !== run.packOfferId || run.packOfferSold !== (slot.status !== 'sealed')) return { kind: 'invalid', reason: 'Saved Skip Tag pack reward identity disagrees; the saved copy was preserved.' };
      if (run.phase === 'pack') {
        const aliasesMatch = slot.family === 'master-cards'
          ? JSON.stringify(run.packMasterOffers) === JSON.stringify(slot.masterOffers ?? []) && run.packOffers.length === 0 && run.packPieceOffers.length === 0
          : slot.family === 'piece-pack'
            ? JSON.stringify(run.packPieceOffers) === JSON.stringify(slot.pieceOffers ?? []) && run.packOffers.length === 0 && run.packMasterOffers.length === 0
            : JSON.stringify(run.packOffers) === JSON.stringify(slot.offers) && run.packMasterOffers.length === 0 && run.packPieceOffers.length === 0;
        if (slot.status !== 'open' || openSlots.length !== 1 || run.activePackId !== slot.id || !aliasesMatch) return { kind: 'invalid', reason: 'Saved Skip Tag pack reward reveal is incomplete; the saved copy was preserved.' };
      } else if ((run.phase === 'prep' || run.phase === 'playing') && (slot.status !== 'sold' || run.activePackId !== null || run.packOffers.length || run.packMasterOffers.length || run.packPieceOffers.length)) return { kind: 'invalid', reason: 'Saved Skip Tag pack reward completion is incomplete; the saved copy was preserved.' };
      else if (run.phase !== 'prep' && run.phase !== 'playing') return { kind: 'invalid', reason: 'Saved Skip Tag pack reward is in the wrong phase; the saved copy was preserved.' };
    } else if (['cashout', 'shop', 'pack', 'won'].includes(run.phase)) return { kind: 'invalid', reason: 'Saved protected pack slots are missing; the saved copy was preserved.' };
    if (run.phase === 'shop' && (!validSavedShopOfferCount(run) || new Set(run.offers.map((offer) => offer.id)).size !== run.offers.length || run.purchasedThisShop.some((id) => !run.offers.some((offer) => offer.id === id) && !(run.anteTicketOfferSold && id === run.anteTicketOfferId && run.ticketsOwned.includes(id))))) return { kind: 'invalid', reason: 'Saved shop offers or purchase identities are incomplete; the saved copy was preserved.' };
    if (run.phase === 'cashout' && (!run.cashOutBreakdown || !Number.isFinite(run.cashOutBreakdown.total) || run.cashOutBreakdown.total !== run.cashOut || !Number.isSafeInteger(run.cashOutBreakdown.glitchedEditionCashEarned) || run.cashOutBreakdown.glitchedEditionCashEarned !== run.glitchedCashEarned || run.cashOutBreakdown.glitchedEditionCashEarned < 0 || run.cashOutBreakdown.glitchedEditionCashEarned % 15 !== 0 || run.cashOutBreakdown.base < 0 || run.cashOutBreakdown.unusedMoves < 0 || run.cashOutBreakdown.interest < 0 || ![0, 3].includes(run.cashOutBreakdown.cashoutVoucherBonus) || ![0, 2].includes(run.cashOutBreakdown.pawnBrokerBonus) || ![0, 2].includes(run.cashOutBreakdown.dividendBonus) || ![0, 2].includes(run.cashOutBreakdown.bossBonus) || !Number.isSafeInteger(run.cashOutBreakdown.goldEditionBonus) || run.cashOutBreakdown.goldEditionBonus < 0 || run.cashOutBreakdown.goldEditionBonus > 72 || run.cashOutBreakdown.goldEditionBonus % 3 !== 0 || !Number.isSafeInteger(run.cashOutBreakdown.goldHeadBonus) || run.cashOutBreakdown.goldHeadBonus < 0 || run.cashOutBreakdown.goldHeadBonus > 72 || run.cashOutBreakdown.goldHeadBonus % 3 !== 0 || !Number.isSafeInteger(run.cashOutBreakdown.skipTagBountyBonus) || run.cashOutBreakdown.skipTagBountyBonus < 0 || run.cashOutBreakdown.skipTagBountyBonus > 50 || run.cashOutBreakdown.skipTagBountyBonus % 25 !== 0 || run.cashOutBreakdown.total !== run.cashOutBreakdown.base + run.cashOutBreakdown.unusedMoves + run.cashOutBreakdown.interest + run.cashOutBreakdown.cashoutVoucherBonus + run.cashOutBreakdown.pawnBrokerBonus + run.cashOutBreakdown.dividendBonus + run.cashOutBreakdown.bossBonus + run.cashOutBreakdown.goldEditionBonus + run.cashOutBreakdown.goldHeadBonus + run.cashOutBreakdown.skipTagBountyBonus)) return { kind: 'invalid', reason: 'Saved payout transaction is incomplete; the saved copy was preserved.' };
    return { kind: 'valid', value: value as SavedRun, ...(migrated ? { migrated: true } : {}) };
  } catch { return { kind: 'invalid', reason: 'Save could not be parsed as a legal game; the saved copy was preserved.' }; }
}
export function restoreGame(saved: SavedRun) { const game = createGame(saved.pgnStartFen); game.loadPgn(saved.pgn, saved.run.glassShatterMutations); return game; }
