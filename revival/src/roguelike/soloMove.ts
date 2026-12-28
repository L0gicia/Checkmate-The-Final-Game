import { Chess, type Square } from 'chess.js';
import type { AnteRun } from './anteRun';
import { applyRunMoveIdentity, recordBlackNonPawnCapture, recordPermanentWhitePieceDestructions, recordPlayerMove, recordWhitePieceLoss, scorePlayerCheckForRun } from './anteRun';
import { consumeSeed } from './seeded';
import type { MoveIdentityInput } from './army';

export interface SoloMoveGame {
  fen(): string;
  turn(): 'w' | 'b';
  move(from: Square, to: Square, promotion?: 'q' | 'r' | 'b' | 'n'): null | { before: string; from: Square; to: Square; promotion?: string; captured?: string; san: string; flags: string };
  outcome(): 'checkmate' | 'stalemate' | 'draw' | null;
  inCheck(): boolean;
  undo(): unknown;
  removePiece(square: Square): boolean;
  historyLength(): number;
  checkpoint?(): { pgn: string; mutations: readonly { square: Square; ply: number }[] };
  restore?(checkpoint: { pgn: string; mutations: readonly { square: Square; ply: number }[] }): void;
}

export function commitSoloPlayerMove(run: AnteRun, game: SoloMoveGame, from: Square, to: Square, promotion: 'q' | 'r' | 'b' | 'n' | undefined, eventId: string, atMs = Date.now()) {
  if (run.phase !== 'playing' || run.turn !== 'player' || game.turn() !== 'w' || !eventId || run.processedEventIds.includes(eventId)) return null;
  const beforeFen = game.fen();
  const checkpoint = game.checkpoint?.();
  const rollback = () => { if (checkpoint && game.restore) game.restore(checkpoint); else game.undo(); };
  const movingPieceBeforeMove = new Chess(beforeFen).get(from)?.type;
  const move = game.move(from, to, promotion);
  if (!move) return null;
  const committedMovedPieceType = (move.promotion as 'q' | 'r' | 'b' | 'n' | undefined) ?? movingPieceBeforeMove;
  const gaveCheck = game.inCheck();
  const deliveredOutcome = game.outcome();
  try {
    const identityRun = applyRunMoveIdentity(run, { from: move.from, to: move.to, color: 'w', flags: move.flags });
    if (!identityRun) { rollback(); return null; }
    const initialScore = gaveCheck ? scorePlayerCheckForRun(identityRun, beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q' | 'r' | 'b' | 'n' | undefined }, undefined, identityRun.boardIds, eventId) : null;
    let score = initialScore;
    let committedRun = identityRun;
    if (move.flags.includes('p')) {
      const promotedPieceId = identityRun.boardIds[move.to];
      if (promotedPieceId) committedRun = { ...identityRun, promotedWhitePieceIds: [...new Set([...(identityRun.promotedWhitePieceIds ?? []), promotedPieceId])] };
    }
    if (initialScore) {
      const glassIds = [...new Set(initialScore.pieceChips.filter((piece) => !piece.scoringModifiersSuppressed).map((piece) => piece.pieceId).filter((id): id is string => !!id && (run.army.pieces[id]?.editionId === 'glass' || run.army.pieces[id]?.editionId === 'ancient')))];
      const activations: Array<{ pieceId: string; activationIndex: number; shattered: boolean; cancelledByKingSafety?: boolean; editionId?: 'glass' | 'ancient' }> = [];
      const shatteredIds: string[] = [];
      const mutations = [...run.glassShatterMutations];
      for (const pieceId of glassIds) {
        const editionId = run.army.pieces[pieceId].editionId === 'ancient' ? 'ancient' : 'glass';
        const editionOperationKind = editionId === 'ancient' ? 'multiply-chips' : 'multiply-multiplier';
        const activationCount = initialScore.operations.filter((op) => op.kind === editionOperationKind && (op.sourceId === `edition:${pieceId}` || op.sourceId.startsWith(`edition:${pieceId}:red-retrigger:`))).length;
        for (let activationIndex = 0; activationIndex < activationCount; activationIndex++) {
          if (shatteredIds.includes(pieceId)) break;
          const draw = consumeSeed(run.seed, committedRun.randomCounters, 'glass');
          committedRun = { ...committedRun, randomCounters: draw.counters };
          if (draw.value >= 0.2) { activations.push({ pieceId, activationIndex: activationIndex + 1, shattered: false, editionId }); continue; }
          const square = Object.entries(committedRun.boardIds).find(([, id]) => id === pieceId)?.[0] as Square | undefined;
          const kingId = Object.values(committedRun.army.pieces).find((piece) => piece.type === 'k' && piece.status === 'deployed')?.id;
          const kingSquare = kingId ? Object.entries(committedRun.boardIds).find(([, id]) => id === kingId)?.[0] as Square | undefined : undefined;
          if (!square || !kingSquare) { activations.push({ pieceId, activationIndex: activationIndex + 1, shattered: false, cancelledByKingSafety: true, editionId }); continue; }
          const probe = new Chess(game.fen());
          probe.remove(square);
          if (probe.attackers(kingSquare, 'b').length) {
            activations.push({ pieceId, activationIndex: activationIndex + 1, shattered: false, cancelledByKingSafety: true, editionId });
            continue;
          }
          const startSquare = Object.entries(committedRun.army.lineup).find(([, id]) => id === pieceId)?.[0] as Square | undefined;
          if (!startSquare) { activations.push({ pieceId, activationIndex: activationIndex + 1, shattered: false, cancelledByKingSafety: true, editionId }); continue; }
          const ply = game.historyLength();
          const didRemove = game.removePiece(square);
          if (!didRemove) throw new Error(`Could not remove safely shattered ${editionId === 'ancient' ? 'Ancient' : 'Glass'} piece ${pieceId} from the live board.`);
          const pieces = { ...committedRun.army.pieces, [pieceId]: { ...committedRun.army.pieces[pieceId], status: 'destroyed' as const } };
          const army = { ...committedRun.army, pieces, destroyedIds: [...new Set([...committedRun.army.destroyedIds, pieceId])] };
          const boardIds = { ...committedRun.boardIds };
          delete boardIds[square];
          committedRun = { ...committedRun, army, boardIds };
          shatteredIds.push(pieceId);
          const lineup = { ...army.lineup }; delete lineup[startSquare];
          committedRun = { ...committedRun, army: { ...army, lineup } };
          mutations.push({ eventId, pieceId, square, startSquare, ply, editionId });
          activations.push({ pieceId, activationIndex: activationIndex + 1, shattered: true, editionId });
        }
      }
      committedRun = { ...committedRun, glassShatterMutations: mutations };
      committedRun = recordPermanentWhitePieceDestructions(committedRun, shatteredIds);
      for (const pieceId of shatteredIds) committedRun = recordWhitePieceLoss(committedRun, pieceId, `${eventId}:shatter:${pieceId}`);
      const insurance = committedRun.masterCards.find((card) => card.cardId === 'shatter-insurance' && card.id !== committedRun.boss?.disabledMasterCardId);
      const glassShatteredIds = shatteredIds.filter((pieceId) => run.army.pieces[pieceId]?.editionId === 'glass');
      if (glassShatteredIds.length && insurance && committedRun.shatterInsurancePaidEncounterIndex !== committedRun.encounterIndex) {
        committedRun = { ...committedRun, cash: committedRun.cash + 3, shatterInsurancePaidEncounterIndex: committedRun.encounterIndex };
      }
      score = scorePlayerCheckForRun(run, beforeFen, { from: move.from, to: move.to, promotion: move.promotion as 'q' | 'r' | 'b' | 'n' | undefined }, activations, identityRun.boardIds, eventId);
    }
    const outcomeBoard = committedRun.glassShatterMutations.length !== run.glassShatterMutations.length ? new Chess(game.fen()) : null;
    const gameOutcome = deliveredOutcome === 'checkmate' ? 'checkmate' as const : deliveredOutcome === 'draw' ? 'draw' as const : outcomeBoard ? (outcomeBoard.isCheckmate() ? 'checkmate' as const : outcomeBoard.isStalemate() ? 'stalemate' as const : outcomeBoard.isDraw() ? 'draw' as const : null) : game.outcome();
    const tactic = move.flags.includes('c') || move.flags.includes('e') ? 'capture' : move.flags.includes('k') || move.flags.includes('q') ? 'castle' : !game.inCheck() ? 'quiet' : null;
    const captureValue = move.flags.includes('c') || move.flags.includes('e') ? ({ p: 1, n: 1, b: 1, r: 2, q: 3 } as Record<string, number>)[move.flags.includes('e') ? 'p' : move.captured ?? ''] ?? 0 : 0;
    if ((move.flags.includes('c') || move.flags.includes('e')) && move.captured && move.captured !== 'p') {
      const capturedSquare = move.flags.includes('e') ? `${move.to[0]}${move.from[1]}` : move.to;
      const capturedId = run.boardIds[capturedSquare as Square];
      const capturedPiece = new Chess(beforeFen).get(capturedSquare as Square);
      if (capturedId && capturedPiece?.color === 'b' && capturedPiece.type === move.captured) committedRun = recordBlackNonPawnCapture(committedRun, `${run.encounterIndex}:${capturedId}`);
    }
    const nextRun = recordPlayerMove(committedRun, score, gameOutcome === 'checkmate' ? 'checkmate' : gameOutcome ? 'draw' : 'live', eventId, tactic, captureValue, gaveCheck, move.captured === 'p', { movedPieceType: committedMovedPieceType, ordinaryQuietWhiteMove: !gaveCheck && !move.flags.includes('c') && !move.flags.includes('e') && !move.flags.includes('p') && !move.flags.includes('k') && !move.flags.includes('q'), atMs, postMoveFen: game.fen() });
    if (nextRun === committedRun) { rollback(); return null; }
    return { move, score, run: nextRun };
  } catch (error) {
    rollback();
    throw error;
  }
}

export function applySoloEngineMoveIdentity(run: AnteRun, move: MoveIdentityInput): AnteRun | null { return applyRunMoveIdentity(run, move); }
