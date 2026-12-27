# Pinned WASM King of the Hill contract probe

## Scope

This checkpoint verifies the built-in `kingofthehill` option in the exact packaged Fairy-Stockfish WASM. It does not activate High Ground, change normal chess.js legality, change score or quota rules, or alter saves. The normal app transport remains orthodox: variant commands are allowed only by the explicit `IframeUciTransport.createForEngineContractProbe` path, only for `chess` or `kingofthehill`, and only while no engine search is outstanding. The host independently enforces the same exact values and search-idle guard. The normal `create` factory cannot change variants.

## Reproduction

From `revival/`:

```sh
npm run test:kingofthehill-wasm
```

The no-dependency Node probe copies only the three pinned runtime files into a temporary directory and starts the exact local `stockfish.js` factory. It confirms that the UCI option advertises `chess` and `kingofthehill`, checks legal perft output, waits for readiness after each variant change, and removes its temporary files. It does not load arbitrary variant files or send a custom UCI command.

## Observed behavior

Against the pinned runtime hashes recorded in `engine-provenance.md`:

- KOTH legal move generation permits a White King on e3 to move to d4/e4, the center squares.
- A position with either color's King already on d4 and the other side to move returns `bestmove (none)` with a terminal mate score, matching the built-in KOTH terminal behavior.
- Ordinary checkmate remains terminal and ordinary stalemate remains a draw in KOTH mode.
- After `setoption name UCI_Variant value chess` plus `isready`/`readyok`, the same position with a King on d4 has ordinary legal moves; checkmate and stalemate behavior remain orthodox.

The probe verifies built-in engine mechanics and reset behavior. It does not verify browser game activation, chess.js KOTH legality, a High Ground terminal quota, gameplay, save/replay, or Boss behavior. Those remain gated.
