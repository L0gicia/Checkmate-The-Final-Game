# Browser revival architecture

- `src/game.js` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.js` is the DOM presentation/controller: selection, board rendering and status. It contains no chess legality rules.
- `src/style.css` uses an original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No group Unity assets are copied.
- `tests/game.test.js` covers illegal and legal moves, turn, check, checkmate, stalemate, castling, en passant and promotion.
- No network, server state, account, paid service or AI opponent. Vite is a local static development/build tool.

`chess.js` 1.4.0 is BSD-2-Clause licensed and pinned exactly. Its engine is preferable to writing chess rules in this checkpoint; preserve its license notice through dependency/package metadata. Promotion currently defaults to queen; no choice UI is included yet.
