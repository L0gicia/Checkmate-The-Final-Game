import { type Square } from 'chess.js';
import { createGame } from './game';
import { getAnteEngineConfig } from './engine/anteStrength';
import { UciEngine, type WorkerLike } from './engine/uciEngine';
import { createScoringChallenge } from './roguelike/scoringLab';
import { INTEREST_CAP, MATCHES, MOVES_PER_ANTE, PACK_OFFER, REROLL_START_COST, VOUCHER_INTEREST_CAP_BONUS, VOUCHER_OFFER, buyPack, buyVoucher, choosePackConsumable, continueCashOut, leaveShop, purchaseShopOffer, rerollShop, useConsumable, createAnteRun, recordEngineOutcome, recordPlayerMove, scorePlayerCheck, type AnteRun } from './roguelike/anteRun';
import './style.css';

let mode: 'solo' | 'practice' | 'lab' = 'solo';
let soloGame = createGame();
let practiceGame = createGame();
let challenge: ReturnType<typeof createScoringChallenge> | null = null;
let game = soloGame;
let run: AnteRun = createAnteRun();
let devPreviewSeeded = false;
let engine: UciEngine | null = null;
let engineReady = false;
let engineBusy = false;
let engineError: string | null = null;
let engineMessage = 'Loading the local Stockfish engine…';
let soloEpoch = 0;
let masterCardSort: 'name' | 'effect' = 'name';

const boardEl = document.querySelector<HTMLElement>('#board')!;
const statusEl = document.querySelector<HTMLElement>('#status')!;
const historyEl = document.querySelector<HTMLElement>('#history')!;
let selected: Square | null = null;
let targets: Square[] = [];
let pendingPromotion: { from: Square; to: Square } | null = null;
let focusedSquare: Square = 'e2';
const pieceGlyph: Record<string,string> = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
const files = 'abcdefgh';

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

function update() {
  boardEl.replaceChildren();
  game.board().forEach((row, r) => row.forEach((piece, c) => {
    const square = `${files[c]}${8-r}` as Square;
    const button = document.createElement('button');
    button.className = `square ${(r+c)%2 ? 'dark':'light'}${square===selected?' selected':''}${targets.includes(square)?' target':''}`;
    button.type = 'button';
    if (mode === 'lab' && challenge?.state.result) button.disabled = true;
    if (mode === 'solo' && (!engineReady || engineBusy || game.turn() !== 'w' || !!game.outcome() || run.phase !== 'playing')) button.disabled = true;
    button.setAttribute('aria-label', `${square}${piece ? ` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}`);
    button.dataset.square = square;
    if (piece) button.textContent = pieceGlyph[piece.color+piece.type];
    button.addEventListener('click', () => { focusedSquare = square; choose(square); });
    boardEl.append(button);
  }));
  statusEl.textContent = outcomeText();
  historyEl.textContent = game.history().join('  ') || 'Moves appear here';
  document.querySelector<HTMLButtonElement>('#undo')!.disabled = game.history().length === 0 || mode !== 'practice';
  renderModes();
  renderSolo();
  renderLab();
}

function choose(square: Square) {
  if (mode === 'solo' && (!engineReady || engineBusy || game.turn() !== 'w' || game.outcome() || run.phase !== 'playing')) return;
  if (selected) {
    const choices = game.promotionChoices(selected, square);
    if (choices.length && mode !== 'lab') { pendingPromotion = { from: selected, to: square }; showPromotion(); return; }
    const move = mode === 'lab' ? challenge!.move(selected, square) : game.move(selected, square);
    if (move) {
      if (mode === 'solo') {
        const beforeFen = move.before;
        const score = scorePlayerCheck(beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q'|'r'|'b'|'n'|undefined }, run.levels, run.rookChipBonus, run.knightChipBonus);
        const result = game.outcome();
        run = recordPlayerMove(run, score, result === 'checkmate' ? 'checkmate' : result ? 'draw' : 'live');
        engineMessage = run.message;
      }
      selected = null; targets = []; update();
      if (mode === 'solo' && run.phase === 'playing') void requestEngineMove();
      return;
    }
  }
  const piece = game.board().flat().find((p, i) => `${files[i%8]}${8-Math.floor(i/8)}`===square);
  if (piece && piece.color===game.turn() && !(mode === 'lab' && challenge?.state.result)) {
    selected = square;
    const legal = game.legalMoves(square).map(m=>m.to);
    targets = mode === 'lab' && challenge ? legal.filter((destination) => square === challenge!.state.expectedFrom && destination === challenge!.state.expectedTo) : legal;
  } else { selected = null; targets = []; }
  update();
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
  game.move(pendingPromotion.from, pendingPromotion.to, type);
  pendingPromotion = null; selected = null; targets = [];
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true; update();
  document.querySelector<HTMLButtonElement>(`[data-square="${focusedSquare}"]`)?.focus();
  if (mode === 'solo') void requestEngineMove();
}

async function requestEngineMove() {
  if (mode !== 'solo' || !engineReady || engineBusy || game.turn() !== 'b' || game.outcome()) return;
  const localEngine = engine;
  if (!localEngine) return;
  const token = soloEpoch;
  const beforeFen = soloGame.fen();
  const config = getAnteEngineConfig(run.matchIndex + 1);
  engineBusy = true;
  engineMessage = `${config.tierName} · Skill Level ${config.skillLevel}/20 · thinking…`;
  update();
  try {
    const uciMove = await localEngine.search(beforeFen, config.moveTimeMs, config.skillLevel);
    if (token !== soloEpoch || mode !== 'solo' || soloGame.fen() !== beforeFen || soloGame.turn() !== 'b' || !uciMove) return;
    const from = uciMove.slice(0, 2) as Square;
    const to = uciMove.slice(2, 4) as Square;
    const promotion = uciMove[4] as 'q'|'r'|'b'|'n'|undefined;
    const move = soloGame.move(from, to, promotion);
    if (!move) throw new Error(`Stockfish returned an illegal move (${uciMove}).`);
    run = recordEngineOutcome(run, soloGame.outcome() === 'checkmate' ? 'checkmate' : soloGame.outcome() ? 'draw' : 'live');
    engineMessage = `Stockfish replied ${move.san}. ${run.message}`;
  } catch (error) {
    if (token === soloEpoch) {
      engineError = error instanceof Error ? error.message : 'The local engine could not complete its move.';
      engineMessage = engineError;
    }
  } finally {
    engineBusy = false;
    update();
    if (token !== soloEpoch && mode === 'solo' && soloGame.turn() === 'b' && !soloGame.outcome()) void requestEngineMove();
  }
}

function startSoloRun() {
  soloEpoch += 1;
  void engine?.stop();
  run = createAnteRun();
  soloGame = createGame();
  game = soloGame;
  engineError = null;
  engineMessage = engineReady ? 'Ante 1 is ready. You play White.' : 'Loading the local Stockfish engine…';
  mode = 'solo'; selected = null; targets = []; pendingPromotion = null;
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  update();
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
  const leftRail = document.querySelector<HTMLElement>('#run-left-rail')!;
  const boardTurn = document.querySelector<HTMLElement>('.board-turn-strip')!;
  if (mode !== 'solo') { play.classList.remove('transition-open', 'solo-live-layout'); screen.hidden = true; leftRail.hidden = true; boardTurn.hidden = false; return; }
  const transitionVisible = run.phase === 'cashout' || run.phase === 'shop' || run.phase === 'pack' || run.phase === 'won';
  play.classList.toggle('transition-open', transitionVisible);
  play.classList.toggle('solo-live-layout', !transitionVisible);
  screen.hidden = !transitionVisible;
  leftRail.hidden = transitionVisible;
  boardTurn.hidden = transitionVisible;
  if (transitionVisible) { renderRunTransition(screen); return; }
  const config = getAnteEngineConfig(run.matchIndex + 1);
  const hud = document.querySelector<HTMLElement>('#run-hud')!;
  hud.hidden = false;
  const masterPanel = document.querySelector<HTMLElement>('#master-card-panel')!;
  masterPanel.hidden = false;
  document.querySelector<HTMLElement>('#engine-station-heading')!.textContent = config.tierName;
  document.querySelector<HTMLElement>('#engine-strength')!.textContent = `Skill ${config.skillLevel}/20 · ${config.moveTimeMs} ms search`;
  document.querySelector<HTMLElement>('#engine-message')!.textContent = engineMessage;
  document.querySelector<HTMLElement>('#ante-footer-stage')!.textContent = run.match;
  document.querySelector<HTMLElement>('#run-hud-heading')!.textContent = `${run.match} · Blind quota`;
  document.querySelector<HTMLElement>('#run-progress-text')!.textContent = `Score: ${run.score} of ${run.goal} chips`;
  const meter = document.querySelector<HTMLProgressElement>('#run-progress-meter')!;
  meter.max = run.goal;
  meter.value = Math.min(run.score, run.goal);
  document.querySelector<HTMLElement>('#run-move-text')!.textContent = `White moves remaining: ${run.movesLeft} of ${MOVES_PER_ANTE}`;
  const liveStatus = document.querySelector<HTMLElement>('#run-live-status')!;
  const phaseMessage = run.phase === 'lost' ? 'Run lost. Restart is available.'
    : run.score >= run.goal ? `Quota reached (${run.score} of ${run.goal}); waiting for Stockfish’s reply.`
    : run.message;
  liveStatus.textContent = phaseMessage;
  document.querySelector<HTMLElement>('#run-breakdown')!.textContent = run.lastScore
    ? `${run.lastScore.category} level ${run.lastScore.level}: ${run.lastScore.categoryBaseChips} base + ${run.lastScore.categoryLevelChips} level + ${run.lastScore.pieceChipTotal} provisional piece chips = ${run.lastScore.chips} × ${run.lastScore.multiplier} = ${run.lastScore.total}.`
    : 'Make a legal checking move to score. Checkmate clears the match immediately.';
  document.querySelector<HTMLElement>('#run-breakdown')!.hidden = run.phase === 'lost';
  document.querySelector<HTMLButtonElement>('#restart-run')!.textContent = run.phase === 'lost' ? 'Play again' : 'Restart run';
  renderMasterCards();
}

function renderMasterCards() {
  const panel = document.querySelector<HTMLElement>('#master-card-panel')!;
  const select = document.querySelector<HTMLSelectElement>('#master-card-sort')!;
  const list = document.querySelector<HTMLElement>('#master-card-list')!;
  select.value = masterCardSort;
  select.onchange = () => { masterCardSort = select.value as 'name' | 'effect'; renderMasterCards(); document.querySelector<HTMLSelectElement>('#master-card-sort')?.focus(); };
  const cards = [
    ...(run.rookChipBonus ? [{ name: 'Rook Tempering', effect: `Checking rooks add +${run.rookChipBonus} provisional chips.` }] : []),
    ...(run.knightChipBonus ? [{ name: 'Knight Drill', effect: `Checking knights add +${run.knightChipBonus} provisional chips.` }] : []),
  ].sort((a, b) => masterCardSort === 'name' ? a.name.localeCompare(b.name) : a.effect.localeCompare(b.effect));
  list.replaceChildren();
  if (!cards.length) { const empty = document.createElement('p'); empty.className = 'master-card-empty'; empty.textContent = 'No Master Cards yet · find them in the market.'; list.append(empty); return; }
  for (const item of cards) {
    const card = document.createElement('article'); card.className = 'owned-master-card';
    const title = document.createElement('h3'); title.textContent = item.name;
    const effect = document.createElement('p'); effect.textContent = item.effect;
    card.append(title, effect); list.append(card);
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
function renderRunTransition(screen: HTMLElement) {
  screen.replaceChildren();
  if (run.phase === 'cashout' && run.cashOutBreakdown) {
    const total = run.cashOutBreakdown;
    if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: this cash-out was seeded for UI testing; it is not a played match.'; screen.append(preview); }
    transitionHeading(screen, `ANTE 1 · ${run.match.toUpperCase()} CLEARED`, 'Cash-out');
    const intro = document.createElement('p'); intro.className = 'transition-lead'; intro.textContent = 'Match result confirmed. Cash is awarded when you continue to the shop.';
    const breakdown = document.createElement('dl'); breakdown.className = 'cashout-breakdown';
    const rows: Array<[string, string]> = [
      ['Base payout', `$${total.base}`],
      [`Unused moves (${run.movesLeft} left · $1 per ${10} · cap $4)`, `+$${total.unusedMoves}`],
      [`Interest on pre-payout bankroll ($${total.prePayoutBankroll}: $1 per $5, cap $${INTEREST_CAP + (run.voucherRedeemed ? VOUCHER_INTEREST_CAP_BONUS : 0)})`, `+$${total.interest}`],
      ['Total to collect', `$${total.total}`],
    ];
    for (const [term, value] of rows) { const dt = document.createElement('dt'); dt.textContent = term; const dd = document.createElement('dd'); dd.textContent = value; breakdown.append(dt, dd); }
    screen.append(intro, breakdown, transitionButton(`Continue to Chess Market · collect $${total.total}`, 'cashout-continue', () => { run = continueCashOut(run); update(); focusTransition('#shop-heading'); }));
    return;
  }
  if (run.phase === 'pack') {
    if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: seeded integration-test state.'; screen.append(preview); }
    const heading = transitionHeading(screen, 'SEALED CHESSVOLUTION PACK', 'Choose a study card');
    heading.id = 'pack-heading';
    const note = document.createElement('p'); note.className = 'transition-lead'; note.textContent = 'Choose one card to hold for a later shop, or skip this pack.'; screen.append(note);
    run.packOffers.forEach((card, index) => screen.append(transitionButton(`Choose ${card}`, `pack-choice-${index}`, () => { run = choosePackConsumable(run, card); update(); focusTransition('#shop-heading'); })));
    screen.append(transitionButton('Skip pack', 'pack-skip', () => { run = choosePackConsumable(run, null); update(); focusTransition('#shop-heading'); }));
    return;
  }
  if (run.phase === 'won') {
    transitionHeading(screen, 'ANTE COMPLETE', 'Small · Big · Boss cleared');
    const note = document.createElement('p'); note.className = 'transition-lead'; note.textContent = `${run.message} Final bankroll: $${run.cash}.`;
    screen.append(note, transitionButton('Start a new run', 'run-finish-restart', () => { startSoloRun(); focusTransition('#run-hud-heading'); }));
    return;
  }
  if (import.meta.env.DEV && devPreviewSeeded) { const preview = document.createElement('p'); preview.className = 'dev-preview-label'; preview.textContent = 'Development preview: seeded integration-test state.'; screen.append(preview); }
  const shopHeading = transitionHeading(screen, `ANTE 1 · ${run.match.toUpperCase()} SHOP`, 'Chess Market');
  shopHeading.id = 'shop-heading';
  const cash = document.createElement('p'); cash.className = 'market-cash'; cash.textContent = `Cash: $${run.cash}`; screen.append(cash);
  const subtitle = document.createElement('p'); subtitle.className = 'transition-lead'; subtitle.textContent = `${run.message} Reroll replaces regular offers only; the voucher and sealed pack stay fixed.`; screen.append(subtitle);

  const collection = document.createElement('section'); collection.className = 'market-collection'; collection.setAttribute('aria-label', 'Owned cards and held consumables');
  const cardsHeading = document.createElement('h3'); cardsHeading.textContent = 'Owned Master Cards'; collection.append(cardsHeading);
  const masters: string[] = [];
  if (run.rookChipBonus) masters.push(`Rook Tempering · checking rooks +${run.rookChipBonus} provisional chips`);
  if (run.knightChipBonus) masters.push(`Knight Drill · checking knights +${run.knightChipBonus} provisional chips`);
  const ownedText = document.createElement('p'); ownedText.textContent = masters.join(' · ') || 'No Master Cards yet.'; collection.append(ownedText);
  const evolutionHeading = document.createElement('h3'); evolutionHeading.textContent = 'Chessvolution'; collection.append(evolutionHeading);
  const evolutions = Object.entries(run.levels).map(([category, level]) => `${category} · level ${level}`);
  const evolutionText = document.createElement('p'); evolutionText.textContent = evolutions.join(' · ') || 'No category levels raised yet.'; collection.append(evolutionText);
  const heldHeading = document.createElement('h3'); heldHeading.textContent = `Held Chaturanga Cards (${run.consumables.length}/2)`; collection.append(heldHeading);
  if (run.consumables.length) run.consumables.forEach((card, index) => collection.append(transitionButton(`Use ${card}`, `use-consumable-${index}`, () => { run = useConsumable(run, index); update(); focusTransition('#shop-heading'); })));
  else { const none = document.createElement('p'); none.textContent = 'Empty. Packs and regular offers can add a one-use card.'; collection.append(none); }
  screen.append(collection);

  const offersHeading = document.createElement('h3'); offersHeading.textContent = 'Regular offers · rerollable'; screen.append(offersHeading);
  const offers = document.createElement('div'); offers.className = 'market-offers';
  run.offers.forEach((offer) => {
    const card = document.createElement('article'); card.className = 'market-card';
    const heading = document.createElement('h4'); heading.textContent = offer.name;
    const description = document.createElement('p'); description.textContent = offer.description;
    const bought = run.purchasedThisShop.includes(offer.id);
    const owned = offer.kind === 'piece-bonus' && (offer.piece === 'rook' ? run.rookChipBonus > 0 : run.knightChipBonus > 0);
    const full = offer.kind === 'consumable' && run.consumables.length >= 2;
    const buy = transitionButton(bought ? 'Bought this shop' : owned ? 'Already owned' : `Buy · $${offer.price}`, `buy-${offer.id}`, () => { run = purchaseShopOffer(run, offer.id); update(); focusTransition('#shop-heading'); }, bought || owned || full || run.cash < offer.price);
    card.append(heading, description, buy); offers.append(card);
  });
  screen.append(offers);
  const rerollCost = REROLL_START_COST + run.rerolls;
  screen.append(transitionButton(`Reroll regular offers · $${rerollCost}`, 'shop-reroll', () => { run = rerollShop(run); update(); focusTransition('#shop-heading'); }, run.cash < rerollCost));

  const protectedSlots = document.createElement('div'); protectedSlots.className = 'market-protected';
  const voucher = document.createElement('article'); voucher.className = 'market-card protected-card';
  const voucherHeading = document.createElement('h3'); voucherHeading.textContent = 'Voucher bay · fixed offer';
  const voucherDescription = document.createElement('p'); voucherDescription.textContent = run.voucherRedeemed ? 'Savings Mark redeemed · future capped interest +$1 per match.' : `${VOUCHER_OFFER.name} · $${VOUCHER_OFFER.price}. ${VOUCHER_OFFER.description}`;
  voucher.append(voucherHeading, voucherDescription);
  if (!run.voucherRedeemed) voucher.append(transitionButton(`Redeem voucher · $${VOUCHER_OFFER.price}`, 'buy-voucher', () => { run = buyVoucher(run); update(); focusTransition('#shop-heading'); }, run.cash < VOUCHER_OFFER.price));
  const pack = document.createElement('article'); pack.className = 'market-card protected-card';
  const packHeading = document.createElement('h3'); packHeading.textContent = 'Sealed pack bay · fixed offer';
  const packDescription = document.createElement('p'); packDescription.textContent = `${PACK_OFFER.name} · $${PACK_OFFER.price}. ${PACK_OFFER.description}`;
  pack.append(packHeading, packDescription, transitionButton(`Open pack · $${PACK_OFFER.price}`, 'buy-pack', () => { run = buyPack(run); update(); focusTransition('#pack-heading'); }, run.cash < PACK_OFFER.price || run.consumables.length >= 2));
  protectedSlots.append(voucher, pack); screen.append(protectedSlots);
  const continueText = run.matchIndex === MATCHES.length - 1 ? 'Finish Run' : `Leave shop · start ${MATCHES[run.matchIndex + 1]}`;
  screen.append(transitionButton(continueText, 'leave-shop', () => { run = leaveShop(run); if (run.phase === 'playing') { soloEpoch += 1; void engine?.stop(); soloGame = createGame(); game = soloGame; engineError = null; engineMessage = run.message; } update(); focusTransition(run.phase === 'playing' ? '#run-hud-heading' : '#transition-title'); }));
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
    ? `${state.finished ? 'Challenge complete. ' : ''}${score.category} level ${score.level}: ${score.categoryBaseChips} base chips + ${score.categoryLevelChips} level chips + ${score.pieceChipTotal} provisional piece chips = ${score.chips} × ${score.multiplier} = ${score.total}. Run total: ${state.total}${state.finished ? '. Restart to play again.' : '.'}`
    : `Run total: ${state.total}. Make the highlighted check with the legal move cue above.`;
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
  if (import.meta.env.DEV && search.has('dev-preview-cashout')) {
    devPreviewSeeded = true;
    run = recordEngineOutcome({ ...run, score: run.goal, cash: 20, movesLeft: 30 }, 'live');
  }
  const worker = new Worker(new URL('./engine/stockfish-19-lite-single.js', document.baseURI));
  engine = new UciEngine(worker as unknown as WorkerLike);
  void engine.initialize().then(() => {
    engineReady = true;
    document.querySelector<HTMLElement>('#launch-help')!.hidden = true;
    engineMessage = 'Local Stockfish is ready. You play White.';
    update();
  }).catch((error: unknown) => {
    engineError = error instanceof Error ? error.message : 'The local engine did not start.';
    engineMessage = engineError;
    document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
    update();
  });
} catch (error) {
  engineError = error instanceof Error ? error.message : 'The local engine worker could not start.';
  engineMessage = `${engineError} Extract the ZIP, then double-click a Start-Checkmate launcher or follow PORTABLE-README.txt.`;
  document.querySelector<HTMLElement>('#launch-help')!.hidden = false;
}
update();
