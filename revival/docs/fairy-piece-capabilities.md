# Historical fairy-piece movement capability matrix

## Scope and provenance

The source declarations are the 14 commented-out class constructors in `Checkmate The Final Game/Chess Mechanics/Pieces.cs:315–427`. This is a movement-notation assessment, not a claim that those old classes are executable or that any piece is enabled in gameplay. Their constructors are inside a block comment and contain invalid C# calls/type arguments. This probe preserves each `moves` string exactly.

The pinned Fairy-Stockfish package source archive is `b2e693ef1e111233ce3fb40685921708b3276ed`, SHA-256 `6fd0f6cbe78b3a245507c51b0fe99bb44a4ac354ea63ce2d9ae8855629cbee4d`. The engine documents its supported Betza subset in `src/variants.ini`: base moves, directional modifiers, limited/unlimited W/R, F/B, and N riders, W/R and F/B hoppers, and specified lame leapers. No source or engine files are changed by this capability probe.

Run the deterministic exact-source test from `revival/`:

```sh
npm run test:fairy-piece-capabilities
```

The runner verifies the archive hash, extracts the archive under the OS temporary directory, builds the unmodified source with its native Makefile (`ARCH=x86-64 nnue=no`), registers temporary external test variants using the exact source strings, and checks actual `go perft 1` legal-move output. It removes the source, binary and fixture config on exit. The test-only variants and temporary symbols are not acquisition definitions or gameplay rules.

## Movement declarations

All 14 strings are directly supported by the pinned engine under their exact Betza notation. No native extension is needed for these movement geometries. Positive moves, negative moves, captures, and ray/landing blockers are asserted by the script. Perft-1 counts below are for the open `d4` fixture and include the ordinary White king’s legal moves from `h1`.

| Historical piece and source line | Exact string | Movement classification | Tested engine movement | Perft-1 |
|---|---|---|---|---:|
| Crusader, 317 | `fBbR` | Directly supported | White forward diagonal bishop rays and backward rook rays; mirrored Black direction test; rejects lateral and backward-diagonal moves | 13 |
| Viking, 325 | `R2B1` | Directly supported | Rook rays capped at 2 plus one-step bishop moves; rejects rook distance 3 and bishop distance 2; blocker stops rook ray | 15 |
| Royal Guard, 333 | `cQmK` | Directly supported | Capture-only queen rays plus quiet-only king steps; empty long queen destination is illegal, occupied destination is capturable, and an intervening piece blocks it | 11 |
| Cannon, 342 | `mRcpR` | Directly supported | Quiet rook rays plus capture-only rook hopper; capture without a screen fails, one screen permits capture beyond it, and a second screen blocks it | 17 |
| Musketeer, 350 | `sRB1` | Directly supported | Horizontal rook rays plus one-step bishop moves; vertical and longer diagonal moves fail; horizontal blocker stops the ray | 14 |
| Unicorn, 358 | `RN` | Directly supported | Rook rays plus knight jumps; bishop-only diagonal fails; rook blocker stops the ray | 25 |
| Archbishop, 366 | `BN` | Directly supported | Bishop rays plus knight jumps; rook-only horizontal move fails; bishop blocker stops the ray | 24 |
| Cardinal, 374 | `BK` | Directly supported | Bishop rays plus king-step moves; two-square orthogonal and knight moves fail; bishop blocker stops the ray | 20 |
| Mounted King, 382 | `NK` | Directly supported | Knight jumps plus king steps; long rook move fails; a piece on an intermediate square does not block a knight jump | 19 |
| Pegasus Rider, 390 | `N2` | Directly supported | Engine treats this as a distance-2 knight rider: ordinary `N` and one doubled knight vector are generated; a piece on the intermediate `N` square blocks the longer rider move | 15 |
| War Wagon, 398 | `RK` | Directly supported | Rook rays plus king steps; two-square diagonal fails; rook blocker stops the ray | 21 |
| Templar, 406 | `BvR` | Directly supported | Bishop rays plus vertical rook rays; horizontal rook move fails; file blocker stops the ray | 23 |
| Beserker, 414 | `R3NK` | Directly supported | Rook rays capped at 3 plus knight jumps and king steps; rook distance 4 and invalid knight geometry fail; rook blocker stops the ray | 27 |
| Dragon, 422 | `BR3` | Directly supported | Bishop rays plus rook rays capped at 3; rook distance 4 fails; diagonal blocker stops the ray | 28 |

Capture checks use an occupied Black pawn destination for every piece; the Cannon’s screen-dependent capture checks are listed separately above. The test also checks that an orthodox King cannot move from `e1` to `e2` while a Black Rook attacks that square. This is a standard royal-safety control only; it does not assign royal behavior to a fairy piece.

## Ambiguous implementation details

The movement strings are supported, but these source details still need owner decisions before integrating actual piece identities or roles:

- Viking and Mounted King pass the string `"king"` in a commented constructor whose base class expects an integer piece type. This does not establish whether either fairy piece is royal. The movement probe treats both as nonroyal custom pieces and only tests their geometry.
- The source abbreviations collide: Crusader and Cardinal both use `C`; Musketeer and Mounted King both use `M`. Temporary unique FEN symbols in the probe are test plumbing only, not replacement abbreviations.
- `N2` has a concrete Fairy-Stockfish meaning recorded above. If the intended Pegasus rule was a different “two-step Knight” interpretation, that would be a rule change and needs owner direction.

No acquisition, value, promotion, army-slot, rendering, scoring, check participation, or Boss behavior was assessed or enabled. The result is engine movement capability evidence only.
