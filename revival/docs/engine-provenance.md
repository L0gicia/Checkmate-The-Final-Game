# Local engine provenance

The browser opponent uses Stockfish.js 19 Lite single-threaded. The exact files in `public/engine/` were selected from npm package `stockfish@19.0.2`:

- `stockfish-19-lite-single.js` — SHA-256 `2ecba87750dc4dbd47085c1975610980f0cedba87ebab2e47a91f43ba5c3404c`
- `stockfish-19-lite-single.wasm` — SHA-256 `ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de`
- Registry tarball SHA-1: `da072f6e74474a29e980e210e50cd1fd9d26098e`

The full v19.0.2 GPL source release archive is included at `public/engine/stockfish-js-v19.0.2-source.tar.gz` (SHA-256 `f0b23385f49b2352ea2625324736d0feaa74857dba8d7d5cfcceccb3723c8e3e`). `Stockfish-Copying.txt` contains the GPLv3 terms, and `Stockfish-README.md` documents the upstream build flavors and browser requirements. This is a single-threaded build; it does not require cross-origin isolation or shared memory.

Stockfish UCI advertises `UCI_Elo` range 1320–3190 and `Skill Level` range 0–20 in the packaged engine. The opponent sets `UCI_LimitStrength` false, which disables the UCI_Elo cap so Skill Level controls move quality. Opening Lessons uses Skill Level 0 with a 200 ms search; Rising Rival uses Skill Level 6 with a 500 ms search. These are named, uncalibrated tiers, not human ratings. The app verifies and sets the mode before each search.

The app pins `chess.js` 1.4.0 in its npm lockfile for legal move validation. The Stockfish runtime files are vendored in the source tree with source/license documentation so `npm ci` does not download the much larger multi-flavor npm package.

All tested runtime resources were served by localhost: page, CSS, JS, Stockfish worker and matching WASM. The app has no API or remote engine dependency.
