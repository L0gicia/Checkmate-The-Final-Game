# Revival status

## Checkpoint 1 — local two-player chess

- Source base: main `4bfe289c38445ca845982475d43771054b87cb26`.
- Scope: browser-first same-device chess, no roguelike mechanics.
- State: promotion choice (Q/R/B/N), keyboard navigation, TypeScript typecheck, four deterministic test groups, production build and standalone offline HTML are implemented. Standalone demo was served only on localhost: pointer e2–e4 and keyboard e7–e5 were verified; no external resource requests were present in the built HTML. Desktop had no horizontal overflow. Mobile emulation is not available here. No roguelike scoring code was added because legacy sources conflict; see audit decision note.
- This is the original checkpoint record. The current Solo Ante Run packaging and launch instructions are in Checkpoint 6 below and `public/PORTABLE-README.txt`.
- Verify: `npm ci && npm run typecheck && npm test && npm run build`.
- Limitation: Unity is unavailable; original scenes and hookups have not been executed. See `docs/audit.md`.

## Checkpoint 2 — category scoring domain slice

- Based on David's clarified category-first design, added `src/roguelike/checkScore.ts`: pure category base/level score, explicit piece-chip inputs, breakdown and final chips × multiplier.
- Category names and exact base/increment pairs follow active `UserStats.cs:162-186`; level semantics follow `:189-195`.
- Piece chip amounts remain injected fixture data. Original piece constructors suggest standard +chips seeds, but legacy `Score.modifyScore` has a conflicting index interpretation. No score hook into chess gameplay/UI.
- Validation: `npm run typecheck`, `npm test` and `npm run build`; 9 tests expected across chess/promotion and score suites after the category-specific upgrade case.

## Checkpoint 3 — opt-in Scoring Lab

- `Scoring Lab (opt-in)` is separate from Ordinary Chess, which remains the initial/default mode with its own retained game state.
- Legal sample FEN gives White a direct rook check with `a1–e1`. The lab scores only that exact check.
- It visibly labels the +6 rook chips as provisional. Direct Check level 1: `(5 + 6) × 1 = 11`. Chaturanji raises the category to level 2; replay shows `(5 + 10 + 6) × 2 = 42`.
- Automated adapter tests cover eligible check, excluded illegal/non-sample check, upgrade once, replay and the exact totals. No tournament simulation or other category scoring.
- Browser verification: pointer played the check, clicked Chaturanji, replayed and observed both totals; Ordinary Chess e4 state persisted after returning to its mode. No external resource references.
- Validation: clean `npm ci`, typecheck, 12 tests, build. The HTML was regenerated; source bundle needs latest checkpoint.

## Checkpoint 4 — pure check-move classifier

- Added `src/roguelike/classifyCheck.ts`, a typed pure classifier using a private `chess.js` position cloned from before-FEN. It applies only legal moves and inspects the actual resulting position with chess.js `attackers()`.
- Returns independent tags: direct, capture, discovered, double, promotion, castling, en-passant. Capture comes from chess.js move metadata (including en passant), not post-move destination occupancy. Checkers are unique attacking square locations.
- Does not mutate caller state or wire into Ordinary Chess / Scoring Lab. Cross-check is intentionally absent.
- Validated legal positive fixtures for each included tag, a direct+discovered+double overlap, non-check, illegal move and malformed FEN. Full typecheck/tests/build are run from clean `npm ci`.

## Checkpoint 5 — three-round Scoring Lab challenge

- Replaced the one-move sample with three legal practice positions using the verified classifier: direct rook check, rook capture check, and a bishop move that gives a direct + discovered double check.
- The UI shows short move cues, all independent category tags are used by an injected overlap policy; the demo policy selects only the category with the largest base chips × multiplier. No category stacking is implied.
- A cumulative total records each round's chips × multiplier. One Chaturanji upgrade can raise an eligible category that will score in a later round; restart clears the run and upgrade. Ordinary Chess remains its own independent retained game.
- Piece chip inputs remain explicit and provisional: only a checking rook contributes +6, based on the earlier documented sample. Other checking piece types contribute no configured fixture chips. No other consumable/economy/tournament effects were added.
- Exact unupgraded totals: Direct Check 11, Capture Check 52, and overlapping Discovered Check 144 (highest base total, over Double Check's 90); run total 207. With Discovered Check upgraded after round one, final-round score is `(30 + 30 + 6) × 7 = 462`, run total 525.
- Validation: clean `npm ci`, typecheck, tests and standalone build. Browser pointer play exercised the complete upgraded three-round challenge, restart, and switch to ordinary chess with e4. Desktop local browser only; mobile layout and browser accessibility coverage were not tested.

## Checkpoint 6 — solo two-ante local engine

- Solo Ante Run is now the initial mode. The player controls White; a local Web Worker runs Stockfish 19 Lite single-threaded WebAssembly for Black. Hotseat Practice and Scoring Lab remain separate practice modes with separate chess state.
- The engine backend is a small UCI adapter in `src/engine/uciEngine.ts`; ante configuration is separate in `src/engine/anteStrength.ts`. Stockfish's actual `UCI_LimitStrength` and `UCI_Elo` options are used. Ante 1 sends configured UCI_Elo 1320 and Ante 2 sends 1500, values inside the engine's advertised range. They are opponent engine settings, not measured player ratings or claims about human strength.
- Advancing is an explicit prototype control after the first engine reply. It resets to a fresh standard board; there is no win gate, scoring, shop, deck or boss yet. Restart cancels a pending search and epoch/FEN checks keep stale replies from modifying the reset board.
- Engine JS, WASM, GPLv3 terms and the complete v19.0.2 source release archive are bundled under `public/engine/`. Build output is a portable folder, not a standalone HTML file: run `python3 -m http.server 8000 --bind 127.0.0.1` from `dist/` and open `http://127.0.0.1:8000/`. All runtime requests observed were to localhost; no remote engine/service is used.
- Browser verification: after e4, Stockfish replied legally with Nc6 at configured UCI_Elo 1320; after advancing, e4 received c6 at 1500. Restart during an active search retained a fresh Ante 1 position after waiting beyond the reply window. Both rounds used the actual packaged browser worker/WASM.
- Regression fix from David's playtest: Scoring Lab previously accepted any legal move even though its cue required a specific fixture move, so an off-cue rook move could leave the exercise stranded without scoring. It now highlights and accepts only that round's cue move, explains rejected moves, and preserves the sample. Local-browser checks covered off-cue a1–a2, keyboard a1–e1, and capture rook e1–e2; the third fixture also completed.
- Limitation: the additional exact v3 `file://` reproduction request could not be performed. The browser URL policy rejected the `file:` protocol and explicitly prohibited retries via another route. The fix is supported by inspection of the prior adapter behavior, a focused regression test, and the current localhost UI check; it is not claimed as a reproduced downloaded-file bug.
- Validation: `npm ci --ignore-scripts`, typecheck, 20 tests, and production build passed. No new runtime package dependency was added; pinned engine assets are included with source and license.

## Checkpoint 7 — package launch recovery

- The delivered ZIP extracted as one `Checkmate-Two-Ante-Demo/` folder with app bundles, worker, WASM, GPL terms and source archive. Its Vite-generated index previously used root-absolute `/assets/...` URLs; that is fragile when opened from a folder or mounted under a subpath.
- Builds now use relative asset URLs. `index.html` has a visible inline recovery panel that remains visible if page modules or the local engine fail and hides only after the Stockfish UCI handshake succeeds.
- Added `OPEN-ME-FIRST.txt`, `Start-Checkmate.py`, Windows `.bat` and macOS/Linux `.command` launchers. They serve the extracted folder on loopback only and open the default browser. The manual localhost steps remain documented as a fallback.
- The browser environment rejects `file://` navigation by policy. Direct double-click behavior could not be observed here, and that protocol was not retried. The checked-in startup guard provides directions for that case.
- Added `docs/progression-questions.md` to record unresolved questions on ante/round transitions, score ordering, category upgrades and shop phases. No Balatro source or unofficial distribution was accessed; no art/interface assets were copied.

## Next

1. Playtest the Small/Big/Boss scoring and cash economy with David; tune quotas, payouts, offer prices and interest caps from observed runs.
2. Calibrate the three Stockfish tiers independently; current Skill Level/search settings are named configuration only, not measured Elo.
3. Resolve the legacy `Pieces.cs` / `Score.modifyScore` conflict and Cross Check meaning before replacing provisional piece scoring or adding cross-check effects.
4. Compare an explicit Three-check boss against a check-averse ordinary-chess opponent as a future bounded experiment; no Three-check engine or terminal rules are active.

## Checkpoint 8 — finishable two-ante run

- Replaced manual ante reset with a scoring gate. Each ante has an 18 player-move allowance and visible goal: 20 chips in Ante 1, 40 in Ante 2. The classifier supplies legal check tags; overlapping tags score only the category with the largest base chips × multiplier.
- Checking pieces add visible provisional fixture chips: pawn +2, knight/bishop +4, rook +6, queen +8. These are demo values, not canonical legacy balance. Category upgrades use existing category-level increments and carry from Ante 1 into Ante 2.
- Precedence is explicit: player checkmate clears immediately; engine checkmate or any draw loses before quota evaluation; after a live engine reply, quota clears before allowance exhaustion. Manual skipping is blocked. A run ends after Ante 2 with a win/loss and restart.
- Added deterministic transition/scoring tests for checks, overlap, quota, upgrade carryover, skip rejection, allowance exhaustion, terminal outcomes and final win. Hotseat Practice and Scoring Lab remain separate.
- Browser verification: local Stockfish initialized and legally replied `...e5` to `e4`. Full quota/upgrade/failure states are covered by deterministic tests; this browser play did not complete a full run.

## Checkpoint 9 — easier opener and clear/shop loop

- Follow-up correction: with `UCI_LimitStrength` true, Stockfish UCI_Elo takes precedence over Skill Level. The engine adapter now explicitly sets `UCI_LimitStrength false` and does not set UCI_Elo. Opening Lessons therefore uses Skill Level 0 and a bounded 200 ms search; Rising Rival uses Skill Level 6 and 500 ms. These are named, uncalibrated engine tiers, not human ratings. Tests assert the disabled Elo cap and Skill Level command.
- Live browser check after the correction: with the standard start and the same legal White policy `e2-e4`, the packaged Stockfish replied `...e6`; the UI confirmed “Opening Lessons · Skill Level 0/20, UCI_LimitStrength off; bounded 200 ms search”. A prior browser capture recorded `...Nc6` under the old 1320-limited profile. These are two observed replies, not a controlled strength benchmark; they demonstrate the changed live setting and one different response, not a balance calibration. The search command asserted by the adapter test is `setoption name UCI_LimitStrength value false`, then `setoption name Skill Level value 0` (or 6 in Ante 2), then `go movetime 200` (or 500); no UCI_Elo command is sent.
- Ante quotas are now tunable at 16 and 32 chips with the same visible 18-move allowance. Current category selection uses each candidate's unupgraded level-1 base chips × multiplier, then applies the selected category's level. Piece chips remain provisional.
- Every clear enters a real cash-out shop. Ante payouts are provisional $5 and $7, separate from score. Reproducible offers: Direct Check Chessvolution ($4), Capture Check Chessvolution ($4), and Rook Tempering Master Card ($5; persistent +2 provisional chips per checking rook). Buy, afford/decline and leave are supported; reroll is intentionally omitted. Ante 2's shop has Finish Run.
- Tests cover early skill-setting commands and tier progression, clear→cash→shop, affordability, duplicate/invalid purchase rejection, category and Master Card carryover, leaving without purchase, final shop/finish, loss precedence and restart.
- Balance values are provisional and adjustable in `src/roguelike/anteRun.ts` and `src/engine/anteStrength.ts`. Cross Check remains excluded from scoring because its legacy meaning is unresolved.

## Checkpoint 10 — quota pacing and board-visible run state

- Current balance replaces Checkpoint 9's 16/32 quotas and 18-move allowance with provisional 60 chips in Ante 1, 100 in Ante 2, and 50 White moves per ante. Values are tunable and uncalibrated; the goal is to prevent either ordinary level-one bishop example from clearing alone while allowing stronger check combinations to matter.
- Independent fixtures confirm a level-one Bishop direct check scores 9 and a Bishop capture-check scores 48; both are below 60. The existing double/discovered example scores 160 and can exceed either quota.
- The persistent run HUD is directly above the board and states score versus goal and White moves remaining, with a supplemental progress meter. Text and a distinct status announcement communicate quota reached while waiting for Stockfish versus a confirmed ante clear; shop cash-out and leave/finish are near the top of its content. Global visible keyboard focus styles were added.
- Existing precedence remains: player checkmate clears immediately; engine mate/draw loses before quota; after a live engine reply, quota clears before exhausted-move loss. Tests cover reaching quota on move 50 and engine mate/draw arriving after that move.
- Validation: `npm ci` (with `npm_config_cache=/tmp/checkmate-npm-cache` because the environment default cache path was absent), typecheck, 29 tests, and production build passed. Browser accessibility tree confirmed the visible HUD region, named progress indicator and status text; pointer e4 received a legal Stockfish `...c5` reply, and switching to/from Hotseat Practice preserved the solo run view. A full quota-to-shop browser run and mobile layout were not verified; shop placement was verified by markup order and deterministic transition tests.
- The private Balatro research note remains outside Git and contains descriptive source/screenshot references only. Its observations are not copied implementation or assets, and the installed Mac UI was not independently live-tested because its UI permission timed out.

## Checkpoint 11 — Small/Big/Boss cash-out and market

- Solo Ante is a three-match Small Blind → Big Blind → Boss Blind sequence. Each match has a fresh chess board, 50 White moves, provisional score quotas 60/90/125, and a named increasing Stockfish tier. The Boss is currently represented by its higher quota and engine tier; no variant rules are added.
- A clear enters a full-screen cash-out before money is credited. It itemizes base payout ($5/$7/$9), unused-move bonus ($1 per 10 unused, capped $4), and interest on the pre-payout bankroll ($1 per $5, capped $3, or $4 after Savings Mark); Continue awards the total once. Loss/restart awards no match payout.
- The full-screen market shows owned Master Cards, Chessvolution levels, held Chaturanga cards, current cash, three rerollable regular offers, a fixed $6 Savings Mark voucher and fixed $4 seeded pack. Rerolls start at $2 and rise by $1, replacing only regular offers. The pack reveals two cards and supports choose/skip; two held slots are enforced. Rook and Knight Master Card bonuses and Direct/Capture upgrades create separate provisional score plans.
- Deterministic tests cover cash-out idempotency, pre-payout interest, voucher effect, protected offers across rerolls, price escalation and affordability, pack choose/skip, inventory capacity, consumable use, stage progression, engine ramp, and terminal precedence. A Vite-development-only `?dev-preview-cashout` seed is provided for honest UI integration checks; it labels seeded cash-out and is removed from production builds.
- Validation: `npm run typecheck`, 29 tests, production build and `git diff --check` passed. Browser flow used the clearly labeled development seed to exercise cash-out → Continue → reroll → Knight Master Card purchase → fixed voucher redemption → pack choose → consumable use → fresh Big board; a standard e4 received legal Stockfish `...Nc6` at Big's configured tier. This was a seeded shop integration path, not a played full run to Boss. Narrow viewport and an unseeded run through all three matches remain unverified; balance values are provisional.

## Checkpoint 12 — live-run HUD layout

- Reorganized the Solo Ante play screen into a three-column desktop HUD: opponent tier/Elo caveat at upper left; owned Master Cards with Name/Effect sorting directly beneath it; blind quota, score/multiplier breakdown and remaining moves below; Ante is anchored at the bottom of the left rail.
- “Your move,” recent moves, Undo and the input hint now sit immediately above the board. Full match, scoring and shop rules are in an expandable Rules section beside the board. Cash-out and shop transitions remain full-screen.
- Browser verification at 1212×886: left rail and Master Card sort control visible beside the board, Rules expanded with all three sections, and e2–e4 received Stockfish’s legal ...c5 reply. Elo remains explicitly uncalibrated; this changes presentation only. Narrow viewport and a populated card sorting order were not verified.
- Validation: `npm run typecheck`, `npm test` (29 tests), and `npm run build` passed.

## Checkpoint 13 — Stage 1 correctness gate

- Baseline rechecked on `revival/browser-chess` at `0ed7953b0a422f40dff5583d09fb810edd723817`; `origin/main` remains `4bfe289c38445ca845982475d43771054b87cb26`. Baseline worktree was clean. Before edits, typecheck, all 29 tests, production build and `git diff --check` passed.
- A solo player move now commits once through one transaction: chosen promotion is applied, scoring uses the pre-move position and chosen piece, the move allowance decrements once, and mate/draw/clear resolution runs once. Stable event IDs and explicit player/engine/error/done turns reject duplicate or out-of-order transitions. Capture-underpromotion, no-check/check, replay rejection, mate and stalemate are covered.
- Market pack purchase is keyed by stable per-match offer ID and atomically sold; choose/skip cannot reopen or refund it, and rerolls preserve the protected pack and voucher. Copy now states the pack is sealed, final sale, and skip is nonrefundable.
- Owned Master Card instances are separate from permanent piece-chip modifiers and consumables. A used Knight Drill no longer implies or blocks ownership of the Knight Master Card; derived scoring reads actual owned instances plus explicit permanent modifiers.
- UCI startup, readiness, search, cancellation and worker failures settle with bounded timeouts. Invalid/illegal engine moves are discarded. A failed reply records an engine-error turn with explicit manual recovery; no automatic reinitialization or fallback move is used.
- Browser checks used labeled development fixtures: capture-promotion b7xc8=R produced one promotion-check score (164), one White move decrement (49/50), then a legal Stockfish reply; seeded cash-out/shop bought and skipped one pack, confirmed Sold Out with no refund, then rerolled regular offers while protected pack state remained sold. These were fixture integration checks, not an unseeded full run. Worker recovery behavior is covered by fake-worker tests; the visible recovery button was not forced through a real browser failure. Mobile layout was not tested.
- Current verification: `npm run typecheck`; `npm test` (39 tests, 8 files); `npm run build`; `git diff --check` all pass. No dependency changes. Stage 2 remains gated for review; its entry should begin with run state architecture, deterministic independent seeds, and save/replay boundaries before adding mechanics. The private audit brief and Library URL are intentionally not stored in the repository.

## Checkpoint 14 — Stage 2 run state and persistence

- Reconciled on the reviewed Stage 1 head `824cc2ccbb6b6785200b49aa91e862ed5b814561`; remote `main` remains `4bfe289c38445ca845982475d43771054b87cb26`. Clean baseline typecheck, 39 tests, build and diff check all passed before Stage 2 edits.
- Added a data-driven eight-ante campaign with 24 Small/Big/Boss encounters, explicit `ante` and `encounterIndex`, a preview/prep gate before each board, and a win state only after encounter 24's cash-out/shop is left. The first three quotas and opponent profiles remain 60/90/125 and Skill 0/5/8 at 200/400/600 ms. Later quotas and engine profiles are clearly marked structural placeholders, not tuned balance or human Elo. Placeholder later payouts hold at the prior $9 boss value.
- Added independent deterministic `shop`, `pack`, `boss`, `effects`, and `opponent` seed counters. Shop offers vary by run seed and reroll, stable instance IDs are stored, pack reveals use their own stream, and rerolls remain paid and do not alter protected voucher/pack state.
- Added local schema-versioned save/continue with chess PGN/history and the full authoritative run/shop/pack/turn state. Saves validate version, encounter identity, counters, phase/turn/board consistency, and active pack/shop invariants. Corrupt or unsupported records are preserved, with a visible restart path requiring an explicit user click. Pending engine turns resume from the saved legal board using a fresh Stockfish search; the actual resulting move is recorded, without claiming UCI search determinism.
- Deterministic tests simulate clear progression through the final configured encounter and cover loss, seed repeatability/variation and isolation, plus save/reload for prep, player turn, pending engine turn, cash-out, shop, open pack, win and loss. This is a reducer simulation, not a human or engine-played full run.
- Browser check at the actual local app: began the previewed Small Blind, played e2–e4, observed White moves decrement once (50 to 49) and Stockfish start a reply, then reloaded while the engine turn was pending. The app restored the saved board, resumed Stockfish, and displayed `e4 e6`, White to move, 49 moves remaining. This exercised save/resume with a real Worker/WASM and the pending Black-turn path. No complete unseeded run to the final boss was played. Real-browser forced engine-failure/retry remains outstanding; worker recovery unit tests passed in Stage 1. Mobile layout is not verified.
- Current verification: `npm run typecheck`; `npm test` (47 tests across 11 files); `npm run build`; `git diff --check`. No dependency changes. Stage 3 remains gated for review; next is persistent individual piece identity, board mapping and legal army lifecycle only.

## Checkpoint 15 — Stage 3 persistent individual army

- Baseline reconciled at reviewed Stage 2 head `29bc92c52de623a08ca888b979115cc7cffaee27`; local `revival/browser-chess` was clean at start and `main` remains `4bfe289c38445ca845982475d43771054b87cb26`. Stage 3 changes remain confined to `revival/` and this status note; no dependency additions.
- Added an authoritative White army with 16 stable starter IDs, explicit reserve/captured/destroyed/sold states, 24 roster / 16 deployed caps, monotonically allocated instance IDs and one required deployed King. chess.js validates each lineup/FEN and castling rights only follow the deployed home King/Rook.
- The market has one inspectable, configurable-in-data Tempered Rook recruitment path ($8 provisional, 9 provisional base chips and a `tempered` placeholder modifier), paid once into reserve. Prep supports legal square selection, bench/deploy, clone, confirmed sale and explicitly confirmed permanent non-king reserve destruction. Capacity/invalid action rejection does not deduct cash. Captured White pieces recover automatically before the next encounter; their original IDs and per-instance fields remain.
- Instance tracking handles normal capture, en passant's actual captured square, castling-rook movement and all promotions. Promotion retains the source ID and modifier fields while the current board piece type stays transient. Score traces resolve the moved checking piece from the pre-move map and include its exact ID, square and instance base-chip amount; two rook fixture IDs produce 6 vs 9 chips.
- Save schema 2 stores roster/board identity. Schema 1 live histories migrate by replaying from the standard 16-piece setup; prep/shop-like non-playing phases discard stale previous-board PGN but preserve run state. If legal history or schema validation fails, the existing local record remains. Live saves verify FEN, identity mapping and captured status against reconstructed history.
- The stable launcher default is now `127.0.0.1:8765`. It fails on port conflict with an instruction to reuse the existing Checkmate tab or close only a duplicate launcher; it does not select another origin or stop a process. Explicit alternate ports are documented as separate localStorage origins. Different browser profiles remain separate stores.
- Browser fixture (`?dev-preview-army`, explicitly labeled) exercised: buy Tempered Rook ($25→$17), leave to Big Blind prep, bench starter a1 rook, deploy `piece:17` at a1, reload at the root URL, confirm the 17-piece roster and exact deployed ID/9-chip value, begin the encounter, play e2–e4 and receive Stockfish's legal `...e6` reply. This is a controlled fixture, not an unseeded run or a tested scoring check with the recruited rook. Domain tests exercise the instance check-score mapping and captured-piece round trip separately. No mobile viewport claim.
- Tests: `npm_config_cache=/tmp/checkmate-npm-cache npm ci`; `npm run typecheck`; `npm test` (57 tests / 12 files); `npm run build`; `python3 tests/launcher_test.py` (occupied-port behavior); `git diff --check`. The default `/home/agent/.npm` cache path was absent, so the first plain `npm ci` failed before install; the temporary-cache retry completed and the full suite/build passed. Stage 2 save/seed invariants remain in the suite. The built package also served index.html, Stockfish JS and the full WASM over `127.0.0.1:8765` with HTTP 200 and `application/wasm` for WASM.
- Stage 3 gate is ready for review. Stage 4 should next define category and modifier operations/effect ordering and a traceable passive dispatcher. Open balance questions remain explicit; the legacy contradictory piece tables and the meaning/behavior of `tempered` have not been resolved or represented as canonical.
