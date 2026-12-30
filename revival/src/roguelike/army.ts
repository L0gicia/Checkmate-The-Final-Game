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
  provenance: 'starter' | 'market' | 'clone' | 'pack' | 'consumable';
  editionId?: 'tempered' | 'glass' | 'plastic' | 'ancient' | 'magnetic' | 'metal' | 'gold' | 'glitched';
  auraId?: 'natural' | 'laminated' | 'rainbow';
  headId?: 'purple' | 'red' | 'blue' | 'gold';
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
export const ARMY_DEPLOY_CAP = 24;
export const PIECE_BASE_CHIPS: Readonly<Record<PieceSymbol, number>> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 4 };
export const TEMPERED_ROOK = { definitionId: 'tempered-rook', type: 'r' as const, baseChips: 5, modifierIds: ['tempered'], price: 8, sellPrice: 4, displayName: 'Tempered Rook' } as const;
export function currentPurchaseValue(piece: PieceInstance): number {
  const base = piece.acquisitionPrice || ({ p: 2, n: 3, b: 3, r: 5, q: 9, k: 0 } as const)[piece.type];
  let value = base;
  if (piece.editionId === 'tempered') value += 2;
  if (piece.editionId === 'glass') value += 4;
  if (piece.editionId === 'ancient') value += 3;
  if (piece.editionId === 'magnetic') value += 4;
  if (piece.editionId === 'metal') value += 4;
  if (piece.editionId === 'gold') value += 3;
  if (piece.editionId === 'glitched') value += 5;
  if (piece.editionId === 'plastic') value += 2;
  if (piece.auraId === 'laminated') value += 4;
  if (piece.auraId === 'natural') value += 2;
  if (piece.auraId === 'rainbow') value += 4;
  if (piece.headId === 'red') value += 5;
  if (piece.headId === 'purple' || piece.headId === 'blue') value += 3;
  if (piece.headId === 'gold') value += 4;
  return value;
}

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
export interface OpponentSetupPiece { square: Square; type: 'n' | 'b'; id: string }
export function activeBoardIds(army: Army, encounterIndex: number, opponentAdditions: readonly OpponentSetupPiece[] = []): Record<string, string> {
  const ids: Record<string, string> = {};
  for (const [square, id] of Object.entries(army.lineup)) if (id) ids[square] = id;
  for (let file = 0; file < 8; file++) {
    const f = String.fromCharCode(97 + file);
    ids[`${f}8`] = `black:${encounterIndex}:back:${f}8`;
    ids[`${f}7`] = `black:${encounterIndex}:pawn:${f}7`;
  }
  for (const piece of opponentAdditions) ids[piece.square] = piece.id;
  return ids;
}

export function validateArmy(army: Army): { valid: true } | { valid: false; reason: string } {
  if (!army || !army.pieces || !army.lineup || !Array.isArray(army.reserveIds) || !Array.isArray(army.capturedIds) || !Array.isArray(army.destroyedIds) || !Array.isArray(army.soldIds) || !Number.isInteger(army.rosterCapacity) || army.rosterCapacity < 1 || !Number.isInteger(army.deployCapacity) || army.deployCapacity < 2 || !Number.isInteger(army.nextSerial) || army.nextSerial < 1) return { valid: false, reason: 'Army structure or capacity is invalid.' };
  const ids = Object.keys(army.pieces);
  if (ids.length !== new Set(ids).size || Object.entries(army.pieces).some(([id, piece]) => id !== piece.id)) return { valid: false, reason: 'Piece instance IDs must be unique and match their records.' };
  if (Object.values(army.pieces).some((piece) => !piece || !['p','n','b','r','q','k'].includes(piece.type) || !['deployed','reserve','captured','destroyed','sold'].includes(piece.status) || !Array.isArray(piece.modifierIds) || piece.modifierIds.some((id) => typeof id !== 'string') || !['starter','market','clone','pack','consumable'].includes(piece.provenance) || !Number.isSafeInteger(piece.baseChips) || piece.baseChips < 0 || !Number.isFinite(piece.acquisitionPrice) || piece.acquisitionPrice < 0 || !Number.isFinite(piece.sellPrice) || piece.sellPrice < 0 || (piece.editionId !== undefined && !['tempered','glass','plastic','ancient','magnetic','metal','gold','glitched'].includes(piece.editionId)) || (piece.auraId !== undefined && !['natural','laminated','rainbow'].includes(piece.auraId)) || (piece.headId !== undefined && !['purple','red','blue','gold'].includes(piece.headId)))) return { valid: false, reason: 'Piece data contains an invalid type, state, modifier slot or price/value.' };
  if (Object.entries(army.lineup).some(([square, id]) => !/^[a-h][123]$/.test(square) || typeof id !== 'string' || !id)) return { valid: false, reason: 'Lineup contains an invalid square or piece ID.' };
  if ([...army.reserveIds, ...army.capturedIds, ...army.destroyedIds, ...army.soldIds].some((id) => typeof id !== 'string' || !id)) return { valid: false, reason: 'Army state lists contain an invalid piece ID.' };
  if (army.reserveIds.length || Object.values(army.pieces).some((piece) => piece.status === 'reserve')) return { valid: false, reason: 'Reserve pieces are no longer supported; preserve the save and place every owned piece on the setup board.' };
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
    if (!['1', '2', '3'].includes(square[1])) return { valid: false, reason: 'White setup uses ranks 1 through 3.' };
    if (piece.type === 'p' && square[1] === '1') return { valid: false, reason: 'Pawns cannot start on rank 1.' };
  }
  if (idsInLineup.length < 2) return { valid: false, reason: 'Deploy at least one non-king piece with the king.' };
  return { valid: true };
}

export function buildEncounterPosition(army: Army, encounterIndex: number, opponentAdditions: readonly OpponentSetupPiece[] = []): { valid: true; fen: string; boardIds: Record<string, string> } | { valid: false; reason: string } {
  const validation = validateArmy(army);
  if ('reason' in validation) return { valid: false, reason: validation.reason };
  const board: Partial<Record<Square, PieceSymbol>> = {};
  for (let file = 0; file < 8; file++) {
    const f = String.fromCharCode(97 + file);
    board[`${f}8` as Square] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'][file] as PieceSymbol;
    board[`${f}7` as Square] = 'p';
    for (const rank of ['1', '2', '3'] as const) {
      const square = `${f}${rank}` as Square;
      const id = army.lineup[square]; if (id) board[square] = army.pieces[id].type;
    }
  }
  const blackSquares = new Set<Square>();
  for (const piece of opponentAdditions) {
    if (board[piece.square]) return { valid: false, reason: `Boss piece square ${piece.square} is occupied.` };
    board[piece.square] = piece.type; blackSquares.add(piece.square);
  }
  let whiteRights = '';
  if (army.lineup.e1 && army.pieces[army.lineup.e1]?.type === 'k') {
    if (army.lineup.h1 && army.pieces[army.lineup.h1]?.type === 'r') whiteRights += 'K';
    if (army.lineup.a1 && army.pieces[army.lineup.a1]?.type === 'r') whiteRights += 'Q';
  }
  const rights = `${whiteRights}kq`;
  const rows: string[] = [];
  for (let rank = 8; rank >= 1; rank--) {
    let row = ''; let empty = 0;
    for (let file = 0; file < 8; file++) {
      const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
      const piece = board[square];
      if (!piece) empty++;
      else { if (empty) row += empty; empty = 0; row += rank >= 7 || blackSquares.has(square) ? piece : piece.toUpperCase(); }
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
  return { valid: true, fen, boardIds: activeBoardIds(army, encounterIndex, opponentAdditions) };
}

export function benchPiece(army: Army, id: string): { army: Army } | { error: string } {
  void army; void id;
  return { error: 'Reserve actions are not supported; move or swap this piece to another legal setup square.' };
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
  void army; void id; void square;
  return { error: 'Reserve deployment is not supported; every owned piece stays on the setup board.' };
}

/** Move a deployed White piece to another legal setup square, swapping with an occupied White square when valid. */
export function repositionDeployedPiece(army: Army, id: string, square: Square): { army: Army; from: Square; swappedId?: string } | { error: string } {
  const piece = army.pieces[id];
  if (!piece || piece.status !== 'deployed') return { error: 'Select a deployed army piece to move.' };
  const from = (Object.entries(army.lineup).find(([, pieceId]) => pieceId === id)?.[0] ?? '') as Square;
  if (!from) return { error: 'This piece has no deployment square.' };
  if (from === square) return { error: 'That piece is already on this square.' };
  if (!/^[a-h][123]$/.test(square)) return { error: 'White setup moves stay on ranks 1 through 3.' };
  if (piece.type === 'p' && square[1] === '1') return { error: 'Pawns cannot occupy rank 1 during setup.' };

  const occupantId = army.lineup[square];
  const lineup = { ...army.lineup };
  if (occupantId) {
    const occupant = army.pieces[occupantId];
    if (!occupant || occupant.status !== 'deployed') return { error: 'That square is not occupied by a deployed army piece.' };
    if (occupant.type === 'p' && from[1] === '1') return { error: 'A pawn cannot be swapped onto rank 1.' };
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

/** Safely place legacy reserve identities on legal setup squares or reject the untouched save. */
export function migrateReservePiecesToSetup(army: Army): { army: Army } | { error: string } {
  const ids = [...army.reserveIds].sort((a, b) => a.localeCompare(b));
  if (!ids.length && !Object.values(army.pieces).some((piece) => piece.status === 'reserve')) return { army };
  const reserveSet = new Set(ids);
  const orphans = Object.values(army.pieces).filter((piece) => piece.status === 'reserve' && !reserveSet.has(piece.id));
  if (orphans.length || ids.length + deployedCount(army) > 24) return { error: 'Legacy reserve identities cannot all fit on the 24 legal setup squares; the saved copy was preserved for manual recovery.' };
  const pieces = { ...army.pieces };
  ids.forEach((id) => { pieces[id] = { ...pieces[id], status: 'deployed' }; });
  const placements = (index: number, lineup: Army['lineup']): Army | null => {
    if (index === ids.length) {
      const candidate: Army = { ...army, pieces, lineup, reserveIds: [], deployCapacity: ARMY_DEPLOY_CAP };
      return buildEncounterPosition(candidate, 0).valid ? candidate : null;
    }
    const piece = pieces[ids[index]];
    for (const rank of ['1', '2', '3']) for (let file = 0; file < 8; file++) {
      if (piece.type === 'p' && rank === '1') continue;
      const square = `${String.fromCharCode(97 + file)}${rank}` as Square;
      if (lineup[square]) continue;
      const result = placements(index + 1, { ...lineup, [square]: piece.id });
      if (result) return result;
    }
    return null;
  };
  const migrated = placements(0, { ...army.lineup });
  return migrated ? { army: migrated } : { error: 'Legacy reserve pieces have no legal complete setup arrangement; the saved copy was preserved.' };
}

export function recruitTemperedRook(army: Army, square?: Square): { army: Army; piece: PieceInstance } | { error: string } {
  if (!square) return { error: 'Choose an available legal setup square for this paid recruit.' };
  if (rosterCount(army) >= army.rosterCapacity) return { error: `Roster is full (${army.rosterCapacity}).` };
  let serial = army.nextSerial;
  while (army.pieces[`piece:${serial}`]) serial++;
  const id = `piece:${serial}`;
  if (!/^[a-h][123]$/.test(square) || army.lineup[square]) return { error: 'Choose a vacant square on ranks 1–3.' };
  const piece: PieceInstance = { id, type: TEMPERED_ROOK.type, baseChips: TEMPERED_ROOK.baseChips, modifierIds: [...TEMPERED_ROOK.modifierIds], editionId: 'tempered', status: 'deployed', acquisitionPrice: TEMPERED_ROOK.price, sellPrice: TEMPERED_ROOK.sellPrice, provenance: 'market' };
  const next: Army = { ...army, pieces: { ...army.pieces, [id]: piece }, lineup: { ...army.lineup, [square]: id }, nextSerial: serial + 1 };
  const position = buildEncounterPosition(next, 0);
  return 'reason' in position ? { error: position.reason } : { army: next, piece };
}

/** Add ordinary source Piece Pack pieces directly onto legal setup squares, with no reserve or invented price. */
export function addPackPiecesAt(army: Army, placements: readonly { type: Exclude<PieceSymbol, 'k'>; square: Square }[], opponentAdditions: readonly OpponentSetupPiece[] = []): { army: Army; pieces: PieceInstance[]; position: { valid: true; fen: string; boardIds: Record<string, string> } } | { error: string } {
  if (!placements.length) return { error: 'Choose at least one Piece Pack item, or skip the pack.' };
  if (new Set(placements.map(({ square }) => square)).size !== placements.length) return { error: 'Choose a distinct setup square for each selected piece.' };
  if (rosterCount(army) + placements.length > army.rosterCapacity) return { error: `Roster capacity is ${rosterCount(army)}/${army.rosterCapacity}; this choice needs ${placements.length} slot(s).` };
  if (deployedCount(army) + placements.length > army.deployCapacity) return { error: `Board capacity is ${deployedCount(army)}/${army.deployCapacity}; this choice needs ${placements.length} square(s).` };
  let serial = army.nextSerial;
  const pieces: PieceInstance[] = [];
  const nextPieces = { ...army.pieces };
  const lineup = { ...army.lineup };
  for (const { type, square } of placements) {
    while (nextPieces[`piece:${serial}`]) serial++;
    if (!['p', 'n', 'b', 'r', 'q'].includes(type) || !/^[a-h][123]$/.test(square) || lineup[square]) return { error: 'Choose a vacant legal rank 1–3 setup square for every selected piece.' };
    if (type === 'p' && square[1] === '1') return { error: 'A Pawn cannot occupy rank 1 during setup.' };
    const piece: PieceInstance = { id: `piece:${serial}`, type, baseChips: PIECE_BASE_CHIPS[type], modifierIds: [], status: 'deployed', acquisitionPrice: 0, sellPrice: 0, provenance: 'pack' };
    nextPieces[piece.id] = piece; lineup[square] = piece.id; pieces.push(piece); serial++;
  }
  const nextArmy: Army = { ...army, pieces: nextPieces, lineup, nextSerial: serial };
  const position = buildEncounterPosition(nextArmy, 0, opponentAdditions);
  if ('reason' in position) return { error: position.reason };
  return { army: nextArmy, pieces, position };
}

export function clonePiece(army: Army, id: string): { army: Army; piece: PieceInstance; price: number } | { error: string } {
  return { error: 'A clone requires an explicit vacant legal setup square and committed transaction.' };
}

export function clonePieceAt(army: Army, id: string, square: Square): { army: Army; piece: PieceInstance; price: number } | { error: string } {
  const source = army.pieces[id];
  if (!source || source.type === 'k' || source.status === 'destroyed' || source.status === 'sold') return { error: 'Only an owned non-king piece can be cloned.' };
  if (rosterCount(army) >= army.rosterCapacity) return { error: `Roster is full (${army.rosterCapacity}).` };
  if (!/^[a-h][123]$/.test(square) || army.lineup[square] || (source.type === 'p' && square[1] === '1')) return { error: 'Choose a vacant legal setup square on ranks 1–3.' };
  let serial = army.nextSerial;
  while (army.pieces[`piece:${serial}`]) serial++;
  const newId = `piece:${serial}`;
  const price = Math.max(4, source.acquisitionPrice);
  const piece: PieceInstance = { ...source, id: newId, status: 'deployed', modifierIds: [...source.modifierIds], acquisitionPrice: price, sellPrice: Math.floor(price / 2), provenance: 'clone' };
  const next: Army = { ...army, pieces: { ...army.pieces, [newId]: piece }, lineup: { ...army.lineup, [square]: newId }, nextSerial: serial + 1 };
  const position = buildEncounterPosition(next, 0);
  return 'reason' in position ? { error: position.reason } : { army: next, piece, price };
}

export function clonePiecesAt(army: Army, id: string, squares: readonly Square[]): { army: Army; pieces: PieceInstance[]; price: number } | { error: string } {
  if (squares.length !== 2 || squares[0] === squares[1]) return { error: 'Apocalypse requires two distinct vacant legal setup squares.' };
  let next = army;
  const pieces: PieceInstance[] = [];
  let price = 0;
  for (const square of squares) {
    const cloned = clonePieceAt(next, id, square);
    if ('error' in cloned) return cloned;
    next = cloned.army; pieces.push(cloned.piece); price += cloned.price;
  }
  return { army: next, pieces, price };
}

export function sellReservePiece(army: Army, id: string): { army: Army; proceeds: number } | { error: string } {
  void army; void id;
  return { error: 'Free sale is not supported.' };
}

export function destroyReservePiece(army: Army, id: string): { army: Army } | { error: string } {
  void army; void id;
  return { error: 'Free destruction is not supported.' };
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
