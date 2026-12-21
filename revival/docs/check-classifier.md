# Pure legal check-move classifier

`src/roguelike/classifyCheck.ts` accepts a before-FEN and a typed move. It constructs a private chess.js position, asks chess.js to apply the move (so illegal moves are rejected), and inspects only that resulting position. `attackers(kingSquare, moverColor)` supplies distinct checking source squares. The passed position/state is not mutated and no generic move/attack rules are reimplemented.

## Independent tags

- `direct`: the moved piece attacks the king from its resulting square. For castling, the rook's resulting square is also considered because the king and rook both move.
- `capture`: chess.js reports a captured piece; en passant counts as capture too.
- `discovered`: at least one checking source is not among the moved piece(s). Thus a direct+discovered double check can return all three tags.
- `double`: chess.js reports at least two distinct checker squares.
- `promotion`, `castling`, `en-passant`: returned from chess.js move metadata. They can coexist with check-source tags.

Result status distinguishes invalid FEN, illegal move, legal move without check, and check with tags. Tag order is deterministic but no score, priority, stacking, or canonical category composition is implied.

## Verified legal examples

- Direct: rook a1–e1 checks king e8.
- Direct + capture: rook e1 captures on e2 and checks up the e-file.
- Discovered: knight leaves e2, uncovering rook e1 against king e8.
- Direct + discovered + double: bishop e2–h5 checks king e8 while uncovering rook e1; API reports two checker squares.
- Castling: king e1 castles to g1, rook f1 checks king f8.
- Promotion: a7–a8=Q checks king e8.
- En passant: e5xf6 e.p. clears the h5 rook's rank line to king a5; tags are capture, discovered, en-passant.

Tests also cover an ordinary non-check, an illegal move, malformed FEN, and that caller FEN remains unchanged. Cross-check is intentionally excluded: its legacy meaning needs verification. Skewer/fork classification, scores, stacking, and general tournament behavior are also excluded.
