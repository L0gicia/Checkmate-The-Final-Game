import { Chess, type PieceSymbol, type Square } from 'chess.js';

export type ArmyPieceStatus = 'deployed' | 'reserve' | 'captured' | 'destroyed' | 'sold';
export interface PieceInstance {
  id: string;
  type: PieceSymbol;
  baseChips: number;
  modifierIds: string[];
  status: ArmyPieceStatus;
  acquisitionPrice: number;
  sellPrice: number;
  provenance: 'starter' | 'market' | 'clone';
  editionId?: 'tempered' | 'glass' | 'plastic';
  auraId?: 'natural' | 'laminated';
  headId?: 'red';
}
export interface Army {
  pieces: Record<string, PieceInstance>;
  lineup: Partial<Record<Square, string>>;
  reserveIds: string[];
  capturedIds: string[];
  destroyedIds: string[];
  soldIds: string[];
  rosterCapacity: number;
  deployCapacity: number;
  nextSerial: number;
}
export const ARMY_ROSTER_CAP = 24;
export const ARMY_DEPLOY_CAP = 16;
export const PIECE_BASE_CHIPS: Readonly<Record<PieceSymbol, number>> = { p: 2, n: 4, b: 4, r: 6, q: 8, k: 4 };
export const TEMPERED_ROOK = { definitionId: 'tempered-rook', type: 'r' as const, baseChips: 9, modifierIds: ['tempered'], price: 8, sellPrice: 4, displayName: 'Tempered Rook' } as const;

function initialArmy(): Army {
  const lineup: Partial<Record<Square, string>> = {};
  const pieces: Record<string, PieceInstance> = {};
  const back: PieceSymbol[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let file = 0; file < 8; file++) {
    const f = String.fromCharCode(97 + file);
    for (const [square, type] of [[`${f}1` as Square, back[file]], [`${f}2` as Square, 'p' as PieceSymbol]] as const) {
      const id = `white:${type}:${square}`;
      pieces[id] = { id, type, baseChips: PIECE_BASE_CHIPS[type], modifierIds: [], status: 'deployed', acquisitionPrice: 0, sellPrice: 0, provenance: 'starter' };
      lineup[square] = id;
    }
  }
  return { pieces, lineup, reserveIds: [], capturedIds: [], destroyedIds: [], soldIds: [], rosterCapacity: ARMY_ROSTER_CAP, deployCapacity: ARMY_DEPLOY_CAP, nextSerial: 17 };
}
export function createInitialArmy(): Army { return initialArmy(); }
/** Restore encounter-start status while preserving the persistent roster/layout. */
export function armyAtEncounterStart(army: Army): Army {
  const pieces = { ...army.pieces };
  for (const id of army.capturedIds) if (pieces[id]?.status === 'captured') pieces[id] = { ...pieces[id], status: 'deployed' };
  return { ...army, pieces, capturedIds: [] };
}
export function rosterCount(army: Army): number { return Object.values(army.pieces).filter((piece) => piece.status !== 'sold' && piece.status !== 'destroyed').length; }
export function deployedCount(army: Army): number { return Object.keys(army.lineup).length; }
export function activeBoardIds(army: Army, encounterIndex: number): Record<string, string> {
  const ids: Record<string, string> = {};
  for (const [square, id] of Object.entries(army.lineup)) if (id) ids[square] = id;
  for (let file = 0; file < 8; file++) {
    const f = String.fromCharCode(97 + file);
    ids[`${f}8`] = `black:${encounterIndex}:back:${f}8`;
    ids[`${f}7`] = `black:${encounterIndex}:pawn:${f}7`;
  }
  return ids;
}

export function validateArmy(army: Army): { valid: true } | { valid: false; reason: string } {
  if (!army || !army.pieces || !army.lineup || !Array.isArray(army.reserveIds) || !Array.isArray(army.capturedIds) || !Array.isArray(army.destroyedIds) || !Array.isArray(army.soldIds) || !Number.isInteger(army.rosterCapacity) || army.rosterCapacity < 1 || !Number.isInteger(army.deployCapacity) || army.deployCapacity < 2 || !Number.isInteger(army.nextSerial) || army.nextSerial < 1) return { valid: false, reason: 'Army structure or capacity is invalid.' };
  const ids = Object.keys(army.pieces);
  if (ids.length !== new Set(ids).size || Object.entries(army.pieces).some(([id, piece]) => id !== piece.id)) return { valid: false, reason: 'Piece instance IDs must be unique and match their records.' };
  if (Object.values(army.pieces).some((piece) => !piece || !['p','n','b','r','q','k'].includes(piece.type) || !['deployed','reserve','captured','destroyed','sold'].includes(piece.status) || !Array.isArray(piece.modifierIds) || piece.modifierIds.some((id) => typeof id !== 'string') || !['starter','market','clone'].includes(piece.provenance) || !Number.isSafeInteger(piece.baseChips) || piece.baseChips < 0 || !Number.isFinite(piece.acquisitionPrice) || piece.acquisitionPrice < 0 || !Number.isFinite(piece.sellPrice) || piece.sellPrice < 0 || (piece.editionId !== undefined && !['tempered','glass','plastic'].includes(piece.editionId)) || (piece.auraId !== undefined && !['natural','laminated'].includes(piece.auraId)) || (piece.headId !== undefined && piece.headId !== 'red'))) return { valid: false, reason: 'Piece data contains an invalid type, state, modifier slot or price/value.' };
  if (Object.entries(army.lineup).some(([square, id]) => !/^[a-h][12]$/.test(square) || typeof id !== 'string' || !id)) return { valid: false, reason: 'Lineup contains an invalid square or piece ID.' };
  if ([...army.reserveIds, ...army.capturedIds, ...army.destroyedIds, ...army.soldIds].some((id) => typeof id !== 'string' || !id)) return { valid: false, reason: 'Army state lists contain an invalid piece ID.' };
  if (rosterCount(army) > army.rosterCapacity) return { valid: false, reason: `Roster cap ${army.rosterCapacity} exceeded.` };
  if (deployedCount(army) > army.deployCapacity) return { valid: false, reason: `Deploy cap ${army.deployCapacity} exceeded.` };
  if (new Set(army.reserveIds).size !== army.reserveIds.length || new Set(army.destroyedIds).size !== army.destroyedIds.length || new Set(army.soldIds).size !== army.soldIds.length) return { valid: false, reason: 'Army status lists contain duplicate IDs.' };
  if (new Set(army.capturedIds).size !== army.capturedIds.length) return { valid: false, reason: 'Captured piece IDs contain duplicates.' };
  const pieceSerials = ids.filter((id) => /^piece:\d+$/.test(id)).map((id) => Number(id.slice(6)));
  if (pieceSerials.some((serial) => !Number.isSafeInteger(serial) || serial < 1) || Math.max(0, ...pieceSerials) >= army.nextSerial) return { valid: false, reason: 'Next piece-instance serial would reuse an existing ID.' };
  for (const id of army.reserveIds) if (!army.pieces[id] || army.pieces[id].status !== 'reserve') return { valid: false, reason: `Invalid reserve ID ${id}.` };
  for (const id of army.destroyedIds) if (!army.pieces[id] || army.pieces[id].status !== 'destroyed') return { valid: false, reason: `Invalid destroyed ID ${id}.` };
  for (const id of army.soldIds) if (!army.pieces[id] || army.pieces[id].status !== 'sold') return { valid: false, reason: `Invalid sold ID ${id}.` };
  const squares = Object.keys(army.lineup);
  if (squares.length !== new Set(squares).size) return { valid: false, reason: 'Two army pieces cannot occupy one square.' };
  const idsInLineup = squares.map((square) => army.lineup[square as Square]!);
  if (new Set(idsInLineup).size !== idsInLineup.length) return { valid: false, reason: 'A piece instance cannot occupy two squares.' };
  for (const piece of Object.values(army.pieces)) {
    const inLineup = idsInLineup.filter((id) => id === piece.id).length;
    const inReserve = army.reserveIds.filter((id) => id === piece.id).length;
    const inDestroyed = army.destroyedIds.filter((id) => id === piece.id).length;
    const inSold = army.soldIds.filter((id) => id === piece.id).length;
    const inCaptured = army.capturedIds.filter((id) => id === piece.id).length;
    if (piece.status === 'deployed' && (inLineup !== 1 || inReserve + inCaptured + inDestroyed + inSold !== 0) || piece.status === 'captured' && (inLineup !== 1 || inCaptured !== 1) || piece.status === 'reserve' && (inReserve !== 1 || inLineup + inCaptured + inDestroyed + inSold !== 0) || piece.status === 'destroyed' && (inDestroyed !== 1 || inLineup + inReserve + inCaptured + inSold !== 0) || piece.status === 'sold' && (inSold !== 1 || inLineup + inReserve + inCaptured + inDestroyed !== 0)) return { valid: false, reason: `Piece ${piece.id} does not match its status list.` };
  }
  const kings = Object.values(army.pieces).filter((piece) => piece?.type === 'k');
  if (kings.length !== 1 || kings[0].status !== 'deployed' || idsInLineup.filter((id) => id === kings[0]?.id).length !== 1) return { valid: false, reason: 'Army must keep exactly one deployed, unsold king.' };
  for (const squareText of squares) {
    const square = squareText as Square;
    const piece = army.pieces[army.lineup[square]!];
    if (!piece || piece.status === 'reserve' || piece.status === 'destroyed' || piece.status === 'sold') return { valid: false, reason: `Lineup references unavailable piece at ${square}.` };
    if (square[1] !== '1' && square[1] !== '2') return { valid: false, reason: 'White deployment is limited to ranks 1 and 2.' };
    if (piece.type === 'k' && square[1] !== '1') return { valid: false, reason: 'King must start on rank 1.' };
    if (piece.type === 'p' && square[1] !== '2') return { valid: false, reason: 'Pawns must start on rank 2.' };
  }
  if (idsInLineup.length < 2) return { valid: false, reason: 'Deploy at least one non-king piece with the king.' };
  return { valid: true };
}

export function buildEncounterPosition(army: Army, encounterIndex: number): { valid: true; fen: string; boardIds: Record<string, string> } | { valid: false; reason: string } {
  const validation = validateArmy(army);
  if ('reason' in validation) return { valid: false, reason: validation.reason };
  const board: Partial<Record<Square, PieceSymbol>> = {};
  for (let file = 0; file < 8; file++) {
    const f = String.fromCharCode(97 + file);
    board[`${f}8` as Square] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'][file] as PieceSymbol;
    board[`${f}7` as Square] = 'p';
    const id = army.lineup[`${f}1` as Square]; if (id) board[`${f}1` as Square] = army.pieces[id].type;
    const pawnId = army.lineup[`${f}2` as Square]; if (pawnId) board[`${f}2` as Square] = army.pieces[pawnId].type;
  }
  let rights = 'kq';
  if (army.lineup.e1 && army.pieces[army.lineup.e1]?.type === 'k') {
    if (army.lineup.h1 && army.pieces[army.lineup.h1]?.type === 'r') rights += 'K';
    if (army.lineup.a1 && army.pieces[army.lineup.a1]?.type === 'r') rights += 'Q';
  }
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''; let empty = 0;
    for (let file = 0; file < 8; file++) {
      const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
      const piece = board[square];
      if (!piece) empty++;
      else { if (empty) row += empty; empty = 0; row += rank >= 7 ? piece : piece.toUpperCase(); }
    }
    if (empty) row += empty;
    rows.push(row);
  }
  const fen = `${rows.join('/')} w ${rights} - 0 1`;
  try {
    const chess = new Chess(fen);
    const whiteKing = Object.entries(army.lineup).find(([, id]) => army.pieces[id!]?.type === 'k')?.[0] as Square;
    if (chess.attackers(whiteKing, 'b').length || chess.attackers('e8', 'w').length) return { valid: false, reason: 'This lineup puts a king in check before play; arrange it again.' };
  } catch { return { valid: false, reason: 'Chess rules rejected this starting lineup.' }; }
  return { valid: true, fen, boardIds: activeBoardIds(army, encounterIndex) };
}

export function benchPiece(army: Army, id: string): { army: Army } | { error: string } {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'deployed') return { error: 'Only an active deployed piece can be benched.' };
  if (piece.type === 'k') return { error: 'The king must stay deployed.' };
  if (deployedCount(army) <= 2) return { error: 'Keep the king and at least one other piece deployed.' };
  const lineup = { ...army.lineup };
  for (const square of Object.keys(lineup) as Square[]) if (lineup[square] === id) delete lineup[square];
  return { army: { ...army, lineup, pieces: { ...army.pieces, [id]: { ...piece, status: 'reserve' } }, reserveIds: [...army.reserveIds, id] } };
}

export function legalDeploySquares(army: Army, id: string): Square[] {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'reserve' || deployedCount(army) >= army.deployCapacity) return [];
  const ranks = piece.type === 'p' ? ['2'] : piece.type === 'k' ? ['1'] : ['1', '2'];
  const legal: Square[] = [];
  for (const rank of ranks) for (let file = 0; file < 8; file++) {
    const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
    if (army.lineup[square]) continue;
    const lineup = { ...army.lineup, [square]: id };
    const trial: Army = { ...army, lineup, reserveIds: army.reserveIds.filter((candidate) => candidate !== id), pieces: { ...army.pieces, [id]: { ...piece, status: 'deployed' } } };
    if (buildEncounterPosition(trial, 0).valid) legal.push(square);
  }
  return legal;
}
export function firstLegalDeploySquare(army: Army, id: string): Square | null { return legalDeploySquares(army, id)[0] ?? null; }

export function deployPiece(army: Army, id: string, square: Square): { army: Army } | { error: string } {
  if (!legalDeploySquares(army, id).includes(square)) return { error: 'That square is not an available legal deployment slot.' };
  if (army.lineup[square]) return { error: `${square} is occupied.` };
  const piece = army.pieces[id];
  const lineup = { ...army.lineup, [square]: id };
  const next: Army = { ...army, lineup, reserveIds: army.reserveIds.filter((candidate) => candidate !== id), pieces: { ...army.pieces, [id]: { ...piece, status: 'deployed' } } };
  return buildEncounterPosition(next, 0).valid ? { army: next } : { error: 'Chess rules rejected that deployment.' };
}

/** Move a deployed White piece to another legal setup square, swapping with an occupied White square when valid. */
export function repositionDeployedPiece(army: Army, id: string, square: Square): { army: Army; from: Square; swappedId?: string } | { error: string } {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'deployed') return { error: 'Select a deployed army piece to move.' };
  const from = (Object.entries(army.lineup).find(([, pieceId]) => pieceId === id)?.[0] ?? '') as Square;
  if (!from) return { error: 'This piece has no deployment square.' };
  if (from === square) return { error: 'That piece is already on this square.' };
  if (!/^[a-h][12]$/.test(square)) return { error: 'White setup moves stay on ranks 1 and 2.' };
  if (piece.type === 'p' && square[1] !== '2') return { error: 'Pawns must stay on rank 2 during setup.' };
  if (piece.type === 'k' && square[1] !== '1') return { error: 'The king must stay on rank 1.' };

  const occupantId = army.lineup[square];
  const lineup = { ...army.lineup };
  if (occupantId) {
    const occupant = army.pieces[occupantId];
    if (!occupant || occupant.status !== 'deployed') return { error: 'That square is not occupied by a deployed army piece.' };
    if (occupant.type === 'p' && from[1] !== '2') return { error: 'A pawn cannot be swapped onto rank 1.' };
    if (occupant.type === 'k' && from[1] !== '1') return { error: 'The king must stay on rank 1.' };
    lineup[from] = occupantId;
    lineup[square] = id;
  } else {
    delete lineup[from];
    lineup[square] = id;
  }
  const next = { ...army, lineup };
  const validation = validateArmy(next);
  if ('reason' in validation) return { error: validation.reason };
  const position = buildEncounterPosition(next, 0);
  if ('reason' in position) return { error: position.reason };
  return { army: next, from, ...(occupantId ? { swappedId: occupantId } : {}) };
}

export function recoverCapturedPieces(army: Army): { army: Army; recoveredIds: string[] } {
  const recoveredIds = army.capturedIds.filter((id) => army.pieces[id]?.status === 'captured');
  if (!recoveredIds.length) return { army, recoveredIds };
  const pieces = { ...army.pieces };
  for (const id of recoveredIds) pieces[id] = { ...pieces[id], status: 'deployed' };
  return { army: { ...army, pieces, capturedIds: [] }, recoveredIds };
}

export function recruitTemperedRook(army: Army): { army: Army; piece: PieceInstance } | { error: string } {
  if (rosterCount(army) >= army.rosterCapacity) return { error: `Roster is full (${army.rosterCapacity}).` };
  let serial = army.nextSerial;
  while (army.pieces[`piece:${serial}`]) serial++;
  const id = `piece:${serial}`;
  const piece: PieceInstance = { id, type: TEMPERED_ROOK.type, baseChips: TEMPERED_ROOK.baseChips, modifierIds: [...TEMPERED_ROOK.modifierIds], editionId: 'tempered', status: 'reserve', acquisitionPrice: TEMPERED_ROOK.price, sellPrice: TEMPERED_ROOK.sellPrice, provenance: 'market' };
  return { army: { ...army, pieces: { ...army.pieces, [id]: piece }, reserveIds: [...army.reserveIds, id], nextSerial: serial + 1 }, piece };
}

export function clonePiece(army: Army, id: string): { army: Army; piece: PieceInstance; price: number } | { error: string } {
  const source = army.pieces[id];
  if (!source || source.type === 'k' || source.status === 'destroyed' || source.status === 'sold') return { error: 'Only an owned non-king piece can be cloned.' };
  if (rosterCount(army) >= army.rosterCapacity) return { error: `Roster is full (${army.rosterCapacity}).` };
  let serial = army.nextSerial;
  while (army.pieces[`piece:${serial}`]) serial++;
  const newId = `piece:${serial}`;
  const price = Math.max(4, source.acquisitionPrice);
  const piece: PieceInstance = { ...source, id: newId, status: 'reserve', modifierIds: [...source.modifierIds], acquisitionPrice: price, sellPrice: Math.floor(price / 2), provenance: 'clone' };
  return { army: { ...army, pieces: { ...army.pieces, [newId]: piece }, reserveIds: [...army.reserveIds, newId], nextSerial: serial + 1 }, piece, price };
}

export function sellReservePiece(army: Army, id: string): { army: Army; proceeds: number } | { error: string } {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'reserve') return { error: 'Only a reserve piece can be sold from prep.' };
  if (piece.type === 'k') return { error: 'The king cannot be sold.' };
  return { army: { ...army, pieces: { ...army.pieces, [id]: { ...piece, status: 'sold' } }, reserveIds: army.reserveIds.filter((candidate) => candidate !== id), soldIds: [...army.soldIds, id] }, proceeds: piece.sellPrice };
}

export function destroyReservePiece(army: Army, id: string): { army: Army } | { error: string } {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'reserve' || piece.type === 'k') return { error: 'Only a reserve non-king piece can be permanently destroyed.' };
  return { army: { ...army, pieces: { ...army.pieces, [id]: { ...piece, status: 'destroyed' } }, reserveIds: army.reserveIds.filter((candidate) => candidate !== id), destroyedIds: [...army.destroyedIds, id] } };
}

export interface MoveIdentityInput { from: Square; to: Square; color: 'w' | 'b'; flags: string }
export function applyMoveIdentity(army: Army, boardIds: Readonly<Record<string, string>>, move: MoveIdentityInput): { army: Army; boardIds: Record<string, string> } | null {
  const movingId = boardIds[move.from];
  if (!movingId) return null;
  const nextIds = { ...boardIds };
  const nextArmy = { ...army, pieces: { ...army.pieces }, capturedIds: [...army.capturedIds] };
  if (move.flags.includes('c') || move.flags.includes('e')) {
    const capturedSquare = move.flags.includes('e') ? `${move.to[0]}${move.from[1]}` : move.to;
    const capturedId = nextIds[capturedSquare];
    if (!capturedId) return null;
    delete nextIds[capturedSquare];
    const capturedPiece = nextArmy.pieces[capturedId];
    if (capturedPiece) {
      nextArmy.pieces[capturedId] = { ...capturedPiece, status: 'captured' };
      if (!nextArmy.capturedIds.includes(capturedId)) nextArmy.capturedIds.push(capturedId);
    }
  }
  delete nextIds[move.from];
  nextIds[move.to] = movingId;
  if (move.flags.includes('k') || move.flags.includes('q')) {
    const rank = move.from[1];
    const rookFrom = `${move.flags.includes('k') ? 'h' : 'a'}${rank}`;
    const rookTo = `${move.flags.includes('k') ? 'f' : 'd'}${rank}`;
    const rookId = nextIds[rookFrom];
    if (!rookId) return null;
    delete nextIds[rookFrom]; nextIds[rookTo] = rookId;
  }
  return { army: nextArmy, boardIds: nextIds };
}

export function deriveBoardIdsFromHistory(pgn: string, encounterIndex: number, startingArmy: Army = createInitialArmy()): { army: Army; boardIds: Record<string, string> } {
  let army = startingArmy;
  let ids = activeBoardIds(army, encounterIndex);
  const chess = new Chess();
  if (pgn) chess.loadPgn(pgn);
  for (const move of chess.history({ verbose: true })) {
    const result = applyMoveIdentity(army, ids, move);
    if (!result) throw new Error('Cannot reconstruct piece identity from saved move history.');
    army = result.army; ids = result.boardIds;
  }
  return { army, boardIds: ids };
}
