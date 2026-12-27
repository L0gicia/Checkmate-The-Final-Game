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

## Native source seam and implementation plan

The exact pinned source archive is Fairy-Stockfish commit `b2e693ef1e111233ce3fb40685921708b3276ed`.

- `src/variant.h:151` has one `checkCounting` flag; `src/variant.cpp:599–606` registers `3check` with symmetric `3+3`; `src/variants.ini:282` documents the generic check-count rule but no counted color.
- `src/position.cpp:461–476, 526–533, 820–822` parses and serializes both FEN counters, `:1585–1586` decrements `checksRemaining[us]` for any checking move, and `:2801–2804` adjudicates when the just-moved side's remaining counter is zero.
- `src/evaluate.cpp:691, 776, 818–819, 1231–1233, 1628–1632` consumes both side counters in king-safety and check-count evaluation. A one-sided rule must not leave Black's score pretending that Black can win by checks, or feed a false finite count into these terms.
- The app transport's command allowlist in `revival/src/engine/iframeUciTransport.ts` and `revival/public/engine-host.html` rejects `setoption name UCI_Variant`; its current FEN command grammar also excludes extended `+` counters and UCI move suffixes. The browser game and save replay are orthodox chess.js positions.

A native implementation should add an explicit one-sided check-count variant property and register a separate UCI variant. Keep the existing `3check` untouched. For the new property, count only White checking moves, end the game only when Black is to move after White has exhausted the saved White counter, and never end on a Black checking move. Define and round-trip an explicit FEN counter representation; don't encode asymmetry as a large artificial Black allowance. Update evaluator terms for the uncounted Black side. Keep orthodox checkmate, stalemate, repetition, and 50-move adjudication unchanged and preserve the existing variant behavior.

Before any app activation, source-level tests should exercise the same legal FEN sequences for `n=1`, `n=2`, and `n=4`; verify White's nth check wins, Black can give repeated checks without decrementing a win counter, and ordinary Black checkmate, stalemate, repetition, and 50-move outcomes remain orthodox. Then the native build must be pinned/provenanced and the app bridge, chess.js legality, move replay, and save migration must round-trip the one-sided counter. This probe is a feasibility checkpoint, not completion of that larger engine integration.
