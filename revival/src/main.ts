import { createGame } from './game';
import './style.css';

const game = createGame();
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
    button.type = 'button'; button.setAttribute('aria-label', `${square}${piece ? ` ${piece.color==='w'?'White':'Black'} ${piece.type}`:''}`);
    button.dataset.square = square;
    if (piece) button.textContent = pieceGlyph[piece.color+piece.type];
    button.addEventListener('click', () => { focusedSquare = square; choose(square); });
    boardEl.append(button);
  }));
  const outcome = game.outcome();
  statusEl.textContent = outcome === 'checkmate' ? `${game.turn()==='w'?'Black':'White'} wins by checkmate` : outcome ? `Game drawn by ${outcome}` : `${game.turn()==='w'?'White':'Black'} to move${game.inCheck()?' — check':''}`;
  historyEl.textContent = game.history().join('  ') || 'Moves appear here';
  document.querySelector<HTMLButtonElement>('#undo')!.disabled = game.history().length === 0;
}
function choose(square) {
  if (selected) {
    const choices = game.promotionChoices(selected, square);
    if (choices.length) { pendingPromotion = { from: selected, to: square }; showPromotion(); return; }
    const move = game.move(selected, square);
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
