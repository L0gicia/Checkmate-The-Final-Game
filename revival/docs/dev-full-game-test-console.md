# Full-game dev test console

This panel exists only in the Vite development server at `/?dev-full-game-test`. Start it with `cd revival && npm run dev`, then open the local app with that query. The regular app remains available so testers can use real setup, chess, scoring, market, and consumable flows.

The route is explicitly nonpersistent: it skips all normal player-save reads, sets the save guard off, and keeps commands in memory. Reloading starts a new scratch run. Production builds remove both the route and the panel; `npm run build` scans the generated JavaScript and fails if the panel or grammar survives.

## Commands

- `help` shows the grammar and the exact source/owner-eligible Master Card and consumable IDs.
- `status` shows the current scratch run.
- `reset <seed>` starts a legal Ante 1 prep run with an explicit seed. It does not set a custom FEN or create a later encounter.
- `set cash <0..999999>` changes scratch cash only; it is not a purchase or payout.
- `set moves <0..50>`, `set checks <0..4>`, and `set score <0..1000000>` set scratch values for testing existing UI boundaries.
- `level "<exact category>" <1..99>` sets an existing approved check category or `Capture Bonus` level.
- `give mc <exact-id>` and `give consumable "<exact-id>"` add only IDs marked eligible by the fixed provenance registry. Grants do not charge cash or draw RNG; subsequent use/scoring still goes through the normal reducers.
- `spawn <deployed-piece-id> <vacant-square>` makes a synthetic, no-charge clone of an exact deployed non-king board piece during prep. It uses the legal clone/setup helper, keeps a fresh `piece:<serial>` identity, updates the run setup position, and rejects occupied squares, kings, off-board ranks, capacity overflow, or illegal positions.
- `apply "Chaturanga: The Princess" <piece-id>` and `apply "Cards of Chess: Deja Vu" <piece-id>` stage a synthetic no-charge held item and invoke the existing consumable reducer for Glass or Red Head. The command requires a held slot and exact deployed non-king target. Prototype Tempered Training and Laminated Polish remain unavailable because their provenance status is blocked.

Commands reject unsupported IDs, unapproved wrappers, malformed input, invalid bounds, duplicate Master Cards, and capacity overflow. No shell, evaluation, network, Legendary, Ticket, or skip-reward commands are provided. Piece setup remains available on the real setup screen, preserving legal board and identity rules.

## Verification boundary

Automated coverage checks command parsing and rejection, the save-read policy, exact stable card IDs/order, existing Rook and Chaturanji effects, legal seeded prep reset, unchanged board/RNG on scalar commands, fresh legal clone identities, exact Glass/Red Head application, and capacity/invalid-target rejection. A production-bundle scan verifies exclusion. The Cloud browser approval previously timed out; this checkpoint does not claim live browser verification.
