import { createGame } from './game';
import { createScoringChallenge } from './roguelike/scoringLab';
import './style.css';

let game = createGame();
const ordinaryGame = game;
let challenge: ReturnType<typeof createScoringChallenge> | null = null;
let mode: 'ordinary' | 'lab' = 'ordinary';
const boardEl = document.querySelector<HTMLElement>('#board')!;
const statusEl = document.querySelector<HTMLElement>('#status')!;
const historyEl = document.querySelector<HTMLElement>('#history')!;
let selected: string | null = null;
let targets: string[] = [];
let pendingPromotion: { from: string; to: string } | null = null;
let focusedSquare = 'e2';
const pieceGlyph: Record<string,string> = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
const files = 'abcdefgh';

function update() {
  boardEl.replaceChildren();
  game.board().forEach((row, r) => row.forEach((piece, c) => {
    const square = `${files[c]}${8-r}`;
    const button = document.createElement('button');
    button.className = `square ${(r+c)%2 ? 'dark':'light'}${square===selected?' selected':''}${targets.includes(square)?' target':''}`;
    button.type = 'button';
    if (mode === 'lab' && challenge?.state.result) button.disabled = true;
    button.setAttribute('aria-label', `${square}${piece ? ` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}`);
    button.dataset.square = square;
    if (piece) button.textContent = pieceGlyph[piece.color+piece.type];
    button.addEventListener('click', () => { focusedSquare = square; choose(square); });
    boardEl.append(button);
  }));
  const outcome = game.outcome();
  statusEl.textContent = outcome === 'checkmate' ? `${game.turn()==='w'?'Black':'White'} wins by checkmate` : outcome ? `Game drawn by ${outcome}` : `${game.turn()==='w'?'White':'Black'} to move${game.inCheck()?' — check':''}`;
  historyEl.textContent = game.history().join('  ') || 'Moves appear here';
  document.querySelector<HTMLButtonElement>('#undo')!.disabled = game.history().length === 0 || mode === 'lab';
  renderLab();
}
function choose(square: string) {
  if (selected) {
    const choices = game.promotionChoices(selected, square);
    if (choices.length) { pendingPromotion = { from: selected, to: square }; showPromotion(); return; }
    const move = mode === 'lab' ? challenge!.move(selected as never, square as never) : game.move(selected, square);
    if (move) { selected = null; targets = []; update(); return; }
  }
  const piece = game.board().flat().find((p, i) => `${files[i%8]}${8-Math.floor(i/8)}`===square);
  if (piece && piece.color===game.turn() && !(mode === 'lab' && challenge?.state.result)) { selected = square; targets = game.legalMoves(square).map(m=>m.to); }
  else { selected = null; targets = []; }
  update();
}
function showPromotion() {
  const dialog = document.querySelector<HTMLDivElement>('#promotion')!;
  dialog.hidden = false;
  document.querySelector<HTMLElement>('#promotion-options')!.replaceChildren();
  const color = game.turn();
  for (const type of ['q','r','b','n']) {
    const button = document.createElement('button'); button.type='button'; button.className='promotion-choice';
    button.setAttribute('aria-label', `Promote to ${{q:'queen',r:'rook',b:'bishop',n:'knight'}[type]}`);
    button.textContent = pieceGlyph[color+type]; button.addEventListener('click', () => completePromotion(type as 'q'|'r'|'b'|'n'));
    document.querySelector<HTMLElement>('#promotion-options')!.append(button);
  }
  document.querySelector<HTMLButtonElement>('.promotion-choice')!.focus();
}
function completePromotion(type: 'q'|'r'|'b'|'n') {
  if (!pendingPromotion) return;
  if (mode === 'lab') challenge!.move(pendingPromotion.from as never, pendingPromotion.to as never, type);
  else game.move(pendingPromotion.from, pendingPromotion.to, type);
  pendingPromotion = null; selected = null; targets = [];
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true; update();
  document.querySelector<HTMLButtonElement>(`[data-square="${focusedSquare}"]`)?.focus();
}
function renderLab() {
  const panel = document.querySelector<HTMLElement>('#lab-panel')!;
  panel.hidden = mode !== 'lab';
  document.querySelector<HTMLButtonElement>('#normal-mode')!.classList.toggle('active', mode === 'ordinary');
  document.querySelector<HTMLButtonElement>('#normal-mode')!.setAttribute('aria-pressed', String(mode === 'ordinary'));
  document.querySelector<HTMLButtonElement>('#lab-mode')!.classList.toggle('active', mode === 'lab');
  document.querySelector<HTMLButtonElement>('#lab-mode')!.setAttribute('aria-pressed', String(mode === 'lab'));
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
  document.querySelector<HTMLElement>('#lab-instructions')!.textContent = `Round ${state.round} of ${state.rounds} · ${state.title}. ${state.cue}`;
  document.querySelector<HTMLElement>('#lab-policy')!.textContent = state.policyDescription;
  const score = state.result;
  document.querySelector<HTMLElement>('#lab-breakdown')!.textContent = score
    ? `${state.finished ? 'Challenge complete. ' : ''}${score.category} level ${score.level}: ${score.categoryBaseChips} base chips + ${score.categoryLevelChips} level chips + ${score.pieceChipTotal} provisional piece chips = ${score.chips} × ${score.multiplier} = ${score.total}. Run total: ${state.total}${state.finished ? '. Restart to play again.' : '.'}`
    : state.finished ? `Challenge complete. Final chips × multiplier total: ${state.total}.` : `Run total: ${state.total}. Make the highlighted check with the legal move cue above.`;
}
function setMode(next: 'ordinary' | 'lab') {
  mode = next;
  if (next === 'ordinary') game = ordinaryGame;
  else { challenge ??= createScoringChallenge(); game = challenge.game; }
  selected = null; targets = []; pendingPromotion = null;
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  update();
}
document.querySelector('#normal-mode')!.addEventListener('click', () => setMode('ordinary'));
document.querySelector('#lab-mode')!.addEventListener('click', () => setMode('lab'));
document.querySelector<HTMLButtonElement>('#lab-upgrade')!.addEventListener('click', () => {
  const name = document.querySelector<HTMLSelectElement>('#lab-upgrade-category')!.value;
  if (challenge?.upgradeCategory(name)) update();
});
document.querySelector<HTMLButtonElement>('#lab-next')!.addEventListener('click', () => { if (challenge?.nextRound()) { game = challenge.game; selected = null; targets = []; update(); } });
document.querySelector<HTMLButtonElement>('#lab-reset')!.addEventListener('click', () => { challenge?.reset(); game = challenge!.game; selected = null; targets = []; update(); });
document.querySelector('#undo')!.addEventListener('click', () => { game.undo(); selected=null; targets=[]; update(); });
document.addEventListener('keydown', (e) => {
  if (e.key==='Escape') { if (pendingPromotion) { pendingPromotion=null; document.querySelector<HTMLDivElement>('#promotion')!.hidden=true; } selected=null; targets=[]; update(); }
  if (pendingPromotion && ['q','r','b','n'].includes(e.key.toLowerCase())) completePromotion(e.key.toLowerCase() as 'q'|'r'|'b'|'n');
  const target = e.target as HTMLElement;
  if (!pendingPromotion && target.matches('.square') && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault(); const square=target.dataset.square!; const file=square.charCodeAt(0)-97, rank=Number(square[1]);
    const [df,dr]=e.key==='ArrowLeft'?[-1,0]:e.key==='ArrowRight'?[1,0]:e.key==='ArrowUp'?[0,1]:[0,-1];
    const f=Math.max(0,Math.min(7,file+df)), r=Math.max(1,Math.min(8,rank+dr));
    document.querySelector<HTMLButtonElement>(`[data-square="${String.fromCharCode(97+f)}${r}"]`)?.focus();
  }
});
update();
