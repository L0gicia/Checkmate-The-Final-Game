import { describe, expect, it } from 'vitest';
import { BOSS_REGISTRY, FINAL_BOSS_REGISTRY, REGULAR_BOSS_REGISTRY, advanceBoss, bossForOrdinal, bossGoalForEncounter, bossMoveAllowance, bossReward, initialBossState } from '../src/roguelike/bosses';
import { beginEncounter, createAnteRun, leaveShop, recordEngineOutcome, recordPlayerMove } from '../src/roguelike/anteRun';
import { activeBossForMatch, bossOpponentPieces } from '../src/roguelike/bosses';
import { buildEncounterPosition, createInitialArmy, recruitTemperedRook } from '../src/roguelike/army';
import { readSave, createSave, serializeSave } from '../src/roguelike/save';
import { createGame } from '../src/game';
import { encounterAt } from '../src/roguelike/progression';

describe('seeded boss registry and tactic counters', () => {
  it('shows the saved Boss rule only during an actual Boss encounter', () => {
    expect(activeBossForMatch('Your Friend', 'the-crusader', 0)).toBeNull();
    expect(activeBossForMatch('Your Enemy', 'the-crusader', 1)).toBeNull();
    expect(activeBossForMatch('Boss', 'the-crusader', 0)).toBeNull();
    expect(activeBossForMatch('Boss', 'the-crusader', 2)?.name).toBe('The Crusader');
  });
  it('uses a no-repeat regular Boss pool and the distinct Ante 8 Press pool', () => {
    expect(REGULAR_BOSS_REGISTRY.map((boss) => boss.id)).toEqual(['the-crusader', 'the-inquisition', 'the-fifty-move-rule', 'the-stubborn', 'the-various', 'the-wise', 'the-one-check', 'viva-la-revolution', 'royal-coup', 'the-clock', 'botez-gambit', 'the-taunter', 'the-punisher']);
    expect(FINAL_BOSS_REGISTRY.map((boss) => boss.id)).toEqual(['the-press', 'the-cheater', 'the-force-of-the-jedi', 'the-ai']);
    const regular = Array.from({ length: REGULAR_BOSS_REGISTRY.length }, (_, ordinal) => bossForOrdinal('confirmed-boss-pools', ordinal));
    expect(regular.map((boss) => boss.id)).toContain('the-crusader');
    expect(regular.map((boss) => boss.id)).toContain('the-inquisition');
    expect(new Set(regular.map((boss) => boss.id)).size).toBe(REGULAR_BOSS_REGISTRY.length);
    const regularCycleOrdinals = [...Array.from({ length: 7 }, (_, ordinal) => ordinal), ...Array.from({ length: REGULAR_BOSS_REGISTRY.length - 7 }, (_, offset) => offset + 8)];
    const fullRegularCycle = regularCycleOrdinals.map((ordinal) => bossForOrdinal('regular-cycle-plus-final-gap', ordinal));
    expect(fullRegularCycle.map((boss) => boss.id)).toHaveLength(REGULAR_BOSS_REGISTRY.length);
    expect(new Set(fullRegularCycle.map((boss) => boss.id)).size).toBe(REGULAR_BOSS_REGISTRY.length);
    expect(fullRegularCycle.every((boss) => REGULAR_BOSS_REGISTRY.some((candidate) => candidate.id === boss.id))).toBe(true);
    expect(FINAL_BOSS_REGISTRY).toContain(bossForOrdinal('regular-cycle-plus-final-gap', 7));
    expect(FINAL_BOSS_REGISTRY.map((boss) => boss.id)).toContain(bossForOrdinal('confirmed-boss-pools', 7).id);
    expect(bossForOrdinal('confirmed-boss-pools', 7)).toEqual(bossForOrdinal('confirmed-boss-pools', 7));
    for (let seed = 0; seed < 50; seed++) {
      for (let ordinal = 0; ordinal < 7; ordinal++) expect(REGULAR_BOSS_REGISTRY.map((boss) => boss.id)).toContain(bossForOrdinal(`pool-seed-${seed}`, ordinal).id);
      expect(FINAL_BOSS_REGISTRY.map((boss) => boss.id)).toContain(bossForOrdinal(`pool-seed-${seed}`, 7).id);
    }
    expect(new Set(Array.from({ length: 100 }, (_, seed) => bossForOrdinal(`final-seed-${seed}`, 7).id))).toEqual(new Set(FINAL_BOSS_REGISTRY.map((boss) => boss.id)));
  });

  it('uses 100 White moves normally and 50 only for The Fifty-Move Rule Boss', () => {
    expect(bossMoveAllowance(0, 'the-fifty-move-rule')).toBe(100);
    expect(bossMoveAllowance(2, 'the-fifty-move-rule')).toBe(50);
    expect(bossMoveAllowance(23, 'the-press')).toBe(100);
    expect(bossMoveAllowance(2, 'the-crusader')).toBe(100);
  });

  it('applies the selected Fifty-Move Rule cap when a new Boss encounter starts', () => {
    const seed = Array.from({ length: 2000 }, (_, index) => `fifty-boss-${index}`).find((value) => bossForOrdinal(value, 0).id === 'the-fifty-move-rule');
    expect(seed).toBeTruthy();
    if (!seed) return;
    const initial = createAnteRun(seed, 'prep');
    const enemy = leaveShop({ ...initial, phase: 'shop' });
    const boss = leaveShop({ ...enemy, phase: 'shop' });
    expect(boss.boss?.id).toBe('the-fifty-move-rule');
    expect(boss).toMatchObject({ encounterIndex: 2, movesLeft: 50, moveAllowance: 50 });
  });

  it('gives The Press 750000 at the Ante 8 Boss while ordinary Boss remains 2x', () => {
    expect(bossGoalForEncounter(23, 'the-press')).toBe(750000);
    expect(bossGoalForEncounter(23, 'the-crusader')).toBe(250000);
    expect(bossGoalForEncounter(21, 'the-press')).toBe(125000);
  });

  it('uses owner-confirmed Wise, AI, and One-Check quota defaults', () => {
    expect(bossGoalForEncounter(2, 'the-one-check')).toBe(100);
    expect(bossGoalForEncounter(5, 'the-one-check')).toBe(250);
    expect(bossGoalForEncounter(23, 'the-ai')).toBe(375000);
    expect(bossGoalForEncounter(23, 'the-press')).toBe(750000);
    expect(bossGoalForEncounter(23, 'the-crusader')).toBe(250000);
  });

  it('registers Botez Gambit as an owner-approved regular Boss with its exact deadline', () => {
    const definition = BOSS_REGISTRY.find((boss) => boss.id === 'botez-gambit');
    expect(definition).toMatchObject({ name: 'Botez Gambit', ownerApproved: true, pool: 'regular' });
    expect(definition?.description).toContain('White move 11');
    expect(definition?.description).toContain('Promoted Queens');
    expect(definition?.description).toContain('one-time deadline');
    expect(REGULAR_BOSS_REGISTRY).toContain(definition);
    const regularOrdinals = [...Array.from({ length: 7 }, (_, ordinal) => ordinal), ...Array.from({ length: REGULAR_BOSS_REGISTRY.length - 7 }, (_, offset) => offset + 8)];
    const cycle = regularOrdinals.map((ordinal) => bossForOrdinal('botez-regular-cycle', ordinal));
    expect(cycle.map((boss) => boss.id)).toContain('botez-gambit');
    expect(new Set(cycle.map((boss) => boss.id)).size).toBe(REGULAR_BOSS_REGISTRY.length);
  });

  it('registers Taunter and Punisher as owner-approved regular Bosses with bounded rules', () => {
    expect(BOSS_REGISTRY.find((boss) => boss.id === 'the-taunter')).toMatchObject({
      name: 'The Taunter', ownerApproved: true, pool: 'regular',
    });
    expect(BOSS_REGISTRY.find((boss) => boss.id === 'the-punisher')).toMatchObject({
      name: 'The Punisher', ownerApproved: true, pool: 'regular',
    });
    expect(BOSS_REGISTRY.find((boss) => boss.id === 'the-taunter')?.description).toContain('floor of 1');
    expect(BOSS_REGISTRY.find((boss) => boss.id === 'the-punisher')?.description).toContain('three legal turns');
  });

  it('starts a newly selected One-Check Boss with its quota and single check', () => {
    const seed = Array.from({ length: 2000 }, (_, index) => `one-check-boss-${index}`).find((value) => bossForOrdinal(value, 0).id === 'the-one-check');
    expect(seed).toBeTruthy();
    if (!seed) return;
    let run = createAnteRun(seed, 'prep');
    run = leaveShop({ ...run, phase: 'shop' });
    run = leaveShop({ ...run, phase: 'shop' });
    expect(run).toMatchObject({ encounterIndex: 2, goal: 100, checksLeft: 1, moveAllowance: 100, movesLeft: 100 });
    expect(run.boss?.id).toBe('the-one-check');
  });

  it('draws and stores only the current ante Boss before Your Friend begins', () => {
    const first = createAnteRun('ante-boss-visible', 'prep');
    expect(first.match).toBe('Your Friend');
    expect(first.boss?.id).toBe(bossForOrdinal(first.seed, 0).id);
    const selected = BOSS_REGISTRY.find((boss) => boss.id === first.boss?.id);
    expect(selected?.sourceGrounded || selected?.ownerApproved).toBe(true);
    expect(first.bossOrdinal).toBe(1);
    expect(Object.keys(first).filter((key) => /futureBoss/i.test(key))).toEqual([]);
    expect(createAnteRun(first.seed, 'prep').boss?.id).toBe(first.boss?.id);
  });
  it('registers both modifier-suppression Bosses in the seeded pool and persists selected identity with and without Carlsen', () => {
    for (const [id, label, description] of [
      ['viva-la-revolution', 'Viva la Revolution', 'Rook and Queen'],
      ['royal-coup', 'Royal Coup', 'Pawn, Knight, and Bishop'],
    ] as const) {
      const definition = BOSS_REGISTRY.find((boss) => boss.id === id)!;
      expect(definition).toMatchObject({ name: label, ownerApproved: true, pool: 'regular', modifierSuppression: id === 'royal-coup' ? 'minor-piece' : 'major-piece' });
      expect(definition.description).toContain(description);
      expect(REGULAR_BOSS_REGISTRY).toContain(definition);
      const initial = createAnteRun(`modifier-boss-save:${id}`, 'prep');
      const pieceIds = ['white:r:a1', 'white:q:d1', 'white:p:e2', 'white:n:b1', 'white:b:c1'] as const;
      const pieces = { ...initial.army.pieces,
        [pieceIds[0]]: { ...initial.army.pieces[pieceIds[0]], editionId: 'glass' as const, auraId: 'laminated' as const, headId: 'red' as const },
        [pieceIds[1]]: { ...initial.army.pieces[pieceIds[1]], editionId: 'glitched' as const, auraId: 'natural' as const },
        [pieceIds[2]]: { ...initial.army.pieces[pieceIds[2]], editionId: 'metal' as const, headId: 'gold' as const },
        [pieceIds[3]]: { ...initial.army.pieces[pieceIds[3]], editionId: 'ancient' as const, auraId: 'rainbow' as const, headId: 'red' as const },
        [pieceIds[4]]: { ...initial.army.pieces[pieceIds[4]], editionId: 'magnetic' as const, auraId: 'laminated' as const },
      };
      const base = { ...initial, army: { ...initial.army, pieces }, encounterIndex: 2, ante: 1, match: 'Boss' as const, goal: bossGoalForEncounter(2, id), boss: initialBossState(id) };
      const active = beginEncounter(base);
      expect(active).toMatchObject({ phase: 'playing', bossModifiersSuppressed: false, boss: { id } });
      const restored = readSave(serializeSave(createSave(active, createGame(active.encounterStartFen))));
      expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
      if (restored.kind === 'valid') expect(restored.value.run).toMatchObject({ boss: { id }, bossModifiersSuppressed: false,
        army: { pieces: { [pieceIds[0]]: { editionId: 'glass', auraId: 'laminated', headId: 'red' }, [pieceIds[1]]: { editionId: 'glitched', auraId: 'natural' }, [pieceIds[2]]: { editionId: 'metal', headId: 'gold' }, [pieceIds[3]]: { editionId: 'ancient', auraId: 'rainbow', headId: 'red' }, [pieceIds[4]]: { editionId: 'magnetic', auraId: 'laminated' } } } });
      const carlsenActive = beginEncounter({ ...base, masterCards: [{ id: 'carlsen:held', cardId: 'magnus-carlsen' }] });
      expect(carlsenActive).toMatchObject({ boss: { id }, bossModifiersSuppressed: true });
      const carlsenRestored = readSave(serializeSave(createSave(carlsenActive, createGame(carlsenActive.encounterStartFen))));
      expect(carlsenRestored.kind, carlsenRestored.kind === 'invalid' ? carlsenRestored.reason : '').toBe('valid');
      if (carlsenRestored.kind === 'valid') expect(carlsenRestored.value.run).toMatchObject({ boss: { id }, bossModifiersSuppressed: true });
    }
  });
  it('uses fresh seeds for ordinary starts while keeping explicitly seeded starts deterministic', () => {
    const first = createAnteRun(undefined, 'prep');
    const second = createAnteRun(undefined, 'prep');
    expect(first.seed).not.toBe(second.seed);
    expect(createAnteRun('fixed-run-seed', 'prep').seed).toBe('fixed-run-seed');
    expect(createAnteRun('fixed-run-seed', 'prep').boss?.id).toBe(createAnteRun('fixed-run-seed', 'prep').boss?.id);
  });

  it('keeps the revealed ante Boss stable through Small and Big and advances only at the next ante', () => {
    const first = createAnteRun('ante-boss-visible', 'prep');
    const selected = first.boss;
    const afterSmall = leaveShop({ ...first, phase: 'shop' });
    expect(afterSmall.boss).toEqual(selected);
    expect(afterSmall.bossOrdinal).toBe(1);
    const afterBig = leaveShop({ ...afterSmall, phase: 'shop' });
    expect(afterBig.boss).toEqual(selected);
    expect(afterBig.bossOrdinal).toBe(1);
    const anteTwo = leaveShop({ ...afterBig, phase: 'shop' });
    expect(anteTwo.ante).toBe(2);
    expect(anteTwo.boss?.id).toBe(bossForOrdinal(first.seed, 1).id);
    expect(anteTwo.bossOrdinal).toBe(2);
  });
  it('selects deterministically without repeats across each eligible pool cycle', () => {
    const length = REGULAR_BOSS_REGISTRY.length;
    const first = Array.from({ length }, (_, i) => bossForOrdinal('boss-seed', i).id);
    const secondOrdinals = Array.from({ length }, (_, index) => index + length + 1);
    const second = secondOrdinals.map((ordinal) => bossForOrdinal('boss-seed', ordinal).id);
    expect(new Set(first).size).toBe(length);
    expect(new Set(second).size).toBe(length);
    expect(FINAL_BOSS_REGISTRY.map((boss) => boss.id)).toContain(bossForOrdinal('boss-seed', 7).id);
    expect(Array.from({ length }, (_, i) => bossForOrdinal('boss-seed', i).id)).toEqual(first);
    expect(BOSS_REGISTRY.some((boss) => bossForOrdinal('other-seed', 0).id !== boss.id)).toBe(true);
  });

  it('builds the source-grounded Crusader and Inquisition into the legal chess position with stable Black IDs', () => {
    for (const [id, type] of [['the-crusader', 'n'], ['the-inquisition', 'b']] as const) {
      const extras = bossOpponentPieces(id, 2);
      const built = buildEncounterPosition(createInitialArmy(), 2, extras);
      expect(built).toHaveProperty('valid', true);
      if ('reason' in built) continue;
      expect(extras.map((piece) => built.boardIds[piece.square])).toEqual(extras.map((piece) => piece.id));
      expect(extras.every((piece) => piece.type === type)).toBe(true);
      const game = createGame(built.fen);
      for (const piece of extras) expect(game.get(piece.square)).toMatchObject({ type, color: 'b' });
      expect(built.fen.split('/')[2]).toBe(type === 'n' ? 'nn4nn' : 'bb4bb');
      expect(game.inCheck()).toBe(false);
      expect(game.outcome()).toBeNull();
      expect(game.move('e2', 'e4')).not.toBeNull();
      expect(game.turn()).toBe('b');
      expect(game.fen()).toBe(`${type === 'n' ? 'rnbqkbnr/pppppppp/nn4nn' : 'rnbqkbnr/pppppppp/bb4bb'}/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1`);
      expect(game.inCheck()).toBe(false);
      expect(game.outcome()).toBeNull();
    }
  });

  it('builds correctly colored 44-piece controlled engine positions from the production roster and Boss builder', () => {
    for (const [id, type] of [['the-crusader', 'n'], ['the-inquisition', 'b']] as const) {
      let army = createInitialArmy();
      for (const square of ['a3', 'b3', 'c3', 'd3', 'e3', 'f3', 'g3', 'h3'] as const) {
        const recruit = recruitTemperedRook(army, square);
        expect(recruit).not.toHaveProperty('error');
        if ('error' in recruit) continue;
        army = recruit.army;
      }
      const built = buildEncounterPosition(army, 2, bossOpponentPieces(id, 2));
      expect(built).toHaveProperty('valid', true);
      if ('reason' in built) continue;
      expect(built.fen).toBe(`${type === 'n' ? 'rnbqkbnr/pppppppp/nn4nn' : 'rnbqkbnr/pppppppp/bb4bb'}/8/8/RRRRRRRR/PPPPPPPP/RNBQKBNR w KQkq - 0 1`);
      expect(built.fen.split('/')[2]).toBe(type === 'n' ? 'nn4nn' : 'bb4bb');
      expect(built.fen.split('/')[5]).toBe('RRRRRRRR');
      for (const square of ['a6', 'b6', 'g6', 'h6'] as const) expect(createGame(built.fen).get(square)).toMatchObject({ type, color: 'b' });
      const game = createGame(built.fen);
      expect(game.turn()).toBe('w');
      expect(game.move('a3', 'a4')).not.toBeNull();
      expect(game.turn()).toBe('b');
      expect(game.fen()).toBe(`${type === 'n' ? 'rnbqkbnr/pppppppp/nn4nn' : 'rnbqkbnr/pppppppp/bb4bb'}/8/R7/1RRRRRRR/PPPPPPPP/RNBQKBNR b KQkq - 1 1`);
      expect(game.inCheck()).toBe(false);
      expect(game.outcome()).toBeNull();
      expect(game.legalMoves('a6').length).toBeGreaterThan(0);
    }
  });

  it('persists a live source-grounded Boss board and exact opponent identities', () => {
    const base = { ...createAnteRun('boss-save-source', 'prep'), encounterIndex: 2, ante: 1, match: 'Boss' as const, goal: encounterAt(2).goal, boss: initialBossState('the-inquisition'), bossOrdinal: 1 };
    const playing = beginEncounter(base);
    const saved = createSave(playing, createGame(playing.encounterStartFen));
    const restored = readSave(serializeSave(saved));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind !== 'valid') return;
    expect(restored.value.run.encounterStartFen).toBe(playing.encounterStartFen);
    expect(Object.values(restored.value.run.boardIds).filter((id) => id.includes(':boss:'))).toHaveLength(4);
  });

  it('preserves a saved Boss identity when its pool classification changes', () => {
    const base = { ...createAnteRun('saved-final-boss', 'prep'), encounterIndex: 2, ante: 1, match: 'Boss' as const,
      goal: encounterAt(2).goal, movesLeft: 100, moveAllowance: 100, boss: initialBossState('the-cheater'), bossOrdinal: 1 };
    const playing = beginEncounter(base);
    const restored = readSave(serializeSave(createSave(playing, createGame(playing.encounterStartFen))));
    expect(restored.kind, restored.kind === 'invalid' ? restored.reason : '').toBe('valid');
    if (restored.kind === 'valid') expect(restored.value.run.boss?.id).toBe('the-cheater');
  });

  it('counts only the selected tactic and produces a one-time-on-clear reward amount', () => {
    const contract = BOSS_REGISTRY.find((boss) => boss.id === 'capture-contract')!;
    let state = initialBossState(contract.id);
    state = advanceBoss(state, 'quiet')!;
    expect(bossReward(state)).toBe(0);
    state = advanceBoss(state, 'capture')!;
    expect(state.counters.capture).toBe(1);
    expect(bossReward(state)).toBe(2);
    expect(advanceBoss(null, 'capture')).toBeNull();
  });

  it('does not apply an old prototype Boss cash bonus to a saved run', () => {
    const initial = createAnteRun('capture-boss');
    const run = { ...initial, encounterIndex: 2, match: 'Boss' as const, phase: 'playing' as const, turn: 'player' as const, score: initial.goal,
      boss: initialBossState('capture-contract') };
    const afterCapture = recordPlayerMove(run, null, 'live', 'boss:capture:1', 'capture');
    expect(afterCapture.score).toBe(initial.goal);
    expect(afterCapture.movesLeft).toBe(99);
    expect(afterCapture.boss?.counters.capture).toBe(1);
    const cleared = recordEngineOutcome(afterCapture, 'live', 'boss:engine:1');
    expect(cleared.phase).toBe('cashout');
    expect(cleared.cashOutBreakdown).toMatchObject({ bossBonus: 0, total: 13 });
    expect(cleared.boss?.awarded).toBe(false);
    expect(recordPlayerMove(cleared, null, 'live', 'boss:capture:1', 'capture')).toBe(cleared);
  });

  it('does not pay a boss reward on a drawn/lost match', () => {
    const run = { ...createAnteRun('capture-boss-loss'), phase: 'playing' as const, turn: 'player' as const,
      boss: initialBossState('capture-contract'), cash: 9 };
    const lost = recordPlayerMove(run, null, 'draw', 'boss:draw:1', 'capture');
    expect(lost.phase).toBe('cashout');
    expect(lost.cash).toBe(9);
    expect(lost.cashOut).toBe(0);
  });

  it('does not include a boss reward when a successful clear misses its tactic target', () => {
    const initial = createAnteRun('capture-boss-miss');
    const run = { ...initial, phase: 'playing' as const, turn: 'engine' as const, score: initial.goal,
      boss: initialBossState('capture-contract') };
    const cleared = recordEngineOutcome(run, 'live', 'boss:miss:clear');
    expect(cleared.phase).toBe('cashout');
    expect(cleared.cashOutBreakdown?.bossBonus).toBe(0);
    expect(cleared.cashOutBreakdown?.total).toBe(9);
  });
});
