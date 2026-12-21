# Revival status

## Checkpoint 1 — local two-player chess

- Source base: main `4bfe289c38445ca845982475d43771054b87cb26`.
- Scope: browser-first same-device chess, no roguelike mechanics.
- State: promotion choice (Q/R/B/N), keyboard navigation, TypeScript typecheck, four deterministic test groups, production build and standalone offline HTML are implemented. Standalone demo was served only on localhost: pointer e2–e4 and keyboard e7–e5 were verified; no external resource requests were present in the built HTML. Desktop had no horizontal overflow. Mobile emulation is not available here. No roguelike scoring code was added because legacy sources conflict; see audit decision note.
- Start: open `dist/checkmate-offline.html` directly, or `cd revival && npm install && npm run dev`.
- Verify: `npm ci && npm run typecheck && npm test && npm run build`.
- Limitation: Unity is unavailable; original scenes and hookups have not been executed. See `docs/audit.md`.

## Checkpoint 2 — category scoring domain slice

- Based on David's clarified category-first design, added `src/roguelike/checkScore.ts`: pure category base/level score, explicit piece-chip inputs, breakdown and final chips × multiplier.
- Category names and exact base/increment pairs follow active `UserStats.cs:162-186`; level semantics follow `:189-195`.
- Piece chip amounts remain injected fixture data. Original piece constructors suggest standard +chips seeds, but legacy `Score.modifyScore` has a conflicting index interpretation. No score hook into chess gameplay/UI.
- Validation: `npm run typecheck`, `npm test` and `npm run build`; 9 tests expected across chess/promotion and score suites after the category-specific upgrade case.

## Checkpoint 3 — opt-in Scoring Lab

- `Scoring Lab (opt-in)` is separate from Ordinary Chess, which remains the initial/default mode with its own retained game state.
- Legal sample FEN gives White a direct rook check with `a1–e1`. The lab scores only that exact check.
- It visibly labels the +6 rook chips as provisional. Direct Check level 1: `(5 + 6) × 1 = 11`. Chaturanji raises the category to level 2; replay shows `(5 + 10 + 6) × 2 = 42`.
- Automated adapter tests cover eligible check, excluded illegal/non-sample check, upgrade once, replay and the exact totals. No tournament simulation or other category scoring.
- Browser verification: pointer played the check, clicked Chaturanji, replayed and observed both totals; Ordinary Chess e4 state persisted after returning to its mode. No external resource references.
- Validation: clean `npm ci`, typecheck, 12 tests, build. The HTML was regenerated; source bundle needs latest checkpoint.

## Checkpoint 4 — pure check-move classifier

- Added `src/roguelike/classifyCheck.ts`, a typed pure classifier using a private `chess.js` position cloned from before-FEN. It applies only legal moves and inspects the actual resulting position with chess.js `attackers()`.
- Returns independent tags: direct, capture, discovered, double, promotion, castling, en-passant. Capture comes from chess.js move metadata (including en passant), not post-move destination occupancy. Checkers are unique attacking square locations.
- Does not mutate caller state or wire into Ordinary Chess / Scoring Lab. Cross-check is intentionally absent.
- Validated legal positive fixtures for each included tag, a direct+discovered+double overlap, non-check, illegal move and malformed FEN. Full typecheck/tests/build are run from clean `npm ci`.

## Next

1. Verify the intended legacy meaning of Cross Check before adding a cross tag.
2. Specify broader check-category trigger/overlap/stacking and attach the pure classifier to a scoring flow only after that design is accepted.
3. Resolve `Pieces.cs` getter and `Score.modifyScore` index conflict before replacing the visibly provisional +6 rook fixture.
4. Keep tournaments, cards beyond the Scoring Lab sample, economy and bosses out until their semantics are specified.
