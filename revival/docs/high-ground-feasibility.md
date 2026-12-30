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

## Activation gate

High Ground remains inactive. The browser engine is the checked-in published WASM artifact, not the custom native binary. The app's UCI transport and engine host reject `UCI_Variant`, its shared move/scoring path uses orthodox `chess.js`, and no save field or UI selects a variant. No production or game behavior was changed.

### Browser toolchain availability attempt

The upstream source archive pins `emscripten/emsdk:2.0.26` in `src/emscripten/docker-compose.yml`; the official image pull succeeded with digest `sha256:7b0cf19e492e5ea81db8a57b0c70ed2b4e1aec374add832b0104c25a18feafa9`. The container could not start on two attempts. Exact daemon error on the first attempt: `mkdir /home/dockerd/.local/share/docker/vfs/dir/a4a9ec3b09d524a5d6ff95b491bda18c7228eef1583937baba05c57187fd26df-init: no space left on device`. The environment overlay is 7.9 GB total. With the image present, it reached 100% and the sandbox could not start; removing only that image restored 4.4 GB free. A second pull then reproduced the same container-start error at a different VFS directory. The image was removed again. `emcc` and `emmake` are absent from the host. Consequently `emcc --version` was not observed, no WASM was built, and no compiler-version claim is made.

Minimal setup for a Checkmate Cloud executor with enough Docker storage is to use the pinned image from the source recipe, verify it, then run the pinned compiler and existing build command:

```sh
docker pull emscripten/emsdk:2.0.26
docker image inspect emscripten/emsdk:2.0.26 --format '{{json .RepoDigests}}'
docker run --rm emscripten/emsdk:2.0.26 emcc --version
# After extracting the hash-verified source archive to /work/src:
docker run --rm -u "$(id -u):$(id -g)" -v /work:/work -w /work/src \
  emscripten/emsdk:2.0.26 make emscripten_build ARCH=wasm embedded_nnue=no
```

The current Cloud Docker VFS cannot run this image even after pulling it; at least more Docker storage than the measured 4.4 GB available at retry is needed. The command above builds the upstream browser engine only. A High Ground artifact still needs a reviewed, hash-gated source integration for the tested custom variant and browser-transport acceptance; do not ship the symmetric KOTH runtime as a substitute.

Before enabling High Ground, build a reproducible browser UCI artifact from the exact pinned source with only this allowlisted asymmetric variant, then integrate and verify one shared legal-move/terminal/save path for ordinary play, High Ground, and Carlsen suppression. Keep ordinary fairy-piece acquisition and the other proposed Bosses gated until their own legality and scoring contracts pass.
