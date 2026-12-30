# High Ground feasibility checkpoint

## Approved rule

David's Dec 30 clarification defines High Ground as a **Black-only** King of the Hill objective. If Black's King legally occupies d4, e4, d5, or e5, White loses. White's King may legally occupy those squares without ending the game; White clears by meeting the ordinary score quota. Ordinary checkmate and draw rules remain in force. Carlsen suppression uses ordinary chess and disables the High Ground objective. Symmetric KOTH is not an acceptable substitute.

## Exact pinned-source native probe

Run from `revival/`:

```sh
npm run test:high-ground-native
```

The runner verifies and extracts the checked-in Fairy-Stockfish 1.1.12 source archive (upstream commit `b2e693ef1e111233ce3fb40685921708b3276ed`, SHA-256 `6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d`) into a temporary directory, compiles its native no-NNUE engine, and supplies a temporary `variants.ini` entry:

```ini
[checkmate-high-ground:chess]
flagPieceWhite = *
flagRegionWhite =
flagPieceBlack = k
flagRegionBlack = d4 e4 d5 e5
```

This configuration is rooted at `chess`, so it does not inherit KOTH's White flag region. The probe checks legal entry into center for both Kings, confirms a White center entry is nonterminal, confirms Black's center entry and an already-centered Black King are terminal, checks ordinary mate and stalemate, and switches back to orthodox chess. Its temporary source and build output are removed on exit. The native probe establishes that the pinned engine's variant configuration can represent the asymmetry; it is not browser gameplay evidence.

The separate packaged-WASM probe in [kingofthehill-wasm-probe.md](kingofthehill-wasm-probe.md) covers only the built-in symmetric KOTH. That variant ends the game for either King in the center and must not be used for this rule.

## Reproducible browser-WASM candidate

The Docker VFS could not start the pinned image twice because its 7.9 GB overlay ran out of space. That blocker was avoided with a standalone installation of the official `emsdk` 2.0.26 release in `/tmp` (no system-wide activation): Emscripten package hash `823d37b15d1ab61bc9ac0665ceef6951d3703842`, SDK repository tag commit `a3d65c80d32c3e584b7aab41d516a0043b2a5e84`, and `emcc 2.0.26 (5af6a110ee58ca4a6885fbcad830c92207fefea2)`. The install used 756 MB. The release archive was 178,006,251 bytes compressed; Node 14.15.5 was 21,391,232 bytes.

`revival/patches/fairy-stockfish-high-ground-b2e693ef.patch` adds only the already-tested Black-only variant to the exact pinned source; source archive SHA-256 is `6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d`, patch SHA-256 is `658f9ad1b09b46da0fb7a8770d1e39805c3c3ca346a20bc2e91328857e0229e2`. With that SDK activated in the shell, run:

```sh
# Save a modern Node path before emsdk prepends its Node 14 tool to PATH.
export CHECKMATE_NODE_BINARY="$(command -v node)"
source /path/to/emsdk/emsdk_env.sh
npm run test:high-ground-wasm
```

The runner rechecks compiler, source, and patch hashes, extracts/builds in a temporary directory with the upstream no-NNUE Emscripten recipe, verifies expected output hashes, and runs the built artifact's UCI probe. `CHECKMATE_NODE_BINARY` should point to the executor's normal modern Node before activating emsdk; emsdk's Node 14 is used for compilation, but its generated worker failed the runtime probe with `bad memory` here. Verified candidate hashes: `stockfish.js` `47d1deae997fad23466c1697dd143146bd72c73f054493e42c6b7785ddf88891`; `stockfish.wasm` `ecaee7b0fef2dbe863c7924a3c97edfa2b160ed57fca5f6d754d547e072fbe99`; `stockfish.worker.js` `067be484ac62f728b0dad28496997e5862f3c61f9091f59bb35d9d1b1ed14573`. The probe verified the variant is advertised alongside orthodox chess, legal center entry for either color, White-center nonterminal, Black-center terminal, ordinary mate/stalemate, and switching back to orthodox. This verifies the generated browser-compatible engine artifact through its UCI API, not a browser page or app transport.

## Activation gate

High Ground remains inactive and the verified candidate is not copied into the shipped runtime. The app's UCI transport and engine host reject `UCI_Variant`; shared legality/scoring still uses orthodox `chess.js`; no save field, UI, terminal outcome, Carlsen bypass, or browser request path selects the custom variant. The app has not been changed. Before activation, integrate and verify one shared legality/terminal/save/scoring/UI path for ordinary play, High Ground, and Carlsen suppression, including actual browser transport acceptance. Do not use symmetric built-in KOTH as a substitute. Keep ordinary fairy-piece acquisition and the other proposed Bosses gated until their own legality and scoring contracts pass.
