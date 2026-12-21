import { createGame } from './game';
import { createScoringLab } from './roguelike/scoringLab';
import './style.css';

let game = createGame();
const ordinaryGame = game;
let scoringLab: ReturnType<typeof createScoringLab> | null = null;
let mode: 'ordinary' | 'lab' = 'ordinary';
const boardEl = document.querySelector('#board');
const statusEl = document.querySelector('#status');
const historyEl = document.querySelector('#history');
let selected = null;
let targets = [];
let pendingPromotion = null;
let focusedSquare = 'e2';
const pieceGlyph = { wk:'♔', wq:'♕', wr:'♖', wb:'♗', wn:'♘', wp:'♙', bk:'♚', bq:'♛', br:'♜', bb:'♝', bn:'♞', bp:'♟' };
const files = 'abcdefgh';
function update() {
  boardEl.replaceChildren();
  const rows = game.board();
  rows.forEach((row, r) => row.forEach((piece, c) => {
    const square = `${files[c]}${8-r}`;
    const button = document.createElement('button');
    button.className = `square ${(r+c)%2 ? 'dark':'light'}${square===selected?' selected':''}${targets.includes(square)?' target':''}`;
    button.type = 'button';
    if (mode === 'lab' && scoringLab?.breakdown) button.disabled = true;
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
function choose(square) {
  if (selected) {
    const choices = game.promotionChoices(selected, square);
    if (choices.length) { pendingPromotion = { from: selected, to: square }; showPromotion(); return; }
    const move = mode === 'lab' ? scoringLab!.move(selected, square) : game.move(selected, square);
    if (move) { selected = null; targets = []; update(); return; }
  }
  const piece = game.board().flat().find((p, i) => `${files[i%8]}${8-Math.floor(i/8)}`===square);
  if (piece && piece.color===game.turn()) { selected = square; targets = game.legalMoves(square).map(m=>m.to); }
  else { selected = null; targets = []; }
  update();
}
function showPromotion() {
  let dialog = document.querySelector<HTMLDivElement>('#promotion')!;
  dialog.hidden = false;
  document.querySelector('#promotion-options').replaceChildren();
  const color = game.turn();
  for (const type of ['q','r','b','n']) {
    const button = document.createElement('button'); button.type='button'; button.className='promotion-choice';
    button.setAttribute('aria-label', `Promote to ${({q:'queen',r:'rook',b:'bishop',n:'knight'})[type]}`);
    button.textContent = pieceGlyph[color+type]; button.addEventListener('click', () => completePromotion(type));
    document.querySelector('#promotion-options').append(button);
  }
  document.querySelector<HTMLButtonElement>('.promotion-choice')!.focus();
}
function completePromotion(type) {
  if (!pendingPromotion) return;
  game.move(pendingPromotion.from, pendingPromotion.to, type);
  pendingPromotion = null; selected = null; targets = [];
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true; update();
  document.querySelector<HTMLButtonElement>(`[data-square=\"${focusedSquare}\"]`)?.focus();
}

function renderLab() {
  const panel = document.querySelector<HTMLElement>('#lab-panel')!;
  panel.hidden = mode !== 'lab';
  document.querySelector<HTMLButtonElement>('#normal-mode')!.classList.toggle('active', mode === 'ordinary');
  document.querySelector<HTMLButtonElement>('#normal-mode')!.setAttribute('aria-pressed', String(mode === 'ordinary'));
  document.querySelector<HTMLButtonElement>('#lab-mode')!.classList.toggle('active', mode === 'lab');
  document.querySelector<HTMLButtonElement>('#lab-mode')!.setAttribute('aria-pressed', String(mode === 'lab'));
  if (mode !== 'lab' || !scoringLab) return;
  const score = scoringLab.breakdown;
  const upgrade = document.querySelector<HTMLButtonElement>('#lab-upgrade')!;
  const replay = document.querySelector<HTMLButtonElement>('#lab-replay')!;
  upgrade.disabled = !score || scoringLab.upgraded;
  replay.hidden = !score && !scoringLab.upgraded;
  if (score) {
    document.querySelector<HTMLElement>('#lab-breakdown')!.textContent =
      `Direct Check · level ${score.level}: category +${score.categoryBaseChips} chips` +
      (score.categoryLevelChips ? ` + level bonus ${score.categoryLevelChips}` : '') +
      `; provisional rook +${score.pieceChipTotal} chips = ${score.chips} chips × ${score.multiplier} = ${score.total} total.`;
    document.querySelector<HTMLElement>('#lab-instructions')!.textContent = scoringLab.upgraded
      ? 'Score recorded. Replay to see the upgraded category on the same legal check.'
      : 'Direct rook check scored. Apply the sample upgrade, then replay to compare.';
  } else if (scoringLab.upgraded) {
    document.querySelector<HTMLElement>('#lab-breakdown')!.textContent = 'Chaturanji raised Direct Check to level 2. Replay the sample to calculate the upgraded score.';
    document.querySelector<HTMLElement>('#lab-instructions')!.textContent = 'The category upgrade is retained for replay.';
  } else {
    document.querySelector<HTMLElement>('#lab-breakdown')!.textContent = 'No check scored yet. Direct Check starts at +5 chips ×1; the fixture rook adds provisional +6 chips.';
    document.querySelector<HTMLElement>('#lab-instructions')!.textContent = 'Legal sample position. Move the white rook from a1 to e1 to give a direct check.';
  }
}
function setMode(next: 'ordinary' | 'lab') {
  mode = next;
  if (next === 'ordinary') game = ordinaryGame;
  else { scoringLab ??= createScoringLab(); game = scoringLab.game; }
  selected = null; targets = []; pendingPromotion = null;
  document.querySelector<HTMLDivElement>('#promotion')!.hidden = true;
  update();
}
document.querySelector('#normal-mode')!.addEventListener('click', () => setMode('ordinary'));
document.querySelector('#lab-mode')!.addEventListener('click', () => setMode('lab'));
document.querySelector<HTMLButtonElement>('#lab-upgrade')!.addEventListener('click', () => {
  if (scoringLab?.upgradeWithChaturanji()) { game = scoringLab.game; selected = null; targets = []; update(); }
});
document.querySelector<HTMLButtonElement>('#lab-replay')!.addEventListener('click', () => {
  scoringLab?.replay(); game = scoringLab!.game; selected = null; targets = []; update();
});
document.querySelector('#undo').addEventListener('click', () => { game.undo(); selected=null; targets=[]; update(); });
document.addEventListener('keydown', (e) => { if (e.key==='Escape') { if (pendingPromotion) { pendingPromotion=null; document.querySelector<HTMLDivElement>('#promotion')!.hidden=true; } selected=null; targets=[]; update(); }
  if (pendingPromotion && ['q','r','b','n'].includes(e.key.toLowerCase())) completePromotion(e.key.toLowerCase());
  const target = e.target as HTMLElement;
  if (!pendingPromotion && target.matches('.square') && ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
    e.preventDefault(); const square=target.dataset.square; const file=square.charCodeAt(0)-97, rank=Number(square[1]);
    const [df,dr]=e.key==='ArrowLeft'?[-1,0]:e.key==='ArrowRight'?[1,0]:e.key==='ArrowUp'?[0,1]:[0,-1];
    const f=Math.max(0,Math.min(7,file+df)), r=Math.max(1,Math.min(8,rank+dr));
    document.querySelector<HTMLButtonElement>(`[data-square=\"${String.fromCharCode(97+f)}${r}\"]`)?.focus();
  } });
update();
