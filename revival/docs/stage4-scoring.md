# Stage 4 scoring reference

## Categories and levels

Each category starts with these legacy `UserStats.cs` values. Chessvolution adds the listed increment once per level above 1. Category values retain their documented legacy profiles. Starter piece chips and passive effects below follow the superseding owner-approved restoration decision.

| Category | Base chips | Base multiplier | Per-level chips | Per-level multiplier |
| --- | ---: | ---: | ---: | ---: |
| Direct Check | 5 | 1 | +10 | +1 |
| Capture Check | 20 | 2 | +15 | +1 |
| Double Check | 30 | 3 | +20 | +2 |
| Discovered Check | 30 | 4 | +30 | +3 |
| Promotion Check | 35 | 4 | +15 | +2 |
| Castling Check | 60 | 7 | +30 | +3 |
| Cross Check | 100 | 8 | +40 | +4 |
| En Passant Check | 120 | 12 | +35 | +3 |

## Classification and overlap

Check tags come from a legal chess.js before/after move. The eight tags are direct, capture, double, discovered, promotion, castling, en passant, and cross. Cross Check means White began the move in check, legally answered that check, and gave check to Black with that same move. Tags are retained independently of the primary scoring category.

The configurable default chooses the tagged category with the largest **unupgraded** `base chips × base multiplier`; ties use catalog order. The chosen category's Chessvolution level applies only after this selection. Cross Check is therefore the primary category for a direct capture cross check (800 vs 40). A legal en-passant move that answers check and gives check retains `capture`, `discovered`, `en-passant`, and `cross`; En Passant stays primary (1,440 vs Cross 800). This classification is verified with legal fixtures; whether category stacking or upgrade-aware selection should replace this default remains a balance decision.

## Calculation and trace

`scoreEngine.ts` is a pure calculation with integer chips and multiplier thousandths. Operations are immutable and ordered: category base and Chessvolution levels; each actual checking piece's base chips, edition, aura and bounded head behavior; owned Master Cards in trigger order; then `round(chips × multiplier) = points`. Chips, multiplier, points and cash have distinct names/units. Safe integer ranges are checked and duplicate checker IDs are rejected. The scorer does not consume random counters or mutate a run. Stable event IDs in the run reducer commit a legal move and resulting points once.

Starter piece base chips follow the May `Pieces.cs:261–312` constructors: Pawn 1, Knight 3, Bishop 3, Rook 5, Queen 9, King 4. Piece slots are independent. Tempered adds 2 chips; Glass multiplies current multiplier by 3; Plastic adds 15 chips; Natural adds 25 chips; Laminated adds 10 multiplier points additively. Owner-approved score order is category and levels, independent capture bonus, then each actual checking piece in stable square order: base and persistent piece bonuses, edition, aura, and eligible Master Cards in held order. Red Head immediately repeats that checker’s eligible sequence once. Glass rolls once for each actual activation and cancels destruction if removal exposes White king safety. Mate doubles the fully resolved score last. Only some effects are currently sold; see scoring-fidelity-review.md for implemented scope and unimplemented legacy effects.

Genuine Master Card instances currently include Rook Tempering (+2 per checking rook), Knight Drill (+2 per checking knight), File Scholar (+2 multiplier on a discovered-tagged move), and Capture Focus (×1.5 chips on a capture-tagged move). The market offers the latter two as a narrow Stage 4 slice; the full catalog and consumable acquisition/use flows remain later work. Display sort only changes presentation; Earlier/Later controls change persistent trigger order. The panel is visible during solo play.

## Migration and verified path

Save schema 3 reads/migrates schemas 1 and 2. Existing `modifierIds` are retained; a legacy `tempered` ID additionally populates the independent edition slot. Existing Master Card instances and category levels are preserved. Schema-2 migration and the existing live-board history/identity validation are covered by save tests.

Controlled browser fixture `?dev-preview-score-trace` uses a recruited `piece:17` Tempered Rook on a direct check. It displayed `5 category + 9 rook + 2 Tempered = 16 chips × 1 = 16 points`, with each operation and `piece:17` source/target ID, then accepted Stockfish's legal `...Kd8` reply. This is development-only and is not a normal match/balance result.
