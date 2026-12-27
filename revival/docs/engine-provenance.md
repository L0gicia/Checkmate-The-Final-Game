# Local engine provenance and browser isolation

## Fairy-Stockfish browser engine

The app pins the published package `fairy-stockfish-nnue.wasm@1.1.12`, GPL-3.0, from npm integrity `sha512-E0z5fvgZgIK0NoLmI6krWt5g362G4mZguANy8obTXL7EFPzyOyQn9A8OmBcjRe/s4see2s9okfULTGVnCu+1XQ==`. Its source is `fairy-stockfish/fairy-stockfish.wasm` at exact commit `b2e693ef1e111233ce3fb40685921708b3276ed6`. `public/engine/FAIRY-STOCKFISH-SOURCE-1.1.12.tar.gz` is a Git archive of that exact commit (SHA-256 `6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d`); it includes upstream source, build recipes and notices. `Copying.txt` and `AUTHORS` from the package are included beside the runtime artifacts.

The runtime files are the package's `stockfish.js` (SHA-256 `9080a62e3133e50da0c47b88b186d9c29ed37cc5129401bdeed8bffb5b9a4ca9`), `stockfish.wasm` (`7cea742b8ca1a324fbc500f89112f168134cf68eb49475df23be6c42336255c6`) and `stockfish.worker.js` (`067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573`). They are not locally modified. The exact published CI artifact is the no-embedded-NNUE build; it includes no neural network file. It uses classical evaluation when no `EvalFile` is supplied. No external network or remote runtime is requested. The app retains UCI Skill Level and `UCI_Elo` controls, pins `Threads=1`, and uses the package's pthread worker inside a dedicated same-origin engine-host iframe. The available ranges are Skill Level −20–20 and `UCI_Elo` 500–2850. Higher requested targets use unrestricted Skill Level 20 with the bounded search time. These values are engine settings, not measured human ratings.

The pinned engine's built-in `3check` variant was probed against legal checking moves for White counters 1, 2, and 4 and a Black final check. It decrements and adjudicates both colors, so it cannot implement the approved White-only count. The native `whitecheck` change is now ported as a small GPL-3.0 patch to the exact published package source archive. The archive remains pristine in `public/engine`; the patch adds `whitecheck` directly to the built-in variant map, so it does not require an external variant file. The archive hash, patch hash, reproducible application/test command, and native contract evidence are recorded in `asymmetric-check-variant-probe.md`. The pinned browser runtime, bridge, chess.js rules, save format, and live gameplay remain unchanged. The Emscripten SDK is still required to build browser WASM from the patched exact source; browser activation and game/save integration remain separate acceptance work.

The game page does not load the Fairy factory. It creates `engine-host.html` in a hidden same-origin iframe; that document imports only the pinned engine script and has no game-source imports. `IframeUciTransport` and the host accept messages only when both origin and window source match the expected parent/iframe, and only bounded protocol command strings cross the boundary. UCI lines cross back as strings; `uciEngine.ts` validates advertised options and move syntax, and TypeScript/chess.js validates the move before commit. The host checks its own cross-origin isolation and fails closed. An initial outer dedicated-worker wrapper did not return UCI output in Chromium; the tested iframe host does. This is a separate browsing context, not an OS process or privilege boundary; it is same-origin and is not described as a security sandbox.

## Checkmate-only cross-origin isolation

The packaged WASM requires shared WebAssembly memory before any UCI setting can be sent. It fails to initialize in ordinary non-isolated pages. `public/coi-serviceworker.js` is a small project-authored worker, not a copied `coi-serviceworker` distribution. It has no cache, cross-origin interception, credential rewriting, external resource access or `Service-Worker-Allowed` override. It passes requests through unchanged and adds `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` only to same-origin responses beneath its own registration scope. SHA-256: `c0b2064b88d6bf84da330ac87ffb2b19b7775e142fe0d6f3e00219708db9c370`.

Registration derives the app folder from the current document and refuses `/`, so it cannot create an origin-wide worker. GitHub Pages and the portable launcher serve the app beneath `/Checkmate-The-Final-Game/`; `Start-Checkmate.py` redirects the local root there and serves other paths as 404. The startup gate registers only `coi-serviceworker.js` at the exact app folder, allows one controlled reload using a session marker and fails closed if isolation remains unavailable. The engine and board stay unavailable until the browser reports `crossOriginIsolated`. `unregister-isolation.html` removes only the exact registration matching both app scope and script URL.

The static response itself does not need custom origin headers; the service worker supplies them on the controlled navigation and app resources, including the engine-host iframe. Chromium verification on the built loopback artifact observed one initial navigation, one SW-controlled reload with the two required headers, `crossOriginIsolated=true`, and `SharedArrayBuffer` present in both app and engine host. A later user reload kept the same save and did not trigger another bootstrap reload. The app's service-worker registration scope was exactly `/Checkmate-The-Final-Game/`; `/unrelated-check` was outside it and had no isolation headers. The explicit removal page unregistered the exact worker. Firefox and WebKit are not verified in this environment.

## Position and move verification

In Chromium with `Threads=1`, `UCI_LimitStrength=true`, `UCI_Elo=1900` and `go movetime 600`, the packaged browser engine returned moves for the standard board and four source-grounded test positions. The visible unseeded UI run played `e4`, received legal `...d5`, wrote the local save and restored `e4 d5` after a user reload.

**Correction to the initial feasibility sample:** the first manually entered samples used uppercase `NN4NN` / `BB4BB`, which encode White pieces and therefore did not test the actual Black Boss additions. Those results are withdrawn as Boss evidence. The corrected rank-6 fields are lowercase and are generated/checked against `buildEncounterPosition` and `bossOpponentPieces`; tests assert the four source IDs resolve to Black pieces at a6, b6, g6 and h6. The 36-piece sample below begins with the production builder's FEN and a legal White `e2-e4` move. The 44-piece sample is a controlled roster fixture generated through eight `recruitTemperedRook` calls and the same production Boss builder. It starts with White to move; the legal White move `a3-a4` (Ra4) yields a reachable Black-to-move position without changing the 44-piece count.

The 36-piece Boss FENs after White `e4` were:

```text
Crusader:   rnbqkbnr/pppppppp/nn4nn/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1
Inquisition:rnbqkbnr/pppppppp/bb4bb/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1
```

The controlled 44-piece positions add eight White Rooks on rank 3 using the production recruit and Boss position builders. After the actual legal White `a3-a4` move, the position passed to Black is:

```text
Crusader:   rnbqkbnr/pppppppp/nn4nn/8/R7/1RRRRRRR/PPPPPPPP/RNBQKBNR b KQkq - 1 1
Inquisition:rnbqkbnr/pppppppp/bb4bb/8/R7/1RRRRRRR/PPPPPPPP/RNBQKBNR b KQkq - 1 1
```

The prior browser probe returned `g8f6` and `g6e4` for the 36-piece Crusader and Inquisition positions. Dot then independently ran the exact shipped Fairy binary in Node and validated legal Black replies for the corrected 44-piece post-`a3-a4` positions: Crusader `...Nxa4` and Inquisition `...Baxd3`; chess.js accepted both. Those 44-piece positions are controlled roster fixtures, not a claim of a full normal-browser Boss encounter, a normally attainable 24-piece roster, a win or human-Elo calibration. The engine does not expose a deterministic random seed, so replies can differ by runtime/search time.

## Previous engine diagnosis

The prior Stockfish.js 19 Lite artifact rejected more than 32 pieces and could not serve the original expanded Boss setup. Its package remains present for historical/source compatibility but is no longer selected by `src/main.ts`. The published Fairy-Stockfish package solved the piece-count limit in Node and Chromium. All source and notices for the selected GPL engine are local; the project itself has no top-level license declaration, so this evidence documents artifact provenance and included obligations rather than making a legal interpretation of the overall project.
