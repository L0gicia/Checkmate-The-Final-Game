# Browser revival architecture

- `src/game.ts` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.ts` is the DOM presentation/controller. Solo Ante Run is the default: the player is White, local Stockfish is Black. Hotseat Practice has its own retained board, and Scoring Lab uses an isolated three-position challenge. Neither practice mode is part of the solo run.
- `src/engine/uciEngine.ts` wraps the UCI protocol over a browser Worker. It owns initialization, option checks, search, stop/cancellation and best-move results. The controller checks the run epoch, position FEN and side to move before applying replies.
- `src/engine/anteStrength.ts` holds the independent two-ante configuration. It sends actual Stockfish `UCI_LimitStrength` and `UCI_Elo` settings: 1320 for Ante 1 and 1500 for Ante 2. These are configured engine targets, not human rating claims. Ante 2 is manually started and resets the board; no win gate or broader progression is implemented yet.
- `public/engine/` contains the selected Stockfish 19 Lite single-threaded JS/WASM pair, the GPLv3 copy, upstream README, exact source release archive and local provenance hashes. See `docs/engine-provenance.md`. No runtime requests go to a remote service.
- `src/roguelike/checkScore.ts`, `classifyCheck.ts` and `scoringLab.ts` remain practice-only. The visible +6 rook fixture and highest-base overlap policy stay provisional; no scoring hooks enter Solo Ante Run.
- `src/style.css` keeps the original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No legacy group art or copied Balatro interface assets are used.
- `tests/game.test.ts` covers chess rules and special moves; `tests/classifyCheck.test.ts` covers verified legal check tags; `tests/checkScore.test.ts` covers category arithmetic; `tests/scoringLab.test.ts` covers challenge totals, overlap, upgrade, reset and off-cue rejection; `tests/engine.test.ts` covers ante increase, UCI target commands, and search cancellation.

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

Each legal sample maps the classifier's independent tags to known legacy category names. The demo selects only the tagged category with the largest `baseChips × baseMultiplier`; it does not stack. This remains injectable and is not a settled global rule. Only checking rooks receive the documented provisional +6 chips. One Chaturanji upgrade applies to a selected category that occurs in a later round. None of these mechanics enter the solo game.
