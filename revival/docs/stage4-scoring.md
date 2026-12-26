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

`scoreEngine.ts` is a pure calculation with integer chips and multiplier thousandths. Operations are immutable and ordered: category base and Chessvolution levels; each actual checking piece's base chips, edition, aura and bounded head behavior; eligible per-piece Master Cards in trigger order; owner-approved whole-check Master Cards once after all per-piece/Red Head activations; then `round(chips × multiplier) = points`. Chips, multiplier, points and cash have distinct names/units. Safe integer ranges are checked and duplicate checker IDs are rejected. The scorer does not consume random counters or mutate a run. Stable event IDs in the run reducer commit a legal move and resulting points once. Checkmate's final ×2 remains after the complete score calculation.

Starter piece base chips follow the May `Pieces.cs:261–312` constructors: Pawn 1, Knight 3, Bishop 3, Rook 5, Queen 9, King 4. Piece slots are independent. Tempered adds 2 chips; Glass multiplies current multiplier by 3; Plastic adds 15 chips; Natural adds 25 chips; Laminated adds 10 multiplier points additively. Owner-approved score order is category and levels, independent capture bonus, then each actual checking piece in stable square order: base and persistent piece bonuses, edition, aura, and eligible per-piece Master Cards in held order. Red Head immediately repeats that checker’s eligible sequence once. Whole-check Master Cards then resolve once per scored check. Glass rolls once for each actual activation and cancels destruction if removal exposes White king safety. Mate doubles the fully resolved score last. See scoring-fidelity-review.md for source-supported and owner-approved scope and unimplemented legacy effects.

Genuine Master Card instances include the source-supported True/False matching-piece cards and owner-approved copy cards, plus eight reviewed Common trial cohorts. The first contains Tempo, Sharp Eye, Direct Pressure, Hidden Blade, Twin Strike, Captured Spoils, and Quiet Check. The second contains Pawn’s Ambition, Drawbridge, Checkmate Flourish, Light-Square Maestro, Dark-Square Maestro, Even Tempo, and Odd Tempo. The timing cohort contains First Strike, Closing Blow, Opening Salvo, and Patience. The board-position cohort contains Center Control, Edge Raider, Enemy Territory, Long Shot, Point-Blank Check, and Knight on the Rim. The activation/scoring cohort contains Interest Keeper, Aura Polish, Fragile Flair, Plastic Fantastic, and Packed Satchel. The board-composition cohort contains Fianchetto Watch, Connected Rooks, Passed Pawn Pride, Minor Piece Harmony, Heavy Artillery, Full Ranks, Pawn Shield, and Royal Escort. The final pure-scoring cohort contains Scholar’s Lesson, Rush to Judgment, Pawn Gambit, and Material Edge. The stateful/economy cohort contains Pawn Broker, Check Tax, Capture Rebate, and Bargain Hunter. Provenance, corrected C01–C60 coverage, and exact acceptance contracts are documented in `catalog-provenance-assessment.md`. Whole-check effects are never multiplied by checker count or Red Head. Square effects use each participating piece's post-move square and follow normal Red Head retriggers. White move timing uses `moveAllowance - movesLeft + 1`; checking-move timing uses `bossCheckAllowance(encounterIndex, bossId) - checksLeft + 1`, so One-Check starts at ordinal 1 and suppressed checks consume their ordinal without scoring effects. Future extra-check systems must provide their true starting allowance. Board-position whole-check cards inspect actual post-move attackers separately from the moved piece; Center Control uses the moved destination and Knight on the Rim follows per-piece activation order. Interest Keeper and Packed Satchel read pre-move cash and inventory. Aura Polish, Fragile Flair, and Plastic Fantastic run after Edition/Aura in the existing checker activation, preserving Glass shatter and Red Head ordering. Composition conditions read actual post-move on-board White/Black pieces before scoring shatter, exclude reserves, and resolve once per scored check; Passed Pawn Pride and Pawn Shield apply their stated caps. Checkmate Flourish applies only on a legal scored mate before the existing final double. Copy cards resolve acyclic chains to a terminal pure effect from a fixed held-order snapshot, then apply it at the copier's slot in the terminal effect's phase with the full stable-ID attribution path. Disabled slots stay in place; cycles and disabled targets do nothing. Display sort only changes presentation; Earlier/Later controls change persistent trigger order. The panel is visible during solo play.

## Migration and verified path

Save schema 3 reads/migrates schemas 1 and 2. Existing `modifierIds` are retained; a legacy `tempered` ID additionally populates the independent edition slot. Existing Master Card instances and category levels are preserved. Schema-2 migration and the existing live-board history/identity validation are covered by save tests.

Controlled browser fixture `?dev-preview-score-trace` uses a recruited `piece:17` Tempered Rook on a direct check. It displayed `5 category + 9 rook + 2 Tempered = 16 chips × 1 = 16 points`, with each operation and `piece:17` source/target ID, then accepted Stockfish's legal `...Kd8` reply. This is development-only and is not a normal match/balance result.
