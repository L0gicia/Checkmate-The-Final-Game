# Browser revival architecture

- `src/game.ts` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.ts` is the DOM presentation/controller: selection, board rendering, status and mode switching. Ordinary Chess is the default. The opt-in Scoring Lab delegates its three practice rounds, one future-category Chaturanji upgrade, cumulative total and restart flow to `src/roguelike/scoringLab.ts`; ordinary chess does not call the challenge or score domain.
- `src/style.css` uses an original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No group Unity assets are copied.
- `tests/game.test.ts` covers illegal and legal moves, turn, check, checkmate, stalemate, castling, en passant and promotion. `tests/scoringLab.test.ts` covers challenge totals, highest-base overlap selection, one future category upgrade and reset. `tests/classifyCheck.test.ts` covers legal check tags and negative/overlap cases.
- No network, server state, account, paid service or AI opponent. Vite is a local static development/build tool.

`chess.js` 1.4.0 is BSD-2-Clause licensed and pinned exactly. Its engine is preferable to writing chess rules in this checkpoint; preserve its license notice through dependency/package metadata. Promotion presents four choices through buttons or Q/R/B/N keys. The built `dist/checkmate-offline.html` inlines CSS and JavaScript so it runs locally with no server.

## Promotion and keyboard

On a legal promotion destination, a modal offers queen, rook, bishop and knight. Each button has an accessible label; Q/R/B/N keyboard keys choose a piece; Escape cancels. Board squares are native buttons reachable by Tab/Enter, with arrow keys moving focus. This is an implementation description, not a claim of complete accessibility.

## Scoring Lab challenge policy

The three-round lab uses only verified legal before/after check fixtures. Each classifier tag maps to the corresponding known category for this sample. Since one move can carry multiple tags, the configured default chooses the category with the largest `baseChips × baseMultiplier` and does not stack categories. This is a demo policy exposed as an injectable function, not a resolved global design rule. Only checking rooks receive the documented provisional +6 chips; no unverified piece value is invented. A single Chaturanji upgrade applies to a selected category encountered in a later round. Round scores add to a run total. None of this enters Ordinary Chess.

## Offline build

`npm run build` runs `tsc --noEmit`, emits Vite bundles, then `scripts-inline.mjs` inlines the emitted JS/CSS into `dist/checkmate-offline.html` and moves the script after the app markup so startup runs after the board exists. The single-file HTML is intended to work from disk. This environment's browser blocked `file://` navigation, so a real offline browser run was not possible in this continuation.
