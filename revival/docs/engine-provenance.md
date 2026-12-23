# Local engine provenance

The browser opponent uses Stockfish.js 19 Lite single-threaded. The exact files in `public/engine/` were selected from npm package `stockfish@19.0.2`:

- `stockfish-19-lite-single.js` — SHA-256 `2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c`
- `stockfish-19-lite-single.wasm` — SHA-256 `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de`
- Registry tarball SHA-1: `da072f6e74474a29e980e210e50cd1fd9d26098e`

The full v19.0.2 GPL source release archive is included at `public/engine/stockfish-js-v19.0.2-source.tar.gz` (SHA-256 `f0b23385f49b2352ea2625324736d0feaa74857dba8d7d5cfcceccb3723c8e3e`). `Stockfish-Copying.txt` contains the GPLv3 terms, and `Stockfish-README.md` documents the upstream build flavors and browser requirements. This is a single-threaded build; it does not require cross-origin isolation or shared memory.

Stockfish UCI advertises `UCI_Elo` range 1320–3190 and `Skill Level` range 0–20 in the packaged engine. The opponent sets `UCI_LimitStrength` false, which disables the UCI_Elo cap so Skill Level controls move quality. Opening Lessons uses Skill Level 0 with a 200 ms search; Rising Rival uses Skill Level 6 with a 500 ms search. These are named, uncalibrated tiers, not human ratings. The app verifies and sets the mode before each search.

The app pins `chess.js` 1.4.0 in its npm lockfile for legal move validation. The Stockfish runtime files are vendored in the source tree with source/license documentation so `npm ci` does not download the much larger multi-flavor npm package.

All tested runtime resources were served by localhost: page, CSS, JS, Stockfish worker and matching WASM. The app has no API or remote engine dependency.

## Boss position compatibility blocker

The source archive for the bundled v19.0.2 engine contains an explicit FEN parser limit at `src/position.cpp:262–263`: it rejects any position with more than 32 total pieces (`Invalid FEN. More than 32 pieces on the board.`). A live browser worker probe confirmed the source behavior. With the current native strength protocol (`UCI_LimitStrength=true`, `UCI_Elo=1900`, `go movetime 600`), the standard post-e4 control FEN

```text
rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1
```

returned `bestmove c7c5`. The actual 36-piece post-e4 Crusader FEN

```text
rnbqkbnr/pppppppp/NN4NN/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1
```

and matching Inquisition FEN (replace `NN4NN` with `BB4BB`) each emitted `CRITICAL ERROR: ... Invalid FEN. More than 32 pieces on the board.`, raised the worker event `Uncaught [object Object]` at the bundled worker script, and ended with `bestmove (none)`. This reproduces the observed Boss failure; it is not a strength-setting issue.

This checkout also includes Fairy-Stockfish source under `Fairy-Stockfish-master/`, licensed GPL-3.0. Its source documents `largeboards=yes` and UCI strength options, and its `Makefile_js` builds an Embind `ffish.js` library. No Emscripten compiler or prebuilt Fairy UCI worker is installed in the revival bundle. The separately published npm WASM candidate is tested below: it accepts the Boss positions under Node, but its browser build cannot start without shared-memory support. No engine was swapped or Boss pieces were omitted.

## Published Fairy-Stockfish WASM feasibility probe

The exact published candidate [`fairy-stockfish-nnue.wasm@1.1.12`](https://www.npmjs.com/package/fairy-stockfish-nnue.wasm) was inspected with `npm view` and `npm pack`. Registry metadata reports GPL-3.0, source repository [`fairy-stockfish/fairy-stockfish.wasm`](https://github.com/fairy-stockfish/fairy-stockfish.wasm), and source `gitHead` `b2e693ef1e111233ce3fb40685921708b3276ed6`. The tarball integrity is `sha512-E0z5fvgZgIK0NoLmI6krWt5g362G4mZguANy8obTXL7EFPzyOyQn9A8OmBcjRe/s4see2s9okfULTGVnCu+1XQ==` (532,807 bytes). It includes `stockfish.js`, `stockfish.wasm`, `stockfish.worker.js`, Node UCI wrapper `uci.js`, `Copying.txt`, and `AUTHORS`.

Using the included Node UCI wrapper with `Threads=1`, `UCI_LimitStrength=true`, `UCI_Elo=1900`, and `go movetime 600`, the published binary returned best moves for both 36-piece Boss positions and both 44-piece positions with eight additional White pieces. The tested 44-piece FENs were `rnbqkbnr/pppppppp/NN4NN/8/4P3/RRBBQQNN/PPPP1PPP/RNBQKBNR b KQkq e3 0 1` and its Inquisition counterpart with `BB4BB` in place of `NN4NN`. The moves were legal when replayed through the project’s pinned chess.js 1.4.0: Crusader 36 `a7b6`, Inquisition 36 `h7g6`, Crusader 44 `g8h6`, Inquisition 44 `g8h6`. The binary advertises `UCI_Elo` 500–2850 and `Skill Level` −20–20, so 1900 is supported. The Node wrapper needed a test-only preload that disables Node 24’s global `fetch`, because its file-based WASM path was otherwise passed to `fetch` as an invalid URL; this was not a project change.

The browser portion is incompatible with the current no-header target. The published WASM requests shared WebAssembly memory during startup, before a `Threads=1` UCI command can be sent. In a real browser tab served locally without COOP/COEP, `crossOriginIsolated` was `false`, `SharedArrayBuffer` was undefined, and `Stockfish()` threw `ReferenceError: SharedArrayBuffer is not defined` at `stockfish.js:23`. Thus `Threads=1` does not make this published build usable on ordinary, non-isolated GitHub Pages. [GitHub’s Pages header discussion](https://github.com/orgs/community/discussions/54257) records that custom response headers are not supported; the upstream [Emscripten README](https://github.com/fairy-stockfish/fairy-stockfish.wasm/blob/nnue/src/emscripten/README.md) confirms its browser UCI wrapper and build path, but the tested release is pthread/shared-memory based. The npm package proves legal position and UCI strength compatibility in Node, not the required local browser deployment compatibility. No engine files or dependencies were added. A separate single-threaded browser build or a different non-SAB browser UCI engine would need to be selected and independently verified before integration.
