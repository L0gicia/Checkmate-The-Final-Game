# Rare Master Card index and provenance

This index records the bounded Rare cohorts reviewed at checkpoints `677b02094abad7577dc7667fd7f2092fb44bfcfe` and `1f586057ac455be91cde9c9c45424c2ec6990b86`. Historical evidence and owner-reviewed trial interpretations are labeled separately. Rare source pricing is $10 to buy and $5 to sell (`Checkmate The Final Game/Chess Mechanics/MasterCard.cs:31–50`). Cards use the existing Master Card shop and save registry; ordinary Master Pack output is governed by the separately documented source-backed typed pack path.

| Review index | Card | Current status | Provenance and operative rule |
| --- | --- | --- | --- |
| R04 | Bobby Fischer | Live owner-reviewed trial | Bishop Pair: ×1.5 once per scored check when at least two live White Bishops occupy opposite square colors. No chip bonus or sacrifice growth. |
| R08 | Fabiano Caruana | Live owner-reviewed trial | Deep Preparation: +25 chips and ×min(3, 1 + 0.25 × (selected primary check level − 1)) once per scored check. The capture bonus level is not used. |
| R11 | Emanuel Lasker | Live source-range, deterministic-seed implementation | Historical source adds a random integer 0–24 per participating checker activation (`MasterCard.cs:234–237`; `Score.cs:112,119`), including surviving Red Head retriggers. The revival derives an immutable value from run seed, encounter, committed move identity, held instance ID, checker ID, and activation index. It does not mutate RNG counters or claim to reproduce the original unseeded algorithm. Pure copied activation effects use the copier instance in the key and retain the existing copy policy. |
| R12 | Mikhail Botvinnik | Live owner-reviewed trial | +10 chips and +1 additive multiplier for each live White Pawn on the d/e files at ranks 5–7, capped at four Pawns, once per scored check. The source spells the name “Mikhail Botvinik” and has an empty effect branch (`MasterCard.cs:93,250`); the corrected name and effect are owner-reviewed trial content, not historical behavior. |
| R13 | Tigran Petrosian | Live source-backed qualification | Preserves the historical +5 additive multiplier amount per participating White Rook, Queen, or King activation. `Pieces.cs:256–310` explicitly assigns numeric type 1 to all three. Red Head retriggers and normal moved-piece participation apply; legal King-initiated discovered checks and castling participants are included. No Ding Liren expansion or Glass mitigation was added. |
| R14 | Vladimir Kramnik | Live owner-reviewed trial | ×2 once per scored check only when neither side has a live Queen. The source has an On Boss Select +4 moves branch, but it was constructed with Uncommon rarity and the owner-approved Rare roster specifies this conservative trial instead (`MasterCard.cs:92,182–183`). No move allowance or repetition behavior is added. |
| R15 | Boris Spassky | Live source-backed qualification | Preserves the historical +25 chips amount per participating White Rook, Queen, or King activation. `Pieces.cs:256–310` explicitly assigns numeric type 1 to all three. Red Head retriggers and normal moved-piece participation apply; legal King-initiated discovered checks and castling participants are included. No Ding Liren expansion or Glass mitigation was added. |
| R20 | Alireza Firouzja | Live owner-reviewed trial | Flank Attack: ×1.5 once per scored check when an actual checking piece occupies file a, b, g, or h and rank 6–8. A nonchecking moved participant does not qualify. |

The two existing Rare copy cards, Praggnanandhaa R and Judit Polgar, are unchanged. They retain source Rare price and rarity, their owner-approved copy directions, and current phase-aware copy-chain behavior. No other Rare roster effects, odds, eligibility, or balance values are inferred here.

## R19 — Ian Nepomniachtchi

The owner-approved Gemini roster correction (Dec 26, 2026, 12:55 PM CT) promotes Ian Nepomniachtchi to the reviewed Rare roster. This is distinct from the historical source classification: `MasterCard.cs:82–85` constructs “Ian Nepomniatchi” as Common. The effect is restored from `MasterCard.cs:240–246`: numeric piece type 0 increments its scaling; type 1 resets it. `Pieces.cs:261–310` maps type 0 to Pawn/Knight/Bishop and type 1 to Rook/Queen/King.

The implementation gives each owned instance independent saved additive-multiplier scaling. Each actual participating Pawn, Knight, or Bishop activation grows the instance by +1 and applies that new value; each participating Rook, Queen, or King resets its scaling to 0. A Red Head retrigger is another activation in the existing participant/card order. Progress changes only on a genuinely scored committed check; preview stays pure, repeated event IDs are ignored, and copying is disabled because progression is stateful. Ding Liren behavior is not extended.

The card uses the established Rare $10 buy/$5 sell rule and existing eligible Master Pack pool. Tests cover minor growth, major reset between activations, separate instances, Red Head, committed legal scoring, suppressed/replayed events, and save validation/reload. The historical Common classification and owner-approved Rare promotion are kept separately in registry provenance.

## Validation evidence

R04/R08/R12/R14/R20 use actual legal post-move board/category state in the existing whole-check phase. R13/R15 apply to actual scoring participants in the existing per-piece phase; tests include moved King, Rook, and Queen participants, discovered check, castling, and Red Head retrigger. Lasker tests cover stable seeded activation values across replay and Glass scoring passes, copied effects, Red Head, disabled/absent seed behavior, and unchanged RNG counters. Registry integration checks shop purchase, $10 pricing, reload, Field Guide, and dev-console IDs. Broader suite, typecheck, production build, and development-console exclusion evidence are recorded in the milestone status.

## Reviewed Rare trial follow-up

| Review index | Card | Current status | Provenance and operative rule |
| --- | --- | --- | --- |
| R05 | Anatoly Karpov | Live owner-reviewed trial | ×(1 + 0.15n), capped at ×2.5, where n is the number of earlier committed ordinary quiet White moves in this encounter. The checking move itself is excluded; captures, promotions, castling, and checks do not increment. Old active saves without the counter fail closed. |
| R06 | Alexander Alekhine | Live owner-reviewed trial | ×2.5 for an actual checking White Rook with a contiguous Rook then Queen behind it on the ray toward the Black King; ×1.5 for a checking Rook with a Queen immediately behind it. Gaps and nonchecking alignments do not qualify. |
| R07 | Hou Yifan | Live owner-reviewed trial | A scored check by a different moved-piece type adds 30 chips and applies a stacking ×0.25 factor up to ×2. The first scored check has no switch bonus; a repeated type resets the factor to ×1. History changes only on committed scored checks, once per move. |
| R09 | Mikhail Tal | Resolved in the follow-up section below | The previous checkpoint deferred the source 1-in-4 intent pending a safe committed-event roll. The follow-up below records its deterministic implementation; no Capture Bonus or copied level transaction is allowed. |
| R18 | Wesley So | Live provisional owner-reviewed trial | +100 chips, reduced by 20 for each previously captured or permanently destroyed White piece in the encounter, floor 0. Captures and Glass destruction count once through committed event identities; the current check's shatter does not retroactively reduce its score. |

All four live cards retain source Rare $10/$5 pricing and `packEligible: false`. R05/R06/R07/R18 are owner-reviewed trials, not historical effect claims. Existing Rare copy direction and phase behavior remain unchanged; R07’s score effect is pure and uses encounter history maintained by committed score transactions.

## Rare trial completion and review corrections

| Review index | Card | Current status | Provenance and operative rule |
| --- | --- | --- | --- |
| R03 | Paul Morphy | Live owner-reviewed trial | On White moves 1–8, +10 chips and +1 additive multiplier per undeveloped ordinary Black Knight, Bishop, Rook, or Queen, capped at five. A piece must still have its canonical encounter-start ID on its original square and must never have moved. Boss-added Black identities are excluded. Legacy active saves without reliable Black move history fail closed. |
| R09 | Mikhail Tal | Live deterministic implementation of source intent | The source 1-in-4 category upgrade is rolled only when a scored move is committed. The immutable roll key uses run seed, encounter, White move number, and held instance ID; transport event IDs are excluded so retry identifiers cannot change the result. A successful roll raises the actual selected category’s existing level after the triggering score, without an invented level cap; it never raises Capture Bonus. Tal is not copy eligible, so copied level transactions cannot occur. |

The Alekhine battery now traverses toward the actual Black King in either horizontal direction or vertically and checks both colors for blockers. Hou Yifan records the moved type from the legal move before Glass processing, using promotion type when applicable. The moved-type history changes only for a committed scored check; a suppressed check does not advance it.

R05/R06/R07/R09/R18 and R03’s board rule are owner-reviewed trial definitions, except Tal’s source 1-in-4 intent. All remain Rare $10/$5; no pack odds or eligibility were added.
