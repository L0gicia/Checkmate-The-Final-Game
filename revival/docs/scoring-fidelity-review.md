# Gate 3 scoring-fidelity review

David explicitly selected **Restore historical scoring** after the prior delta review. This records the approved current behavior; it does not claim the malformed May source was executable. Implementation and acceptance tests are in `src/roguelike/army.ts`, `src/roguelike/scoreEngine.ts`, `tests/scoreEngine.test.ts`, and `tests/ownerContract.test.ts`.

## Approved deltas and evidence

| Mechanic | Previous revival | May source and owner decision | Implemented contract and tests |
|---|---|---|---|
| Starter piece chips | P/N/B/R/Q/K 2/4/4/6/8/4 | `Pieces.cs:261–312` constructors: 1/3/3/5/9/4. Owner selected Restore historical scoring. | `PIECE_BASE_CHIPS` is now 1/3/3/5/9/4 and is used by initial army and score fallback. Tests: `scoreEngine.test.ts` “restores May starter piece chips…” and `army.test.ts` “scores using the checking instance ID and its historical base value”. |
| Natural aura | +5 chips | `Modifiers.cs:85–96` vector `[25,1,0,1]`; owner approved +25 chips. | Registry and live score operation add 25. `scoreEngine.test.ts` asserts effect order/value; field guide reports +25. |
| Laminated aura | ×2 multiplier | `Modifiers.cs:89–101` vector `[0,1,10,1]`; owner approved +10 additive multiplier. | Registry uses `multiplierBonus: 10`; operation is `add-multiplier`. `scoreEngine.test.ts` composes it after Glass ×3 and expects mult 13 from base 1; consumable description, application result and piece inspection now say +10. |
| Checker/Card/Head sequencing | All checker base/edition/aura effects, then all Master Cards, then Red Head repeats | `Score.cs:100–121` attempts per-checker: piece vector, Edition, Aura, held-order Master Cards, then the same sequence on Red Head retrigger. Owner explicitly adopts per-checker order and immediate retrigger. | Category/capture bonus first; then eligible pieces sorted by board square, each gets base/vector bonuses → Edition → Aura → held-order eligible Master Cards; Red Head repeats that checker sequence immediately once. `scoreEngine.test.ts` uses two checking rooks, reversed input, one Red Head, Natural, and The True Rook to assert interleaving and total 134. `ownerContract.test.ts` keeps duplicate event ID idempotency separate from intentional activation. |
| Glass, legal safety, mate | Existing ×3/20% scoring-only shatter behavior | Glass source `Modifiers.cs:35–41`; owner’s earlier Glass rule remains controlling. Owner’s scoring restoration confirms each eligible activation rolls in deterministic order. | ×3 and per-activation rolls retained; safe removal destroys exact ID; removing a blocker that exposes White king cancels destruction and preserves the consumed draw/piece. Red Head test finds survival then shatter across two draws; existing safety test confirms cancellation. Existing mate test confirms resolved score doubles last. |

## Deliberately excluded

The malformed `Score.cs:123–127` “in hand” branch indexes `involvedPieces` while iterating `YourPieces`. Owner did not approve a replacement off-board/in-hand activation model. No non-checking piece, reserve, or other passive piece is given a score effect by this change. No unimplemented Master Card or Edition effect was added. Owner-approved category profiles, independent capture bonus, shatter policy, roster, migration and protected refs remain unchanged.

## Authoritative references

- Owner contract: [owner-approved-contract.md](owner-approved-contract.md), “Superseding owner decision: restore historical piece scoring”.
- Historical GDD: [Checkmate_Historical_GDD.md](reconstruction/Checkmate_Historical_GDD.md), §4 and its superseding scoring subsection.
- Requirements: [Checkmate_Requirement_Traceability.md](reconstruction/Checkmate_Requirement_Traceability.md), SCORE-19 and approved contract corrections.
- Gate plan: [Checkmate_Correction_Plan.md](reconstruction/Checkmate_Correction_Plan.md), principles and implementation stage 3.
- Exact May source: `Checkmate The Final Game/Chess Mechanics/Pieces.cs:127–128,261–312`; `Modifiers.cs:85–103`; `Score.cs:100–141`.

Gate 3 remains open. The scoring tests and code change do not substitute for its required representative interactive cycle.
