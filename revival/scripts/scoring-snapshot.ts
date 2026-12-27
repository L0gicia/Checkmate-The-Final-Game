import { scorePlayerCheck } from '../src/roguelike/anteRun';
import { encounterAt } from '../src/roguelike/progression';
import { MASTER_CARD_REGISTRY, type MasterCardId } from '../src/roguelike/scoreEngine';
import { createInitialArmy } from '../src/roguelike/army';
import type { Square } from 'chess.js';

type Card = { readonly id: string; readonly cardId: MasterCardId; readonly auraId?: 'natural' | 'laminated' | 'rainbow' };
type Fixture = {
  id: string;
  purpose: string;
  fen: string;
  from: Square;
  to: Square;
  cards?: readonly Card[];
  army?: ReturnType<typeof createInitialArmy>;
  boardIds?: Readonly<Record<string, string>>;
};

const directFen = '4k3/8/8/8/8/8/8/R6K w - - 0 1';
const fixtures: Fixture[] = [
  { id: 'direct-baseline', purpose: 'ordinary legal rook check, no held cards', fen: directFen, from: 'a1', to: 'e1' },
  { id: 'direct-pressure-alone', purpose: 'single activation control for the copy fixture', fen: directFen, from: 'a1', to: 'e1', cards: [
    { id: 'snapshot:direct-pressure-alone', cardId: 'direct-pressure' },
  ] },
  { id: 'common-tempo-direct-pressure', purpose: 'Common whole-check additive effects in held order', fen: directFen, from: 'a1', to: 'e1', cards: [
    { id: 'snapshot:tempo', cardId: 'tempo' }, { id: 'snapshot:direct-pressure', cardId: 'direct-pressure' },
  ] },
  { id: 'uncommon-battery-double', purpose: 'Uncommon factor on a legal Double Check', fen: '4k3/8/8/8/8/8/4B3/4R2K w - - 0 1', from: 'e2', to: 'h5', cards: [
    { id: 'snapshot:battery', cardId: 'battery-alignment' },
  ] },
  { id: 'cross-check', purpose: 'supported Cross Check category fixture', fen: '4r3/8/8/8/Q6k/8/8/4K3 w - - 0 1', from: 'a4', to: 'e4', cards: [
    { id: 'snapshot:crossfire', cardId: 'crossfire' },
  ] },
  { id: 'en-passant-check', purpose: 'supported En Passant Check category fixture', fen: '4k3/8/8/4Pp2/6K1/8/8/4R3 w - f6 0 1', from: 'e5', to: 'f6', cards: [
    { id: 'snapshot:ep-specialist', cardId: 'en-passant-specialist' },
  ] },
  { id: 'rare-major-piece-activation', purpose: 'Rare reviewed Rook participant effects', fen: directFen, from: 'a1', to: 'e1', cards: [
    { id: 'snapshot:petrosian', cardId: 'tigran-petrosian' }, { id: 'snapshot:spassky', cardId: 'boris-spassky' },
  ] },
  { id: 'rare-copy-of-common-effect', purpose: 'Rare right-copy card applying the next held card at copier position', fen: directFen, from: 'a1', to: 'e1', cards: [
    { id: 'snapshot:copy', cardId: 'praggnanandhaa-r' }, { id: 'snapshot:copied-direct-pressure', cardId: 'direct-pressure' },
  ] },
];

const initialArmy = createInitialArmy();
const rook = Object.values(initialArmy.pieces).find((piece) => piece.type === 'r')!;
const knight = Object.values(initialArmy.pieces).find((piece) => piece.type === 'n')!;
const king = Object.values(initialArmy.pieces).find((piece) => piece.type === 'k')!;
const auraArmy = { ...initialArmy, pieces: {
  ...initialArmy.pieces,
  [rook.id]: { ...rook, auraId: 'rainbow' as const },
  [knight.id]: { ...knight, auraId: 'natural' as const },
} };
fixtures.push({
  id: 'double-stamp-aura-synergy',
  purpose: 'legal Double Check with Rainbow/Natural participant Auras and Double Stamp',
  fen: '8/8/8/4k3/8/4N3/8/4R2K w - - 0 1', from: 'e3', to: 'c4', army: auraArmy,
  boardIds: { e1: rook.id, e3: knight.id, h1: king.id, e5: 'black:snapshot:king' },
  cards: [{ id: 'snapshot:double-stamp', cardId: 'double-stamp' }],
});

function cardSummary(card: Card) {
  const definition = MASTER_CARD_REGISTRY[card.cardId];
  return { instanceId: card.id, cardId: card.cardId, name: definition.name, rarity: definition.rarity, ...(card.auraId ? { auraId: card.auraId } : {}) };
}

const results = fixtures.map((fixture) => {
  const score = scorePlayerCheck(fixture.fen, { from: fixture.from, to: fixture.to }, {}, 0, 0, fixture.army, fixture.boardIds, fixture.cards ?? []);
  if (!score) throw new Error(`Fixture ${fixture.id} did not produce a legal scored check`);
  const withoutHeldMasterCards = scorePlayerCheck(fixture.fen, { from: fixture.from, to: fixture.to }, {}, 0, 0, fixture.army, fixture.boardIds, []);
  if (!withoutHeldMasterCards) throw new Error(`Fixture ${fixture.id} did not retain its legal check without held Master Cards`);
  return {
    id: fixture.id,
    purpose: fixture.purpose,
    move: `${fixture.from}-${fixture.to}`,
    primaryCategory: score.category,
    tags: score.tags,
    withoutHeldMasterCards: { chips: withoutHeldMasterCards.chips, multiplier: withoutHeldMasterCards.multiplier, points: withoutHeldMasterCards.points },
    heldCards: (fixture.cards ?? []).map(cardSummary),
    operations: score.operations.filter((operation) => operation.phase !== 'category' && operation.phase !== 'final').map((operation) => ({
      phase: operation.phase, source: operation.sourceLabel, sourceId: operation.sourceId,
      kind: operation.kind, chipsDelta: operation.afterChips - operation.beforeChips,
      multiplierDelta: operation.afterMultiplier - operation.beforeMultiplier,
    })),
    outcome: { chips: score.chips, multiplier: score.multiplier, points: score.points },
  };
});

const quotaCheckpoints = [0, 12, 23].map((index) => {
  const encounter = encounterAt(index);
  return { ante: encounter.ante, encounter: encounter.name, goal: encounter.goal, quotaStatus: encounter.quotaStatus };
});
const quotaComparison = results.map((result) => ({
  fixtureId: result.id,
  points: result.outcome.points,
  atEachQuota: quotaCheckpoints.map((checkpoint) => ({ ...checkpoint, clearsFixture: result.outcome.points >= checkpoint.goal })),
}));

console.log(JSON.stringify({
  schema: 'checkmate.scoring-fixture-snapshot.v1',
  scope: 'Deterministic score calculator diagnostics from legal move fixtures; not playability, acquisition, or full-run balance evidence.',
  calculator: 'scorePlayerCheck -> classifyCheckMove -> calculateCheckScore',
  quotaCheckpoints,
  quotaComparison,
  fixtures: results,
}, null, 2));

