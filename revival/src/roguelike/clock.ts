export type ClockSide = 'white' | 'black';
export interface EncounterClock {
  readonly whiteMsRemaining: number;
  readonly blackMsRemaining: number;
  readonly activeSide: ClockSide | null;
  readonly activeSince: number | null;
}
export interface ClockSettlement {
  readonly clock: EncounterClock;
  readonly timedOut: ClockSide | null;
}
export interface ClockMoveCompletion extends ClockSettlement {
  readonly completed: boolean;
}

export const CLOCK_INITIAL_MS = 180_000;
export const CLOCK_INCREMENT_MS = 2_000;
export const CLOCK_MAX_REMAINING_MS = CLOCK_INITIAL_MS + 100 * CLOCK_INCREMENT_MS;

export function startEncounterClock(atMs: number): EncounterClock {
  const timestamp = Number.isSafeInteger(atMs) && atMs >= 0 ? atMs : Date.now();
  return { whiteMsRemaining: CLOCK_INITIAL_MS, blackMsRemaining: CLOCK_INITIAL_MS, activeSide: 'white', activeSince: timestamp };
}

export function isValidEncounterClock(value: unknown): value is EncounterClock {
  if (!value || typeof value !== 'object') return false;
  const clock = value as Partial<EncounterClock>;
  if (!Number.isSafeInteger(clock.whiteMsRemaining) || clock.whiteMsRemaining! < 0 || clock.whiteMsRemaining! > CLOCK_MAX_REMAINING_MS) return false;
  if (!Number.isSafeInteger(clock.blackMsRemaining) || clock.blackMsRemaining! < 0 || clock.blackMsRemaining! > CLOCK_MAX_REMAINING_MS) return false;
  if (clock.activeSide !== null && clock.activeSide !== 'white' && clock.activeSide !== 'black') return false;
  if (clock.activeSide === null) return clock.activeSince === null;
  return Number.isSafeInteger(clock.activeSince) && clock.activeSince! >= 0 && (clock.activeSide === 'white' ? clock.whiteMsRemaining! > 0 : clock.blackMsRemaining! > 0);
}

export function stopEncounterClock(clock: EncounterClock): EncounterClock {
  return { ...clock, activeSide: null, activeSince: null };
}

export function settleEncounterClock(clock: EncounterClock, atMs: number): ClockSettlement {
  if (clock.activeSide === null || clock.activeSince === null) return { clock, timedOut: null };
  if (!Number.isSafeInteger(atMs) || atMs < 0 || !isValidEncounterClock(clock)) {
    return { clock: stopEncounterClock(clock), timedOut: clock.activeSide };
  }
  const elapsed = Math.max(0, atMs - clock.activeSince);
  const remaining = clock.activeSide === 'white' ? clock.whiteMsRemaining : clock.blackMsRemaining;
  if (elapsed >= remaining) {
    const timedOut = clock.activeSide;
    const timedOutClock = timedOut === 'white' ? { ...clock, whiteMsRemaining: 0 } : { ...clock, blackMsRemaining: 0 };
    return { clock: stopEncounterClock(timedOutClock), timedOut };
  }
  const settled = clock.activeSide === 'white'
    ? { ...clock, whiteMsRemaining: remaining - elapsed, activeSince: Math.max(clock.activeSince, atMs) }
    : { ...clock, blackMsRemaining: remaining - elapsed, activeSince: Math.max(clock.activeSince, atMs) };
  return { clock: settled, timedOut: null };
}

export function completeEncounterClockMove(clock: EncounterClock, side: ClockSide, atMs: number, legal: boolean): ClockMoveCompletion {
  const settled = settleEncounterClock(clock, atMs);
  if (settled.timedOut || !legal || settled.clock.activeSide !== side || settled.clock.activeSince === null) {
    return { ...settled, completed: false };
  }
  const completed = side === 'white'
    ? { ...settled.clock, whiteMsRemaining: settled.clock.whiteMsRemaining + CLOCK_INCREMENT_MS, activeSide: 'black' as const }
    : { ...settled.clock, blackMsRemaining: settled.clock.blackMsRemaining + CLOCK_INCREMENT_MS, activeSide: 'white' as const };
  return { clock: completed, timedOut: null, completed: true };
}
