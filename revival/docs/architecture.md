# Browser revival architecture

- `src/game.ts` owns a small UI-independent adapter around pinned `chess.js`; it exposes legal destinations, moves, turn, check, outcome, undo and history.
- `src/main.ts` is the DOM presentation/controller. Solo Ante Run is the default: the player is White, local Fairy-Stockfish is Black. Hotseat Practice has its own retained board, and Scoring Lab uses an isolated three-position challenge. Neither practice mode is part of the solo run.
- `src/engine/uciEngine.ts` wraps the pinned engine's UCI protocol and validates initialization, options, search, stop/cancellation and best-move results. Fairy-Stockfish's supported browser factory owns its pthread worker; the app does not wrap it in a second dedicated worker. The controller checks the run epoch, position FEN and side to move before applying replies.
- `src/engine/anteStrength.ts` holds three named, uncalibrated engine tiers. The adapter disables Stockfish `UCI_LimitStrength`, then validates and sets its advertised `Skill Level`: Opening Lessons uses Skill Level 0 / 200 ms; Rising Rival uses 5 / 400 ms; Boss Board uses 8 / 600 ms. This avoids the UCI_Elo option overriding Skill Level. These are engine settings, not player ratings.
- `public/engine/` contains the pinned Fairy-Stockfish JS/WASM, GPL notices, exact source archive, worker and local provenance hashes. See `docs/engine-provenance.md`. No runtime requests go to a remote service.
- `src/roguelike/checkScore.ts`, `classifyCheck.ts`, `scoreEngine.ts` and `anteRun.ts` score legal player checks in Solo Ante Run. Score quotas use the historical point bases `[100,250,750,3000,7500,15000,40000,125000]` and 1×/1.5×/2× scaling across Friend/Enemy/Boss, with 50 White moves each. Chips × multiplier, points, and cash are separate units. Category bases and increments are legacy data; piece values and economy remain provisional. See `docs/stage4-scoring.md` for exact scoring/tag policy and effects. The scoring engine is pure and emits an immutable source/target trace; genuine Master Card trigger order is persisted independently from display sort. Run saves preserve their own in-progress goal; newly started encounters use the current authoritative goal table. Clears transition to an itemized cash-out before payout is credited. Base payout is $5/$7/$9; unused moves add $1 per 10, capped at $4; interest is $1 per $5 of pre-payout cash, capped at $3. The full-screen market has rerollable regular offers, a persistent fixed voucher bay and pack bay, Master Card effects, category upgrades, held Chaturanga consumables, and a seeded choose/skip pack reveal. Reroll cost starts at $2 and rises by $1 per reroll for that shop. A redeemed Savings Mark raises the interest cap by $1. Purchases and bankroll carry into each fresh board; the final Boss shop ends the run.
- `#run-transition-screen` replaces the board during cash-out, shop, pack reveal and run completion. Transition actions restore focus to the next screen heading or board HUD. The market is original charcoal/green/gold chess styling with mobile single-column cards and reduced-motion handling; no Balatro art or layout assets are used.
- `#run-hud` renders textual score/goal and White-move counts, a supplemental progress meter and a live status immediately above the board. Reaching quota after White's move is pending until a live Stockfish reply; engine mate/draw loses first, while a live reply clears quota before checking exhausted moves. The shop transition is announced as confirmed and its leave/finish control precedes offers.
- `src/style.css` keeps the original subdued charcoal/stone/green/gold palette and Unicode chess pieces. No legacy group art or copied Balatro interface assets are used.
- `tests/game.test.ts` covers chess rules and special moves; `tests/classifyCheck.test.ts` covers verified legal check tags; `tests/checkScore.test.ts` covers category arithmetic; `tests/scoringLab.test.ts` covers the practice challenge; `tests/anteRun.test.ts` covers quotas, upgrades, precedence, losses and final win; `tests/engine.test.ts` covers ante increase, UCI target commands, and search cancellation.

## Portable browser run

`npm run build` runs TypeScript validation and Vite with relative asset URLs. It emits `dist/index.html`, hashed app bundles, the engine files and license/source notes, plus an inline `dist/checkmate-offline.html` entry. The index retains a visible startup guide until the UCI Worker handshake succeeds; if a script or Worker fails, the guide gives recovery steps. Browser security can block module workers opened from `file://`, so extract the complete package and double-click `Start-Checkmate.bat` (Windows) or `Start-Checkmate.command` (macOS/Linux). Those scripts use the included `Start-Checkmate.py`, which binds only to `127.0.0.1` and opens the default browser.

Manual launch is also supported through the same loopback-only launcher:

```bash
cd revival/dist
python3 Start-Checkmate.py --no-open
```

Then open `http://127.0.0.1:8765/Checkmate-The-Final-Game/`. The launcher redirects `/` to this exact app subpath and does not serve other paths. It fails on a port conflict instead of choosing a different origin; it does not kill a process. An explicit `--port` override creates a separate browser origin and local save. Different browser profiles also keep separate saves. Fairy-Stockfish loads its matching WASM and internal worker from this folder. Read `PORTABLE-README.txt` for these steps.

## Promotion and keyboard

On a legal promotion destination in chess modes, a modal offers queen, rook, bishop and knight. Buttons have accessible labels; Q/R/B/N keys choose a piece; Escape cancels. Board squares are native buttons reachable by Tab/Enter, with arrow keys moving focus. This is an implementation description, not a claim of complete accessibility.

## Scoring Lab challenge policy

Solo maps classifier tags to the eight check categories. Its configurable default selects the tagged category with the largest unupgraded `baseChips × baseMultiplier`; it does not stack and does not let an upgrade change category selection. Category levels apply after selection. Cross Check is defined for this build as answering an existing White check and checking Black with the same legal move. An EP Cross retains EP, discovered and cross tags; EP wins the default category comparison. Piece values, modifiers, shop prices and payouts are provisional. Purchased Chessvolution upgrades, Master Cards and piece slot data persist across encounters in the run. The Scoring Lab remains a separate practice mode.

## Stage 2 run state, seeds and saves

`roguelike/progression.ts` defines three encounters per ante and a bounded 24-encounter/eight-ante campaign. `AnteRun.ante` and `AnteRun.encounterIndex` are distinct fields; the encounter index selects Your Friend/Your Enemy/Boss and the final configured boss gates the win. Historical point bases are `[100,250,750,3000,7500,15000,40000,125000]`, scaled 1×/1.5×/2× by encounter. Active saves retain either previously shipped goal curve; new encounters use `encounterAt(index).goal`. Engine target settings are separate: Ante 1 uses Skill 0/native UCI_Elo 1500/1900, later engine tiers remain provisional, and the Ante 8 Boss target is capped by the pinned engine.

`roguelike/seeded.ts` provides purpose-keyed deterministic counters for shop, pack, boss, effects and opponent streams. Regular-offer and pack-reveal draws advance only their own stream. Shop offers have seed/encounter/reroll-specific instance IDs; voucher and pack instance IDs stay protected through rerolls.

`roguelike/save.ts` serializes schema 3, full run reducer state and chess PGN to one localStorage record after rendered committed UI boundaries. It upgrades schemas 1 and 2, preserving old Master Cards and mapping a legacy `tempered` modifier into the separate edition slot while retaining the existing modifier list. On load it validates phase, encounter identity, bankroll, counters, offer/pack invariants, PGN legality and board/turn consistency. Unsupported or corrupt records are preserved and shown with a restart path; restarting is an explicit user action. A saved pending Black turn is resumed with a new legal Stockfish search after the worker becomes ready. This records the eventual engine move in normal history; time-bounded UCI replies are not claimed to be deterministic.


## Stage 3 individual army and saves

`roguelike/army.ts` owns the persistent White roster: 16 stable starter IDs, explicit reserve/captured/destroyed/sold states, 24 roster and 16 deployed caps, and exactly one deployed King. Chess.js validates the lineup and starting position. The single Chess Market recruitment path offers an inspectable provisional Tempered Rook into reserve; prep can bench/deploy, clone, sell with explicit confirmation, or permanently destroy non-king reserve pieces. Captured White instances return between encounters automatically with their identity retained.

The square-to-instance map follows normal captures, en passant's captured square, the rook during castling, and promotions (the original instance ID and modifier slots stay attached; board type is temporary). Check-score input resolves moved and stationary checking instances by stable ID; same-type pieces can contribute different chips. Stage 4's typed operations and modifier dispatch are in `roguelike/scoreEngine.ts`.

Stage 3 introduced schema 2 for army and board identity; Stage 4 advances current storage to schema 3. Schema 1 is migrated from legal PGN using the standard initial army; non-playing phases discard stale prior-board PGN and retain progression/economy. If reconstruction or validation fails, the existing localStorage record is left intact. Live-board saves are re-simulated from the encounter-start army to validate both mapped IDs and captured status.
