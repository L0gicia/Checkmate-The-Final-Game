# Owner contract test baseline results

Frozen implementation baseline: `228a449e7bde7f8392d4ee9dd9819e4fdff16d65` on `restoration/original-vision`. Command: `npm test -- --reporter=dot` in `revival/` after `npm_config_cache=/workspace/.npm-cache npm ci`.

## Expected red contracts

These are expected to fail because the frozen implementation does not match the owner-approved contract. They are not regressions to suppress and were not made green in this test-only checkpoint.

1. `approved scoring contract > uses the approved ten-category priority and exact level-one profiles` — only eight profiles; Capture is still primary; approved secret categories/BMM and amended profiles are absent.
2. `approved scoring contract > keeps capture as an independent +15 chips/+1 multiplier bonus at level one` — checking capture is still `Capture Check` primary and has no independent bonus trace.
3. `approved scoring contract > decrements the four-check and 50-White-move allowances on their respective events` — no four-check counter in run state.
4. `approved scoring contract > resolves move score before boundary exhaustion and doubles the fully resolved mate score` — mate move score is not doubled before quota resolution.
5. `approved scoring contract > advances a draw without adding match-end cash and preserves capture cash already earned` — draw currently ends the run as lost.
6. `approved scoring contract > credits historical capture values once at the capture event` — no once-only capture cash domain action.
7. `approved scoring contract > allows ordinary random-reward skip but rejects a Boss skip without completion payout` — no approved skip transition API.
8. `approved lineup and Glass contract > allows free legal setup movement through rank three while preserving the same ID` — setup reducer restricts movement to ranks 1–2.
9. `approved lineup and Glass contract > buys a recruit directly onto a vacant legal square without reserve and commits once` — purchase enters reserve and no square-targeted atomic recruit exists.
10. `approved lineup and Glass contract > offers Apocalypse as an explicit two-clone Cards of Chess consumable` — no Apocalypse registry item.
11. `approved lineup and Glass contract > rejects free benching and clone/sale/destruction paths at the domain boundary` — direct bench/clone paths remain exposed.
12. `approved lineup and Glass contract > uses Glass ×3 and exposes a deterministic 20% scoring-shatter outcome` — Glass is ×2 with no shatter model.
13. `approved lineup and Glass contract > quotes Glass reconstruction at floor(20% of current purchase value, including modifiers)` — quote function is absent.
14. `approved lineup and Glass contract > charges and restores captured Glass only on explicit cash-out acceptance, once` — cash-out Glass decision/transaction is absent.

## Passing owner-contract tests

- `approved scoring contract > keeps the approved category examples legal, with the Cross and capture-only contrast distinct` (chess.js FEN/move sanity).
- `approved scoring contract > does not apply one committed score or move twice when the same event is redelivered` (existing reducer idempotency).
- `approved scoring contract > preserves intentional Red Head retrigger and multiple checker contributions exactly once each` (existing ordered scoring trace).

The complete suite result was 114 passed, 14 expected-red, 128 total across 18 files; the 17 pre-existing test files passed. `npm run typecheck`, `npm run build`, and `git diff --check` passed. No gameplay source, dependency or lockfile changed.
