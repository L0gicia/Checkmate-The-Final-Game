import { CHECK_CATEGORIES } from '../roguelike/checkScore';
import type { PieceSymbol, Square } from 'chess.js';
import { addPackPiecesAt, buildEncounterPosition, clonePieceAt, type PieceInstance } from '../roguelike/army';
import {
  CONSUMABLE_DEFINITIONS, consumableCapacity, masterCardCapacity, beginEncounter, catalogStatusFor, createAnteRun,
  useConsumable, type AnteRun, type Consumable,
} from '../roguelike/anteRun';
import { MASTER_CARD_DEFINITIONS, type MasterCardId } from '../roguelike/scoreEngine';
import { bossCheckAllowance, bossGoalForEncounter, bossMoveAllowance, bossOpponentPieces, bossPoolForOrdinal, initialBossState } from '../roguelike/bosses';
import { encounterAt } from '../roguelike/progression';

type SetField = 'cash' | 'moves' | 'checks' | 'score';
type SpawnAssignments = Pick<PieceInstance, 'editionId' | 'auraId' | 'headId'>;
type DevCommand =
  | { kind: 'help' }
  | { kind: 'status' }
  | { kind: 'reset'; seed: string }
  | { kind: 'set'; field: SetField; value: number }
  | { kind: 'level'; category: string; value: number }
  | { kind: 'give'; family: 'mc' | 'consumable'; id: string }
  | { kind: 'spawn'; sourceId: string; square: Square }
  | { kind: 'spawn-type'; type: Exclude<PieceSymbol, 'k'>; square: Square; assignments: SpawnAssignments }
  | { kind: 'remove'; square: Square }
  | { kind: 'remove-held'; family: 'mc' | 'consumable'; id: string }
  | { kind: 'list-pieces' }
  | { kind: 'list-inventory' }
  | { kind: 'modifier-square'; square: Square; slot: 'edition' | 'aura' | 'head'; value: string | null }
  | { kind: 'jump-boss'; id: string }
  | { kind: 'modifier'; modifier: 'magnetic' | 'rainbow' | 'glitched'; pieceId: string }
  | { kind: 'apply'; consumable: Consumable; pieceId: string };

export interface DevCommandResult {
  run: AnteRun;
  resetBoard: boolean;
  output: string;
}

const isMasterCardId = (id: string): id is MasterCardId => Object.hasOwn(MASTER_CARD_DEFINITIONS, id);
const isConsumableId = (id: string): id is Consumable => Object.hasOwn(CONSUMABLE_DEFINITIONS, id);
const DEV_PIECE_TYPES: Readonly<Record<string, Exclude<PieceSymbol, 'k'>>> = Object.freeze({ pawn: 'p', p: 'p', knight: 'n', n: 'n', bishop: 'b', b: 'b', rook: 'r', r: 'r', queen: 'q', q: 'q' });
const DEV_EDITIONS = ['tempered', 'glass', 'plastic', 'ancient', 'magnetic', 'metal', 'gold', 'glitched'] as const;
const DEV_AURAS = ['natural', 'laminated', 'rainbow'] as const;
const DEV_HEADS = ['purple', 'red', 'blue', 'gold'] as const;

function parseSpawnAssignments(text: string | undefined): SpawnAssignments | null {
  const assignments: SpawnAssignments = {};
  const seen = new Set<string>();
  for (const token of (text ?? '').split(/\s+/).filter(Boolean)) {
    const match = /^(edition|aura|head)=([a-z]+)$/.exec(token);
    if (!match || seen.has(match[1])) return null;
    seen.add(match[1]);
    if (match[1] === 'edition' && (DEV_EDITIONS as readonly string[]).includes(match[2])) assignments.editionId = match[2] as NonNullable<PieceInstance['editionId']>;
    else if (match[1] === 'aura' && (DEV_AURAS as readonly string[]).includes(match[2])) assignments.auraId = match[2] as NonNullable<PieceInstance['auraId']>;
    else if (match[1] === 'head' && (DEV_HEADS as readonly string[]).includes(match[2])) assignments.headId = match[2] as NonNullable<PieceInstance['headId']>;
    else return null;
  }
  return assignments;
}

export function parseDevTestCommand(input: string): DevCommand | null {
  const text = input.trim();
  if (text === 'help') return { kind: 'help' };
  if (text === 'status') return { kind: 'status' };
  let match = /^reset ([A-Za-z0-9][A-Za-z0-9._-]{0,47})$/.exec(text);
  if (match) return { kind: 'reset', seed: match[1] };
  match = /^set (cash|moves|checks|score) ([0-9]{1,7})$/.exec(text);
  if (match) return { kind: 'set', field: match[1] as SetField, value: Number(match[2]) };
  match = /^level "([^"\r\n]{1,48})" ([0-9]{1,2})$/.exec(text);
  if (match) return { kind: 'level', category: match[1], value: Number(match[2]) };
  match = /^give (mc) ([A-Za-z0-9-]{1,40})$/.exec(text);
  if (match) return { kind: 'give', family: 'mc', id: match[2] };
  match = /^give (consumable) "([^"\r\n]{1,80})"$/.exec(text);
  if (match) return { kind: 'give', family: 'consumable', id: match[2] };
  match = /^spawn ([a-z]+) ([a-h][123])(?: (.+))?$/.exec(text);
  if (match && DEV_PIECE_TYPES[match[1]]) {
    const assignments = parseSpawnAssignments(match[3]);
    return assignments ? { kind: 'spawn-type', type: DEV_PIECE_TYPES[match[1]], square: match[2] as Square, assignments } : null;
  }
  match = /^spawn ([A-Za-z0-9:-]{1,64}) ([a-h][123])$/.exec(text);
  if (match) return { kind: 'spawn', sourceId: match[1], square: match[2] as Square };
  match = /^remove ([a-h][123])$/.exec(text);
  if (match) return { kind: 'remove', square: match[1] as Square };
  match = /^remove (mc|consumable) ([A-Za-z0-9:-]{1,80})$/.exec(text);
  if (match) return { kind: 'remove-held', family: match[1] as 'mc' | 'consumable', id: match[2] };
  if (text === 'list pieces') return { kind: 'list-pieces' };
  if (text === 'list inventory') return { kind: 'list-inventory' };
  match = /^modifier ([a-h][123]) (edition|aura|head) (clear|[a-z]+)$/.exec(text);
  if (match) return { kind: 'modifier-square', square: match[1] as Square, slot: match[2] as 'edition' | 'aura' | 'head', value: match[3] === 'clear' ? null : match[3] };
  match = /^jump boss ([a-z0-9-]{1,48})$/.exec(text);
  if (match) return { kind: 'jump-boss', id: match[1] };
  match = /^modifier (magnetic|rainbow|glitched) ([A-Za-z0-9:-]{1,64})$/.exec(text);
  if (match) return { kind: 'modifier', modifier: match[1] as 'magnetic' | 'rainbow' | 'glitched', pieceId: match[2] };
  match = /^apply "([^"\r\n]{1,80})" ([A-Za-z0-9:-]{1,64})$/.exec(text);
  if (match) return { kind: 'apply', consumable: match[1] as Consumable, pieceId: match[2] };
  return null;
}

export function devTestHelp(): string {
  const masters = Object.keys(MASTER_CARD_DEFINITIONS).filter((id) => catalogStatusFor(id).status === 'eligible' && MASTER_CARD_DEFINITIONS[id as MasterCardId].rarity !== 'legendary');
  const consumables = Object.keys(CONSUMABLE_DEFINITIONS).filter((id) => catalogStatusFor(id).status === 'eligible');
  return [
    'DEVELOPMENT ONLY · nonpersistent full-game test state',
    'help | status | reset <seed>',
    'set cash <0..999999> | set moves <0..current encounter allowance> | set checks <0..4> | set score <0..1000000>',
    'level "<exact category>" <1..99> (Capture Bonus is also valid)',
    'give mc <exact-id> | give consumable "<exact-id>"',
    'spawn <deployed non-king piece-id> <vacant a1-h3 square> (synthetic clone, prep only, no charge)',
    'spawn pawn|knight|bishop|rook|queen <vacant a1-h3 square> [edition=<id>] [aura=<id>] [head=<id>] (atomic, prep only)',
    `Modifier IDs: editions ${DEV_EDITIONS.join('|')} · auras ${DEV_AURAS.join('|')} · heads ${DEV_HEADS.join('|')}`,
    'list pieces | remove <occupied a1-h3 square> (non-king, prep only)',
    'list inventory | remove mc <exact-held-instance-id> | remove consumable <exact-held-instance-id>',
    'modifier <square> edition|aura|head <implemented-id|clear> (exact square, prep/shop only)',
    'jump boss <exact-playable-boss-id> (normal Boss setup, correct regular/final tier, starts actual encounter)',
    'modifier magnetic|rainbow|glitched <deployed non-king piece-id> (synthetic dev-only modifier fixture, prep/shop only)',
    'apply "Chaturanga: The Princess"|"Chaturanga: The Wheat and Chessboard Problem"|"Chaturanga: King Shirham"|"Chaturanga: The Turk"|"Cards of Chess: Deja Vu"|"Cards of Chess: Gold"|"Cards of Chess: Sacrifice!"|"Cards of Chess: Talent" <exact deployed non-king piece-id> (synthetic no-charge use)',
    `Approved Master Card IDs: ${masters.join(', ') || 'none'}`,
    `Approved consumable IDs: ${consumables.map((id) => `"${id}"`).join(', ') || 'none'}`,
    'Commands change only this in-memory dev run. No normal player save is read or written.',
  ].join('\n');
}

function formatStatus(run: AnteRun): string {
  const checkAllowance = bossCheckAllowance(run.encounterIndex, run.boss?.id, run.bossModifiersSuppressed);
  return [
    `DEV scratch · seed ${run.seed}`,
    `Ante ${run.ante} · encounter ${run.encounterIndex + 1} · ${run.match} · phase ${run.phase}`,
    `Cash $${run.cash} · score ${run.score}/${run.goal} · checks ${run.checksLeft}/${checkAllowance} · moves ${run.movesLeft}/${run.moveAllowance}`,
    `Master Cards [${run.masterCards.map((card) => card.cardId).join(', ') || 'none'}]`,
    `Consumables [${run.consumables.join(', ') || 'none'}]`,
  ].join('\n');
}

const rejected = (run: AnteRun, output: string): DevCommandResult => ({ run, resetBoard: false, output: `Rejected: ${output}` });

export function applyDevTestCommand(run: AnteRun, input: string): DevCommandResult {
  const command = parseDevTestCommand(input);
  if (!command) return rejected(run, 'command does not match the dev test grammar. Type help.');
  if (command.kind === 'help') return { run, resetBoard: false, output: devTestHelp() };
  if (command.kind === 'status') return { run, resetBoard: false, output: formatStatus(run) };
  if (command.kind === 'list-pieces') {
    const entries = Object.entries(run.army.lineup).sort(([a], [b]) => a.localeCompare(b)).map(([square, id]) => `${square} ${run.army.pieces[id!]?.type ?? '?'} ${id}`);
    return { run, resetBoard: false, output: `Setup pieces (${entries.length}):\n${entries.join('\n') || 'none'}` };
  }
  if (command.kind === 'list-inventory') {
    const masters = run.masterCards.map((card) => `mc ${card.id} ${card.cardId}`);
    const consumables = run.consumables.map((item, index) => `consumable ${run.heldConsumableIds[index] ?? '(missing-id)'} ${item}`);
    const entries = [...masters, ...consumables];
    return { run, resetBoard: false, output: `Held instances (${entries.length}):\n${entries.join('\n') || 'none'}` };
  }
  if (command.kind === 'reset') {
    const next = { ...createAnteRun(command.seed, 'prep'), message: 'Development-only nonpersistent test state. No normal player save is read or written.' };
    return { run: next, resetBoard: true, output: `Reset to a legal Ante 1 prep run with explicit seed ${command.seed}.` };
  }
  if (command.kind === 'set') {
    const max = command.field === 'cash' ? 999_999 : command.field === 'moves' ? run.moveAllowance : command.field === 'checks' ? bossCheckAllowance(run.encounterIndex, run.boss?.id, run.bossModifiersSuppressed) : 1_000_000;
    if (!Number.isSafeInteger(command.value) || command.value < 0 || command.value > max) return rejected(run, `${command.field} must be between 0 and ${max}.`);
    if (command.field === 'cash') return { run: { ...run, cash: command.value, message: 'Development-only cash value set; no transaction or payout occurred.' }, resetBoard: false, output: `Dev cash set to $${command.value}; no purchase or payout occurred.` };
    if (command.field === 'moves') return { run: { ...run, movesLeft: command.value, message: 'Development-only move count set.' }, resetBoard: false, output: `Dev moves remaining set to ${command.value}.` };
    if (command.field === 'checks') return { run: { ...run, checksLeft: command.value, message: 'Development-only check count set.' }, resetBoard: false, output: `Dev checks remaining set to ${command.value}.` };
    return { run: { ...run, score: command.value, message: 'Development-only score value set; no score event occurred.' }, resetBoard: false, output: `Dev score set to ${command.value}; no score event occurred.` };
  }
  if (command.kind === 'spawn') {
    if (run.phase !== 'prep') return rejected(run, 'synthetic piece placement is available only during prep.');
    const source = run.army.pieces[command.sourceId];
    if (!source || source.type === 'k' || source.status !== 'deployed' || !Object.values(run.army.lineup).includes(source.id)) return rejected(run, 'source must be an exact deployed non-king piece ID on the setup board.');
    const cloned = clonePieceAt(run.army, command.sourceId, command.square);
    if ('error' in cloned) return rejected(run, cloned.error);
    const position = buildEncounterPosition(cloned.army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, run.bossModifiersSuppressed));
    if ('reason' in position) return rejected(run, position.reason);
    const next: AnteRun = { ...run, army: cloned.army, encounterStartFen: position.fen, boardIds: position.boardIds, message: `DEVELOPMENT ONLY: synthetic clone ${cloned.piece.id} at ${command.square}; no charge or reserve created.` };
    return { run: next, resetBoard: true, output: `Synthetic dev clone ${cloned.piece.id} placed on ${command.square}; no cash charged.` };
  }
  if (command.kind === 'spawn-type') {
    if (run.phase !== 'prep') return rejected(run, 'type/square piece placement is available only during prep.');
    const added = addPackPiecesAt(run.army, [{ type: command.type, square: command.square }]);
    if ('error' in added) return rejected(run, added.error);
    const piece = added.pieces[0];
    const updatedPiece: PieceInstance = { ...piece, ...command.assignments, modifierIds: command.assignments.editionId === 'tempered' ? ['tempered'] : [] };
    const army = { ...added.army, pieces: { ...added.army.pieces, [piece.id]: updatedPiece } };
    const position = buildEncounterPosition(army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, run.bossModifiersSuppressed));
    if ('reason' in position) return rejected(run, position.reason);
    const assigned = [command.assignments.editionId && `edition ${command.assignments.editionId}`, command.assignments.auraId && `aura ${command.assignments.auraId}`, command.assignments.headId && `head ${command.assignments.headId}`].filter(Boolean).join(', ');
    const next = { ...run, army, encounterStartFen: position.fen, boardIds: position.boardIds, message: `DEVELOPMENT ONLY: ${updatedPiece.type} ${piece.id} placed on ${command.square}${assigned ? ` with ${assigned}` : ''}; no charge or normal-save write.` };
    return { run: next, resetBoard: true, output: `Dev ${updatedPiece.type} ${piece.id} placed on ${command.square}${assigned ? ` (${assigned})` : ''}; no charge.` };
  }
  if (command.kind === 'remove') {
    if (run.phase !== 'prep') return rejected(run, 'setup-piece removal is available only during prep.');
    const id = run.army.lineup[command.square];
    const piece = id ? run.army.pieces[id] : undefined;
    if (!id || !piece || piece.type === 'k') return rejected(run, 'choose an occupied non-king White setup square.');
    const lineup = { ...run.army.lineup }; delete lineup[command.square];
    const army = { ...run.army, lineup, pieces: { ...run.army.pieces, [id]: { ...piece, status: 'destroyed' as const } }, destroyedIds: [...new Set([...run.army.destroyedIds, id])] };
    const position = buildEncounterPosition(army, run.encounterIndex, bossOpponentPieces(run.boss?.id, run.encounterIndex, run.bossModifiersSuppressed));
    if ('reason' in position) return rejected(run, position.reason);
    return { run: { ...run, army, encounterStartFen: position.fen, boardIds: position.boardIds, message: `DEVELOPMENT ONLY: ${id} removed from ${command.square}; no normal game transaction or save write.` }, resetBoard: true, output: `Removed ${id} from ${command.square} in the scratch setup.` };
  }
  if (command.kind === 'remove-held') {
    if (command.family === 'mc') {
      const index = run.masterCards.findIndex((card) => card.id === command.id);
      if (index < 0) return rejected(run, `held Master Card instance ID not found: ${command.id}.`);
      const removed = run.masterCards[index];
      const masterCards = run.masterCards.filter((card) => card.id !== command.id);
      return { run: { ...run, masterCards, message: `Development-only held Master Card ${command.id} removed; no sale or normal-save write.` }, resetBoard: false, output: `Removed held Master Card ${removed.cardId} instance ${command.id}; no sale or effect triggered.` };
    }
    const index = run.heldConsumableIds.indexOf(command.id);
    if (index < 0 || index >= run.consumables.length) return rejected(run, `held consumable instance ID not found: ${command.id}.`);
    const item = run.consumables[index];
    const consumables = run.consumables.filter((_, itemIndex) => itemIndex !== index);
    const heldConsumableIds = run.heldConsumableIds.filter((_, itemIndex) => itemIndex !== index);
    return { run: { ...run, consumables, heldConsumableIds, message: `Development-only held consumable ${command.id} removed; no use or normal-save write.` }, resetBoard: false, output: `Removed held consumable "${item}" instance ${command.id}; no effect or sale triggered.` };
  }
  if (command.kind === 'modifier-square') {
    if (run.phase !== 'prep' && run.phase !== 'shop') return rejected(run, 'square modifier controls are available only during prep or shop.');
    const id = run.army.lineup[command.square];
    const piece = id ? run.army.pieces[id] : undefined;
    if (!id || !piece || piece.type === 'k') return rejected(run, 'choose an occupied non-king White setup square.');
    const update = command.slot === 'edition'
      ? command.value === null ? { editionId: undefined } : (DEV_EDITIONS as readonly string[]).includes(command.value) ? { editionId: command.value as NonNullable<PieceInstance['editionId']> } : null
      : command.slot === 'aura'
        ? command.value === null ? { auraId: undefined } : (DEV_AURAS as readonly string[]).includes(command.value) ? { auraId: command.value as NonNullable<PieceInstance['auraId']> } : null
        : command.value === null ? { headId: undefined } : (DEV_HEADS as readonly string[]).includes(command.value) ? { headId: command.value as NonNullable<PieceInstance['headId']> } : null;
    if (!update) return rejected(run, `unsupported ${command.slot} ID: ${command.value}.`);
    const modifierIds = command.slot === 'edition' ? command.value === 'tempered' ? ['tempered'] : piece.modifierIds.filter((value) => value !== 'tempered') : piece.modifierIds;
    const nextPiece = { ...piece, ...update, modifierIds };
    const army = { ...run.army, pieces: { ...run.army.pieces, [id]: nextPiece } };
    const label = command.value ?? 'cleared';
    return { run: { ...run, army, message: `Development-only ${command.slot} ${label} assigned to ${id}.` }, resetBoard: false, output: `Dev ${command.slot} ${label} assigned to ${command.square} (${id}); no acquisition or charge.` };
  }
  if (command.kind === 'jump-boss') {
    const final = bossPoolForOrdinal(7).find((boss) => boss.id === command.id);
    const regular = bossPoolForOrdinal(0).find((boss) => boss.id === command.id);
    const definition = final ?? regular;
    if (!definition) return rejected(run, `Boss ID is not in a configured playable tier: ${command.id}.`);
    const encounterIndex = final ? 23 : 2;
    const bossOrdinal = final ? 8 : 1;
    const encounter = encounterAt(encounterIndex);
    const moveAllowance = bossMoveAllowance(encounterIndex, definition.id);
    const staged = {
      ...createAnteRun(run.seed, 'prep'),
      army: run.army, masterCards: run.masterCards, consumables: run.consumables,
      heldConsumableIds: run.heldConsumableIds, nextHeldConsumableSerial: run.nextHeldConsumableSerial,
      cash: run.cash, levels: run.levels, ante: encounter.ante, encounterIndex, match: encounter.name as AnteRun['match'],
      boss: initialBossState(definition.id), bossOrdinal, bossOrderOverrides: [{ ordinal: bossOrdinal, bossId: definition.id }],
      goal: bossGoalForEncounter(encounterIndex, definition.id), moveAllowance, movesLeft: moveAllowance,
      checksLeft: bossCheckAllowance(encounterIndex, definition.id), phase: 'prep' as const, turn: 'player' as const,
      score: 0, clock: null, bossModifiersSuppressed: false,
    } satisfies AnteRun;
    const started = beginEncounter(staged);
    if (started.phase !== 'playing') return rejected(run, started.message);
    return { run: started, resetBoard: true, output: `Jumped to ${definition.name} at ${definition.pool === 'final' ? 'final Ante 8' : 'regular Ante 1'} using normal encounter setup, quota, allowance, board, and Boss rules.` };
  }
  if (command.kind === 'modifier') {
    if (run.phase !== 'prep' && run.phase !== 'shop') return rejected(run, 'synthetic modifier fixtures are available only during prep or shop.');
    const piece = run.army.pieces[command.pieceId];
    if (!piece || piece.type === 'k' || piece.status !== 'deployed' || !Object.values(run.army.lineup).includes(piece.id)) return rejected(run, 'target must be an exact deployed non-king piece ID on the setup board.');
    if (command.modifier !== 'rainbow' && (piece.editionId || piece.modifierIds.includes('tempered'))) return rejected(run, 'the Edition slot is already occupied.');
    if (command.modifier === 'rainbow' && piece.auraId) return rejected(run, 'the Aura slot is already occupied.');
    const updated = command.modifier === 'magnetic' ? { ...piece, editionId: 'magnetic' as const } : command.modifier === 'glitched' ? { ...piece, editionId: 'glitched' as const } : { ...piece, auraId: 'rainbow' as const };
    return { run: { ...run, army: { ...run.army, pieces: { ...run.army.pieces, [piece.id]: updated } }, message: `Development-only ${command.modifier} modifier set on ${piece.id}.` }, resetBoard: false, output: `Dev-only ${command.modifier} modifier applied to ${piece.id}; no acquisition or charge occurred.` };
  }
  if (command.kind === 'apply') {
    const supported = command.consumable === 'Chaturanga: The Princess' || command.consumable === 'Chaturanga: The Wheat and Chessboard Problem' || command.consumable === 'Chaturanga: King Shirham' || command.consumable === 'Chaturanga: The Turk' || command.consumable === 'Cards of Chess: Deja Vu' || command.consumable === 'Cards of Chess: Gold' || command.consumable === 'Cards of Chess: Sacrifice!' || command.consumable === 'Cards of Chess: Talent';
    if (!supported || catalogStatusFor(command.consumable).status !== 'eligible') return rejected(run, 'only source-eligible Glass, Ancient, Gold, Metal, Red, Purple, and Blue Head effects can be applied by this command.');
    if (run.phase !== 'prep' && run.phase !== 'shop') return rejected(run, 'synthetic modifier application is available only during prep or shop.');
    if (run.consumables.length >= consumableCapacity(run)) return rejected(run, `held-consumable capacity is full (${consumableCapacity(run)}/${consumableCapacity(run)}).`);
    const target = run.army.pieces[command.pieceId];
    if (!target || target.type === 'k' || target.status !== 'deployed' || !Object.values(run.army.lineup).includes(target.id)) return rejected(run, 'target must be an exact deployed non-king piece ID on the setup board.');
    const serial = run.nextHeldConsumableSerial;
    const heldId = `dev:${run.seed}:modifier:${serial}`;
    if (run.heldConsumableIds.includes(heldId)) return rejected(run, 'dev held-card identity already exists; reset before reusing it.');
    const staged: AnteRun = { ...run, consumables: [...run.consumables, command.consumable], heldConsumableIds: [...run.heldConsumableIds, heldId], nextHeldConsumableSerial: serial + 1 };
    const applied = useConsumable(staged, heldId, command.pieceId, false, `dev:${run.seed}:apply:${serial}`);
    if (applied.heldConsumableIds.includes(heldId)) return rejected(run, applied.message || 'existing reducer rejected the effect for this target.');
    return { run: { ...applied, message: `DEVELOPMENT ONLY: ${command.consumable} applied to ${command.pieceId}; no purchase occurred.` }, resetBoard: false, output: `Synthetic dev use applied ${command.consumable} to ${command.pieceId}; normal effect reducer used, no charge.` };
  }
  if (command.kind === 'level') {
    const validCategory = command.category === 'Capture Bonus' || CHECK_CATEGORIES.some((category) => category.name === command.category);
    if (!validCategory) return rejected(run, `unknown approved check category: ${command.category}.`);
    if (!Number.isSafeInteger(command.value) || command.value < 1 || command.value > 99) return rejected(run, 'level must be between 1 and 99.');
    return { run: { ...run, levels: { ...run.levels, [command.category]: command.value }, message: `Development-only ${command.category} level set to ${command.value}.` }, resetBoard: false, output: `Dev level set: ${command.category} = ${command.value}.` };
  }
  if (command.family === 'mc') {
    if (!isMasterCardId(command.id) || catalogStatusFor(command.id).status !== 'eligible' || MASTER_CARD_DEFINITIONS[command.id].rarity === 'legendary') return rejected(run, `Master Card ID is not directly grantable: ${command.id}. Legendary cards are acquired only through Ascension.`);
    if (run.masterCards.length >= masterCardCapacity(run)) return rejected(run, `Master Card capacity is full (${masterCardCapacity(run)}/${masterCardCapacity(run)}).`);
    if (run.masterCards.some((card) => card.cardId === command.id)) return rejected(run, `Master Card already held: ${command.id}.`);
    let serial = 1;
    let id = `dev:${run.seed}:${command.id}:${serial}`;
    while (run.masterCards.some((card) => card.id === id)) { serial += 1; id = `dev:${run.seed}:${command.id}:${serial}`; }
    return { run: { ...run, masterCards: [...run.masterCards, { id, cardId: command.id }], message: `Development-only grant: ${command.id}; no purchase occurred.` }, resetBoard: false, output: `Dev grant added ${command.id} as ${id}; no charge or RNG draw.` };
  }
  if (!isConsumableId(command.id) || catalogStatusFor(command.id).status !== 'eligible') return rejected(run, `consumable ID is not source/owner-eligible: ${command.id}.`);
  if (run.consumables.length >= consumableCapacity(run)) return rejected(run, `Held-consumable capacity is full (${consumableCapacity(run)}/${consumableCapacity(run)}).`);
  const serial = run.nextHeldConsumableSerial;
  const heldId = `dev:${run.seed}:held:${serial}`;
  if (run.heldConsumableIds.includes(heldId)) return rejected(run, 'Dev held-card identity already exists; reset before reusing it.');
  return { run: {
    ...run,
    consumables: [...run.consumables, command.id],
    heldConsumableIds: [...run.heldConsumableIds, heldId],
    nextHeldConsumableSerial: serial + 1,
    message: `Development-only grant: ${command.id}; no purchase occurred.`,
  }, resetBoard: false, output: `Dev grant added "${command.id}" as ${heldId}; no charge or RNG draw.` };
}

export function mountFullGameTestConsole(host: HTMLElement, onCommand: (input: string) => string): void {
  const style = document.createElement('style');
  style.textContent = '.dev-full-test-console{margin:18px 0;padding:16px;background:#252b26;border:2px dashed #d7a750;color:#f1eee4}.dev-full-test-console h2{margin:0 0 7px;color:#f0d78e;font:500 1.2rem Georgia,serif}.dev-full-test-console p{line-height:1.45}.dev-full-test-console form{display:flex;gap:8px;flex-wrap:wrap}.dev-full-test-console input{flex:1 1 360px;min-height:44px;padding:9px 12px;background:#121713;color:#f3f4ee;border:1px solid #76816e;font:inherit}.dev-full-test-console button{min-height:44px;padding:9px 14px;background:#34493e;color:#fff5d8;border:1px solid #c2a256;font:inherit;font-weight:700}.dev-full-test-console pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:12px;background:#101512;border:1px solid #56634f;color:#e6e9dc;font:500 .82rem/1.5 ui-monospace,monospace}';
  host.append(style);
  const panel = document.createElement('aside'); panel.className = 'dev-full-test-console'; panel.setAttribute('aria-labelledby', 'dev-full-test-title');
  const heading = document.createElement('h2'); heading.id = 'dev-full-test-title'; heading.textContent = 'Developer test controls · nonpersistent scratch run';
  const note = document.createElement('p'); note.textContent = 'DEVELOPMENT ONLY. Commands alter synthetic in-memory state, never the normal player save. Purchases, scoring, and gameplay effects still use the visible game reducers.';
  const form = document.createElement('form');
  const label = document.createElement('label'); label.htmlFor = 'dev-full-test-command'; label.textContent = 'Command';
  const input = document.createElement('input'); input.id = 'dev-full-test-command'; input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = 'Type help for the validated command grammar';
  const submit = document.createElement('button'); submit.type = 'submit'; submit.textContent = 'Run dev command';
  const output = document.createElement('pre'); output.setAttribute('role', 'status'); output.setAttribute('aria-live', 'polite'); output.textContent = devTestHelp();
  form.append(label, input, submit);
  form.addEventListener('submit', (event) => { event.preventDefault(); output.textContent = onCommand(input.value); input.value = ''; input.focus(); });
  panel.append(heading, note, form, output); host.append(panel);
}
