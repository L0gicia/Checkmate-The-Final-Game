# Test suite redundancy cleanup

Mechanical cleanup checkpoint on `restoration/original-vision`.

## Before → after mapping

- The duplicate all-24 point-target table assertion in `tests/balanceReview.test.ts` was removed. The same exact expected vector remains in `tests/progression.test.ts`; the balance review keeps its independent ordinary-check, tactical-jackpot, and powered-up scoring assertions.
- The overlapping subset-Elo test in `tests/progression.test.ts` was removed. Follow-up review restored the distinct valid zero-based wrapper check: all 24 `getEncounterEngineConfig(index)` results must equal `ANTE_ENGINE_CONFIGS[index]`, while index 24 remains rejected. The progression test also keeps encounter metadata and `nextEncounter` boundaries.
- The overlapping first two ladder-setting tests in `tests/engine.test.ts` are now one diagnostic test covering all 24 exact Elo targets, base ratings, mode, status, move times, and the one-based API. The separate monotonicity/cap test and UCI transport, cancellation, timeout, and range cases remain.
- The final `ROADMAP_LEGEND` ratio expectation, previously outside any test, moved into the visible Guide-copy test. Its assertion is now executed as part of the suite.
- Two `save.test.ts` descriptions were corrected without changing assertions: the prototype recruit case describes a blocked offer preserved through shop reload; the Match Purse case describes a blocked purchase that is not restored and does not record payout.

No distinct Ticket, Match Purse reducer/API, save migration, idempotency, capacity, persistence, or Glass lifecycle assertion was removed. Their different state boundaries remain separately covered.

## Validation

The initial duplicate cleanup moved the owner-reported count from **225 to 223**. This follow-up restores the 24-case valid wrapper mapping and consolidates one overlapping engine test, for a final runner count of **222 tests across 28 files**. Validation passed: full suite **222/222**, typecheck, production build (including the dev-console exclusion scan), and `git diff --check`.
