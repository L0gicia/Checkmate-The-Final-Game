# Revival status

## Checkpoint 1 — local two-player chess

- Source base: main `4bfe289c38445ca845982475d43771054b87cb26`.
- Scope: browser-first same-device chess, no roguelike mechanics.
- State: implemented and checked: 3 deterministic test groups pass; production build succeeds; a browser play-through completed e4, e5, Nf3. Local commit is the remaining step.
- Start: `cd revival && npm install && npm run dev`.
- Verify: `npm test && npm run build`.
- Limitation: Unity is unavailable; original scenes and hookups have not been executed. See `docs/audit.md`.

## Next

1. Confirm intended canonical scoring from historical design/code and add traceable fixtures.
2. Decide promotion choice and draw UX.
3. Port check-scoring domain separately once confirmed.
4. Reconcile card catalog and effect semantics; implement consumable/card inventory.
5. Specify and implement shop/economy/upgrade transactions.
6. Specify tournament progression, boss rules and fail-state recovery.
7. Add persistence only after desired platform/storage behavior is agreed.
