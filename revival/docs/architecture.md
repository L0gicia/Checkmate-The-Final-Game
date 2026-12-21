# Browser revival architecture

- `src/game.ts` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.ts` is the DOM presentation/controller: selection, board rendering and status. It contains no chess legality rules.
- `src/style.css` uses an original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No group Unity assets are copied.
- `tests/game.test.js` covers illegal and legal moves, turn, check, checkmate, stalemate, castling, en passant and promotion.
- No network, server state, account, paid service or AI opponent. Vite is a local static development/build tool.

`chess.js` 1.4.0 is BSD-2-Clause licensed and pinned exactly. Its engine is preferable to writing chess rules in this checkpoint; preserve its license notice through dependency/package metadata. Promotion presents four choices through buttons or Q/R/B/N keys. The built `dist/checkmate-offline.html` inlines CSS and JavaScript so it runs locally with no server.

## Promotion and keyboard

On a legal promotion destination, a modal offers queen, rook, bishop and knight. Each button has an accessible label; Q/R/B/N keyboard keys choose a piece; Escape cancels. Board squares are native buttons reachable by Tab/Enter, with arrow keys moving focus. This is an implementation description, not a claim of complete accessibility.

## Offline build

`npm run build` runs `tsc --noEmit`, emits Vite bundles, then `scripts-inline.mjs` inlines the emitted JS/CSS into `dist/checkmate-offline.html` and moves the script after the app markup so startup runs after the board exists. The single-file HTML is intended to work from disk. This environment's browser blocked `file://` navigation, so a real offline browser run was not possible in this continuation.
