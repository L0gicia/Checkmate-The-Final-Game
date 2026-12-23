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

This checkout includes Fairy-Stockfish source under `Fairy-Stockfish-master/`, licensed GPL-3.0. Its source documents `largeboards=yes` and UCI strength options, and its `Makefile_js` builds an Embind `ffish.js` library. It is not a prebuilt UCI browser worker in `revival/public/engine`. No Emscripten compiler or prebuilt Fairy browser engine is available in this environment, so worker compatibility, FEN acceptance in the exact candidate build, and strength behavior have not been verified. No engine was swapped or Boss pieces were omitted. A replacement requires choosing and verifying a browser UCI build that supports these FENs while preserving local/offline operation and the configured strength controls; until then, natural Boss play remains blocked.
