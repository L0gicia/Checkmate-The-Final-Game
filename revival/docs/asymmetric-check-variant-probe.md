# Asymmetric check-count variant feasibility

## Result

The pinned Fairy-Stockfish WASM exposes its built-in `3check` UCI variant and accepts the extended FEN check-counter field. That rule is symmetric: both colors have independent counters, both decrement on a checking move, and either color wins after delivering its final counted check. It cannot express the approved rule, where only White's checks against Black are counted and Black's own checks remain ordinary chess checks.

No gameplay variant or Boss is enabled. The browser still uses the existing orthodox engine transport and chess.js legality path.

## Reproducible artifact probe

From `revival/`, run:

```sh
node scripts/probe-threecheck-asymmetry.mjs
```

The probe copies the three pinned runtime files to a temporary directory (so Node loads the worker as CommonJS despite the app package's ESM setting), starts the exact packaged engine, selects `UCI_Variant=3check`, loads legal FENs and checks the serialized counters and terminal response. The archive and runtime hashes are recorded in `engine-provenance.md`.

Observed at the current artifact:

| Probe | Legal checking move | FEN counter after move | Engine result |
|---|---|---:|---|
| `n=1` White check | `e1e7+` | `0+1` | `bestmove (none)`; Black loses after White reaches its count |
| `n=2` White check | `e1e7+` | `1+1` | `bestmove e8e7`; game continues |
| `n=4` White check | `e1e7+` | `3+1` | `bestmove e8e7`; game continues |
| Non-final Black check | `e8e2+` | `3+1` | legal White response; game continues |
| Black check | `e8e2+` | `3+0` | `bestmove (none)`; White loses after Black reaches its own count |

The last row is the disqualifying behavior. The existing built-in variant is not a safe substitute, even with a different initial FEN counter.

## Native source implementation

The exact pinned source archive is Fairy-Stockfish commit `b2e693ef1e111233ce3fb40685921708b3276ed`.

- `src/variant.h:151` has one `checkCounting` flag; `src/variant.cpp:599–606` registers `3check` with symmetric `3+3`; `src/variants.ini:282` documents the generic check-count rule but no counted color.
- `src/position.cpp:461–476, 526–533, 820–822` parses and serializes both FEN counters, `:1585–1586` decrements `checksRemaining[us]` for any checking move, and `:2801–2804` adjudicates when the just-moved side's remaining counter is zero.
- `src/evaluate.cpp:691, 776, 818–819, 1231–1233, 1628–1632` consumes both side counters in king-safety and check-count evaluation. A one-sided rule must not leave Black's score pretending that Black can win by checks, or feed a false finite count into these terms.
- The app transport's command allowlist in `revival/src/engine/iframeUciTransport.ts` and `revival/public/engine-host.html` rejects `setoption name UCI_Variant`; its current FEN command grammar also excludes extended `+` counters and UCI move suffixes. The browser game and save replay are orthodox chess.js positions.

The separate `whitecheck` source variant now adds `checkCountingWhiteOnly` without altering built-in `3check`. It counts only White checks, terminates after White's nth check when Black is to move, and leaves Black's checking moves outside the win counter. Its explicit FEN uses `n+0`; a supplied Black counter is canonicalized to zero rather than retained as an artificial allowance. The check-count evaluator uses only White's live counter, and Black-side king-safety features do not pretend Black checks can win by count. Black can still checkmate White through ordinary chess rules.

Run the reproducible native build and UCI contract tests from `revival/`:

```sh
node scripts/test-asymmetric-check-native.mjs
```

This builds the exact pinned source tree with the existing native Makefile/toolchain and loads the source `variants.ini` through Fairy-Stockfish's `FAIRY_STOCKFISH_VARIANT_PATH`. Tests cover White `n=1`, first and final `n=2`, first `n=4`, repeated legal Black checks, FEN canonicalization, both ordinary checkmate directions, stalemate, orthodox chess, and unchanged symmetric built-in `3check`. The browser JS/WASM package and app bridge remain untouched. The native build uses the pinned source's `nnue=no` / no-embedded-NNUE configuration; no external network or training was used. The NNUE-specific evaluator branch compiles but is not runtime exercised without an NNUE file.

Before app activation, the browser bridge, chess.js legality, shared move replay, and save migration still need an explicit variant/counter path and their own integration acceptance. This milestone is source/native only.
