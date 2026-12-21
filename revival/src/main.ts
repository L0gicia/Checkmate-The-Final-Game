import { type Square } from 'chess.js';
import { createGame } from './game';
import { ANTE_ENGINE_CONFIGS, getAnteEngineConfig } from './engine/anteStrength';
import { UciEngine, type WorkerLike } from './engine/uciEngine';
import { createScoringChallenge } from './roguelike/scoringLab';
import { MOVES_PER_ANTE, leaveShop, purchaseShopOffer, createAnteRun, recordEngineOutcome, recordPlayerMove, scorePlayerCheck, overlapPolicyDescription, type AnteRun } from './roguelike/anteRun';
import './style.css';

let mode: 'solo' | 'practice' | 'lab' = 'solo';
let soloGame = createGame();
let practiceGame = createGame();
let challenge: ReturnType<typeof createScoringChallenge> | null = null;
let game = soloGame;
let run: AnteRun = createAnteRun();
let engine: UciEngine | null = null;
let engineReady = false;
let engineBusy = false;
let engineError: string | null = null;
let engineMessage = 'Loading the local Stockfish engine…';
let soloEpoch = 0;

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
        const score = scorePlayerCheck(beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q'|'r'|'b'|'n'|undefined }, run.levels, run.rookChipBonus);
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
  const config = getAnteEngineConfig(run.ante);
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

function leaveAnteShop() {
  const nextRun = leaveShop(run);
  if (nextRun === run) return;
  soloEpoch += 1;
  void engine?.stop();
  run = nextRun;
  soloGame = createGame();
  game = soloGame;
  engineError = null;
  engineMessage = run.message;
  selected = null; targets = []; pendingPromotion = null;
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
  const hud = document.querySelector<HTMLElement>('#run-hud')!;
  hud.hidden = mode !== 'solo';
  if (mode !== 'solo') return;
  const config = getAnteEngineConfig(run.ante);
  document.querySelector<HTMLElement>('#ante-heading')!.textContent = `Ante ${run.ante} of ${ANTE_ENGINE_CONFIGS.length}`;
  document.querySelector<HTMLElement>('#run-hud-heading')!.textContent = `Ante ${run.ante} of ${ANTE_ENGINE_CONFIGS.length} · score quota`;
  document.querySelector<HTMLElement>('#run-progress-text')!.textContent = `Score: ${run.score} of ${run.goal} chips`;
  const meter = document.querySelector<HTMLProgressElement>('#run-progress-meter')!;
  meter.max = run.goal;
  meter.value = Math.min(run.score, run.goal);
  document.querySelector<HTMLElement>('#run-move-text')!.textContent = `White moves remaining: ${run.movesLeft} of ${MOVES_PER_ANTE}`;
  const liveStatus = document.querySelector<HTMLElement>('#run-live-status')!;
  const phaseMessage = run.phase === 'shop' ? `Ante ${run.ante} cleared. Cash-out and shop are open.`
    : run.phase === 'won' ? 'Run complete. You won.'
    : run.phase === 'lost' ? 'Run lost. Restart is available.'
    : run.score >= run.goal ? `Quota reached (${run.score} of ${run.goal}); waiting for Stockfish’s reply.`
    : run.message;
  liveStatus.textContent = phaseMessage;
  document.querySelector<HTMLElement>('#engine-strength')!.textContent = `${config.tierName}: UCI Skill Level ${config.skillLevel}/20, UCI_LimitStrength off; bounded ${config.moveTimeMs} ms search (named, uncalibrated tier).`;
  document.querySelector<HTMLElement>('#engine-message')!.textContent = engineMessage;
  document.querySelector<HTMLElement>('#run-score')!.textContent = `Round score: ${run.score} / ${run.goal} chips · ${run.movesLeft} player moves left`;
  document.querySelector<HTMLElement>('#run-policy')!.textContent = overlapPolicyDescription;
  document.querySelector<HTMLElement>('#run-breakdown')!.textContent = run.lastScore
    ? `${run.lastScore.category} level ${run.lastScore.level}: ${run.lastScore.categoryBaseChips} base + ${run.lastScore.categoryLevelChips} level + ${run.lastScore.pieceChipTotal} provisional piece chips = ${run.lastScore.chips} × ${run.lastScore.multiplier} = ${run.lastScore.total}.`
    : 'Make a legal checking move to score. Checkmate clears the ante immediately.';
  const shopPanel = document.querySelector<HTMLElement>('#shop-panel')!;
  shopPanel.hidden = run.phase !== 'shop';
  document.querySelector<HTMLElement>('#engine-strength')!.hidden = run.phase === 'shop' || run.phase === 'won' || run.phase === 'lost';
  document.querySelector<HTMLElement>('.lab-guidance')!.hidden = run.phase === 'shop' || run.phase === 'won' || run.phase === 'lost';
  document.querySelector<HTMLElement>('#run-rule-guidance')!.hidden = run.phase === 'shop' || run.phase === 'won' || run.phase === 'lost';
  document.querySelector<HTMLElement>('#run-policy')!.hidden = run.phase === 'shop' || run.phase === 'won' || run.phase === 'lost';
  document.querySelector<HTMLElement>('#run-breakdown')!.hidden = run.phase === 'shop' || run.phase === 'won' || run.phase === 'lost';
  document.querySelector<HTMLElement>('#run-score')!.hidden = true;
  document.querySelector<HTMLElement>('#shop-cash')!.textContent = `Cash: $${run.cash} · this ante paid out $${run.cashOut} (separate from ${run.score} chips).`;
  document.querySelector<HTMLElement>('#shop-message')!.textContent = run.message;
  const offers = document.querySelector<HTMLElement>('#shop-offers')!;
  offers.replaceChildren(...run.offers.map((offer) => {
    const card = document.createElement('article'); card.className = 'shop-offer';
    const title = document.createElement('strong'); title.textContent = `${offer.name} · $${offer.price}`;
    const description = document.createElement('p'); description.textContent = offer.description;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'undo';
    const bought = run.purchasedThisShop.includes(offer.id);
    const owned = offer.kind === 'rook-bonus' && run.rookChipBonus > 0;
    button.textContent = bought ? 'Bought this shop' : owned ? 'Already owned' : `Buy for $${offer.price}`;
    button.disabled = bought || owned || run.cash < offer.price;
    button.addEventListener('click', () => { run = purchaseShopOffer(run, offer.id); update(); });
    card.append(title, description, button); return card;
  }));
  const leave = document.querySelector<HTMLButtonElement>('#leave-shop')!;
  leave.textContent = run.ante === 2 ? 'Finish Run' : 'Decline offers · start Ante 2';
  leave.disabled = run.phase !== 'shop';
  document.querySelector<HTMLButtonElement>('#restart-run')!.textContent = run.phase === 'won' || run.phase === 'lost' ? 'Play again' : 'Restart run';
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
document.querySelector<HTMLButtonElement>('#leave-shop')!.addEventListener('click', leaveAnteShop);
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
