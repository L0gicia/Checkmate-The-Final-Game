# Browser revival architecture

- `src/game.ts` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.ts` is the DOM presentation/controller. Solo Ante Run is the default: the player is White, local Stockfish is Black. Hotseat Practice has its own retained board, and Scoring Lab uses an isolated three-position challenge. Neither practice mode is part of the solo run.
- `src/engine/uciEngine.ts` wraps the UCI protocol over a browser Worker. It owns initialization, option checks, search, stop/cancellation and best-move results. The controller checks the run epoch, position FEN and side to move before applying replies.
- `src/engine/anteStrength.ts` holds two named, uncalibrated engine tiers. The adapter disables Stockfish `UCI_LimitStrength`, then validates and sets its advertised `Skill Level`: Opening Lessons uses Skill Level 0 / 200 ms; Rising Rival uses 6 / 500 ms. This avoids the UCI_Elo option overriding Skill Level. These are engine settings, not player ratings.
- `public/engine/` contains the selected Stockfish 19 Lite single-threaded JS/WASM pair, the GPLv3 copy, upstream README, exact source release archive and local provenance hashes. See `docs/engine-provenance.md`. No runtime requests go to a remote service.
- `src/roguelike/checkScore.ts`, `classifyCheck.ts` and `anteRun.ts` score legal player checks in Solo Ante Run. The tunable provisional quotas are 60 then 100 chips, with 50 White moves per ante. Either basic level-one Bishop example (9 direct, 48 capture-check chips) is below Ante 1's quota. Each clear pays separate cash and opens a three-offer shop: two Chessvolution category upgrades and one durable Master Card adding provisional chips to checking rooks. Purchases and cash carry into Ante 2; the final clear opens a cash-out shop before Finish Run. No reroll is implemented.
- `#run-hud` renders textual score/goal and White-move counts, a supplemental progress meter and a live status immediately above the board. Reaching quota after White's move is pending until a live Stockfish reply; engine mate/draw loses first, while a live reply clears quota before checking exhausted moves. The shop transition is announced as confirmed and its leave/finish control precedes offers.
- `src/style.css` keeps the original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No legacy group art or copied Balatro interface assets are used.
- `tests/game.test.ts` covers chess rules and special moves; `tests/classifyCheck.test.ts` covers verified legal check tags; `tests/checkScore.test.ts` covers category arithmetic; `tests/scoringLab.test.ts` covers the practice challenge; `tests/anteRun.test.ts` covers quotas, upgrades, precedence, losses and final win; `tests/engine.test.ts` covers ante increase, UCI target commands, and search cancellation.

## Portable browser run

`npm run build` runs TypeScript validation and Vite with relative asset URLs. It emits `dist/index.html`, hashed app bundles, the engine files and license/source notes, plus an inline `dist/checkmate-offline.html` entry. The index retains a visible startup guide until the UCI Worker handshake succeeds; if a script or Worker fails, the guide gives recovery steps. Browser security can block module workers opened from `file://`, so extract the complete package and double-click `Start-Checkmate.bat` (Windows) or `Start-Checkmate.command` (macOS/Linux). Those scripts use the included `Start-Checkmate.py`, which binds only to `127.0.0.1` and opens the default browser.

Manual launch is also supported through a local-only HTTP server:

```bash
cd revival/dist
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open `http://127.0.0.1:8000/`. The Stockfish JS worker fetches its matching WASM file from the same folder. This does not contact a hosted service. Read `PORTABLE-README.txt` for the same steps.

## Promotion and keyboard

On a legal promotion destination in chess modes, a modal offers queen, rook, bishop and knight. Buttons have accessible labels; Q/R/B/N keys choose a piece; Escape cancels. Board squares are native buttons reachable by Tab/Enter, with arrow keys moving focus. This is an implementation description, not a claim of complete accessibility.

## Scoring Lab challenge policy

Each solo and practice check maps classifier tags to categories. Solo selects only the tagged category with the largest level-1 `baseChips × baseMultiplier`; it does not stack and does not let an upgrade change category selection. Category levels then affect the selected score. Piece chips, shop prices and payouts are provisional. Cross Check is excluded because its legacy meaning is unresolved. Purchased Chessvolution upgrades and Rook Tempering persist into the next ante. The Scoring Lab remains separate.
