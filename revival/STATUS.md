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

## Next

1. Specify check detection and category trigger rules, including overlapping checks and whether the moved checking piece always contributes.
2. Resolve the legacy piece score representation (`Pieces.cs` getter and `Score.modifyScore` index mismatch) before adapting saved piece values.
3. Add UI only after the domain fixture and trigger semantics are accepted; keep ordinary chess mode unchanged.
4. Implement separate Chessvolution upgrades/card consumption, then Chaturanga and Cards of Chess semantics.
5. Specify economy, tournaments and bosses. Keep persistence until its desired platform is agreed.
