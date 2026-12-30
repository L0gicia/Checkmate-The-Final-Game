import { type Square } from 'chess.js';
import { createGame } from './game';
import { getEncounterEngineConfig, opponentSettingLabel } from './engine/anteStrength';
import { applyLegalUciMove } from './engine/legalUciMove';
import { UciEngine } from './engine/uciEngine';
import { ensureAppIsolation } from './engine/crossOriginIsolation';
import { IframeUciTransport } from './engine/iframeUciTransport';
import { canBeginEncounter } from './engine/encounterReadiness';
import { createScoringChallenge } from './roguelike/scoringLab';
import { activeBossForMatch, bossById, bossOpponentPieces, initialBossState } from './roguelike/bosses';
import { TICKET_DEFINITIONS, interestCapFor } from './roguelike/tickets';
import { BASE_PAYOUTS, CASHOUT_VOUCHER_OFFER, consumableCapacity, masterCardCapacity, ordinaryShopOfferCapacity, catalogStatusFor, CONSUMABLE_DEFINITIONS, eligibleMasterPackCards, eligiblePackConsumables, legalPiecePackSquares, INTEREST_CASH_STEP, MATCHES, MOVES_PER_ANTE, PACK_FAMILY_DEFINITIONS, PACK_SIZE_DEFINITIONS, SHOP_OFFERS, SHOP_RARITY_WEIGHTS, SHOP_TYPE_WEIGHTS, VOUCHER_OFFER, beginEncounter, benchRunPiece, buyPack, buyVoucherOffer, buyAnteTicket, chooseMasterPackCards, choosePackConsumables, choosePiecePackPieces, cloneRunPieceAt, continueCashOut, createSkipTagOffers, destroyRunPiece, deployRunPiece, leaveShop, offerRarity, offerType, packOfferBlockReason, packOfferPrice, purchaseShopOffer, rerollBossWithTicket, shopOfferBlockReason, shopOfferPrice, reorderMasterCard, rerollShop, shopRerollCost, sellMasterCard, sellRunPiece, useConsumable, createAnteRun, getAnteVoucherOffer, getAnteTicketOffer, anteTicketOfferAppliesToShop, runCheckAllowance, runEffectiveAnte, runEncounterAt, nextRunEncounter, recordEngineOutcome, recordWhitePieceLoss, resumeFailedEngineTurn, setEngineTurnFailed, settleRunClock, skipBlind, skipTagOfferFor, skipTagRewardPreview, SKIP_TAG_DEFINITIONS, type AnteRun } from './roguelike/anteRun';
import { settleEncounterClock } from './roguelike/clock';
import { applySoloEngineMoveIdentity, commitSoloPlayerMove } from './roguelike/soloMove';
import { MAX_PHYSICAL_ENCOUNTER_COUNT, CONFIGURED_ENCOUNTER_COUNT, encounterAt } from './roguelike/progression';
import { encounterSelectionCards } from './roguelike/encounterSelection';
import { readStoredSave, createSave, serializeSave, restoreGame, SAVE_KEY, SAVE_FALLBACK_KEYS } from './roguelike/save';
import { buildEncounterPosition, currentPurchaseValue, legalDeploySquares, rosterCount } from './roguelike/army';
import { recruitTemperedRook } from './roguelike/army';
import { MASTER_CARD_DEFINITIONS, MASTER_CARD_REGISTRY, PIECE_AURAS, PIECE_EDITIONS, PIECE_HEADS } from './roguelike/scoreEngine';
import { roadmapPosition } from './roguelike/roadmap';
import { ROADMAP_LEGEND, roadmapPositionText, roadmapRowText } from './roguelike/roadmapPresentation';
import { repositionRunPiece, consumableUseReason } from './roguelike/anteRun';
import { buildFieldGuideEntries, type FieldGuideEntry } from './roguelike/fieldGuide';
import { currentAnteLabel, projectBlindGuideRows, projectCaptureBonus, projectCheckGuideRows } from './roguelike/fieldGuideProjection';
import { seededValue } from './roguelike/seeded';
import { shouldReadPlayerSave } from './dev/fullGameTestIsolation';
import './style.css';

let mode: 'solo' | 'practice' | 'lab' = 'solo';
let soloGame = createGame();
let practiceGame = createGame();
let challenge: ReturnType<typeof createScoringChallenge> | null = null;
let game = soloGame;
let run: AnteRun = createAnteRun(undefined, 'prep');
let selectedShopOfferId: string | null = null;
let selectedPackId: string | null = null;
let selectedRecruitSquare: Square | undefined;
let saveAllowed = true;
let saveInvalid = false;
let saveNotice = '';
let devPreviewSeeded = false;
let devPersistentPackFixture = false;
let devPromotionPreview = false;
let devArmyPreview = false;
let devScoreFixture = false;
let devIdentityPreview = false;
let devLivePlayFixture = false;
let devInquisitionTerminalFixture = false;
let devRecruitFixture = false;
let devBossFixture = false;
let devBossCashoutFixture = false;
let engine: UciEngine | null = null;
let engineReady = false;
let engineBusy = false;
let engineError: string | null = null;
let engineMessage = 'Preparing the isolated local Fairy-Stockfish engine…';
let soloEpoch = 0;
let prepSelectedId: string | null = null;
let prepView: 'selection' | 'setup' = 'selection';
let prepInspectText = '';
let prepHoverTimer: ReturnType<typeof setTimeout> | null = null;
const startupSearch = new URLSearchParams(location.search);
const devConsumableBench = import.meta.env.DEV && startupSearch.has('dev-consumable-bench');
const devCassiaShopPreview = import.meta.env.DEV && startupSearch.has('dev-preview-cassia-shop');
const devTicketSavePreview = import.meta.env.DEV && startupSearch.has('dev-preview-ticket-shop-save');
const devTicketMechanicsPreview = import.meta.env.DEV && startupSearch.has('dev-preview-ticket-mechanics');
const devFullHandPackPreview = import.meta.env.DEV && startupSearch.has('dev-preview-pack-full-hand');
const devAscensionPackPreview = import.meta.env.DEV && startupSearch.has('dev-preview-ascension-pack');
const devLiveConsumablesPreview = import.meta.env.DEV && startupSearch.has('dev-live-consumables');
const devLiveEditionCardsPreview = import.meta.env.DEV && startupSearch.has('dev-live-edition-cards');
const devRoyaltyDoubleTroublePreview = import.meta.env.DEV && startupSearch.has('dev-live-royalty-double-trouble');
const devTaunterCheckPreview = import.meta.env.DEV && startupSearch.has('dev-preview-taunter-check');
const devFullGameTest = import.meta.env.DEV && !devConsumableBench && startupSearch.has('dev-full-game-test');
const devSkipRoyalFavorPreview = import.meta.env.DEV && startupSearch.has('dev-preview-royal-favor');
const devSkipFreshMarketPreview = import.meta.env.DEV && startupSearch.has('dev-preview-fresh-market');
const devSkipMasterclassPreview = import.meta.env.DEV && startupSearch.has('dev-preview-masterclass');
const devSkipReinforcementsPreview = import.meta.env.DEV && startupSearch.has('dev-preview-reinforcements');
const devSkipChaturangaPreview = import.meta.env.DEV && startupSearch.has('dev-preview-chaturanga-pack');
const devSkipEvolutionPreview = import.meta.env.DEV && startupSearch.has('dev-preview-evolution-pack');
const devSkipAncientKnowledgePreview = import.meta.env.DEV && startupSearch.has('dev-preview-ancient-knowledge');
const devSkipRisingStarPreview = import.meta.env.DEV && startupSearch.has('dev-preview-rising-star');
const devSkipGrandmasterPreview = import.meta.env.DEV && startupSearch.has('dev-preview-grandmaster');
const devSkipEnchantedMasterPreview = import.meta.env.DEV && startupSearch.has('dev-preview-enchanted-master');
const devSkipTagPreview = import.meta.env.DEV && (startupSearch.has('dev-preview-skip-tags') || startupSearch.has('dev-preview-change-opponent') || devSkipRoyalFavorPreview || devSkipFreshMarketPreview || devSkipMasterclassPreview || devSkipReinforcementsPreview || devSkipChaturangaPreview || devSkipEvolutionPreview || devSkipAncientKnowledgePreview || devSkipRisingStarPreview || devSkipGrandmasterPreview || devSkipEnchantedMasterPreview);
const devSkipOpponentPreview = import.meta.env.DEV && startupSearch.has('dev-preview-change-opponent');
const devModifierBossPreview = import.meta.env.DEV && (startupSearch.has('dev-preview-viva-la-revolution-boss') || startupSearch.has('dev-preview-royal-coup-boss') || startupSearch.has('dev-preview-botez-gambit-boss') || startupSearch.has('dev-preview-the-clock-boss'));
const normalSaveMayBeRead = !devCassiaShopPreview && !devFullHandPackPreview && !devLiveConsumablesPreview && !devLiveEditionCardsPreview && !devRoyaltyDoubleTroublePreview && !devTaunterCheckPreview && !devTicketMechanicsPreview && shouldReadPlayerSave(devConsumableBench, devFullGameTest || devModifierBossPreview || devSkipTagPreview);

if (!normalSaveMayBeRead) saveAllowed = false;
if (normalSaveMayBeRead) try {
  const stored = readStoredSave((key) => localStorage.getItem(key));
  if (stored.kind === 'valid') { run = stored.value.run; soloGame = restoreGame(stored.value); game = soloGame; run = settleRunClock(run, Date.now()); if (run.phase !== 'playing') soloEpoch += 1; if (import.meta.env.DEV && run.seed === 'qa-inquisition-terminal-8') { devLivePlayFixture = true; devInquisitionTerminalFixture = true; } if (import.meta.env.DEV && run.seed === 'qa-gate3-recruit') devRecruitFixture = true; saveNotice = `${stored.migrated ? 'Recovered prior save with standard piece IDs. ' : 'Continued saved run · '}Ante ${run.ante}, ${run.match}.`; }
  else if (stored.kind === 'invalid') { saveAllowed = false; saveInvalid = true; saveNotice = `${stored.reason} Starting a new run would replace it only after you choose Restart run.`; }
} catch { saveAllowed = false; saveNotice = 'Saved run could not be read. The browser copy was left untouched.'; }

const boardEl = document.querySelector<HTMLElement>('#board')!;
const statusEl = document.querySelector<HTMLElement>('#status')!;
const historyEl = document.querySelector<HTMLElement>('#history')!;
let selected: Square | null = null;
let targets: Square[] = [];
let pendingPromotion: { from: Square; to: Square } | null = null;
let focusedSquare: Square = 'e2';
const pieceGlyph: Record<string,string> = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
const files = 'abcdefgh';

function appendPieceVisual(button: HTMLElement, glyph: string, pieceId?: string): void {
  const visual = document.createElement('span'); visual.className = 'piece-visual';
  const symbol = document.createElement('span'); symbol.className = 'piece-glyph'; symbol.textContent = glyph; visual.append(symbol);
  const piece = pieceId ? run.army.pieces[pieceId] : undefined;
  if (piece) {
    const markers: Array<[string, string, string]> = [];
    if (piece.editionId) markers.push(['piece-marker edition-marker', piece.editionId === 'tempered' ? 'T' : piece.editionId === 'glass' ? 'G' : piece.editionId === 'plastic' ? 'P' : piece.editionId === 'ancient' ? 'A' : piece.editionId === 'gold' ? 'Au' : piece.editionId === 'glitched' ? 'Gl' : 'M', `${PIECE_EDITIONS[piece.editionId].label} edition`]);
    if (piece.headId) markers.push(['piece-marker head-marker', piece.headId === 'gold' ? 'Au' : piece.headId === 'blue' ? 'B' : piece.headId === 'purple' ? 'Pu' : 'R', `${PIECE_HEADS[piece.headId].label} Head`]);
    if (piece.auraId) markers.push(['piece-marker aura-marker', piece.auraId === 'laminated' ? 'L' : piece.auraId === 'rainbow' ? 'R' : 'N', `${PIECE_AURAS[piece.auraId].label} aura`]);
    for (const [className, label, title] of markers) { const marker = document.createElement('span'); marker.className = className; marker.textContent = label; marker.title = title; marker.setAttribute('aria-hidden', 'true'); visual.append(marker); }
    if (markers.length) { button.classList.add('has-piece-modifiers'); button.title = prepPieceDetails(pieceId!); }
  }
  button.append(visual);
}

function outcomeText() {
  const outcome = game.outcome();
  if (outcome === 'checkmate') return `${game.turn()==='w'?'Black':'White'} wins by checkmate`;
  if (outcome) return `Game drawn by ${outcome}`;
  if (mode === 'solo') {
    if (run.phase === 'won' || run.phase === 'lost') return run.message;
    if (run.phase === 'shop') return 'Ante cleared · shop open';
    if (engineBusy) return 'Stockfish is thinking…';
    return game.turn() === 'w' ? `Your move${game.inCheck()?' — check':''}` : 'Waiting for the engine';
  }
  return `${game.turn()==='w'?'White':'Black'} to move${game.inCheck()?' — check':''}`;
}

function formatClock(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function update() {
  if (run.phase !== 'shop' || !selectedShopOfferId || !run.offers.some((offer) => offer.id === selectedShopOfferId) || run.purchasedThisShop.includes(selectedShopOfferId)) {
    selectedShopOfferId = null;
    selectedRecruitSquare = undefined;
  }
  if (run.phase !== 'shop' || !selectedPackId || !run.packSlots.some((slot) => slot.id === selectedPackId && slot.status === 'sealed')) selectedPackId = null;
  boardEl.replaceChildren();
  game.board().forEach((row, r) => row.forEach((piece, c) => {
    const square = `${files[c]}${8-r}` as Square;
    const button = document.createElement('button');
    button.className = `square ${(r+c)%2 ? 'dark':'light'}${square===selected?' selected':''}${targets.includes(square)?' target':''}`;
    button.type = 'button';
    if (mode === 'lab' && challenge?.state.result) button.disabled = true;
    if (mode === 'solo' && (!engineReady || engineBusy || game.turn() !== 'w' || !!game.outcome() || run.phase !== 'playing' || run.turn !== 'player')) button.disabled = true;
    const pieceId = mode === 'solo' ? run.boardIds[square] : undefined;
    const details = pieceId && run.army.pieces[pieceId] ? prepPieceDetails(pieceId) : '';
    button.setAttribute('aria-label', `${square}${piece ? ` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}${details ? `. ${details}` : ''}`);
    button.dataset.square = square;
    if (piece) appendPieceVisual(button, pieceGlyph[piece.color+piece.type], pieceId);
    button.addEventListener('click', () => { focusedSquare = square; choose(square); });
    boardEl.append(button);
  }));
  statusEl.textContent = outcomeText();
  historyEl.textContent = game.history().join('  ') || 'Moves appear here';
  document.querySelector<HTMLButtonElement>('#undo')!.disabled = game.history().length === 0 || mode !== 'practice';
  renderModes();
  renderSolo();
  renderSharedConsumables();
  const saveStatus = document.querySelector<HTMLElement>('#save-status');
  if (saveStatus) { saveStatus.textContent = saveNotice; saveStatus.hidden = !saveNotice; }
  renderLab();
  if (mode === 'solo' && saveAllowed && !devFullGameTest && (!devPreviewSeeded || devArmyPreview || devPersistentPackFixture || devBossCashoutFixture || devLivePlayFixture) && !devPromotionPreview && !devScoreFixture) {
    try { localStorage.setItem(SAVE_KEY, serializeSave(createSave(run, soloGame))); saveNotice = ''; }
    catch { saveNotice = 'Save unavailable: browser storage is blocked or full.'; }
  }
}

function renderSharedConsumables() {
  const host = document.querySelector<HTMLElement>('#consumable-hand');
  if (!host) return;
  const visible = mode === 'solo' && !['won', 'lost'].includes(run.phase);
  host.hidden = !visible;
  host.replaceChildren();
  if (!visible) return;
  const title = document.createElement('h2'); title.textContent = `Consumable hand · ${run.consumables.length}/${consumableCapacity(run)}`;
  host.append(title);
  if (!run.consumables.length) { const empty = document.createElement('p'); empty.textContent = 'No held consumables'; host.append(empty); return; }
  run.consumables.forEach((item, index) => {
    const card = document.createElement('article'); card.className = 'hand-card';
    const name = document.createElement('h3'); name.textContent = item; card.append(name);
    const definition = CONSUMABLE_DEFINITIONS[item];
    const inspect = document.createElement('details'); inspect.className = 'hand-inspect';
    const inspectSummary = document.createElement('summary'); inspectSummary.textContent = 'Inspect effect'; inspectSummary.title = definition.effect;
    const inspectContent = document.createElement('div'); inspectContent.className = 'hand-inspect-content';
    for (const [label, value] of [['Effect', definition.effect], ['When', definition.timing], ['Target', definition.target], ['Limits', definition.risk]]) {
      const line = document.createElement('p'); line.textContent = `${label}: ${value}`; inspectContent.append(line);
    }
    inspect.append(inspectSummary, inspectContent); card.append(inspect);
    const reason = mode !== 'solo' ? 'Solo run only.' : run.phase === 'playing' && (engineBusy || !engineReady || pendingPromotion || run.turn !== 'player')
      ? pendingPromotion ? 'Choose a promotion first.' : engineBusy || !engineReady ? 'Wait for the local engine to be ready.' : 'Available on a stable White turn only.'
      : consumableUseReason(run, item);
    const catalogBlocked = item.startsWith('Cards of Chess:') && catalogStatusFor(item).status !== 'eligible';
    const activationBlocked = !!reason || catalogBlocked;
    if (reason) { const note = document.createElement('p'); note.className = 'hand-unavailable'; note.textContent = reason; card.append(note); }
    let target: HTMLSelectElement | null = null;
    if (item === 'Chaturanga: Tempered Training' || item === 'Chaturanga: Laminated Polish' || item === 'Chaturanga: The Princess' || item === 'Chaturanga: Pollution' || item === 'Chaturanga: The Wheat and Chessboard Problem' || item === 'Chaturanga: King Shirham' || item === 'Chaturanga: The Turk' || item === 'Chaturanga: The Gambler' || item === 'Chaturanga: Magnetic' || item === 'Cards of Chess: Deja Vu' || item === 'Cards of Chess: Gold' || item === 'Cards of Chess: Sacrifice!' || item === 'Cards of Chess: Talent' || item === 'Recruitment: Reserve Knight' || item === 'Cards of Chess: Apocalypse') {
      const eligible = Object.values(run.army.pieces).filter((piece) => item === 'Cards of Chess: Apocalypse' ? piece.type !== 'k' && !['destroyed','sold'].includes(piece.status) : item === 'Recruitment: Reserve Knight' ? piece.type === 'n' && piece.status === 'reserve' : item === 'Cards of Chess: Deja Vu' || item === 'Cards of Chess: Gold' || item === 'Cards of Chess: Sacrifice!' || item === 'Cards of Chess: Talent' ? piece.type !== 'k' && !['destroyed','sold'].includes(piece.status) && !piece.headId : piece.type !== 'k' && !['destroyed','sold'].includes(piece.status) && !(item.endsWith('Laminated Polish') ? piece.auraId : piece.editionId || (item === 'Chaturanga: Pollution' || item === 'Chaturanga: The Wheat and Chessboard Problem' || item === 'Chaturanga: King Shirham' || item === 'Chaturanga: The Turk' || item === 'Chaturanga: The Gambler' || item === 'Chaturanga: Magnetic') && piece.modifierIds.includes('tempered'))).sort((a,b)=>a.id.localeCompare(b.id));
      target = document.createElement('select'); target.setAttribute('aria-label', `Target for ${item}`);
      const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = eligible.length ? `Choose target (${eligible.length} eligible)` : 'No eligible target'; target.append(placeholder);
      for (const piece of eligible) { const option = document.createElement('option'); option.value = piece.id; option.textContent = `${piece.type.toUpperCase()} · ${piece.id} · ${piece.status}`; target.append(option); }
      card.append(target);
    }
    let selectedTargets: string[] = [];
    let acknowledge: HTMLInputElement | null = null;
    let button: HTMLButtonElement | null = null;
    let royaltySquares: HTMLSelectElement[] = [];
    let refreshHandButton = () => {};
    if (item === 'Cards of Chess: Sacrifice Pair' || item === 'Cards of Chess: Sacrifice Trio') {
      const required = item.endsWith('Pair') ? 2 : 3;
      const eligible = Object.values(run.army.pieces).filter((piece) => piece.type !== 'k' && piece.status === 'reserve').sort((a,b)=>a.id.localeCompare(b.id));
      const note = document.createElement('p'); note.textContent = `Choose exactly ${required} reserve non-kings. They are permanently destroyed for a provisional $${required === 2 ? 10 : 18}; prep or market only.`; card.append(note);
      const group = document.createElement('div'); group.className = 'sacrifice-targets'; group.setAttribute('role', 'group'); group.setAttribute('aria-label', `${item} targets`);
      const checks: HTMLInputElement[] = [];
      for (const [pieceIndex, piece] of eligible.entries()) { const check = document.createElement('input'); check.type = 'checkbox'; check.id = `hand-sacrifice-${index}-${pieceIndex}`; check.value = piece.id; const label = document.createElement('label'); label.htmlFor = check.id; label.append(check, document.createTextNode(` ${piece.type.toUpperCase()} · ${piece.id}`)); group.append(label); checks.push(check); }
      acknowledge = document.createElement('input'); acknowledge.type = 'checkbox'; acknowledge.setAttribute('aria-label', `Confirm permanent destruction from ${item}`);
      const confirmLabel = document.createElement('label'); confirmLabel.append(acknowledge, document.createTextNode(' I understand this permanently destroys the selected pieces.'));
      card.append(group, confirmLabel);
      refreshHandButton = () => { selectedTargets = checks.filter((check) => check.checked).map((check) => check.value); if (button) button.disabled = activationBlocked || selectedTargets.length !== required || !acknowledge!.checked; };
    }
    if (item === 'Cards of Chess: Greed') {
      const eligibleCount = Object.values(run.army.pieces).filter((piece) => piece.type !== 'k' && piece.status === 'deployed' && Object.values(run.army.lineup).includes(piece.id)).length;
      const note = document.createElement('p'); note.textContent = `Randomly destroys three eligible active non-kings and pays $25 total. ${eligibleCount} eligible piece(s).`; card.append(note);
      refreshHandButton = () => { if (button) button.disabled = activationBlocked || eligibleCount < 3; };
    }
    button = document.createElement('button'); button.type = 'button'; button.className = 'transition-button'; button.textContent = item === 'Cards of Chess: Greed' ? 'Use Greed · destroy 3 · +$25' : item === 'Cards of Chess: Royalty' ? 'Use Royalty · sacrifice · add Queen + Rook' : item === 'Cards of Chess: Double Trouble' ? 'Use Double Trouble · keep one · copy' : 'Use';
    let apocalypseSquares: HTMLSelectElement[] = [];
    if (item === 'Cards of Chess: Apocalypse') {
      for (let n = 0; n < 2; n++) {
        const squarePicker = document.createElement('select'); squarePicker.setAttribute('aria-label', `Apocalypse copy ${n + 1} vacant setup square`);
        const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Choose vacant square'; squarePicker.append(placeholder);
        for (let rank = 1; rank <= 3; rank++) for (let file = 0; file < 8; file++) { const square = `${String.fromCharCode(97 + file)}${rank}` as Square; if (run.army.lineup[square]) continue; const option = document.createElement('option'); option.value = square; option.textContent = square; squarePicker.append(option); }
        squarePicker.addEventListener('change', refreshHandButton);
        apocalypseSquares.push(squarePicker); card.append(squarePicker);
      }
      acknowledge = document.createElement('input'); acknowledge.type = 'checkbox'; acknowledge.setAttribute('aria-label', 'Confirm creation of both Apocalypse copies');
      const confirmLabel = document.createElement('label'); confirmLabel.append(acknowledge, document.createTextNode(' Create both distinct copies at once.')); card.append(confirmLabel);
      acknowledge.addEventListener('change', refreshHandButton);
      refreshHandButton = () => { if (button) button.disabled = activationBlocked || !target?.value || !apocalypseSquares[0].value || !apocalypseSquares[1].value || apocalypseSquares[0].value === apocalypseSquares[1].value || !acknowledge?.checked; };
    }
    if (item === 'Cards of Chess: Royalty') {
      const note = document.createElement('p'); note.textContent = 'Sacrifice one random non-King. Choose a vacant setup square for the new Queen and Rook; confirm to commit all three changes together.'; card.append(note);
      for (const label of ['Queen setup square', 'Rook setup square']) {
        const squarePicker = document.createElement('select'); squarePicker.setAttribute('aria-label', label);
        const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = `Choose ${label.toLowerCase()}`; squarePicker.append(placeholder);
        for (let rank = 1; rank <= 3; rank++) for (let file = 0; file < 8; file++) { const square = `${String.fromCharCode(97 + file)}${rank}` as Square; if (run.army.lineup[square]) continue; const option = document.createElement('option'); option.value = square; option.textContent = square; squarePicker.append(option); }
        squarePicker.addEventListener('change', refreshHandButton); royaltySquares.push(squarePicker); card.append(squarePicker);
      }
      acknowledge = document.createElement('input'); acknowledge.type = 'checkbox'; acknowledge.setAttribute('aria-label', 'Confirm Royalty sacrifice and new pieces');
      const confirmLabel = document.createElement('label'); confirmLabel.append(acknowledge, document.createTextNode(' I understand a random non-King is permanently sacrificed.')); card.append(confirmLabel);
      refreshHandButton = () => { if (button) button.disabled = activationBlocked || !royaltySquares[0]?.value || !royaltySquares[1]?.value || royaltySquares[0]?.value === royaltySquares[1]?.value || !acknowledge?.checked; };
      acknowledge.addEventListener('change', refreshHandButton);
    }
    button.disabled = activationBlocked || !!target;
    if (item.startsWith('Cards of Chess:')) refreshHandButton();
    const heldId = run.heldConsumableIds[index];
    button.addEventListener('click', () => {
      const payload = item === 'Cards of Chess: Apocalypse' ? [target?.value ?? '', ...apocalypseSquares.map((select) => select.value)] : item === 'Cards of Chess: Royalty' ? royaltySquares.map((select) => select.value) : selectedTargets.length ? selectedTargets : target?.value || undefined;
      const priorFen = run.currentBoardFen;
      run = useConsumable(run, index, payload, !!acknowledge?.checked, `consume:${run.encounterIndex}:${heldId}`, heldId);
      if (run.phase !== 'playing' && run.currentBoardFen !== priorFen) { soloGame = createGame(run.currentBoardFen); game = soloGame; selected = null; focusedSquare = null; }
      update();
    });
    if (target) target.addEventListener('change', () => { if (item === 'Cards of Chess: Apocalypse') refreshHandButton(); else button.disabled = activationBlocked || !target!.value; });
    if (item === 'Cards of Chess: Apocalypse') refreshHandButton();
    if (item === 'Cards of Chess: Royalty') refreshHandButton();
    for (const squarePicker of apocalypseSquares) squarePicker.addEventListener('change', refreshHandButton);
    if (acknowledge) {
      for (const check of Array.from(card.querySelectorAll<HTMLInputElement>('.sacrifice-targets input'))) check.addEventListener('change', refreshHandButton);
      acknowledge.addEventListener('change', refreshHandButton);
    }
    card.append(button); host.append(card);
  });
}

type FieldGuideTab = 'checks' | 'blinds' | 'tickets';
const guideTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-guide-tab]'));
function renderFieldGuide(tab: FieldGuideTab = 'checks') {
  const host = document.querySelector<HTMLElement>('#field-guide-entries')!;
  host.replaceChildren();
  for (const button of guideTabs) {
    const active = button.dataset.guideTab === tab;
    button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
  }
  host.setAttribute('aria-labelledby', `guide-tab-${tab}`);
  if (tab === 'checks') {
    const rows = projectCheckGuideRows(run.levels, run.categoryPlayCounts, run.categoryCountsComplete, run.discoveredSecretCheckCategories);
    const table = document.createElement('div'); table.className = 'guide-check-list'; table.setAttribute('role', 'list');
    for (const row of rows) {
      const item = document.createElement('article'); item.className = 'guide-check-row'; item.setAttribute('role', 'listitem');
      const level = document.createElement('span'); level.className = 'guide-level'; level.textContent = `Lv ${row.level}`;
      const name = document.createElement('strong'); name.textContent = row.name;
      const value = document.createElement('span'); value.className = 'guide-score-value'; value.textContent = `${row.chips} chips × ${row.multiplier}`;
      const played = document.createElement('span'); played.className = 'guide-play-count';
      played.textContent = row.previousHistoryUnknown ? `Times played: unknown before this save${row.timesPlayed ? ` · ${row.timesPlayed} since` : ''}` : `Times played: ${row.timesPlayed}`;
      item.append(level, name, value, played); table.append(item);
    }
    const captureBonus = projectCaptureBonus(run.levels['Capture Bonus'] ?? 1);
    const capture = document.createElement('p'); capture.className = 'guide-capture-bonus';
    capture.textContent = `Independent Capture bonus · Level ${captureBonus.level} · +${captureBonus.chips} chips / +${captureBonus.multiplier} multiplier when a legal capture is scored.`;
    host.append(table, capture);
  } else if (tab === 'blinds') {
    const ante = document.createElement('p'); ante.className = 'guide-current-ante'; ante.textContent = `${currentAnteLabel(run.encounterIndex, runEffectiveAnte(run, run.encounterIndex))} · read-only encounter sequence`;
    const blinds = document.createElement('div'); blinds.className = 'guide-blind-list'; blinds.setAttribute('role', 'list');
    for (const row of projectBlindGuideRows(run.encounterIndex, run.goal, run.boss?.id, runEffectiveAnte(run, run.encounterIndex))) {
      const card = document.createElement('article'); card.className = `guide-blind-row ${row.status}`; card.setAttribute('role', 'listitem');
      const status = document.createElement('span'); status.className = 'guide-blind-status'; status.textContent = row.status;
      const name = document.createElement('strong'); name.textContent = row.name;
      const guideBossId = Math.floor(row.index / 3) === Math.floor(run.encounterIndex / 3) && row.index % 3 === 2 ? run.boss?.id : undefined;
      const info = document.createElement('span'); info.textContent = `${row.goal} points${row.savedGoalDiffers ? ' · saved quota' : ''} · $${row.basePayout} provisional clear amount (rule unresolved) · ${opponentSettingLabel(getEncounterEngineConfig(row.index, guideBossId, false, 0, runEffectiveAnte(run, row.index)))}`;
      card.append(status, name, info);
      if (Math.floor(row.index / 3) === Math.floor(run.encounterIndex / 3) && row.index % 3 === 2 && run.boss) {
        const boss = bossById(run.boss.id);
        if (boss?.sourceGrounded || boss?.ownerApproved) { const detail = document.createElement('p'); detail.className = 'guide-current-boss'; detail.textContent = `This ante’s revealed Boss · ${boss.name}: ${boss.description}`; card.append(detail); }
      }
      blinds.append(card);
    }
    host.append(ante, blinds);
  } else {
    const current = document.createElement('p'); current.className = 'guide-current-ante'; current.textContent = `${currentAnteLabel(run.encounterIndex, runEffectiveAnte(run, run.encounterIndex))} · owner-approved alpha Ticket trials`;
    const intro = document.createElement('p'); intro.textContent = 'Tickets cost $10, persist for this run, and are offered one at a time in the protected shop slot before Your Friend. Upgrades can appear only after their base Ticket is owned. The values below are approved reversible alpha trials, not historical source claims.';
    const list = document.createElement('div'); list.className = 'guide-ticket-list'; list.setAttribute('role', 'list');
    for (const ticket of TICKET_DEFINITIONS) {
      const row = document.createElement('article'); row.className = 'guide-voucher-row'; row.setAttribute('role', 'listitem');
      const title = document.createElement('strong'); title.textContent = `${ticket.name} · $10`;
      const detail = document.createElement('span'); detail.textContent = `${ticket.description} ${run.ticketsOwned.includes(ticket.id) ? 'Owned this run.' : ticket.upgradeOf && !run.ticketsOwned.includes(ticket.upgradeOf) ? `Locked until ${TICKET_DEFINITIONS.find((item) => item.id === ticket.upgradeOf)?.name} is purchased.` : 'Eligible for a seeded ante offer.'}`;
      row.append(title, detail); list.append(row);
    }
    const gated = document.createElement('p'); gated.textContent = 'Still gated: Time Machine / Skynet’s Time Displacement Equipment, Move-thusiast / Pawn-thusiast, Disabler / Crippler, Chess Psychic / Check Theorist, Copier / Emulator, Cryogenics / Ice Age. Legacy Savings Mark and Match Purse remain blocked.';
    host.append(current, intro, list, gated);
  }
}
const guideDialog = document.querySelector<HTMLDialogElement>('#field-guide-dialog')!;
function renderOtherGuideEntries() {
  const host = document.querySelector<HTMLElement>('#field-guide-other')!; host.replaceChildren();
  const groups = new Map<string, FieldGuideEntry[]>();
  for (const entry of buildFieldGuideEntries(run.discoveredSecretCheckCategories, run.ticketsOwned).filter((item) => !['Check scoring', 'Vouchers', 'Consumables', 'Tickets'].includes(item.section))) groups.set(entry.section, [...(groups.get(entry.section) ?? []), entry]);
  const heading = document.createElement('h3'); heading.textContent = 'Other reference'; host.append(heading);
  for (const [section, entries] of groups) {
    const group = document.createElement('section'); group.className = 'guide-other-group';
    const groupHeading = document.createElement('h4'); groupHeading.textContent = section; group.append(groupHeading);
    for (const entry of entries) {
      const row = document.createElement('article'); row.className = 'guide-other-row';
      const title = document.createElement('strong'); title.textContent = entry.name;
      const status = document.createElement('span'); status.className = 'guide-status-inline'; status.textContent = entry.status;
      const effect = document.createElement('p'); effect.textContent = entry.effect;
      const detail = document.createElement('p'); detail.textContent = `${entry.timing} · ${entry.target} · ${entry.risk}`;
      row.append(title, status, effect, detail); group.append(row);
    }
    host.append(group);
  }
}
renderOtherGuideEntries(); renderFieldGuide();
for (const button of guideTabs) button.addEventListener('click', () => renderFieldGuide(button.dataset.guideTab as FieldGuideTab));
document.querySelector<HTMLElement>('#field-guide-tabs')!.addEventListener('keydown', (event) => {
  if (!(event instanceof KeyboardEvent) || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const current = Math.max(0, guideTabs.findIndex((button) => button.getAttribute('aria-selected') === 'true'));
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? guideTabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : guideTabs.length - 1)) % guideTabs.length;
  guideTabs[next].focus(); guideTabs[next].click();
});
document.querySelector<HTMLButtonElement>('#field-guide-open')!.addEventListener('click', () => { renderFieldGuide('checks'); guideDialog.showModal(); document.querySelector<HTMLElement>('#field-guide-title')!.focus(); });
document.querySelector<HTMLButtonElement>('#field-guide-close')!.addEventListener('click', () => guideDialog.close());
guideDialog.addEventListener('close', () => document.querySelector<HTMLButtonElement>('#field-guide-open')!.focus());

const roadmapDialog = document.querySelector<HTMLDialogElement>('#roadmap-dialog')!;
function renderRoadmap() {
  const { current, next, entries } = roadmapPosition(run.encounterIndex);
  const position = document.querySelector<HTMLElement>('#roadmap-position')!;
  position.textContent = roadmapPositionText(current?.ante ?? null, run.match, next?.ante ?? null);
  document.querySelector<HTMLElement>('#roadmap-legend')!.textContent = ROADMAP_LEGEND;
  const host = document.querySelector<HTMLElement>('#roadmap-entries')!; host.replaceChildren();
  for (const entry of entries) {
    const article = document.createElement('article'); article.className = `roadmap-entry${entry.ante === current?.ante ? ' current' : ''}`;
    const row = document.createElement('p'); row.textContent = roadmapRowText(entry);
    article.append(row); host.append(article);
  }
}
document.querySelector<HTMLButtonElement>('#roadmap-open')!.addEventListener('click', () => { renderRoadmap(); roadmapDialog.showModal(); document.querySelector<HTMLElement>('#roadmap-title')!.focus(); });
document.querySelector<HTMLButtonElement>('#roadmap-close')!.addEventListener('click', () => roadmapDialog.close());
roadmapDialog.addEventListener('close', () => document.querySelector<HTMLButtonElement>('#roadmap-open')!.focus());

function choose(square: Square) {
  if (mode === 'solo' && (!engineReady || engineBusy || game.turn() !== 'w' || game.outcome() || run.phase !== 'playing' || run.turn !== 'player')) return;
  if (selected) {
    const choices = game.promotionChoices(selected, square);
    if (choices.length && mode !== 'lab') { pendingPromotion = { from: selected, to: square }; showPromotion(); return; }
    if (commitMove(selected, square)) return;
  }
  const piece = game.board().flat().find((p, i) => `${files[i%8]}${8-Math.floor(i/8)}`===square);
  if (piece && piece.color===game.turn() && !(mode === 'lab' && challenge?.state.result)) {
    selected = square;
    const legal = game.legalMoves(square).map(m=>m.to);
    targets = mode === 'lab' && challenge ? legal.filter((destination) => square === challenge!.state.expectedFrom && destination === challenge!.state.expectedTo) : legal;
  } else { selected = null; targets = []; }
  update();
}

function commitMove(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): boolean {
  if (mode === 'solo') {
    if (!engineReady || engineBusy || run.phase !== 'playing' || run.turn !== 'player') return false;
    const acceptedAtMs = Date.now();
    const settled = settleRunClock(run, acceptedAtMs);
    if (settled !== run) { run = settled; if (run.phase !== 'playing') { soloEpoch += 1; void engine?.stop(); } }
    if (run.phase !== 'playing') { update(); return false; }
    const moveId = `player:${soloEpoch}:${run.encounterIndex}:${soloGame.history().length}:${from}${to}${promotion ?? ''}`;
    const committed = commitSoloPlayerMove(run, soloGame, from, to, promotion, moveId, acceptedAtMs);
    if (!committed) return false;
    run = committed.run;
    engineMessage = run.message;
  } else {
    const move = mode === 'lab' ? challenge!.move(from, to) : game.move(from, to, promotion);
    if (!move) return false;
  }
  selected = null; targets = []; update();
  if (mode === 'solo' && run.turn === 'engine' && run.phase === 'playing') void requestEngineMove();
  return true;
}

function showPromotion() {
  const dialog = document.querySelector<HTMLDivElement>('#promotion')!;
  dialog.hidden = false;
  document.querySelector<HTMLElement>('#promotion-options')!.replaceChildren();
  const color = game.turn();
  for (const type of ['q','r','b','n'] as const) {
    const button = document.createElement('button'); button.type='button'; button.className='promotion-choice';
    button.setAttribute('aria-label', `Promote to ${{q:'queen',r:'rook',b:'bishop',n:'knight'}[type]}`);
    button.textContent = pieceGlyph[color+type]; button.addEventListener('click', () => completePromotion(type));
    document.querySelector<HTMLElement>('#promotion-options')!.append(button);
  }
  document.querySelector<HTMLButtonElement>('.promotion-choice')!.focus();
}

function completePromotion(type: 'q'|'r'|'b'|'n') {
  if (!pendingPromotion) return;
  const { from, to } = pendingPromotion;
  pendingPromotion = null; selected = null; targets = [];
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  if (!commitMove(from, to, type)) { update(); return; }
  document.querySelector<HTMLButtonElement>(`[data-square="${focusedSquare}"]`)?.focus();
}

async function requestEngineMove() {
  if (mode !== 'solo' || !engineReady || engineBusy || run.phase !== 'playing' || run.turn !== 'engine' || game.turn() !== 'b' || game.outcome()) return;
  const localEngine = engine;
  if (!localEngine) {
    engineReady = false;
    engineError = 'The local engine worker is unavailable. Retry the local engine.';
    run = setEngineTurnFailed(run);
    engineMessage = engineError;
    update();
    return;
  }
  const token = soloEpoch;
  const beforeFen = soloGame.fen();
  const config = getEncounterEngineConfig(run.encounterIndex, run.match === 'Boss' ? run.boss?.id : undefined, run.bossModifiersSuppressed, run.punisherCyclePosition, runEffectiveAnte(run, run.encounterIndex));
  engineBusy = true;
  engineMessage = `${config.tierName} · ${opponentSettingLabel(config)} · thinking…`;
  update();
  try {
    const uciMove = await localEngine.search(beforeFen, config.moveTimeMs, config);
    if (token !== soloEpoch || mode !== 'solo' || soloGame.fen() !== beforeFen || soloGame.turn() !== 'b') return;
    const responseAtMs = Date.now();
    const settled = settleRunClock(run, responseAtMs);
    if (settled !== run) { run = settled; if (run.phase !== 'playing') { soloEpoch += 1; void localEngine.stop(); return; } }
    if (!uciMove) throw new Error('The engine cancelled or returned no move. Your turn is still pending; use Retry local engine.');
    const move = applyLegalUciMove(soloGame, uciMove);
    const identityRun = applySoloEngineMoveIdentity(run, { ...move, color: 'b' });
    if (!identityRun) { soloGame.undo(); throw new Error('The engine move could not be paired with a tracked piece ID; retry the local engine.'); }
    const eventId = `engine:${token}:${run.encounterIndex}:${soloGame.history().length}:${beforeFen}:${uciMove}`;
    let lossRun = identityRun;
    let capturedWhitePieceId: string | undefined;
    if (move.flags.includes('c') || move.flags.includes('e')) { const capturedSquare = move.flags.includes('e') ? `${move.to[0]}${move.from[1]}` : move.to; const capturedId = run.boardIds[capturedSquare]; if (capturedId && identityRun.army.pieces[capturedId]) { capturedWhitePieceId = capturedId; lossRun = recordWhitePieceLoss(lossRun, capturedId, `${eventId}:capture:${capturedId}`); } }
    const nextRun = recordEngineOutcome(lossRun, soloGame.outcome() === 'checkmate' ? 'checkmate' : soloGame.outcome() ? 'draw' : 'live', eventId, capturedWhitePieceId, soloGame.fen(), responseAtMs);
    if (nextRun === identityRun) { soloGame.undo(); throw new Error('The engine reply was stale or already applied. Retry the local engine.'); }
    run = nextRun;
    engineMessage = `Stockfish replied ${move.san}. ${run.message}`;
  } catch (error) {
    if (token === soloEpoch) {
      engineError = error instanceof Error ? error.message : 'The local engine could not complete its move.';
      engineReady = false;
      run = setEngineTurnFailed(run);
      engineMessage = `${engineError} Use Retry local engine; no extra move or score was recorded.`;
      document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
    }
  } finally {
    engineBusy = false;
    update();
  }
}

function startSoloRun() {
  soloEpoch += 1;
  void engine?.stop();
  run = createAnteRun(crypto.randomUUID(), 'prep');
  saveAllowed = !devFullGameTest;
  saveInvalid = false;
  saveNotice = '';
  soloGame = createGame();
  game = soloGame;
  engineError = engineReady ? null : engineError ?? 'The local engine needs recovery before play can continue.';
  engineMessage = engineReady ? `Ante ${run.ante} is ready. You play White.` : engineError;
  prepView = 'selection'; prepSelectedId = null; prepInspectText = '';
  mode = 'solo'; selected = null; targets = []; pendingPromotion = null;
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  update();
}

async function createLocalEngine() {
  const transport = await IframeUciTransport.create(new URL('engine-host.html', new URL('./', document.baseURI)).href);
  return new UciEngine(transport, {}, { threads: 1 });
}

async function recoverLocalEngine() {
  if (engineBusy) return;
  const token = soloEpoch;
  engineBusy = true;
  engineReady = false;
  engineMessage = 'Restarting the local Fairy-Stockfish worker…';
  update();
  engine?.terminate();
  try {
    if (!await ensureAppIsolation()) return;
    engine = await createLocalEngine();
    await engine.initialize();
    engineReady = true;
    engineError = null;
    document.querySelector<HTMLElement>('#launch-help')!.hidden = true;
    if (token === soloEpoch) {
      engineMessage = 'Local Fairy-Stockfish recovered. The pending board position is unchanged.';
      if (run.turn === 'engine-error') run = resumeFailedEngineTurn(run);
    }
  } catch (error) {
    if (token === soloEpoch) {
      engineError = error instanceof Error ? error.message : 'The local engine could not be restarted.';
      engineMessage = `${engineError} Check that the bundled engine JS/WASM files are present, then retry.`;
      document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
    }
  } finally {
    engineBusy = false;
    update();
    if (token === soloEpoch && engineReady && mode === 'solo' && run.turn === 'engine') void requestEngineMove();
  }
}

function renderModes() {
  const modes = [ ['solo-mode', 'solo'], ['practice-mode', 'practice'], ['lab-mode', 'lab'] ] as const;
  for (const [id, name] of modes) {
    const button = document.querySelector<HTMLButtonElement>(`#${id}`)!;
    button.classList.toggle('active', mode === name);
    button.setAttribute('aria-pressed', String(mode === name));
  }
}

function renderSolo() {
  const panel = document.querySelector<HTMLElement>('#solo-panel')!;
  panel.hidden = mode !== 'solo';
  const play = document.querySelector<HTMLElement>('.play')!;
  const screen = document.querySelector<HTMLElement>('#run-transition-screen')!;
  const masterPanel = document.querySelector<HTMLElement>('#master-card-panel')!;
  const leftRail = document.querySelector<HTMLElement>('#run-left-rail')!;
  const boardTurn = document.querySelector<HTMLElement>('.board-turn-strip')!;
  if (mode !== 'solo') { play.classList.remove('transition-open', 'solo-live-layout'); screen.hidden = true; leftRail.hidden = true; masterPanel.hidden = true; boardTurn.hidden = false; return; }
  const transitionVisible = run.phase === 'prep' || run.phase === 'cashout' || run.phase === 'shop' || run.phase === 'pack' || run.phase === 'won';
  play.classList.toggle('transition-open', transitionVisible);
  play.classList.toggle('solo-live-layout', !transitionVisible);
  screen.hidden = !transitionVisible;
  masterPanel.hidden = transitionVisible;
  leftRail.hidden = false;
  boardTurn.hidden = transitionVisible;
  const config = getEncounterEngineConfig(run.encounterIndex, run.match === 'Boss' ? run.boss?.id : undefined, run.bossModifiersSuppressed, run.punisherCyclePosition, runEffectiveAnte(run, run.encounterIndex));
  const hud = document.querySelector<HTMLElement>('#run-hud')!;
  hud.hidden = false;
  document.querySelector<HTMLElement>('#engine-station-heading')!.textContent = config.tierName;
  document.querySelector<HTMLElement>('#engine-strength')!.textContent = opponentSettingLabel(config);
  document.querySelector<HTMLElement>('#engine-message')!.textContent = engineMessage;
  const previewNote = document.querySelector<HTMLElement>('#dev-preview-note')!;
  previewNote.hidden = !devPromotionPreview;
  previewNote.textContent = devPromotionPreview ? 'Development promotion fixture: capture-promote the b7 pawn to a rook to verify the solo move transaction.' : '';
  document.querySelector<HTMLButtonElement>('#recover-engine')!.hidden = !engineError || engineBusy;
  document.querySelector<HTMLElement>('#ante-footer-stage')!.textContent = run.match;
  document.querySelector<HTMLElement>('#ante-footer')!.querySelector('strong')!.textContent = `ANTE ${run.ante}`;
  document.querySelector<HTMLElement>('#run-hud')!.querySelector('.eyebrow')!.textContent = `ANTE ${runEffectiveAnte(run, run.encounterIndex)}${runEffectiveAnte(run, run.encounterIndex) !== run.ante ? ` · PHYSICAL SET ${run.ante}` : ''} · ENCOUNTER ${run.encounterIndex + 1} / ${MAX_PHYSICAL_ENCOUNTER_COUNT}`;
  document.querySelector<HTMLElement>('#run-hud-heading')!.textContent = `${run.match} · Blind quota`;
  document.querySelector<HTMLElement>('#run-progress-text')!.textContent = `Score: ${run.score} of ${run.goal} points`;
  const meter = document.querySelector<HTMLProgressElement>('#run-progress-meter')!;
  meter.max = run.goal;
  meter.value = Math.min(run.score, run.goal);
  document.querySelector<HTMLElement>('#run-check-text')!.textContent = `Checks remaining: ${run.checksLeft} of ${runCheckAllowance(run)}`;
  document.querySelector<HTMLElement>('#run-move-text')!.textContent = `White moves remaining: ${run.movesLeft} of ${run.moveAllowance}`;
  const clockText = document.querySelector<HTMLElement>('#run-clock-text')!;
  clockText.hidden = !run.clock;
  if (run.clock) clockText.textContent = `The Clock · White ${formatClock(run.clock.whiteMsRemaining)} · Black ${formatClock(run.clock.blackMsRemaining)} · ${run.clock.activeSide === 'white' ? 'White running' : run.clock.activeSide === 'black' ? 'Black running' : 'stopped'}`;
  document.querySelector<HTMLElement>('#run-cash-text')!.textContent = `Cash: $${run.cash}${run.checkTaxEarned ? ` · Check Tax earned: $${run.checkTaxEarned}` : ''}${run.phase === 'cashout' && run.cashOutBreakdown ? ` · +$${run.cashOutBreakdown.total} pending` : ''}`;
  const liveStatus = document.querySelector<HTMLElement>('#run-live-status')!;
  const phaseMessage = run.phase === 'lost' ? 'Run lost. Restart is available.'
    : run.phase === 'playing' && run.score >= run.goal ? `Quota reached (${run.score} of ${run.goal} points); waiting for Stockfish’s reply.`
    : run.message;
  const boss = run.phase === 'playing' ? activeBossForMatch(run.match, run.boss?.id, run.encounterIndex) : null;
  liveStatus.textContent = boss ? run.bossModifiersSuppressed ? `${phaseMessage} ${boss.name} remains the revealed Boss; Magnus Carlsen suppresses its special modifiers for this committed encounter.` : boss.sourceGrounded || boss.ownerApproved ? `${phaseMessage} ${boss.name}: ${boss.description}` : `${phaseMessage} Legacy saved Boss identity · ${boss.name}; its prototype effect is unresolved and not applied.` : phaseMessage;
  document.querySelector<HTMLElement>('#run-breakdown')!.textContent = run.lastScore
    ? `${run.lastScore.primaryCategory} · tags ${run.lastScore.tags.join(', ')} · ${run.lastScore.chips} chips × ${run.lastScore.multiplier} multiplier = ${run.lastScore.points} points. ${run.lastScore.operations.map((op) => `${op.sequence}. ${op.sourceLabel}${op.targetId ? ` [${op.targetId}]` : ''}: ${op.note}`).join(' · ')}`
    : 'Make a legal checking move to score. Checkmate clears the match immediately.';
  document.querySelector<HTMLElement>('#run-breakdown')!.hidden = run.phase === 'lost';
  document.querySelector<HTMLButtonElement>('#restart-run')!.textContent = run.phase === 'lost' ? 'Play again' : 'Restart run';
  if (transitionVisible) { renderRunTransition(screen); return; }
  renderMasterCards();
}

function renderMasterCards() {
  const list = document.querySelector<HTMLElement>('#master-card-list')!;
  document.querySelector<HTMLElement>('#master-cards-heading')!.textContent = `Master Cards · ${run.masterCards.length}/${masterCardCapacity(run)}`;
  const cards = run.masterCards.map((owned, triggerIndex) => ({ owned, triggerIndex, name: MASTER_CARD_DEFINITIONS[owned.cardId].name, effect: MASTER_CARD_DEFINITIONS[owned.cardId].description }));
  list.replaceChildren();
  if (!cards.length) { const empty = document.createElement('p'); empty.className = 'master-card-empty'; empty.textContent = 'No Master Cards yet · find them in the market.'; list.append(empty); return; }
  for (const item of cards) {
    const card = document.createElement('article'); card.className = 'owned-master-card';
    const disabledForBoss = !run.bossModifiersSuppressed && run.boss?.id === 'the-cheater' && run.boss.disabledMasterCardId === item.owned.id;
    const title = document.createElement('h3'); title.textContent = `${item.name} · trigger ${item.triggerIndex + 1}${disabledForBoss ? ' · disabled until next check' : ''}`;
    const progress = item.owned.progress;
    const growth = progress?.kind === 'evolutionary-scholar' ? ` Current factor: ×${(1 + progress.chessvolutionUses * 0.12).toFixed(2)} (${progress.chessvolutionUses} Chessvolution uses).` : progress?.kind === 'checkmate-collector' ? ` Current factor: ×${(1 + progress.winningMates * 0.25).toFixed(2)} (${progress.winningMates} quota-clearing mates).` : progress?.kind === 'opening-book' ? ` Earned +${progress.growth} multiplier; last grew in encounter ${progress.lastEncounterIndex === null ? 'none' : progress.lastEncounterIndex + 1}.` : progress?.kind === 'shopkeepers-favor' ? ` Paid rerolls: $${progress.rerollCashSpent}; earned +${Math.min(20, Math.floor(progress.rerollCashSpent / 5))} multiplier.` : progress?.kind === 'shattered-crown' ? ` Permanent White destructions: ${progress.destroyedWhitePieceIds.length}; current factor ×${Math.min(2.8, 1 + progress.destroyedWhitePieceIds.length * 0.15).toFixed(2)}.` : progress?.kind === 'bounty-hunter-tally' ? ` Distinct Black non-Pawn captures: ${progress.capturedBlackPieceIds.length}; earned +${Math.min(125, progress.capturedBlackPieceIds.length * 5)} chips.` : progress?.kind === 'dagger-of-greater-good' ? ` Sacrificed ${progress.sacrificedCardIds.length} right-neighbor card(s), total sell value $${progress.sacrificedSellValue}; +${progress.sacrificedSellValue / 2} multiplier per participating checker.` : item.owned.cardId === 'castle-keep' ? run.castledThisEncounter === null ? ' Castle history unavailable for this saved encounter.' : run.castledThisEncounter ? ' A legal White castle has occurred this encounter.' : ' No legal White castle has occurred yet this encounter.' : item.owned.cardId === 'promotion-march' ? run.promotedWhitePieceIds === null ? ' Promotion history unavailable for this legacy save.' : ` ${run.promotedWhitePieceIds.length} promoted White piece identity/identities tracked this run.` : item.owned.cardId === 'shatter-insurance' && run.shatterInsurancePaidEncounterIndex === run.encounterIndex ? ' Insurance paid for this encounter.' : '';
    const auraText = (() => {
      if (!item.owned.auraId) return '';
      const aura = PIECE_AURAS[item.owned.auraId];
      const value = 'chips' in aura ? `+${aura.chips} chips once per scored check` : 'multiplierBonus' in aura ? `+${aura.multiplierBonus} additive multiplier once per scored check` : `×${aura.multiplier} once per scored check`;
      return ` Aura: ${aura.label} (${value}).`;
    })();
    const effect = document.createElement('p'); effect.textContent = `${item.effect}${auraText}${growth}${disabledForBoss ? ' The Cheater has disabled this card until the next check.' : ''}`;
    const controls = document.createElement('div'); controls.className = 'master-card-order';
    for (const [direction, label] of [[-1, 'Move earlier in trigger order'], [1, 'Move later in trigger order']] as const) {
      const button = document.createElement('button'); button.type = 'button'; button.textContent = direction < 0 ? 'Earlier' : 'Later'; button.setAttribute('aria-label', `${label}: ${item.name}`); button.disabled = item.triggerIndex + direction < 0 || item.triggerIndex + direction >= run.masterCards.length;
      button.addEventListener('click', () => { run = reorderMasterCard(run, item.owned.id, direction); update(); document.querySelector<HTMLButtonElement>(`[aria-label="${label}: ${item.name}"]`)?.focus(); }); controls.append(button);
    }
    card.append(title, effect, controls); list.append(card);
  }
}

function transitionHeading(screen: HTMLElement, eyebrow: string, title: string): HTMLElement {
  const label = document.createElement('p'); label.className = 'transition-eyebrow'; label.textContent = eyebrow;
  const heading = document.createElement('h2'); heading.tabIndex = -1; heading.id = 'transition-title'; heading.textContent = title;
  screen.append(label, heading); return heading;
}
function transitionButton(text: string, id: string, action: () => void, disabled = false): HTMLButtonElement {
  const button = document.createElement('button'); button.type = 'button'; button.id = id; button.className = 'transition-button'; button.textContent = text; button.disabled = disabled;
  button.addEventListener('click', action); return button;
}
function focusTransition(title = '#transition-title') { document.querySelector<HTMLElement>(title)?.focus(); }
function prepPieceDetails(id: string): string {
  const piece = run.army.pieces[id];
  if (!piece) return 'Piece no longer exists in this saved roster.';
  const modifiers = [
    ...piece.modifierIds.map((modifier) => modifier === 'tempered' ? `${PIECE_EDITIONS.tempered.label}: +${PIECE_EDITIONS.tempered.chips} checker chips` : modifier),
    ...(piece.editionId ? [(() => { const edition = PIECE_EDITIONS[piece.editionId!]; return `${edition.label}: ${piece.editionId === 'glitched' ? 'independent 1-in-25 rolls for +$15 and +30 multiplier on each scored activation' : 'chips' in edition ? `+${edition.chips} checker chips` : 'chipsMultiplier' in edition ? `×${edition.chipsMultiplier} piece chips` : 'multiplierBonus' in edition ? `+${edition.multiplierBonus} multiplier` : 'winCashBonus' in edition ? `+$${edition.winCashBonus} at genuine encounter win if live` : `×${edition.multiplier} multiplier`}`; })()] : []),
    ...(piece.auraId ? [(() => { const aura = PIECE_AURAS[piece.auraId!]; return `${aura.label}: ${'chips' in aura ? `+${aura.chips} checker chips` : 'multiplierBonus' in aura ? `+${aura.multiplierBonus} multiplier` : `×${aura.multiplier} multiplier`}`; })()] : []),
    ...(piece.headId ? [piece.headId === 'gold' ? 'Gold Head: +$3 at genuine encounter win if live' : piece.headId === 'purple' ? 'Purple Head: one random Chaturanga card on actual Black capture' : piece.headId === 'blue' ? 'Blue Head: one random visible Chessvolution card at genuine win if live' : 'Red Head: repeats a qualifying score effect'] : []),
  ];
  return `${id} · ${piece.type.toUpperCase()} · ${piece.baseChips} base chips · ${modifiers.length ? modifiers.join(' · ') : 'no modifiers'} · ${piece.status}`;
}
function renderPrepBoard(host: HTMLElement) {
  const section = document.createElement('section'); section.className = 'prep-board-panel'; section.setAttribute('aria-label', 'Encounter setup chess board');
  const title = document.createElement('h3'); title.textContent = 'Encounter setup · White deployment';
  const help = document.createElement('p'); help.textContent = 'Select an owned piece, then an empty legal setup square to move it, or another White piece to swap. All owned pieces stay on the board; a single click only selects or inspects.';
  const layout = document.createElement('div'); layout.className = 'prep-board-layout';
  const board = document.createElement('div'); board.className = 'prep-board'; board.setAttribute('role', 'grid'); board.setAttribute('aria-label', '64-square encounter setup board');
  const current = createGame(run.encounterStartFen);
  current.board().forEach((row, r) => row.forEach((piece, c) => {
    const square = `${files[c]}${8-r}` as Square;
    const button = document.createElement('button'); button.type = 'button'; button.dataset.prepSquare = square;
    const selectedHere = !!prepSelectedId && run.army.lineup[square] === prepSelectedId;
    button.className = `prep-square ${(r+c)%2 ? 'dark' : 'light'}${selectedHere ? ' selected' : ''}`;
    const id = run.boardIds[square];
    if (piece) appendPieceVisual(button, pieceGlyph[piece.color + piece.type], id && run.army.pieces[id] ? id : undefined);
    const pieceDetails = id && run.army.pieces[id] ? prepPieceDetails(id) : '';
    button.setAttribute('role', 'gridcell'); button.setAttribute('aria-pressed', String(selectedHere)); button.setAttribute('aria-label', `${square}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}${id ? `, ${id}` : ''}` : ' empty'}${pieceDetails ? `. ${pieceDetails}` : ''}`);
    if (pieceDetails) button.title = pieceDetails;
    button.addEventListener('focus', () => { if (id) prepInspectText = prepPieceDetails(id); renderPrepInspector(); });
    button.addEventListener('pointerenter', () => { if (!id) return; if (prepHoverTimer) clearTimeout(prepHoverTimer); prepHoverTimer = setTimeout(() => { prepInspectText = prepPieceDetails(id); renderPrepInspector(); }, 1000); });
    button.addEventListener('pointerleave', () => { if (prepHoverTimer) clearTimeout(prepHoverTimer); });
    button.addEventListener('click', () => {
      let didMove = false;
      if (!id) {
        if (prepSelectedId) {
          const previousArmy = run.army;
          run = repositionRunPiece(run, prepSelectedId, square);
          didMove = run.army !== previousArmy;
          prepInspectText = run.message;
        } else {
          prepInspectText = `${square} · empty setup square`;
        }
      } else if (!run.army.pieces[id]) {
        prepInspectText = `${square} · opponent ${piece?.type.toUpperCase() ?? 'piece'} · not part of your White setup`;
      } else if (!prepSelectedId) {
        prepSelectedId = id; prepInspectText = prepPieceDetails(id);
      } else if (id === prepSelectedId) {
        prepInspectText = prepPieceDetails(id);
      } else if (run.army.pieces[id]?.status === 'deployed' && run.army.pieces[prepSelectedId]?.status === 'deployed') {
        const previousArmy = run.army;
        run = repositionRunPiece(run, prepSelectedId, square); didMove = run.army !== previousArmy; prepInspectText = run.message;
      } else {
        prepSelectedId = id; prepInspectText = prepPieceDetails(id);
      }
      if (didMove) prepSelectedId = null;
      update();
      document.querySelector<HTMLButtonElement>(`[data-prep-square="${square}"]`)?.focus();
    });
    board.append(button);
  }));
  const sidebar = document.createElement('div'); sidebar.className = 'prep-board-inspector';
  const inspectTitle = document.createElement('h4'); inspectTitle.textContent = 'Piece inspection';
  const inspect = document.createElement('p'); inspect.id = 'prep-piece-inspector'; inspect.setAttribute('role', 'status'); inspect.setAttribute('aria-live', 'polite'); inspect.textContent = prepInspectText || 'Focus, tap, or select a piece to inspect its ID, chips and modifiers.';
  const cancel = transitionButton('Cancel selection', 'prep-cancel-selection', () => { prepSelectedId = null; prepInspectText = 'Selection cleared.'; update(); document.querySelector<HTMLButtonElement>('#prep-cancel-selection')?.focus(); });
  sidebar.append(inspectTitle, inspect, cancel);
  layout.append(board, sidebar); section.append(title, help, layout); host.append(section);
}
function renderPrepInspector() { const inspector = document.querySelector<HTMLElement>('#prep-piece-inspector'); if (inspector) inspector.textContent = prepInspectText; }
function renderEncounterSelection(screen: HTMLElement) {
  const next = runEncounterAt(run, run.encounterIndex);
  transitionHeading(screen, `ANTE ${next.ante}${next.ante !== run.ante ? ` · PHYSICAL SET ${run.ante}` : ''} · SELECT A BLIND`, 'Choose your next encounter');
  const intro = document.createElement('p'); intro.className = 'transition-lead';
  intro.textContent = 'Only the current encounter is available. Clear it to advance; then set up your pieces before starting the game.';
  screen.append(intro);
  if (run.pendingRoyalFavorOfferIds.length || run.pendingFreshMarketOfferIds.length || run.pendingSkipMasterCardOfferIds.length || run.pendingEnchantedMasterOfferIds.length) {
    const pending = document.createElement('p'); pending.className = 'skip-tag-pending-status';
    pending.textContent = `Pending next-shop Skip Tag receipts · Royal Favor ${run.pendingRoyalFavorOfferIds.length} · Fresh Market ${run.pendingFreshMarketOfferIds.length} · free Master Cards ${run.pendingSkipMasterCardOfferIds.length} · Enchanted Master Aura ${run.pendingEnchantedMasterOfferIds.length}. Enchanted Master binds the oldest Aura receipt to one eligible ordinary Master Card offer per generated shop; later receipts wait for a later shop after the oldest is claimed.`;
    screen.append(pending);
  }
  if (import.meta.env.DEV && devSkipTagPreview) { const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = 'Development-only Skip Tag fixture. The same preview and confirm reducer run here; no normal player save is read or written.'; screen.append(fixture); }
  if (run.message.startsWith('Skipped ')) { const result = document.createElement('p'); result.className = 'skip-tag-result'; result.setAttribute('role', 'status'); result.textContent = run.message; screen.append(result); }
  const grid = document.createElement('div'); grid.className = 'encounter-select-grid'; grid.setAttribute('aria-label', `Ante ${next.ante} encounters`);
  for (const cardInfo of encounterSelectionCards(run.encounterIndex, run.goal, run.boss?.id, runEffectiveAnte(run, run.encounterIndex))) {
    const { encounter, status, savedGoalDiffers } = cardInfo;
    const card = document.createElement('article'); card.className = `encounter-select-card ${status}`;
    const statusText = document.createElement('p'); statusText.className = 'encounter-card-status'; statusText.textContent = status === 'current' ? 'Current encounter' : status === 'completed' ? 'Completed' : 'Locked';
    const title = document.createElement('h3'); title.textContent = encounter.name;
    const isCurrentBoss = Math.floor(encounter.index / 3) === Math.floor(run.encounterIndex / 3) && encounter.slot === 2;
    const config = getEncounterEngineConfig(encounter.index, isCurrentBoss ? run.boss?.id : undefined, isCurrentBoss && run.bossModifiersSuppressed, isCurrentBoss ? run.punisherCyclePosition : 0, runEffectiveAnte(run, encounter.index));
    const quota = document.createElement('p'); quota.className = 'encounter-card-quota'; quota.textContent = `${encounter.goal} point quota${savedGoalDiffers ? ' · saved quota' : ''}`;
    const reward = document.createElement('p'); reward.className = 'encounter-card-reward'; reward.textContent = `$${BASE_PAYOUTS[encounter.slot]} current provisional clear amount · rule unresolved`;
    const targetLabel = config.mode === 'full-strength' ? 'Fairy-Stockfish full strength · no Elo target'
      : config.mode === 'engine-ceiling' ? `Requested target ${config.requestedTargetElo} · above engine ceiling ${config.ceilingElo}, unrestricted Skill Level ${config.skillLevel}`
        : `Approx. target ${config.approximateTargetElo} · UCI_Elo ${config.targetElo}`;
    const target = document.createElement('p'); target.className = 'encounter-card-target'; target.textContent = `${targetLabel}${config.status === 'configured' ? '' : ' · engine strength provisional'}`;
    card.append(statusText, title, quota, reward, target);
    if (encounter.slot === 2 && run.boss) {
      const definition = bossById(run.boss.id);
      if (definition?.sourceGrounded || definition?.ownerApproved) { const boss = document.createElement('p'); boss.className = 'encounter-card-boss'; boss.textContent = `This ante's revealed Boss · ${definition.name}: ${definition.description}`; card.append(boss); }
    }
    if (status === 'current') {
      const select = transitionButton('Select · set up pieces', 'select-encounter', () => { prepView = 'setup'; prepSelectedId = null; prepInspectText = ''; update(); focusTransition('#transition-title'); });
      card.append(select);
      if (encounter.slot === 2) {
        const skipNote = document.createElement('p'); skipNote.className = 'encounter-card-lock'; skipNote.textContent = 'Boss encounters cannot be skipped.'; card.append(skipNote);
      } else {
        const offer = skipTagOfferFor(run, encounter.index);
        if (offer) {
          const tag = document.createElement('section'); tag.className = 'skip-tag-preview'; tag.setAttribute('aria-label', 'Skip Tag offer');
          const name = document.createElement('h4'); name.textContent = `Skip Tag · ${SKIP_TAG_DEFINITIONS[offer.tagId].name}`;
          const effect = document.createElement('p'); effect.textContent = SKIP_TAG_DEFINITIONS[offer.tagId].effect;
          const reward = document.createElement('p'); reward.className = 'skip-tag-reward'; reward.textContent = skipTagRewardPreview(run, offer);
          tag.append(name, effect, reward);
          if (status === 'current') {
            const confirm = transitionButton(`Confirm skip · ${SKIP_TAG_DEFINITIONS[offer.tagId].name}`, `confirm-skip-${encounter.index}`, () => {
              const previousIndex = run.encounterIndex;
              run = skipBlind(run, `skip:${offer.id}`);
              if (run.encounterIndex !== previousIndex) { soloGame = createGame(run.encounterStartFen); game = soloGame; prepView = 'selection'; prepSelectedId = null; prepInspectText = ''; }
              update(); focusTransition('#transition-title');
            });
            tag.append(confirm);
          } else {
            const locked = document.createElement('p'); locked.className = 'encounter-card-lock'; locked.textContent = 'This tag is fixed for that ordinary encounter and appears when it becomes current.'; tag.append(locked);
          }
          card.append(tag);
        }
      }
    } else if (status === 'upcoming') {
      const locked = document.createElement('p'); locked.className = 'encounter-card-lock'; locked.textContent = 'Available after the current encounter.'; card.append(locked);
    }
    grid.append(card);
  }
  screen.append(grid);
  if (saveNotice) { const notice = document.createElement('p'); notice.className = 'save-notice'; notice.textContent = saveNotice; screen.append(notice); }
  screen.append(transitionButton('Restart run', 'prep-restart', () => { startSoloRun(); focusTransition('#transition-title'); }));
}
function renderRunTransition(screen: HTMLElement) {
  screen.replaceChildren();
  if (run.phase === 'prep') {
    if (prepView === 'selection') { renderEncounterSelection(screen); return; }
    const next = runEncounterAt(run, run.encounterIndex);
    const currentGoal = run.goal;
    const cfg = getEncounterEngineConfig(next.index, next.slot === 2 ? run.boss?.id : undefined, run.bossModifiersSuppressed, next.index === run.encounterIndex ? run.punisherCyclePosition : 0, next.ante);
    transitionHeading(screen, `ANTE ${next.ante} · ENCOUNTER ${next.index + 1} OF ${MAX_PHYSICAL_ENCOUNTER_COUNT}`, 'Set up your pieces');
    const quotaNote = currentGoal !== next.goal ? 'This in-progress save keeps its previous score quota.' : 'This encounter uses the owner-approved historical point quota.';
    const engineNote = cfg.status === 'configured' ? '' : ' Engine strength remains provisional.';
    const detail = document.createElement('p'); detail.className = 'transition-lead'; detail.textContent = `${next.name} · quota ${currentGoal}${currentGoal !== next.goal ? ' (saved quota)' : ''} · ${cfg.tierName} · ${opponentSettingLabel(cfg)}. ${quotaNote}${engineNote}`; screen.append(detail);
    const readiness = document.createElement('p'); readiness.className = 'transition-note'; readiness.setAttribute('role', 'status');
    readiness.textContent = engineReady ? 'Local Fairy-Stockfish is ready.' : `${engineError ?? 'Local Fairy-Stockfish is still starting.'} The encounter cannot begin until the local engine is ready.`;
    screen.append(readiness);
    if (!engineReady && !engineBusy) screen.append(transitionButton('Retry local engine', 'prep-recover-engine', () => { void recoverLocalEngine(); }, saveInvalid));
    if (run.boss) { const def = bossById(run.boss.id)!; const boss = document.createElement('p'); boss.className = 'boss-preview'; boss.textContent = def.sourceGrounded || def.ownerApproved ? `This ante’s revealed Boss · ${def.name}: ${def.description}` : `Legacy saved Boss identity · ${def.name}. Its prototype effect is unresolved and not applied.`; screen.append(boss); }
    if (next.slot === 2 && run.ticketsOwned.includes('disabler')) {
      const ticketRerolls = document.createElement('section'); ticketRerolls.className = 'ticket-boss-reroll'; ticketRerolls.setAttribute('aria-label', 'Boss Ticket reroll');
      const note = document.createElement('p'); note.textContent = run.ticketsOwned.includes('crippler')
        ? 'The Crippler: pay $10 to reroll this Boss within its current tier. Repeat until that tier has no eligible Boss left.'
        : `The Disabler: one $10 Boss reroll this ante · used ${run.bossRerollsUsedThisAnte}/1.`;
      ticketRerolls.append(note);
      const reroll = transitionButton('Reroll Boss · $10', 'reroll-boss-ticket', () => {
        const previous = run; const changed = rerollBossWithTicket(run);
        run = changed === previous ? { ...run, message: 'No eligible within-tier Boss reroll is available; no cash or Ticket use was committed.' } : changed;
        update();
      }, run.cash < 10 || (!run.ticketsOwned.includes('crippler') && run.bossRerollsUsedThisAnte >= 1));
      ticketRerolls.append(reroll); screen.append(ticketRerolls);
    }
    if (import.meta.env.DEV && devBossFixture) { const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = 'Development boss fixture: no match was played to reach this preview.'; screen.append(fixture); }
    renderPrepBoard(screen);
    if (devIdentityPreview) { const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = 'Development persistence fixture: the h1 rook starts on the setup board. Owned-piece movement preserves its stable identity.'; screen.append(fixture); }
    if (devInquisitionTerminalFixture) { const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = 'Development-only Inquisition terminal fixture: ordinary roster and held source cards; no score, history, cash-out or outcome is preloaded. Apply the cards and earn every score and engine response in this UI.'; screen.append(fixture); }
    if (import.meta.env.DEV && devRecruitFixture) { const recruit = run.army.pieces['piece:17']; const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = `Development recruit QA record · phase ${run.phase} · encounter ${run.encounterIndex} · cash $${run.cash} · piece:17 ${recruit?.status ?? 'missing'} · square ${Object.entries(run.army.lineup).find(([, id]) => id === 'piece:17')?.[0] ?? 'none'} · FEN ${run.encounterStartFen}`; screen.append(fixture); }
    else if (devLivePlayFixture) { const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = 'Development live-play fixture: seeded prep inventory and Glass outcome seed only. All moves, scores, engine replies, purchases and outcomes must be earned through the visible game.'; screen.append(fixture); }
    if (saveNotice) { const notice = document.createElement('p'); notice.className='save-notice'; notice.textContent=saveNotice; screen.append(notice); }
    screen.append(transitionButton('Back to encounter selection', 'back-to-encounters', () => { prepView = 'selection'; prepSelectedId = null; prepInspectText = ''; update(); focusTransition('#transition-title'); }));
    screen.append(transitionButton('Start match', 'begin-encounter', () => { if (!canBeginEncounter(engineReady, saveInvalid)) { update(); focusTransition('#transition-title'); return; } run=beginEncounter(run); if (run.phase !== 'playing') { update(); return; } soloEpoch += 1; soloGame=createGame(run.encounterStartFen); game=soloGame; engineError=null; engineMessage=run.message; update(); focusTransition('#run-hud-heading'); }, !canBeginEncounter(engineReady, saveInvalid)));
    screen.append(transitionButton('Restart run', 'prep-restart', () => { startSoloRun(); focusTransition('#transition-title'); }));
    return;
  }
  if (run.phase === 'cashout' && run.cashOutBreakdown) {
    const total = run.cashOutBreakdown;
    if (import.meta.env.DEV && devInquisitionTerminalFixture) {
      const qa = document.createElement('p'); qa.className = 'dev-preview-label';
      qa.textContent = `Development QA record · score ${run.score} · state ${run.phase}/${run.turn} · SAN ${soloGame.history().join(' ')}`;
      screen.append(qa);
    }
    if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: this cash-out was seeded for UI testing; it is not a played match.'; screen.append(preview); }
    if (import.meta.env.DEV && devBossCashoutFixture) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development Boss cash-out fixture: Capture Contract qualified; no match was played.'; screen.append(preview); }
    transitionHeading(screen, `ANTE ${run.ante} · ${run.match.toUpperCase()} CLEARED`, 'Cash-out');
    const intro = document.createElement('p'); intro.className = 'transition-lead'; intro.textContent = 'Match result confirmed. Cash is awarded when you continue to the shop.';
    const receipt = document.createElement('section'); receipt.className = 'cashout-receipt'; receipt.setAttribute('aria-label', 'Match cash-out receipt');
    const receiptHead = document.createElement('div'); receiptHead.className = 'cashout-receipt-head';
    const requirement = document.createElement('span'); requirement.textContent = `${run.score} / ${run.goal} points · ${run.match}`;
    const baseReward = document.createElement('strong'); baseReward.textContent = `Provisional base +$${total.base}`;
    receiptHead.append(requirement, baseReward);
    const cashoutTotal = document.createElement('div'); cashoutTotal.className = 'cashout-total';
    const totalLabel = document.createElement('span'); totalLabel.textContent = 'Current total · base and unused-move rules unresolved';
    const totalValue = document.createElement('strong'); totalValue.textContent = `+$${total.total}`;
    cashoutTotal.append(totalLabel, totalValue);
    const breakdown = document.createElement('dl'); breakdown.className = 'cashout-breakdown';
    const rows: Array<[string, string]> = [
      ['Provisional base payout (amount unresolved)', `$${total.base}`],
      [`Provisional unused-move payout (rule unresolved; ${run.movesLeft} moves left)`, `+$${total.unusedMoves}`],
      [`Capture income already earned (included in held cash; ${total.captureCashEarned === null ? 'legacy amount untracked' : `$${total.captureCashEarned}`})`, 'already held'],
      ...(total.glitchedEditionCashEarned ? [['Glitched Edition · earned on scored checks (included in held cash)' as string, `+$${total.glitchedEditionCashEarned} already held`] as [string, string]] : []),
      [`Interest on pre-payout held cash ($${total.prePayoutBankroll}; $1 per full $${INTEREST_CASH_STEP}, capped at $${interestCapFor(run.ticketsOwned)})`, `+$${total.interest}`],
      ...(total.cashoutVoucherBonus ? [['Match Purse · one-use voucher' as string, `+$${total.cashoutVoucherBonus}`] as [string, string]] : []),
      ...(total.pawnBrokerBonus ? [['Purse · encounter win' as string, `+$${total.pawnBrokerBonus}`] as [string, string]] : []),
      ...(total.dividendBonus ? [['Dividend · qualifying match win' as string, `+$${total.dividendBonus}`] as [string, string]] : []),
      ...(total.goldEditionBonus ? [['Gold Edition · live White pieces' as string, `+$${total.goldEditionBonus}`] as [string, string]] : []),
      ...(total.goldHeadBonus ? [['Gold Head · live White pieces' as string, `+$${total.goldHeadBonus}`] as [string, string]] : []),
      ...(total.skipTagBountyBonus ? [['Bounty Skip Tag · Boss genuinely cleared' as string, `+$${total.skipTagBountyBonus}`] as [string, string]] : []),
      ...(run.boss && !bossById(run.boss.id)?.sourceGrounded && !bossById(run.boss.id)?.ownerApproved ? [[`Boss reward · ${bossById(run.boss.id)?.name ?? 'Boss'}`, total.bossBonus ? `+$${total.bossBonus}` : '+$0 · target not met'] as [string, string]] : []),
      ['Total to collect', `$${total.total}`],
    ];
    for (const [term, value] of rows) { const dt = document.createElement('dt'); dt.textContent = term; const dd = document.createElement('dd'); dd.textContent = value; breakdown.append(dt, dd); }
    receipt.append(receiptHead, cashoutTotal, breakdown);
    screen.append(intro, receipt);
    screen.append(transitionButton(`Continue to Chess Market · collect $${run.cashOutCollected ? 0 : total.total}`, 'cashout-continue', () => { run = continueCashOut(run); update(); focusTransition('#shop-heading'); }));
    return;
  }
  if (run.phase === 'pack') {
    if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: seeded integration-test state.'; screen.append(preview); }
    const activePack = run.packSlots.find((slot) => slot.id === run.activePackId);
    const skipPackReward = run.packReturnPhase === 'prep';
    const familyName = activePack ? PACK_FAMILY_DEFINITIONS[activePack.family].name : 'Sealed pack';
    const heading = transitionHeading(screen, `${familyName.toUpperCase()}${skipPackReward ? ' · SKIP TAG REWARD' : ''}`, 'Choose an item');
    heading.id = 'pack-heading';
    const size = activePack ? PACK_SIZE_DEFINITIONS.find((item) => item.id === activePack.sizeId) : undefined;
    const note = document.createElement('p'); note.className = 'transition-lead'; note.textContent = skipPackReward
      ? `Free Skip Tag reward. ${activePack ? PACK_FAMILY_DEFINITIONS[activePack.family].description : ''} Choose ${size?.chooseCount ?? 1} item(s) or skip the reward; either way, continue to prep with no cash charge.`
      : `${activePack ? PACK_FAMILY_DEFINITIONS[activePack.family].description : ''} Choose ${size?.chooseCount ?? 1} item(s) to hold or skip. The pack was already purchased; skipping does not refund it.`; screen.append(note);
    const offerInstanceId = run.activePackId ?? '';
    if (activePack?.family === 'master-cards') {
      const selected: number[] = [];
      const choiceButtons: Array<{ index: number; button: HTMLButtonElement }> = [];
      const packCards = document.createElement('div'); packCards.className = 'pack-choice-grid'; packCards.setAttribute('aria-label', 'Master Pack offers');
      for (const [index, offer] of run.packMasterOffers.entries()) {
        const definition = MASTER_CARD_REGISTRY[offer.cardId];
        const article = document.createElement('article'); article.className = 'pack-choice-card';
        const art = document.createElement('div'); art.className = 'pack-choice-art'; art.setAttribute('aria-hidden', 'true'); art.textContent = '♛';
        const name = document.createElement('h3'); name.textContent = definition.name;
        const category = document.createElement('p'); category.className = 'pack-choice-family'; category.textContent = `Master Card · ${definition.rarity}`;
        const inspect = document.createElement('details'); inspect.className = 'pack-inspect';
        const summary = document.createElement('summary'); summary.textContent = 'Inspect effect';
        const info = document.createElement('div'); info.className = 'pack-inspect-content';
        const effect = document.createElement('p'); effect.textContent = definition.description;
        const timing = document.createElement('p'); timing.textContent = 'When: after pack confirmation; no extra purchase is charged.';
        const target = document.createElement('p'); target.textContent = 'Target: one new owned Master Card instance.';
        const limits = document.createElement('p'); limits.textContent = `Limits: ${definition.priceConfidence === 'source' ? 'source-supported' : 'reviewed'} card; max five owned cards; duplicate owned IDs are rejected.`;
        const rarity = document.createElement('p'); rarity.className = 'pack-rarity'; rarity.textContent = 'Each reveal: Common 70%, Uncommon 25%, Rare 5%, then uniform within that tier. No duplicate or currently held card IDs.';
        info.append(effect, timing, target, limits, rarity); inspect.append(summary, info);
        article.append(art, category, name, inspect);
        const choose = transitionButton(`Select ${definition.name}`, `master-pack-choice-${index}`, () => {
          const chooseCount = size?.chooseCount ?? 1;
          if (chooseCount === 1) selected.splice(0, selected.length, index);
          else {
            const at = selected.indexOf(index);
            if (at >= 0) selected.splice(at, 1);
            else if (selected.length < chooseCount) selected.push(index);
            else selected.splice(0, 1, index);
          }
          for (const choice of choiceButtons) {
            const active = selected.includes(choice.index);
            choice.button.textContent = `${active ? 'Selected' : 'Select'} ${MASTER_CARD_REGISTRY[run.packMasterOffers[choice.index].cardId].name}`;
            choice.button.setAttribute('aria-pressed', String(active));
          }
          confirm.disabled = selected.length !== chooseCount;
          packCards.setAttribute('aria-label', `Master Pack offers. ${selected.length} of ${chooseCount} selections made.`);
          updateRemaining();
        });
        choose.setAttribute('aria-pressed', 'false');
        choiceButtons.push({ index, button: choose }); article.append(choose); packCards.append(article);
      }
      screen.append(packCards);
      if (run.message.startsWith('Master Pack choice rejected:')) {
        const status = document.createElement('p'); status.className = 'market-transaction-status'; status.setAttribute('role', 'status'); status.textContent = run.message; screen.append(status);
      }
      const confirm = transitionButton(`Take ${size?.chooseCount ?? 1} selection(s)`, 'pack-confirm', () => {
        run = chooseMasterPackCards(run, offerInstanceId, selected.map((index) => run.packMasterOffers[index])); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading');
      }, true);
      const packFooter = document.createElement('div'); packFooter.className = 'pack-choice-footer';
      const remaining = document.createElement('p'); remaining.setAttribute('aria-live', 'polite'); remaining.textContent = `Choose ${size?.chooseCount ?? 1} · 0 selected`;
      const updateRemaining = () => { remaining.textContent = `Choose ${size?.chooseCount ?? 1} · ${selected.length} selected`; };
      for (const choice of choiceButtons) choice.button.addEventListener('click', updateRemaining);
      packFooter.append(remaining, confirm, transitionButton(skipPackReward ? 'Skip reward · continue to prep' : 'Skip pack', 'pack-skip', () => { run = chooseMasterPackCards(run, offerInstanceId, []); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading'); }));
      screen.append(packFooter);
      return;
    }
    if (activePack?.family === 'piece-pack') {
      const selected: number[] = [];
      const squares = new Map<number, Square>();
      const choiceButtons: Array<{ index: number; button: HTMLButtonElement }> = [];
      const squarePickers: Array<{ index: number; picker: HTMLSelectElement }> = [];
      const pieceCards = document.createElement('div'); pieceCards.className = 'pack-choice-grid'; pieceCards.setAttribute('aria-label', 'Piece Pack offers');
      const capacity = document.createElement('p'); capacity.className = 'transition-lead';
      capacity.textContent = `Roster ${rosterCount(run.army)}/${run.army.rosterCapacity} · setup board ${Object.keys(run.army.lineup).length}/${run.army.deployCapacity}. Pieces are added only when you select a legal vacant square. If the choice will not fit, skip the already-paid pack; no piece or reserve is generated behind the scenes.`;
      screen.append(capacity);
      const remaining = document.createElement('p'); remaining.setAttribute('aria-live', 'polite');
      let confirm: HTMLButtonElement | null = null;
      const refreshPieceChoices = () => {
        for (const { index, picker } of squarePickers) {
          const offer = run.packPieceOffers[index];
          const prior = squares.get(index);
          const others = selected.filter((other) => other !== index && squares.has(other)).map((other) => ({ pieceType: run.packPieceOffers[other].pieceType, square: squares.get(other)! }));
          const legal = selected.includes(index) ? legalPiecePackSquares(run, offer.pieceType, others) : [];
          if (prior && !legal.includes(prior)) squares.delete(index);
          picker.replaceChildren();
          const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = selected.includes(index) ? legal.length ? 'Choose a legal vacant square' : 'No legal square available' : 'Select this piece first'; picker.append(placeholder);
          for (const square of legal) { const option = document.createElement('option'); option.value = square; option.textContent = square; picker.append(option); }
          picker.value = squares.get(index) ?? '';
          picker.disabled = !selected.includes(index) || !legal.length;
          const button = choiceButtons.find((choice) => choice.index === index)?.button;
          if (button) { const active = selected.includes(index); button.textContent = `${active ? 'Selected' : 'Select'} ${offer.pieceType.toUpperCase()}`; button.setAttribute('aria-pressed', String(active)); }
        }
        const chooseCount = size?.chooseCount ?? 1;
        if (confirm) confirm.disabled = selected.length !== chooseCount || selected.some((index) => !squares.has(index));
        pieceCards.setAttribute('aria-label', `Piece Pack offers. ${selected.length} of ${chooseCount} selected with setup squares.`);
        remaining.textContent = `Choose ${chooseCount} piece(s) and square(s) · ${selected.filter((index) => squares.has(index)).length} of ${chooseCount} ready`;
      };
      for (const [index, offer] of run.packPieceOffers.entries()) {
        const article = document.createElement('article'); article.className = 'pack-choice-card';
        const art = document.createElement('div'); art.className = 'pack-choice-art'; art.setAttribute('aria-hidden', 'true'); art.textContent = offer.pieceType === 'n' ? '♞' : offer.pieceType === 'b' ? '♝' : offer.pieceType === 'r' ? '♜' : offer.pieceType === 'q' ? '♛' : '♟';
        const name = document.createElement('h3'); name.textContent = `${offer.pieceType.toUpperCase()} · ${offer.id}`;
        const category = document.createElement('p'); category.className = 'pack-choice-family'; category.textContent = 'Ordinary unmodified chess piece';
        const inspect = document.createElement('details'); inspect.className = 'pack-inspect';
        const summary = document.createElement('summary'); summary.textContent = 'Inspect piece';
        const info = document.createElement('div'); info.className = 'pack-inspect-content';
        const effect = document.createElement('p'); effect.textContent = `Adds one ${offer.pieceType.toUpperCase()} instance with the standard piece chip value and no Edition, Aura, or Head.`;
        const timing = document.createElement('p'); timing.textContent = 'When: place during this pack choice before the next encounter.';
        const target = document.createElement('p'); target.textContent = 'Target: an explicitly selected vacant legal setup square on ranks 1–3.';
        const limits = document.createElement('p'); limits.textContent = 'Limits: only one King is allowed; Pawns cannot occupy rank 1; roster and board capacity apply. Piece types are distinct within this reveal.';
        const rarity = document.createElement('p'); rarity.className = 'pack-rarity'; rarity.textContent = 'Seeded random order without replacement. No separate piece purchase price is added.';
        info.append(effect, timing, target, limits, rarity); inspect.append(summary, info);
        const picker = document.createElement('select'); picker.setAttribute('aria-label', `Legal vacant setup square for ${offer.pieceType.toUpperCase()} offer ${index + 1}`);
        picker.addEventListener('change', () => { if (picker.value) squares.set(index, picker.value as Square); else squares.delete(index); refreshPieceChoices(); });
        const choose = transitionButton(`Select ${offer.pieceType.toUpperCase()} piece`, `piece-pack-choice-${index}`, () => {
          const chooseCount = size?.chooseCount ?? 1;
          if (chooseCount === 1) { for (const other of selected) if (other !== index) squares.delete(other); selected.splice(0, selected.length, index); }
          else {
            const at = selected.indexOf(index);
            if (at >= 0) { selected.splice(at, 1); squares.delete(index); }
            else if (selected.length < chooseCount) selected.push(index);
            else { squares.delete(selected[0]); selected.splice(0, 1, index); }
          }
          refreshPieceChoices();
        });
        article.append(art, category, name, inspect, picker, choose); pieceCards.append(article);
        choiceButtons.push({ index, button: choose }); squarePickers.push({ index, picker });
      }
      screen.append(pieceCards);
      if (run.message.startsWith('Piece Pack choice rejected:')) {
        const status = document.createElement('p'); status.className = 'market-transaction-status'; status.setAttribute('role', 'status'); status.textContent = run.message; screen.append(status);
      }
      const footer = document.createElement('div'); footer.className = 'pack-choice-footer';
      confirm = transitionButton(`Place ${size?.chooseCount ?? 1} piece(s)`, 'piece-pack-confirm', () => {
        const placements = selected.flatMap((index) => { const square = squares.get(index); return square ? [{ offer: run.packPieceOffers[index], square }] : []; });
        run = choosePiecePackPieces(run, offerInstanceId, placements); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading');
      }, true);
      footer.append(remaining, confirm, transitionButton(skipPackReward ? 'Skip reward · continue to prep' : 'Skip pack', 'piece-pack-skip', () => { run = choosePiecePackPieces(run, offerInstanceId, []); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading'); }));
      screen.append(footer);
      refreshPieceChoices();
      return;
    }
    const selected: number[] = [];
    const choiceButtons: Array<{ index: number; button: HTMLButtonElement }> = [];
    const packCards = document.createElement('div'); packCards.className = 'pack-choice-grid'; packCards.setAttribute('aria-label', 'Pack offers');
    const cards = run.packOffers.map((card, index) => {
      const definition = CONSUMABLE_DEFINITIONS[card];
      const article = document.createElement('article'); article.className = 'pack-choice-card';
      const art = document.createElement('div'); art.className = 'pack-choice-art'; art.setAttribute('aria-hidden', 'true'); art.textContent = card.startsWith('Chessvolution:') ? '♛' : card.startsWith('Chaturanga:') ? '✦' : card.startsWith('Cards of Chess:') ? '♞' : '♜';
      const name = document.createElement('h3'); name.textContent = card.replace(/^(Chessvolution|Chaturanga|Cards of Chess|Recruitment): /, '');
      const category = document.createElement('p'); category.className = 'pack-choice-family'; category.textContent = card.split(':')[0];
      const inspect = document.createElement('details'); inspect.className = 'pack-inspect';
      const summary = document.createElement('summary'); summary.textContent = 'Inspect effect';
      const info = document.createElement('div'); info.className = 'pack-inspect-content';
      const familyEligible = !!activePack && catalogStatusFor(activePack.family).status === 'eligible' && eligiblePackConsumables(activePack.family).includes(card);
      const effect = document.createElement('p'); effect.textContent = familyEligible ? definition.effect : 'Unavailable saved card. Its source/owner permission or effect is unresolved; no grant will be made.';
      info.append(effect);
      if (familyEligible) {
        const timing = document.createElement('p'); timing.textContent = `When: ${definition.timing}`;
        const target = document.createElement('p'); target.textContent = `Target: ${definition.target}`;
        const limits = document.createElement('p'); limits.textContent = `Limits: ${definition.risk}`;
        const rarity = document.createElement('p'); rarity.className = 'pack-rarity'; rarity.textContent = 'Pack rarity: not assigned in the current offer registry.';
        info.append(timing, target, limits, rarity);
      }
      inspect.append(summary, info);
      article.append(art, category, name, inspect);
      if (familyEligible) {
        const choose = transitionButton(`Select ${card}`, `pack-choice-${index}`, () => {
          const chooseCount = size?.chooseCount ?? 1;
          if (chooseCount === 1) selected.splice(0, selected.length, index);
          else {
            const at = selected.indexOf(index);
            if (at >= 0) selected.splice(at, 1);
            else if (selected.length < chooseCount) selected.push(index);
          }
          for (const choice of choiceButtons) {
            const active = selected.includes(choice.index);
            choice.button.textContent = `${active ? 'Selected' : 'Select'} ${run.packOffers[choice.index]}`;
            choice.button.setAttribute('aria-pressed', String(active));
          }
          confirm.disabled = selected.length !== chooseCount;
          packCards.setAttribute('aria-label', `Pack offers. ${selected.length} of ${chooseCount} selections made.`);
          updateRemaining();
        });
        choose.setAttribute('aria-pressed', 'false');
        choiceButtons.push({ index, button: choose });
        article.append(choose);
      }
      packCards.append(article);
      return familyEligible ? choiceButtons.at(-1)?.button ?? null : null;
    });
    screen.append(packCards);
    const confirm = transitionButton(`Take ${size?.chooseCount ?? 1} selection(s)`, 'pack-confirm', () => { run = choosePackConsumables(run, offerInstanceId, selected.map((index) => run.packOffers[index])); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading'); }, true);
    const packFooter = document.createElement('div'); packFooter.className = 'pack-choice-footer';
    const remaining = document.createElement('p'); remaining.setAttribute('aria-live', 'polite'); remaining.textContent = `Choose ${size?.chooseCount ?? 1} · 0 selected`;
    const updateRemaining = () => { remaining.textContent = `Choose ${size?.chooseCount ?? 1} · ${selected.length} selected`; };
    for (const button of cards) button?.addEventListener('click', updateRemaining);
    packFooter.append(remaining, confirm, transitionButton(skipPackReward ? 'Skip reward · continue to prep' : 'Skip pack', 'pack-skip', () => { run = choosePackConsumables(run, offerInstanceId, []); update(); focusTransition(skipPackReward ? '#transition-title' : '#shop-heading'); }));
    screen.append(packFooter);
    return;
  }
  if (run.phase === 'won') {
    transitionHeading(screen, 'RUN COMPLETE', 'Eight antes cleared');
    const note = document.createElement('p'); note.className = 'transition-lead'; note.textContent = `${run.message} Final bankroll: $${run.cash}.`;
    screen.append(note, transitionButton('Start a new run', 'run-finish-restart', () => { startSoloRun(); focusTransition('#run-hud-heading'); }));
    return;
  }
  if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: seeded integration-test state.'; screen.append(preview); }
  const shopHeading = transitionHeading(screen, `ANTE ${run.ante} · ${run.match.toUpperCase()} SHOP`, 'Chess Market');
  shopHeading.id = 'shop-heading';
  if (import.meta.env.DEV && devRecruitFixture) { const recruit = run.army.pieces['piece:17']; const fixture = document.createElement('p'); fixture.className = 'dev-preview-label'; fixture.textContent = `Development recruit QA record · phase ${run.phase} · encounter ${run.encounterIndex} · cash $${run.cash} · piece:17 ${recruit?.status ?? 'missing'} · square ${Object.entries(run.army.lineup).find(([, id]) => id === 'piece:17')?.[0] ?? 'none'} · FEN ${run.encounterStartFen}`; screen.append(fixture); }
  const cash = document.createElement('p'); cash.className = 'market-cash'; cash.textContent = `Cash: $${run.cash}`; screen.append(cash);
  const subtitle = document.createElement('p'); subtitle.className = 'transition-lead'; subtitle.textContent = `${run.message} Reroll changes regular offers; pack offers keep their identity.`; screen.append(subtitle);
  if (run.shopRoyalFavorOfferIds.length || run.shopFreshMarketOfferIds.length) {
    const tags = document.createElement('p'); tags.className = 'skip-tag-shop-status';
    tags.textContent = `Skip Tag receipts applied in this shop · Royal Favor ${run.shopRoyalFavorOfferIds.length} receipt(s) → one free initial-offer/sealed-pack window; Fresh Market ${run.shopFreshMarketOfferIds.length} receipt(s) → ${run.freshMarketRerollAvailable ? 'first ordinary reroll free' : 'first ordinary reroll effect consumed'}. Duplicate stacking is unresolved; each tag family applies its stated shop effect once.`;
    screen.append(tags);
  }
  if (run.shopSkipMasterCardOfferIds.length) {
    const rewards = run.shopSkipMasterCardOfferIds.map((id) => run.skipTagReceipts.find((receipt) => receipt.offerId === id)).filter((receipt) => receipt?.masterCardRewardId).map((receipt) => MASTER_CARD_DEFINITIONS[receipt!.masterCardRewardId!].name);
    const status = document.createElement('p'); status.className = 'skip-tag-shop-status';
    status.textContent = `Free Master Card Skip Tag reward(s) in existing offer slots: ${rewards.join(', ')}. Buy is explicit; normal duplicate and 5-card capacity checks apply. Reroll discards visible unpurchased rewards permanently; rewards beyond the two shop slots stay pending.`;
    screen.append(status);
  }
  const enchantedPending = run.pendingEnchantedMasterOfferIds.map((id) => run.skipTagReceipts.find((receipt) => receipt.offerId === id)).filter((receipt) => receipt?.tagId === 'enchanted-master');
  if (enchantedPending.length) {
    const status = document.createElement('p'); status.className = 'skip-tag-shop-status';
    const assigned = enchantedPending.find((receipt) => receipt?.assignedShopOfferId);
    if (assigned) {
      const offer = run.offers.find((candidate) => candidate.id === assigned!.assignedShopOfferId);
      status.textContent = `Enchanted Master · ${assigned!.auraId} Aura is attached to ${offer?.name ?? 'the saved Master Card offer'} at $0. Select and explicitly Buy it; normal duplicate and 5-card capacity checks apply.`;
    } else status.textContent = enchantedPending.length > 1
      ? `Enchanted Master · ${enchantedPending.length} Aura receipts stay pending because no eligible unmodified ordinary Master Card offer is available in this shop.`
      : 'Enchanted Master · its saved Aura stays pending because no eligible unmodified ordinary Master Card offer is available in this shop.';
    screen.append(status);
  }

  const collection = document.createElement('section'); collection.className = 'market-collection'; collection.setAttribute('aria-label', 'Owned cards and held consumables');
  const cardsHeading = document.createElement('h3'); cardsHeading.textContent = `Owned Master Cards (${run.masterCards.length}/${masterCardCapacity(run)})`; collection.append(cardsHeading);
  if (run.masterCards.length) for (const owned of run.masterCards) {
    const definition = MASTER_CARD_DEFINITIONS[owned.cardId];
    const row = document.createElement('article'); row.className = 'market-owned-card';
    const label = document.createElement('p'); label.textContent = `${definition.name} · ${definition.description} · instance ${owned.id}`;
    row.append(label, transitionButton(`Sell · $${definition.sellPrice}`, `sell-master-${owned.id}`, () => { run = sellMasterCard(run, owned.id); update(); focusTransition('#shop-heading'); }));
    collection.append(row);
  } else {
    const ownedText = document.createElement('p'); ownedText.textContent = 'No Master Cards yet.'; collection.append(ownedText);
  }
  if (run.permanentPieceChipBonus.rook || run.permanentPieceChipBonus.knight) {
    const persistent = document.createElement('p'); persistent.textContent = `Consumed bonuses · rook +${run.permanentPieceChipBonus.rook} chips · knight +${run.permanentPieceChipBonus.knight} chips (not Master Card instances).`; collection.append(persistent);
  }
  const evolutionHeading = document.createElement('h3'); evolutionHeading.textContent = 'Chessvolution'; collection.append(evolutionHeading);
  const evolutions = Object.entries(run.levels).map(([category, level]) => `${category} · level ${level}`);
  const evolutionText = document.createElement('p'); evolutionText.textContent = evolutions.join(' · ') || 'No category levels raised yet.'; collection.append(evolutionText);
  const heldHeading = document.createElement('h3'); heldHeading.textContent = `Held Consumables (${run.consumables.length}/${consumableCapacity(run)})`; collection.append(heldHeading);
  const handLink = document.createElement('p'); handLink.textContent = run.consumables.length
    ? 'Use, target or review these items from the persistent Consumable hand above. It is shared with prep and active play.'
    : 'Empty. Packs and regular offers can add a one-use card.';
  collection.append(handLink);
  screen.append(collection);

  const offersHeading = document.createElement('h3'); offersHeading.textContent = 'Regular offers · rerollable';
  const offers = document.createElement('div'); offers.className = 'market-offers';
  let hiddenUnavailableOffers = 0;
  for (const offer of run.offers) {
    if (run.purchasedThisShop.includes(offer.id)) {
      const empty = document.createElement('div'); empty.className = 'market-empty-slot'; empty.setAttribute('aria-label', 'Offer slot cleared until reroll'); empty.textContent = 'Offer slot cleared until reroll.'; offers.append(empty); continue;
    }
    const blocked = shopOfferBlockReason(run, offer.id, selectedRecruitSquare);
    if (blocked?.includes('provenance is unresolved') || blocked?.includes('no longer available')) { hiddenUnavailableOffers++; continue; }
    const isSelected = selectedShopOfferId === offer.id;
    const card = document.createElement('article'); card.className = `market-card market-tile${isSelected ? ' selected' : ''}`;
    card.dataset.offerType = offerType(offer);
    const price = document.createElement('div'); price.className = 'market-price'; price.textContent = `$${shopOfferPrice(run, offer.id)}`;
    const art = document.createElement('div'); art.className = 'market-card-art'; art.setAttribute('aria-hidden', 'true');
    art.textContent = offer.kind === 'recruit' ? '♜' : offer.kind === 'master-card' || offer.kind === 'piece-bonus' ? '✦' : offer.kind === 'consumable' && offer.consumable.startsWith('Chessvolution:') ? '♛' : '♞';
    const heading = document.createElement('h4'); heading.textContent = offer.name;
    const detail = document.createElement('details'); detail.className = 'market-card-detail';
    const detailSummary = document.createElement('summary'); detailSummary.textContent = 'Effect details';
    const description = document.createElement('p'); description.textContent = offer.description;
    detail.append(detailSummary, description);
    const odds = document.createElement('p'); odds.className = 'market-odds'; odds.textContent = `${offerType(offer)} · ${offerRarity(offer) ?? 'rarity unresolved'} · provisional hierarchy`;
    const selectId = `select-${offer.id}`;
    const select = transitionButton(isSelected ? 'Selected' : 'Select item', selectId, () => { selectedShopOfferId = offer.id; selectedPackId = null; selectedRecruitSquare = undefined; update(); document.getElementById(selectId)?.focus(); }, false);
    select.setAttribute('aria-pressed', String(isSelected));
    card.append(price, art, heading, detail, odds);
    if (isSelected && offer.kind === 'recruit') {
      const recruitSquare = document.createElement('select'); recruitSquare.setAttribute('aria-label', `Vacant setup square for ${offer.name}`);
      const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = 'Choose a vacant square'; recruitSquare.append(placeholder);
      const vacant = Array.from({length: 24}, (_, n) => `${String.fromCharCode(97 + n % 8)}${1 + Math.floor(n / 8)}` as Square).filter((square) => !run.army.lineup[square]);
      for (const square of vacant) { const option = document.createElement('option'); option.value = square; option.textContent = square; recruitSquare.append(option); }
      recruitSquare.value = selectedRecruitSquare ?? '';
      recruitSquare.addEventListener('change', () => { selectedRecruitSquare = recruitSquare.value as Square || undefined; update(); });
      card.append(recruitSquare);
    }
    card.append(select);
    if (isSelected) {
      const reason = shopOfferBlockReason(run, offer.id, selectedRecruitSquare);
      const buy = transitionButton(`Buy ${offer.name}`, `buy-${offer.id}`, () => {
        run = purchaseShopOffer(run, offer.id, selectedRecruitSquare);
        update(); focusTransition('#shop-heading');
      }, !!reason);
      card.append(buy);
      if (reason) { const status = document.createElement('p'); status.className = 'market-transaction-status'; status.textContent = reason; card.append(status); }
    }
    offers.append(card);
  }
  for (let index = run.offers.length; index < ordinaryShopOfferCapacity(run); index++) { const empty = document.createElement('div'); empty.className = 'market-empty-slot'; empty.setAttribute('aria-label', 'New Ticket shop slot remains vacant'); empty.textContent = 'New Ticket shop slot · vacant until the next ordinary reroll or shop refresh.'; offers.append(empty); }
  const offerAction = document.createElement('div'); offerAction.className = 'market-selected-actions'; offerAction.setAttribute('aria-live', 'polite');
  if (hiddenUnavailableOffers) { const status = document.createElement('p'); status.className = 'market-transaction-status'; status.textContent = 'An unavailable saved offer is hidden because source/owner provenance is unresolved.'; offerAction.append(status); }
  const regularShelf = document.createElement('section'); regularShelf.className = 'market-regular-shelf'; regularShelf.setAttribute('aria-label', 'Regular market offers');
  regularShelf.append(offersHeading, offers, offerAction);
  const oddsNote = document.createElement('details'); oddsNote.className = 'market-odds-panel';
  const oddsSummary = document.createElement('summary'); oddsSummary.textContent = 'Regular offer odds (provisional)';
  const typeWeightTotal = Object.values(SHOP_TYPE_WEIGHTS).reduce((sum, weight) => sum + weight, 0);
  const oddsText = document.createElement('p'); oddsText.textContent = `Type odds from source weights (${Object.entries(SHOP_TYPE_WEIGHTS).map(([type, weight]) => `${type} ${weight}/${typeWeightTotal} (${(weight * 100 / typeWeightTotal).toFixed(1)}%)`).join(' · ')}). Rarity weights are conditional by type: ${Object.entries(SHOP_RARITY_WEIGHTS).map(([type, weights]) => `${type}: common ${weights.common}%, uncommon ${weights.uncommon}%, rare ${weights.rare}%`).join(' · ')}. Empty buckets are removed and weights renormalized; later slots are conditional on earlier removals. Pack offers use separate availability.`;
  oddsNote.append(oddsSummary, oddsText);
  const rerollCost = run.freshMarketRerollAvailable ? 0 : shopRerollCost(run);
  const actionStack = document.createElement('aside'); actionStack.className = 'market-action-stack'; actionStack.setAttribute('aria-label', 'Market actions');
  const visibleUnpurchasedSkipRewards = run.shopSkipMasterCardOfferIds.filter((id) => run.pendingSkipMasterCardOfferIds.includes(id));
  actionStack.append(transitionButton(`Reroll regular offers${visibleUnpurchasedSkipRewards.length ? ` · discard ${visibleUnpurchasedSkipRewards.length} free Master Card reward(s)` : ''} · $${rerollCost}`, 'shop-reroll', () => { run = rerollShop(run); update(); focusTransition('#shop-heading'); }, run.cash < rerollCost), oddsNote);
  const marketShelf = document.createElement('div'); marketShelf.className = 'market-shelf'; marketShelf.append(actionStack, regularShelf); screen.append(marketShelf);

  const protectedSlots = document.createElement('div'); protectedSlots.className = 'market-packs';
  protectedSlots.setAttribute('aria-label', 'Pack offers');
  const anteTicket = getAnteTicketOffer(run);
  if (anteTicket && anteTicketOfferAppliesToShop(run)) {
    const ticketCard = document.createElement('article'); ticketCard.className = 'market-card protected-card'; ticketCard.setAttribute('data-ticket-id', anteTicket.id);
    const title = document.createElement('h3'); title.textContent = `Ante ${anteTicket.ante} Ticket · ${anteTicket.name}${run.anteTicketOfferSold ? ' · purchased' : ''}`;
    const detail = document.createElement('p'); detail.textContent = `${anteTicket.description} $10 · one purchase per run. This offer stays fixed from the pre-Friend shop through the Friend and Enemy shops for Ante ${anteTicket.ante}, including rerolls.`;
    const button = transitionButton(run.anteTicketOfferSold ? 'Ticket purchased' : 'Buy Ticket · $10', `buy-ticket-${anteTicket.id}`, () => { run = buyAnteTicket(run, anteTicket.id); update(); focusTransition('#shop-heading'); }, run.cash < 10 || run.anteTicketOfferSold);
    ticketCard.append(title, detail, button);
    const ticketSection = document.createElement('section'); ticketSection.className = 'market-collection ante-ticket'; ticketSection.setAttribute('aria-label', `Ante ${anteTicket.ante} Ticket offer`);
    const heading = document.createElement('h3'); heading.textContent = `Ante ${anteTicket.ante} · protected Ticket offer`; ticketSection.append(heading, ticketCard);
    protectedSlots.append(ticketSection);
  }
  const anteVoucher = getAnteVoucherOffer(run);
  const visibleAnteVoucher = anteVoucher && catalogStatusFor(`voucher:${anteVoucher.id.split(':ante:')[0]}`).status === 'eligible' ? anteVoucher : null;
  for (const offer of visibleAnteVoucher ? [visibleAnteVoucher] : []) {
    const baseId = offer.id.split(':ante:')[0];
    const redeemed = run.anteVoucherSold || (baseId === VOUCHER_OFFER.id ? run.voucherRedeemed : run.cashoutVoucherRedeemed);
    const voucher = document.createElement('article'); voucher.className = 'market-card protected-card';
    const voucherHeading = document.createElement('h3'); voucherHeading.textContent = offer.name;
    const voucherDescription = document.createElement('p'); voucherDescription.textContent = redeemed
      ? baseId === CASHOUT_VOUCHER_OFFER.id ? `Legacy prototype identity preserved${run.cashoutVoucherPending ? ' · prior payout flag retained; effect unresolved and not applied' : ' · prior redemption retained; effect unresolved'}.` : 'Legacy prototype identity preserved · effect unresolved and not applied.'
      : `$${offer.price}. ${offer.description}`;
    voucher.append(voucherHeading, voucherDescription);
    if (!redeemed) voucher.append(transitionButton(`Redeem · $${offer.price}`, `buy-${offer.id}`, () => { run = buyVoucherOffer(run, offer.id); update(); focusTransition('#shop-heading'); }, run.cash < offer.price));
    protectedSlots.append(voucher);
  }
  for (const slot of run.packSlots) {
    if (slot.status !== 'sealed') continue;
    const definition = PACK_FAMILY_DEFINITIONS[slot.family];
    const pack = document.createElement('article'); pack.className = 'market-card pack-market-card';
    const packSize = PACK_SIZE_DEFINITIONS.find((item) => item.id === slot.sizeId);
    const reason = packOfferBlockReason(run, slot.id);
    if (reason?.includes('provenance is unresolved') || reason?.includes('output type is unresolved')) {
      const unavailable = document.createElement('p'); unavailable.className = 'market-transaction-status'; unavailable.textContent = 'A saved pack is unavailable because its family/output provenance is unresolved.'; pack.append(unavailable);
      protectedSlots.append(pack); continue;
    }
    const isSelected = selectedPackId === slot.id;
    pack.className += ` market-tile${isSelected ? ' selected' : ''}`;
    const price = document.createElement('div'); price.className = 'market-price'; price.textContent = `$${packOfferPrice(run, slot.id)}`;
    const packHeading = document.createElement('h3'); packHeading.textContent = `${packSize?.name ?? 'Legacy'} ${definition.name}`;
    const packDescription = document.createElement('p'); packDescription.textContent = `Choose ${packSize?.chooseCount ?? 1} of ${packSize?.offerCount ?? 2} revealed cards. ${definition.description} Pack identity stays stable through rerolls.`;
    const selectId = `select-pack-${slot.id}`;
    const select = transitionButton(isSelected ? 'Selected' : 'Select pack', selectId, () => { selectedPackId = slot.id; selectedShopOfferId = null; selectedRecruitSquare = undefined; update(); document.getElementById(selectId)?.focus(); }, false);
    select.setAttribute('aria-pressed', String(isSelected));
    pack.append(price, packHeading, packDescription, select);
    if (isSelected) {
      const open = transitionButton('Open pack', `buy-pack-${slot.id}`, () => { run = buyPack(run, slot.id); update(); focusTransition('#pack-heading'); }, !!reason);
      pack.append(open);
    }
    if (reason) { const status = document.createElement('p'); status.className = 'market-transaction-status'; status.textContent = reason; pack.append(status); }
    protectedSlots.append(pack);
  }
  screen.append(protectedSlots);
  const continueText = !nextRunEncounter(run, run.encounterIndex) ? 'Finish Run' : 'Leave shop · preview next encounter';
  screen.append(transitionButton(continueText, 'leave-shop', () => { run = leaveShop(run); if (run.phase === 'prep') { prepView = 'selection'; prepSelectedId = null; prepInspectText = ''; soloGame = createGame(run.encounterStartFen); game = soloGame; } update(); focusTransition('#transition-title'); }));
}

function renderLab() {
  const panel = document.querySelector<HTMLElement>('#lab-panel')!;
  panel.hidden = mode !== 'lab';
  if (mode !== 'lab' || !challenge) return;
  const state = challenge.state;
  const upgrade = document.querySelector<HTMLButtonElement>('#lab-upgrade')!;
  const next = document.querySelector<HTMLButtonElement>('#lab-next')!;
  const future = state.upgradeCategories;
  const options = document.querySelector<HTMLElement>('#lab-upgrades')!;
  options.replaceChildren();
  const select = document.createElement('select'); select.id='lab-upgrade-category'; select.setAttribute('aria-label','Chaturanji category to upgrade');
  for (const name of future) { const option=document.createElement('option'); option.value=name; option.textContent=name; select.append(option); }
  options.append(select);
  select.disabled = !state.result || !!state.upgradedCategory || future.length === 0;
  upgrade.disabled = !state.result || !!state.upgradedCategory || future.length === 0;
  next.disabled = !state.result || state.finished;
  next.hidden = state.finished;
  upgrade.textContent = state.upgradedCategory ? `Chaturanji used · ${state.upgradedCategory} level 2` : 'Use Chaturanji upgrade';
  document.querySelector<HTMLElement>('#lab-instructions')!.textContent = state.message ?? `Round ${state.round} of ${state.rounds} · ${state.title}. ${state.cue}`;
  document.querySelector<HTMLElement>('#lab-policy')!.textContent = state.policyDescription;
  const score = state.result;
  document.querySelector<HTMLElement>('#lab-breakdown')!.textContent = score
    ? `${state.finished ? 'Challenge complete. ' : ''}${score.category} level ${score.level}: ${score.chips} chips × ${score.multiplier} multiplier = ${score.points} points. Run total: ${state.total} points${state.finished ? '. Restart to play again.' : '.'}`
    : `Run total: ${state.total} points. Make the highlighted check with the legal move cue above.`;
}

function setMode(next: 'solo'|'practice'|'lab') {
  if (mode === 'solo' && next !== 'solo') {
    soloEpoch += 1;
    void engine?.stop();
  }
  mode = next;
  if (next === 'solo') {
    game = soloGame;
    const token = soloEpoch;
    void (engineBusy ? Promise.resolve() : engine?.stop()).then(() => {
      if (token === soloEpoch && mode === 'solo' && game.turn() === 'b') void requestEngineMove();
    });
  } else if (next === 'practice') game = practiceGame;
  else { challenge ??= createScoringChallenge(); game = challenge.game; }
  selected = null; targets = []; pendingPromotion = null;
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  update();
}

document.querySelector('#solo-mode')!.addEventListener('click', () => setMode('solo'));
document.querySelector('#practice-mode')!.addEventListener('click', () => setMode('practice'));
document.querySelector('#lab-mode')!.addEventListener('click', () => setMode('lab'));
document.querySelector<HTMLButtonElement>('#restart-run')!.addEventListener('click', startSoloRun);
document.querySelector<HTMLButtonElement>('#recover-engine')!.addEventListener('click', () => { void recoverLocalEngine(); });
document.querySelector<HTMLButtonElement>('#lab-upgrade')!.addEventListener('click', () => {
  const name = document.querySelector<HTMLSelectElement>('#lab-upgrade-category')!.value;
  if (challenge?.upgradeCategory(name)) update();
});
document.querySelector<HTMLButtonElement>('#lab-next')!.addEventListener('click', () => { if (challenge?.nextRound()) { game = challenge.game; selected = null; targets = []; update(); } });
document.querySelector<HTMLButtonElement>('#lab-reset')!.addEventListener('click', () => { challenge?.reset(); game = challenge!.game; selected = null; targets = []; update(); });
document.querySelector<HTMLButtonElement>('#undo')!.addEventListener('click', () => { game.undo(); selected=null; targets=[]; update(); });
document.addEventListener('keydown', (e) => {
  if (e.key==='Escape') { if (pendingPromotion) { pendingPromotion=null; document.querySelector<HTMLDivElement>('#promotion')!.hidden=true; } selected=null; targets=[]; update(); }
  if (pendingPromotion && ['q','r','b','n'].includes(e.key.toLowerCase())) completePromotion(e.key.toLowerCase() as 'q'|'r'|'b'|'n');
  const target = e.target as HTMLElement;
  if (!pendingPromotion && target.matches('.square') && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault(); const square=target.dataset.square as Square; const file=square.charCodeAt(0)-97, rank=Number(square[1]);
    const [df,dr]=e.key==='ArrowLeft'?[-1,0]:e.key==='ArrowRight'?[1,0]:e.key==='ArrowUp'?[0,1]:[0,-1];
    const f=Math.max(0,Math.min(7,file+df)), r=Math.max(1,Math.min(8,rank+dr));
    document.querySelector<HTMLButtonElement>(`[data-square="${String.fromCharCode(97+f)}${r}"]`)?.focus();
  }
});

try {
  const search = new URLSearchParams(location.search);
  if (devConsumableBench) {
    history.replaceState(null, '', location.pathname);
  } else if (devFullGameTest) {
    const seed = `dev-full-game-test-${crypto.randomUUID()}`;
    run = { ...createAnteRun(seed, 'prep'), message: 'Development-only nonpersistent test state. No normal player save is read or written.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
  } else if (devTaunterCheckPreview) {
    devLivePlayFixture = true;
    devBossFixture = true;
    const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
    const boardIds = { a1: 'white:r:a1', h1: 'white:k:e1', e8: 'black:2:back:e8' };
    const base = createAnteRun('dev-preview-taunter-check', 'playing');
    run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal, boss: initialBossState('the-taunter'), bossOrdinal: 1,
      encounterStartFen: fen, currentBoardFen: fen, encounterStartBoardIds: boardIds, boardIds, phase: 'playing', turn: 'player', levels: { 'Direct Check': 4 },
      moveAllowance: 100, movesLeft: 100, checksLeft: 4, message: 'Development-only live Taunter check fixture. Play the legal Rook check from a1 to e1; this run never reads or writes a normal save.' };
    soloGame = createGame(fen); game = soloGame;
    history.replaceState(null, '', `${location.pathname}?dev-preview-taunter-check`);
  } else if (devLiveConsumablesPreview) {
    devLivePlayFixture = true;
    const seed = 'qa-live-consumables-turn';
    const base = createAnteRun(seed, 'prep');
    run = { ...base, phase: 'playing', turn: 'player', movesLeft: base.moveAllowance, checksLeft: 4,
      consumables: ['Cards of Chess: Gold', 'Cards of Chess: Cassia the God of Chess'],
      heldConsumableIds: [`${seed}:held:gold-head`, `${seed}:held:cassia`], nextHeldConsumableSerial: 2,
      message: 'Development-only stable White-turn consumable fixture. Targeted Gold Head and non-targeted Cassia must use the ordinary checked consumable transaction; this state never reads or writes the player save.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (devLiveEditionCardsPreview) {
    devLivePlayFixture = true;
    const seed = 'qa-live-edition-cards';
    const base = createAnteRun(seed, 'prep');
    run = { ...base, phase: 'playing', turn: 'player', movesLeft: base.moveAllowance, checksLeft: 4,
      consumables: ['Chaturanga: The Gambler', 'Chaturanga: Magnetic'],
      heldConsumableIds: [`${seed}:held:gambler`, `${seed}:held:magnetic`], nextHeldConsumableSerial: 2,
      message: 'Development-only stable White-turn Edition fixture. The Gambler and Magnetic use the ordinary checked consumable transaction; this state never reads or writes the player save.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (devRoyaltyDoubleTroublePreview) {
    devLivePlayFixture = true;
    const seed = 'qa-live-royalty-double-trouble';
    const base = createAnteRun(seed, 'prep');
    run = { ...base, phase: 'shop', cash: 20, masterCards: [
      { id: `${seed}:master:opening-book`, cardId: 'opening-book', progress: { kind: 'opening-book' as const, growth: 2, lastEncounterIndex: 0 }, auraId: 'rainbow' },
    ], consumables: ['Cards of Chess: Royalty', 'Cards of Chess: Double Trouble'],
      heldConsumableIds: [`${seed}:held:royalty`, `${seed}:held:double-trouble`], nextHeldConsumableSerial: 2, offers: SHOP_OFFERS.slice(0, 2),
      message: 'Development-only Royalty and Double Trouble transaction fixture. Uses the visible hand controls and never reads or writes a normal player save.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-inquisition-terminal')) {
    devLivePlayFixture = true;
    devInquisitionTerminalFixture = true;
    const seed = 'qa-inquisition-terminal-8';
    const base = createAnteRun(seed, 'prep');
    const position = buildEncounterPosition(base.army, 2, bossOpponentPieces('the-inquisition', 2));
    if (!('reason' in position)) {
      run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal,
        encounterStartFen: position.fen, boardIds: position.boardIds, boss: initialBossState('the-inquisition'), bossOrdinal: 1,
        cash: 0, score: 0, phase: 'prep', turn: 'player', movesLeft: MOVES_PER_ANTE, checksLeft: 4,
        consumables: ['Chaturanga: The Princess', 'Cards of Chess: Deja Vu'],
        heldConsumableIds: [`${seed}:held:princess`, `${seed}:held:deja-vu`], nextHeldConsumableSerial: 2,
        message: 'Development-only Inquisition terminal fixture: ordinary 16-piece roster, four source-defined Inquisition bishops, two held source cards, no score, outcome, cash-out or move history. Seeded Glass rolls are non-shattering.' };
      soloGame = createGame(run.encounterStartFen); game = soloGame;
    }
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-gate3-recruit')) {
    devRecruitFixture = true;
    const seed = 'qa-gate3-recruit';
    const base = createAnteRun(seed, 'prep');
    const recruit = SHOP_OFFERS.find((offer) => offer.kind === 'recruit')!;
    const control = SHOP_OFFERS.find((offer) => offer.kind === 'piece-bonus')!;
    const cleared = recordEngineOutcome({ ...base, phase: 'playing', turn: 'engine', score: base.goal, cash: 20 }, 'live', `${seed}:fixture-clear`);
    run = { ...continueCashOut(cleared), cash: 20,
      offers: [{ ...recruit, id: `${seed}:offer:recruit` }, { ...control, id: `${seed}:offer:control` }],
      message: 'Development-only paid recruitment transaction fixture: the synthetic cash-out only provides a valid shop snapshot; no browser gameplay or match victory is claimed.' };
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-live-play')) {
    devLivePlayFixture = true;
    const seed = Array.from({ length: 1000 }, (_, index) => `qa-live-play-${index}`).find((candidate) => seededValue(candidate, 'glass', 0) < 0.2)!;
    const base = createAnteRun(seed, 'prep');
    run = { ...base, cash: 20, consumables: ['Chaturanga: The Princess', 'Cards of Chess: Deja Vu'], heldConsumableIds: [`${seed}:held:princess`, `${seed}:held:deja-vu`], nextHeldConsumableSerial: 2, message: `Development live-play fixture (seed ${seed}): real prep inventory and a deterministic Glass check roll; no match outcome or score is preloaded.` };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-preview-prep-identity') && run.seed !== 'dev-prep-identity') {
    devIdentityPreview = true;
    run = { ...createAnteRun('dev-prep-identity', 'prep'), cash: 20, message: 'Development persistence fixture: verify the h1 rook instance through reserve, redeploy and reload.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
  } else if (import.meta.env.DEV && devSkipTagPreview) {
    const newRewardTag = devSkipRisingStarPreview ? 'rising-star' : devSkipGrandmasterPreview ? 'grandmaster' : devSkipEnchantedMasterPreview ? 'enchanted-master' : null;
    const seed = newRewardTag ? Array.from({ length: 20_000 }, (_, index) => `dev-skip-v7-${newRewardTag}-${index}`).find((candidate) => createSkipTagOffers(candidate, 7)[0]?.tagId === newRewardTag) ?? `dev-skip-v7-${newRewardTag}-fallback`
      : devSkipOpponentPreview ? 'dev-skip-v5-change-opponent-10' : devSkipRoyalFavorPreview ? 'dev-skip-v5-royal-favor-74' : devSkipFreshMarketPreview ? 'dev-skip-v5-fresh-market-6' : devSkipMasterclassPreview ? 'dev-skip-v5-masterclass-25' : devSkipReinforcementsPreview ? 'dev-skip-v5-reinforcements-10' : devSkipChaturangaPreview ? 'dev-skip-v5-chaturanga-pack-8' : devSkipEvolutionPreview ? 'dev-skip-v5-evolution-pack-4' : devSkipAncientKnowledgePreview ? 'dev-skip-v5-ancient-knowledge-0' : 'dev-skip-v5-check-scholar-5';
    run = { ...createAnteRun(seed, 'prep'), message: 'Development-only Skip Tag preview. Offers are deterministic and no player save is read or written.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    const route = devSkipOpponentPreview ? 'dev-preview-change-opponent' : devSkipRoyalFavorPreview ? 'dev-preview-royal-favor' : devSkipFreshMarketPreview ? 'dev-preview-fresh-market' : devSkipMasterclassPreview ? 'dev-preview-masterclass' : devSkipReinforcementsPreview ? 'dev-preview-reinforcements' : devSkipChaturangaPreview ? 'dev-preview-chaturanga-pack' : devSkipEvolutionPreview ? 'dev-preview-evolution-pack' : devSkipAncientKnowledgePreview ? 'dev-preview-ancient-knowledge' : devSkipRisingStarPreview ? 'dev-preview-rising-star' : devSkipGrandmasterPreview ? 'dev-preview-grandmaster' : devSkipEnchantedMasterPreview ? 'dev-preview-enchanted-master' : 'dev-preview-skip-tags';
    history.replaceState(null, '', `${location.pathname}?${route}`);
  } else if (import.meta.env.DEV && (search.has('dev-preview-viva-la-revolution-boss') || search.has('dev-preview-royal-coup-boss') || search.has('dev-preview-botez-gambit-boss') || search.has('dev-preview-the-clock-boss'))) {
    devBossFixture = true;
    const id = search.has('dev-preview-viva-la-revolution-boss') ? 'viva-la-revolution' as const : search.has('dev-preview-royal-coup-boss') ? 'royal-coup' as const : search.has('dev-preview-botez-gambit-boss') ? 'botez-gambit' as const : 'the-clock' as const;
    const base = createAnteRun(`dev-preview:${id}`, 'prep');
    const position = buildEncounterPosition(base.army, 2, bossOpponentPieces(id, 2));
    if (!('reason' in position)) run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal,
      encounterStartFen: position.fen, boardIds: position.boardIds, boss: initialBossState(id), bossOrdinal: 1,
      message: id === 'botez-gambit'
        ? 'Development-only Botez Gambit fixture. The live board is checked after Black replies to White move 10; promoted Queens count.'
        : id === 'the-clock' ? 'Development-only The Clock fixture. Start the match to begin the 3:00 clocks; each legal move adds 2 seconds.'
        : `Development-only ${bossById(id)?.name} fixture. Start the actual match and score a legal check to verify selected-Boss piece-modifier suppression.` };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-boss')) {
    const hasStoredRun = [SAVE_KEY, ...SAVE_FALLBACK_KEYS].some((key) => localStorage.getItem(key) !== null);
    if (!hasStoredRun) {
      devBossFixture = true;
      const base = createAnteRun('dev-preview-boss', 'prep');
      const position = buildEncounterPosition(base.army, 2, bossOpponentPieces('the-crusader', 2));
      if (!('reason' in position)) run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal, encounterStartFen: position.fen, boardIds: position.boardIds,
        boss: initialBossState('the-crusader'), bossOrdinal: 1, message: 'Development Boss fixture. The source-grounded Crusader setup adds four Black knights.' };
      soloGame = createGame(run.encounterStartFen); game = soloGame;
    }
  } else if (import.meta.env.DEV && search.has('dev-preview-carlsen-boss')) {
    devBossFixture = true;
    const base = createAnteRun('dev-preview-carlsen-boss', 'prep');
    const position = buildEncounterPosition(base.army, 2, bossOpponentPieces('the-one-check', 2));
    if (!('reason' in position)) run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal, checksLeft: 1,
      encounterStartFen: position.fen, boardIds: position.boardIds, boss: initialBossState('the-one-check'), bossOrdinal: 1,
      masterCards: [{ id: 'magnus-carlsen:dev', cardId: 'magnus-carlsen' }],
      message: 'Development-only Carlsen fixture. Start the actual Boss match to verify one-check quota and allowance suppression, then reload to verify the committed suppression state.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-native-elo')) {
    devPreviewSeeded = true;
    saveNotice = '';
    const base = createAnteRun('dev-preview-native-elo', 'prep');
    const next = encounterAt(1);
    run = { ...base, encounterIndex: 1, match: MATCHES[1], goal: next.goal, message: 'Development native-target fixture. This controller smoke is not a played match or balance result.' };
    soloGame = createGame(base.encounterStartFen); game = soloGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-live-hand')) {
    devArmyPreview = true;
    const base = createAnteRun('dev-preview-live-hand');
    run = { ...base, phase: 'playing', turn: 'player', consumables: ['Chessvolution: Chaturanji Study'], message: 'Development integration fixture: try the non-board-changing study on a stable White turn. No human match result is represented.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-field-guide-study')) {
    devPreviewSeeded = true;
    const seed = 'dev-preview-field-guide-study';
    const base = createAnteRun(seed, 'prep');
    run = { ...base, phase: 'shop', turn: 'done', cash: 20, consumables: ['Chessvolution: Chaturanji Study'], heldConsumableIds: [`${seed}:held:direct-check-study`], nextHeldConsumableSerial: 1,
      message: 'Development-only Field Guide check-upgrade UI fixture. No match, scored category or prior play count is preloaded.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-preview-live-inventory')) {
    devPreviewSeeded = true;
    const seed = 'dev-preview-live-inventory';
    const base = createAnteRun(seed);
    run = { ...base, phase: 'playing', turn: 'player', masterCards: [
      { id: `${seed}:rook`, cardId: 'rook-tempering' },
      { id: `${seed}:capture`, cardId: 'capture-focus' },
      { id: `${seed}:file`, cardId: 'file-scholar' },
    ], consumables: ['Chessvolution: Chaturanji Study'], heldConsumableIds: [`${seed}:held:study`], nextHeldConsumableSerial: 1,
      message: 'Development-only layout fixture: owned Master Cards and one held study are present to verify their in-game arrangement. No score or match outcome is preloaded.' };
    soloGame = createGame(run.encounterStartFen); game = soloGame;
    history.replaceState(null, '', location.pathname);
  } else if (import.meta.env.DEV && search.has('dev-preview-sparse-board')) {
    mode = 'practice';
    const mirrored = search.get('dev-preview-sparse-board') === 'mirror';
    practiceGame = createGame(mirrored ? 'k7/8/8/8/8/8/8/6RK w - - 0 1' : '7k/8/8/8/8/8/8/KR6 w - - 0 1');
    game = practiceGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-pack-reload')) {
    const hasStoredRun = [SAVE_KEY, ...SAVE_FALLBACK_KEYS].some((key) => localStorage.getItem(key) !== null);
    if (!hasStoredRun) {
      devPreviewSeeded = true;
      devPersistentPackFixture = true;
      run = createAnteRun('dev-preview-pack-reload');
      run = recordEngineOutcome({ ...run, turn: 'engine', score: run.goal, cash: 20, movesLeft: 30 }, 'live', 'dev-preview:pack-reload-clear');
    }
  } else if (devAscensionPackPreview) {
    devPreviewSeeded = true;
    let opened: AnteRun | null = null;
    for (let attempt = 0; attempt < 5000 && !opened; attempt++) {
      const seed = `dev-ascension-pack-${attempt}`;
      const base = createAnteRun(seed, 'prep');
      const slot = { id: `${seed}:cards-of-chess`, family: 'cards-of-chess' as const, sizeId: 'normal' as const,
        price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] };
      const candidate = buyPack({ ...base, phase: 'shop', cash: 20, packSlots: [slot], packOfferId: slot.id }, slot.id);
      if (candidate.phase === 'pack' && candidate.packOffers.includes('Cards of Chess: Ascension')) opened = candidate;
    }
    if (opened) {
      run = { ...opened, message: 'Development-only Ascension acquisition fixture. The Cards of Chess reveal was generated by the actual seeded pack reducer; continue through the real choice and use controls. No player save is read or written.' };
      soloGame = createGame(run.encounterStartFen); game = soloGame;
    } else {
      throw new Error('Could not find a deterministic Cards of Chess pack seed with Ascension in 5,000 attempts.');
    }
  } else if (devFullHandPackPreview) {
    devPreviewSeeded = true;
    const seed = 'dev-preview-pack-full-hand';
    const base = createAnteRun(seed, 'prep');
    const cleared = recordEngineOutcome({ ...base, phase: 'playing', turn: 'engine', score: base.goal, cash: 20 }, 'live', `${seed}:fixture-clear`);
    const shop = continueCashOut(cleared);
    const slot = { id: `${seed}:pack:chaturanga`, family: 'chaturanga' as const, sizeId: 'normal' as const,
      price: 4, status: 'sealed' as const, offers: [], choice: null, choices: [] };
    run = { ...shop, cash: 20, consumables: ['Chaturanga: The Princess', 'Chessvolution: Chaturanji Study'],
      heldConsumableIds: [`${seed}:held:princess`, `${seed}:held:chaturanga`], nextHeldConsumableSerial: 2,
      packOfferId: slot.id, packOfferSold: false, packSlots: [slot], activePackId: null, packOffers: [],
      message: 'Development-only full-hand pack opening acceptance fixture; no player save is read or written.' };
  } else if (import.meta.env.DEV && search.has('dev-preview-cashout')) {
    devPreviewSeeded = true;
    run = createAnteRun('dev-preview-cashout');
    run = recordEngineOutcome({ ...run, turn: 'engine', score: run.goal, cash: 20, movesLeft: 30 }, 'live', 'dev-preview:engine-reply');
  } else if (import.meta.env.DEV && search.has('dev-preview-boss-cashout')) {
    const hasStoredRun = [SAVE_KEY, ...SAVE_FALLBACK_KEYS].some((key) => localStorage.getItem(key) !== null);
    if (!hasStoredRun) {
      devBossCashoutFixture = true;
      const base = createAnteRun('dev-preview-boss-cashout', 'prep');
      const position = buildEncounterPosition(base.army, 2);
      if (!('reason' in position)) {
        run = { ...base, encounterIndex: 2, ante: 1, match: MATCHES[2], goal: encounterAt(2).goal, encounterStartFen: position.fen, boardIds: position.boardIds,
          phase: 'playing', turn: 'engine', score: encounterAt(2).goal, cash: 5, movesLeft: 30,
          boss: { ...initialBossState('capture-contract'), counters: { capture: 1, castle: 0, quiet: 0 } }, bossOrdinal: 1,
          message: 'Development Boss cash-out fixture: the capture tactic qualified; no match was played.' };
        run = recordEngineOutcome(run, 'live', 'dev-preview:boss-cashout');
      }
      soloGame = createGame(run.encounterStartFen); game = soloGame;
    }
  } else if (import.meta.env.DEV && search.has('dev-preview-targeted-card')) {
    devPreviewSeeded = true;
    const base = createAnteRun('dev-preview-targeted-card', 'prep');
    const targetOffer = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: Tempered Training')!;
    run = { ...base, phase: 'shop', cash: 20, consumables: ['Chaturanga: Tempered Training'], offers: [
      { ...targetOffer, id: 'dev-target:tempered' },
      { ...SHOP_OFFERS.find((offer) => offer.kind === 'category')!, id: 'dev-target:direct' },
      { ...SHOP_OFFERS.find((offer) => offer.kind === 'piece-bonus')!, id: 'dev-target:master' },
    ], message: 'Development targeted-card fixture: cancel by leaving the target selector unchanged, then choose an eligible non-king piece and use the card.' };
  } else if (devCassiaShopPreview) {
    devPreviewSeeded = true;
    const seed = 'dev-preview-cassia-shop';
    const base = createAnteRun(seed, 'prep');
    const cleared = recordEngineOutcome({ ...base, phase: 'playing', turn: 'engine', score: base.goal, cash: 20 }, 'live', `${seed}:fixture-clear`);
    run = { ...continueCashOut(cleared), cash: 20,
      consumables: ['Cards of Chess: Cassia the God of Chess', 'Chaturanga: The Princess'],
      heldConsumableIds: [`${seed}:held:cassia`, `${seed}:held:princess`],
      nextHeldConsumableSerial: 2,
      offers: SHOP_OFFERS.slice(0, 2),
      message: 'Development-only Cassia shop acceptance fixture; no player save is read or written.' };
  } else if (import.meta.env.DEV && (search.has('dev-preview-ticket-shop') || devTicketSavePreview)
    && (!devTicketSavePreview || ![SAVE_KEY, ...SAVE_FALLBACK_KEYS].some((key) => localStorage.getItem(key) !== null))) {
    // This dedicated browser fixture exercises normal serialization/reload in
    // Chromium's temporary profile. The regular preview remains nonpersistent.
    devPreviewSeeded = !devTicketSavePreview;
    const seed = 'ticket-browser-0';
    const base = { ...createAnteRun(seed, 'prep'), encounterIndex: 2, ante: 1, match: 'Boss' as const, goal: encounterAt(2).goal, cash: 24 };
    const bossStart = beginEncounter(base);
    const bossCleared = recordEngineOutcome({ ...bossStart, turn: 'engine', score: bossStart.goal }, 'live', `${seed}:boss-clear`);
    const preFriend = continueCashOut(bossCleared);
    const friendStart = beginEncounter(leaveShop(preFriend));
    const friendCleared = recordEngineOutcome({ ...friendStart, turn: 'engine', score: friendStart.goal }, 'live', `${seed}:friend-clear`);
    const friendShop = continueCashOut(friendCleared);
    run = { ...friendShop, message: devTicketSavePreview
      ? 'Development-only Ticket save/reload fixture in this isolated browser profile. The protected offer was generated before the ante and retained through the Friend shop.'
      : 'Development-only post-Friend ante Ticket fixture. The saved offer was generated before the ante and retained through the Friend shop; no player save is read or written.' };
  } else if (devTicketMechanicsPreview) {
    devPreviewSeeded = true;
    const mode = startupSearch.get('dev-preview-ticket-mechanics');
    const base = createAnteRun(`dev-ticket-mechanics:${mode}`, 'prep');
    if (mode === 'boss') {
      run = { ...base, phase: 'prep', encounterIndex: 2, ante: 1, match: 'Boss', boss: initialBossState('the-crusader'), bossOrdinal: 1,
        ticketsOwned: ['move-thusiast', 'pawn-thusiast', 'disabler', 'crippler', 'chess-psychic', 'check-theorist'],
        moveAllowance: 120, movesLeft: 120, cash: 60,
        message: 'Development-only Ticket mechanics fixture; no player save is read or written.' };
    } else if (mode === 'pack') {
      run = { ...base, phase: 'shop', ante: 2, encounterIndex: 3, match: 'Your Friend', cash: 20, ticketsOwned: ['chess-psychic'],
        categoryPlayCounts: { 'Direct Check': 1, 'Double Check': 4 },
        packSlots: [{ id: 'dev-ticket:evolution', family: 'chessvolution', sizeId: 'normal', price: 4, status: 'sealed', offers: [], choice: null, choices: [] }],
        message: 'Development-only Chess Psychic fixture; the Evolution Pack’s guaranteed study is generated by the normal pack reducer.' };
    } else if (mode === 'rewind') {
      run = { ...base, phase: 'shop', encounterIndex: 3, ante: 2, match: 'Your Friend', goal: 250, cash: 25,
        anteTicketOfferId: 'time-machine', anteTicketOfferAnte: 2, anteTicketOfferSold: false,
        message: 'Development-only effective-difficulty Ticket fixture. The real protected Ticket control and next encounter transition are active; no player save is read or written.' };
    } else {
      const fen = '4k3/8/8/8/8/8/4R3/7K w - - 0 1';
      run = { ...base, phase: 'playing', turn: 'player', currentBoardFen: fen, encounterStartFen: fen, encounterIndex: 0, ante: 1, match: 'Your Friend',
        checksLeft: 4, moveAllowance: 100, movesLeft: 20, ticketsOwned: ['chess-psychic', 'check-theorist'],
        consumables: ['Chessvolution: Chaturanji Study'], heldConsumableIds: ['dev-ticket:direct-study'], nextHeldConsumableSerial: 1,
        boardIds: { e2: 'white:r:a1', e8: 'black:0:back:e8', h1: 'white:k:e1' },
        message: 'Development-only Check Theorist scoring fixture; make the legal e2–e7 checking move to test the committed score.' };
      soloGame = createGame(fen); game = soloGame;
    }
  } else if (import.meta.env.DEV && search.has('dev-preview-sacrifice')) {
    devPreviewSeeded = true;
    const base = createAnteRun('dev-preview-sacrifice', 'prep');
    const sacrifice = SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offer.consumable === 'Cards of Chess: Sacrifice Pair')!;
    run = { ...base, phase: 'shop', cash: 20, consumables: ['Cards of Chess: Sacrifice Pair'], offers: [
      { ...sacrifice, id: 'dev-sacrifice:pair' },
      { ...SHOP_OFFERS.find((offer) => offer.kind === 'consumable' && offer.consumable === 'Chaturanga: Laminated Polish')!, id: 'dev-sacrifice:laminated' },
      { ...SHOP_OFFERS.find((offer) => offer.kind === 'category')!, id: 'dev-sacrifice:category' },
    ], message: 'Development fixture: this historical reserve-target card is retained but unavailable under the approved no-reserve rules.' };
  } else if (import.meta.env.DEV && search.has('dev-preview-promotion')) {
    devPromotionPreview = true;
    run = createAnteRun('dev-preview-promotion');
    soloGame = createGame('2r4k/1P6/8/8/8/8/8/4K3 w - - 0 1');
    run = { ...run, boardIds: { ...run.boardIds, b7: 'white:p:b2', c8: 'black:0:back:c8' } };
    game = soloGame;
  } else if (import.meta.env.DEV && search.has('dev-preview-army')) {
    devArmyPreview = true;
    const base = createAnteRun('dev-preview-army', 'prep');
    const recruit = SHOP_OFFERS.find((offer) => offer.kind === 'recruit')!;
    const offerOne = SHOP_OFFERS.find((offer) => offer.kind === 'category' && offer.category === 'Direct Check')!;
    const offerTwo = SHOP_OFFERS.find((offer) => offer.kind === 'piece-bonus' && offer.piece === 'knight')!;
    run = { ...base, phase: 'shop', cash: 25, offers: [
      { ...recruit, id: 'dev-army:tempered-rook' },
      { ...offerOne, id: 'dev-army:direct-study' },
      { ...offerTwo, id: 'dev-army:knight-card' },
    ], packOfferId: 'dev-army:pack', packOfferSold: false,
      message: 'Development army fixture: buy the Tempered Rook by selecting a vacant legal setup square. This is not an unseeded playthrough.' };
  } else if (import.meta.env.DEV && search.has('dev-preview-score-trace')) {
    devScoreFixture = true;
    const base = createAnteRun('dev-preview-score-trace');
    const recruit = recruitTemperedRook(base.army, 'a3');
    if (!('error' in recruit)) {
      const fen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
      const army = { ...recruit.army, pieces: { ...recruit.army.pieces,
        'white:r:a1': { ...recruit.army.pieces['white:r:a1'], status: 'deployed' as const },
        [recruit.piece.id]: { ...recruit.piece, status: 'deployed' as const },
      }, lineup: { ...recruit.army.lineup, a1: recruit.piece.id }, reserveIds: [] as string[] };
      run = { ...base, army, phase: 'playing', turn: 'player', encounterStartFen: fen, boardIds: { a1: recruit.piece.id, h1: 'white:k:h1', e8: 'black:0:back:e8' },
        message: `Development scoring fixture: the recruited ${recruit.piece.id} Tempered Rook can check from a1 to e1. This is a controlled position, not a match result.` };
      soloGame = createGame(fen); game = soloGame;
    }
  }
  if (!devConsumableBench) void ensureAppIsolation().then((isolated) => {
    if (!isolated) return null;
    return createLocalEngine().then((created) => { engine = created; return created.initialize(); });
  }).then((lines) => {
    if (!lines) return;
    engineReady = true;
    document.querySelector<HTMLElement>('#launch-help')!.hidden = true;
    engineMessage = 'Local Fairy-Stockfish is ready. You play White.';
    update();
    if (mode === 'solo' && run.phase === 'playing' && run.turn === 'engine') void requestEngineMove();
  }).catch((error: unknown) => {
    engineError = error instanceof Error ? error.message : 'The local isolated engine did not start.';
    engineMessage = engineError;
    document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
    document.querySelector<HTMLButtonElement>('#recover-engine')!.hidden = false;
    update();
  });
} catch (error) {
  engineError = error instanceof Error ? error.message : 'The local engine worker could not start.';
  engineMessage = `${engineError} Extract the ZIP, then double-click a Start-Checkmate launcher or follow PORTABLE-README.txt.`;
  document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
  document.querySelector<HTMLButtonElement>('#recover-engine')!.hidden = false;
}
if (devConsumableBench) {
  document.querySelector<HTMLElement>('.shell')!.hidden = true;
  const bench = document.createElement('main'); bench.id = 'dev-consumable-bench'; bench.className = 'shell dev-consumable-bench'; bench.setAttribute('aria-labelledby', 'dev-bench-title');
  const header = document.createElement('header'); const eyebrow = document.createElement('div'); eyebrow.className = 'eyebrow'; eyebrow.textContent = 'DEVELOPMENT ONLY · ISOLATED FIXTURE';
  const title = document.createElement('h1'); title.id = 'dev-bench-title'; title.textContent = 'Consumable QA Bench';
  const intro = document.createElement('p'); intro.textContent = 'Uses production consumable reducers against a deterministic in-memory roster. It does not read or write a run save, advance progression, or use the normal run economy.';
  header.append(eyebrow, title, intro); const content = document.createElement('section'); content.id = 'dev-bench-content'; bench.append(header, content); document.body.append(bench);
  void import('./dev/consumableBench').then(({ mountConsumableBench }) => mountConsumableBench(content));
} else {
  update();
  if (devFullGameTest) {
    void import('./dev/fullGameTestConsole').then(({ applyDevTestCommand, mountFullGameTestConsole }) => {
      const host = document.createElement('section'); host.setAttribute('aria-label', 'Developer test controls'); document.querySelector('.shell')?.append(host);
      mountFullGameTestConsole(host, (input) => {
        const result = applyDevTestCommand(run, input);
        run = result.run;
        if (result.resetBoard) {
          soloEpoch += 1; void engine?.stop();
          soloGame = createGame(run.encounterStartFen); game = soloGame;
          selected = null; targets = []; pendingPromotion = null; mode = 'solo';
          prepView = 'selection'; prepSelectedId = null; prepInspectText = '';
          const promotion = document.querySelector<HTMLElement>('#promotion'); if (promotion) promotion.hidden = true;
        }
        update();
        return result.output;
      });
    }).catch(() => {
      const notice = document.createElement('p'); notice.className = 'dev-preview-label';
      notice.textContent = 'Developer-only test controls failed to load. No player save was read or written.';
      document.querySelector('.shell')?.append(notice);
    });
  }
}

// The visible clock is derived every 200 ms; only move, restore, and timeout
// transitions write a save. This keeps timer display work out of localStorage.
setInterval(() => {
  if (mode !== 'solo' || run.phase !== 'playing' || !run.clock) return;
  const preview = settleEncounterClock(run.clock, Date.now());
  const text = document.querySelector<HTMLElement>('#run-clock-text');
  if (text) text.textContent = `The Clock · White ${formatClock(preview.clock.whiteMsRemaining)} · Black ${formatClock(preview.clock.blackMsRemaining)} · ${preview.clock.activeSide === 'white' ? 'White running' : preview.clock.activeSide === 'black' ? 'Black running' : 'expired'}`;
  if (!preview.timedOut) return;
  run = settleRunClock(run, Date.now());
  soloEpoch += 1;
  void engine?.stop();
  engineBusy = false;
  update();
}, 200);
