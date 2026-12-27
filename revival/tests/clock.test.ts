import { describe, expect, it } from 'vitest';
import { createGame } from '../src/game';
import { beginEncounter, createAnteRun, recordEngineOutcome, settleRunClock } from '../src/roguelike/anteRun';
import { initialBossState } from '../src/roguelike/bosses';
import { encounterAt } from '../src/roguelike/progression';
import { commitSoloPlayerMove, applySoloEngineMoveIdentity } from '../src/roguelike/soloMove';
import { createSave, readSave, serializeSave } from '../src/roguelike/save';
import {
  CLOCK_INCREMENT_MS,
  CLOCK_INITIAL_MS,
  completeEncounterClockMove,
  isValidEncounterClock,
  settleEncounterClock,
  startEncounterClock,
} from '../src/roguelike/clock';

describe('persistable encounter chess clock', () => {
  it('starts with three minutes each and runs White only', () => {
    const clock = startEncounterClock(10_000);
    expect(clock).toEqual({ whiteMsRemaining: CLOCK_INITIAL_MS, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'white', activeSince: 10_000 });
    const settled = settleEncounterClock(clock, 12_500);
    expect(settled.timedOut).toBeNull();
    expect(settled.clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS - 2_500, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'white', activeSince: 12_500 });
  });

  it('adds two seconds only after a legal completed move and switches the active side', () => {
    const before = startEncounterClock(0);
    const white = completeEncounterClockMove(before, 'white', 7_000, true);
    expect(white.timedOut).toBeNull();
    expect(white.completed).toBe(true);
    expect(white.clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS - 7_000 + CLOCK_INCREMENT_MS, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'black', activeSince: 7_000 });
    const black = completeEncounterClockMove(white.clock, 'black', 11_000, true);
    expect(black.clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS - 7_000 + CLOCK_INCREMENT_MS, blackMsRemaining: CLOCK_INITIAL_MS - 4_000 + CLOCK_INCREMENT_MS, activeSide: 'white', activeSince: 11_000 });
  });

  it('settles but does not increment on an invalid move, and times out exactly at zero', () => {
    const before = startEncounterClock(100);
    const invalid = completeEncounterClockMove(before, 'white', 2_100, false);
    expect(invalid).toMatchObject({ completed: false, timedOut: null, clock: { whiteMsRemaining: CLOCK_INITIAL_MS - 2_000, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'white', activeSince: 2_100 } });
    const lastMillisecond = settleEncounterClock(before, 180_099);
    expect(lastMillisecond).toMatchObject({ timedOut: null, clock: { whiteMsRemaining: 1, activeSide: 'white' } });
    const expired = completeEncounterClockMove(before, 'white', 180_100, true);
    expect(expired).toMatchObject({ completed: false, timedOut: 'white', clock: { whiteMsRemaining: 0, activeSide: null, activeSince: null } });
  });

  it('times out Black independently and validates saved active timestamps and balances', () => {
    const black = { ...startEncounterClock(0), activeSide: 'black' as const, activeSince: 50_000 };
    expect(settleEncounterClock(black, 230_000)).toMatchObject({ timedOut: 'black', clock: { blackMsRemaining: 0, activeSide: null, activeSince: null } });
    expect(isValidEncounterClock(startEncounterClock(42))).toBe(true);
    expect(isValidEncounterClock({ ...startEncounterClock(42), activeSince: null })).toBe(false);
    expect(isValidEncounterClock({ ...startEncounterClock(42), whiteMsRemaining: -1 })).toBe(false);
  });

  it('starts only on a committed Clock Boss, bypasses for Carlsen, and persists on a live save', () => {
    const prep = { ...createAnteRun('clock-start', 'prep'), encounterIndex: 2, match: 'Boss' as const, goal: encounterAt(2).goal, boss: initialBossState('the-clock') };
    const started = beginEncounter(prep, 5_000);
    expect(started.clock).toEqual(startEncounterClock(5_000));
    const game = createGame(started.encounterStartFen);
    const saved = serializeSave(createSave(started, game));
    const restored = readSave(saved);
    expect(restored, JSON.stringify(restored)).toMatchObject({ kind: 'valid', value: { run: { clock: { activeSide: 'white', activeSince: 5_000 } } } });
    if (restored.kind === 'valid') expect(settleRunClock(restored.value.run, 6_000).clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS - 1_000, activeSide: 'white', activeSince: 6_000 });
    const missingClock = JSON.parse(saved) as { run: { clock: unknown } };
    missingClock.run.clock = null;
    expect(readSave(JSON.stringify(missingClock)).kind).toBe('invalid');
    const carlsen = beginEncounter({ ...prep, masterCards: [{ id: 'carlsen', cardId: 'magnus-carlsen' }] }, 5_000);
    expect(carlsen.bossModifiersSuppressed).toBe(true);
    expect(carlsen.clock).toBeNull();
    expect(createAnteRun('ordinary').clock).toBeNull();
  });

  it('migrates schema 27 ordinary saves without inventing an active clock', () => {
    const old = createSave(createAnteRun('clock-v27'), createGame());
    const legacy = { ...old, schema: 27, run: { ...old.run } } as unknown as Record<string, unknown>;
    delete (legacy.run as Record<string, unknown>).clock;
    const read = readSave(JSON.stringify(legacy));
    expect(read).toMatchObject({ kind: 'valid', migrated: true, value: { run: { clock: null } } });
  });

  it('charges real White and Black move time, grants legal-move increments, and switches sides', () => {
    const prep = { ...createAnteRun('clock-transaction', 'prep'), encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('the-clock') };
    let run = beginEncounter(prep, 10_000);
    const game = createGame(run.encounterStartFen);
    const player = commitSoloPlayerMove(run, game, 'e2', 'e4', undefined, 'clock-white-1', 12_000)!;
    run = player.run;
    expect(run.clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'black', activeSince: 12_000 });
    const engineMove = game.move('e7', 'e5')!;
    const identified = applySoloEngineMoveIdentity(run, { from: engineMove.from, to: engineMove.to, color: 'b', flags: engineMove.flags })!;
    run = recordEngineOutcome(identified, 'live', 'clock-black-1', undefined, game.fen(), 17_000);
    expect(run.clock).toMatchObject({ whiteMsRemaining: CLOCK_INITIAL_MS, blackMsRemaining: CLOCK_INITIAL_MS - 5_000 + CLOCK_INCREMENT_MS, activeSide: 'white', activeSince: 17_000 });
  });

  it('settles timeout exactly once, with quota-based Black outcome and no move application', () => {
    const base = { ...createAnteRun('clock-timeout'), encounterIndex: 2, match: 'Boss' as const, boss: initialBossState('the-clock'), phase: 'playing' as const, turn: 'engine' as const };
    const blackClock = { whiteMsRemaining: CLOCK_INITIAL_MS, blackMsRemaining: 1_000, activeSide: 'black' as const, activeSince: 0 };
    const under = settleRunClock({ ...base, clock: blackClock, score: 0 }, 1_000);
    expect(under).toMatchObject({ phase: 'lost', clock: { blackMsRemaining: 0, activeSide: null } });
    expect(recordEngineOutcome(under, 'live', 'stale-reply', undefined, undefined, 1_100)).toBe(under);
    const met = settleRunClock({ ...base, clock: blackClock, score: base.goal }, 1_000);
    expect(met.phase).toBe('cashout');
    expect(met.score).toBe(base.goal);
    const white = settleRunClock({ ...base, turn: 'player', clock: { ...blackClock, whiteMsRemaining: 1_000, activeSide: 'white' }, score: 0 }, 1_000);
    expect(white.phase).toBe('lost');
    expect(white.message).toContain('White');
  });
});
