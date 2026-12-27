# Rare Master Card index and provenance

This index records the bounded Rare cohort reviewed at checkpoint `677b02094abad7577dc7667fd7f2092fb44bfcfe`. Historical evidence and owner-reviewed trial interpretations are labeled separately. Rare source pricing is $10 to buy and $5 to sell (`Checkmate The Final Game/Chess Mechanics/MasterCard.cs:31–50`). New cards remain in the existing Master Card shop and save registry with `packEligible: false`; this change adds no pack odds or output rules.

| Review index | Card | Current status | Provenance and operative rule |
| --- | --- | --- | --- |
| R04 | Bobby Fischer | Live owner-reviewed trial | Bishop Pair: ×1.5 once per scored check when at least two live White Bishops occupy opposite square colors. No chip bonus or sacrifice growth. |
| R11 | Emanuel Lasker | Deferred | Historical source says a random integer 0–24 is added to multiplier (`MasterCard.cs:234–237`). `Score.cs:112,119` calls Master Card effects per participating piece and again for a Red Head retrigger, but safely replacing the source's unseeded RNG requires transaction-owned, exactly-once draws. This bounded change does not add RNG consumption to score calculation or previews. |
| R12 | Mikhail Botvinnik | Live owner-reviewed trial | +10 chips and +1 additive multiplier for each live White Pawn on the d/e files at ranks 5–7, capped at four Pawns, once per scored check. The source spells the name “Mikhail Botvinik” and has an empty effect branch (`MasterCard.cs:93,250`); the corrected name and effect are owner-reviewed trial content, not historical behavior. |
| R13 | Tigran Petrosian | Deferred | Historical branch adds +5 multiplier when `p.getPieceType() == 1` or the Ding Liren helper applies (`MasterCard.cs:251–254`). The supplied source does not define the numeric `pieceType` mapping, so a major-piece participant set cannot be grounded without guessing. |
| R14 | Vladimir Kramnik | Live owner-reviewed trial | ×2 once per scored check only when neither side has a live Queen. The source has an On Boss Select +4 moves branch, but it was constructed with Uncommon rarity and the owner-approved Rare roster specifies this conservative trial instead (`MasterCard.cs:92,182–183`). No move allowance or repetition behavior is added. |
| R15 | Boris Spassky | Deferred | Historical branch adds +25 chips under the same `pieceType == 1` / Ding helper condition (`MasterCard.cs:255–258`). The missing numeric piece-type mapping prevents safe implementation of the requested major-piece qualification. |

The two existing Rare copy cards, Praggnanandhaa R and Judit Polgar, are unchanged. They retain source Rare price and rarity, their owner-approved copy directions, and current phase-aware copy-chain behavior. No other Rare roster effects, odds, eligibility, or balance values are inferred here.

## Validation evidence

The live R04/R12/R14 effects use the actual post-legal-move board supplied by the score transaction and execute once in held order in the existing whole-check phase. The focused legal-move fixture verifies all three effects on one checking move, then verifies that Kramnik does not trigger when a Queen remains. Registry integration verifies shop purchase, $10 pricing, saved identities across reload, and Field Guide entries. Broader suite, typecheck, production build, and development-console exclusion evidence are recorded in the milestone commit summary.
