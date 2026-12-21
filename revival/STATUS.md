# Revival status

## Checkpoint 1 — local two-player chess

- Source base: main `4bfe289c38445ca845982475d43771054b87cb26`.
- Scope: browser-first same-device chess, no roguelike mechanics.
- State: promotion choice (Q/R/B/N), keyboard navigation, TypeScript typecheck, four deterministic test groups, production build and standalone offline HTML are implemented. Standalone demo was served only on localhost: pointer e2–e4 and keyboard e7–e5 were verified; no external resource requests were present in the built HTML. Desktop had no horizontal overflow. Mobile emulation is not available here. No roguelike scoring code was added because legacy sources conflict; see audit decision note.
- Start: open `dist/checkmate-offline.html` directly, or `cd revival && npm install && npm run dev`.
- Verify: `npm ci && npm run typecheck && npm test && npm run build`.
- Limitation: Unity is unavailable; original scenes and hookups have not been executed. See `docs/audit.md`.

## Next

1. David: choose a canonical scoring source/default and clarify trigger/category + check-score versus involved-piece-score composition (see audit).
2. Decide draw UX.
3. Port check-scoring domain separately once confirmed.
4. Reconcile card catalog and effect semantics; implement consumable/card inventory.
5. Specify and implement shop/economy/upgrade transactions.
6. Specify tournament progression, boss rules and fail-state recovery.
7. Add persistence only after desired platform/storage behavior is agreed.
