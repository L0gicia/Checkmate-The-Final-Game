# Test suite redundancy cleanup

Mechanical cleanup checkpoint on `restoration/original-vision`.

## Before → after mapping

- The duplicate all-24 point-target table assertion in `tests/balanceReview.test.ts` was removed. The same exact expected vector remains in `tests/progression.test.ts`; the balance review keeps its independent ordinary-check, tactical-jackpot, and powered-up scoring assertions.
- The overlapping subset-Elo test in `tests/progression.test.ts` was removed. `tests/engine.test.ts` still checks the full eight-ante Elo vector, move times, native UCI settings, engine range, transport, cancellation, and timeout behavior. The progression test retains encounter metadata, 24-encounter bounds, `nextEncounter`, and its `getEncounterEngineConfig(24)` wrapper-boundary assertion.
- The final `ROADMAP_LEGEND` ratio expectation, previously outside any test, moved into the visible Guide-copy test. Its assertion is now executed as part of the suite.
- Two `save.test.ts` descriptions were corrected without changing assertions: the prototype recruit case describes a blocked offer preserved through shop reload; the Match Purse case describes a blocked purchase that is not restored and does not record payout.

No distinct Ticket, Match Purse reducer/API, save migration, idempotency, capacity, persistence, or Glass lifecycle assertion was removed. Their different state boundaries remain separately covered.

## Validation

The owner-reported test count moved from **225 to 223** after removing two redundant tests. The consolidated suite passed **223/223 across 28 files**; `npm run typecheck`, `npm run build` (including the production dev-console exclusion scan), and `git diff --check` also passed.
