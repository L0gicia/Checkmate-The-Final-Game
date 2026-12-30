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

High Ground remains inactive. The browser engine is the checked-in published WASM artifact, not the custom native binary. The app's UCI transport and engine host reject `UCI_Variant`, its shared move/scoring path uses orthodox `chess.js`, and no save field or UI selects a variant. `emcc` is not installed in this environment, so no custom browser WASM was built. Native proof does not establish shared legal moves, outcome precedence, score/cashout integration, Carlsen bypass, persistence/reload, or browser UI. No production or game behavior was changed.

Before enabling High Ground, build a reproducible browser UCI artifact from the exact pinned source with only this allowlisted asymmetric variant, then integrate and verify one shared legal-move/terminal/save path for ordinary play, High Ground, and Carlsen suppression. Keep ordinary fairy-piece acquisition and the other proposed Bosses gated until their own legality and scoring contracts pass.
