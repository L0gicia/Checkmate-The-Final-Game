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
  // A Cross Check is an answer to the opponent's existing check that gives
  // check back on the same legal move. It is an independent descriptive tag.
  // Capture of a checking piece is not an interposition. Cross requires a
  // non-capturing move that answers the existing line and itself checks.
  if (answeredExistingCheck && !move.isCapture() && !move.isEnPassant() && movedPieceChecks) tags.push('cross');

  // SAN disambiguation is the legal-move rule: count same-type alternatives
  // to the destination before the move, then retain the discriminator width.
  const alternatives = position.moves({ verbose: true }).filter((candidate) => candidate.to === move!.to && candidate.piece === move!.piece && candidate.from !== move!.from);
  if (alternatives.length) {
    const fileUnique = alternatives.every((candidate) => candidate.from[0] !== move!.from[0]);
    const rankUnique = alternatives.every((candidate) => candidate.from[1] !== move!.from[1]);
    tags.push(fileUnique || rankUnique ? 'disambiguated-single' : 'disambiguated-double');
  }

  return { status: 'check', move, checkers, tags };
}
