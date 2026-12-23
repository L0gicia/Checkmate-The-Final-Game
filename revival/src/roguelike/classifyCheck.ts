import { Chess, type Move, type Square } from 'chess.js';

export type CheckTag = 'direct' | 'capture' | 'discovered' | 'double' | 'promotion' | 'castling' | 'en-passant' | 'cross' | 'disambiguated-single' | 'disambiguated-double';
type LegalMoveInput = { from: Square; to: Square; promotion?: 'q' | 'r' | 'b' | 'n' };
type ClassifiedMove = {
  move: Move;
  checkers: Square[];
  tags: CheckTag[];
};
export type CheckClassification =
  | { status: 'invalid-position'; tags: [] }
  | { status: 'illegal'; tags: [] }
  | { status: 'no-check'; move: Move; tags: [] }
  | ({ status: 'check' } & ClassifiedMove);

/** Classify a legal move by inspecting a private chess.js copy of beforeFen. */
export function classifyCheckMove(beforeFen: string, input: LegalMoveInput): CheckClassification {
  let position: Chess;
  try { position = new Chess(beforeFen); }
  catch { return { status: 'invalid-position', tags: [] }; }

  const answeredExistingCheck = position.turn() === 'w' && position.isCheck();
  const movingColor = position.turn();
  const ownKing = position.findPiece({ type: 'k', color: movingColor })[0];
  const existingAttackers = ownKing ? position.attackers(ownKing, movingColor === 'w' ? 'b' : 'w') : [];
  let move: Move | null;
  try { move = position.move(input); }
  catch { return { status: 'illegal', tags: [] }; }
  if (!move) return { status: 'illegal', tags: [] };
  if (!position.isCheck()) return { status: 'no-check', move, tags: [] };

  const defendingColor = position.turn();
  const kingSquare = position.findPiece({ type: 'k', color: defendingColor })[0];
  if (!kingSquare) return { status: 'invalid-position', tags: [] };
  const checkers = position.attackers(kingSquare, move.color);
  const tags: CheckTag[] = [];
  const movedDestinations: Square[] = [move.to];
  const kingsideCastle = move.isKingsideCastle();
  const queensideCastle = move.isQueensideCastle();
  if (kingsideCastle || queensideCastle) {
    const rank = move.color === 'w' ? '1' : '8';
    movedDestinations.push(`${kingsideCastle ? 'f' : 'd'}${rank}` as Square);
  }
  const movedPieceChecks = checkers.some((square) => movedDestinations.includes(square));
  const revealedCheckerExists = checkers.some((square) => !movedDestinations.includes(square));

  if (movedPieceChecks) tags.push('direct');
  if (move.isCapture() || move.isEnPassant()) tags.push('capture');
  if (revealedCheckerExists) tags.push('discovered');
  if (checkers.length >= 2) tags.push('double');
  if (move.isPromotion()) tags.push('promotion');
  if (move.isKingsideCastle() || move.isQueensideCastle()) tags.push('castling');
  if (move.isEnPassant()) tags.push('en-passant');
  // Cross means interposing on a pre-existing slider check while giving check.
  const interposes = answeredExistingCheck && existingAttackers.some((attacker) => {
    const checkingPiece = position.get(attacker);
    if (!checkingPiece || !['b', 'r', 'q'].includes(checkingPiece.type)) return false;
    const df = Math.sign(move.to.charCodeAt(0) - attacker.charCodeAt(0));
    const dr = Math.sign(Number(move.to[1]) - Number(attacker[1]));
    const diagonal = Math.abs(move.to.charCodeAt(0) - attacker.charCodeAt(0)) === Math.abs(Number(move.to[1]) - Number(attacker[1]));
    const aligned = checkingPiece.type === 'q' ? (df === 0 || dr === 0 || diagonal) : checkingPiece.type === 'r' ? (df === 0 || dr === 0) : diagonal;
    if (!aligned || move.to === attacker || move.to === ownKing) return false;
    let file = attacker.charCodeAt(0) + df; let rank = Number(attacker[1]) + dr;
    while (`${String.fromCharCode(file)}${rank}` !== ownKing) {
      if (`${String.fromCharCode(file)}${rank}` === move.to) return true;
      file += df; rank += dr;
    }
    return false;
  });
  if (interposes) tags.push('cross');

  const sanMatch = move.san.match(/^([NBRQ])([a-h]?[1-8]?)(x?)([a-h][1-8])(?:[+#])?$/);
  if (sanMatch?.[2]) tags.push(sanMatch[2].length === 1 ? 'disambiguated-single' : 'disambiguated-double');

  return { status: 'check', move, checkers, tags };
}
