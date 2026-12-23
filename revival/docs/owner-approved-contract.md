# Owner approved Checkmate gameplay contract

Status: David approved this design baseline on Dec 22, 2026 at 18:37 Central, with the amendments in the delegated follow-up. This is the behavior contract for restoration work. It does not change gameplay code. Historical source facts and unresolved catalog definitions remain separate from owner-approved behavior.

## Match and score resolution

- Standard legal chess against the local engine. A run has eight antes, each with Small, Big, and Boss blinds. Bosses cannot be skipped. An ordinary blind may be skipped for a random skip reward; skip gives no normal match-completion reward.
- Each blind has four check opportunities and 50 White moves. A committed legal White move spends one move; a move that gives check also spends one check opportunity. Resolve score effects and intentional retriggers first, then checkmate/draw/quota, and only if no pass/fail result applies resolve exhausted counters. The fourth checking move and move 50 still count. Checkmate doubles the fully resolved score once, after all effects, then uses that final score for pass/fail.
- A draw advances and retains capture cash already earned. It grants no ordinary end-of-match reward. On a score quota clear, ordinary match cash-out is separate from score points.
- Historical capture income: pawn $1, knight $3, bishop $3, rook $5, queen $9. Credit each eligible capture once at the capture event; duplicate event delivery cannot credit again. King capture is not a standard legal chess event.
- Category priority is fixed and chooses the highest eligible primary category, independent of category level. Capture is an independent bonus on a checking capture, not a primary category. Capture bonus starts at +15 chips/+1 multiplier and adds +15/+1 at each bonus level. Chessvolution card Chaturanga upgrades this capture bonus. It remains distinct from Chaturanga utility cards.

| Priority | Primary category | Level 1 chips × mult | Per-level increase |
|---:|---|---:|---:|
| 1 | Direct Check | 5 × 1 | +10 chips, +1 mult |
| 2 | Discovered Check | 30 × 3 | +20 chips, +2 mult |
| 3 | Double Check | 30 × 4 | +30 chips, +3 mult |
| 4 | Promotion Check | 35 × 4 | +15 chips, +2 mult |
| 5 | Castling Check | 60 × 7 | +30 chips, +3 mult |
| 6 | Cross Check | 100 × 8 | +40 chips, +4 mult |
| 7 | En Passant Check | 120 × 12 | +35 chips, +3 mult |
| 8 | Singly Disambiguated Check | 140 × 14 | +40 chips, +4 mult |
| 9 | Doubly Disambiguated Check | 160 × 16 | +50 chips, +3 mult |
| 10 | Doubly Disambiguated Bishop Capture Mate | 200 × 20 | +100 chips, +10 mult |

Cross Check means a legal move interposes/blocks an opponent’s line check and gives check on that same move. Merely capturing the checking piece and then giving check is not Cross Check. SAN disambiguation uses standard legal-move notation: one file or rank discriminator is single; both file and rank are double. A capture may also be a promotion or disambiguated move. Check categories select one primary result by the table; supported descriptive tags and independent capture bonus remain visible in the trace.

Moved pieces remain scoring participants in discovered checks. Every actual checking piece contributes once, and each separately documented source effect/retrigger applies its intentional multiplicity once. Duplicate delivery of the same committed event is idempotent and cannot score, pay, spend, or mutate inventory twice. Red Head intentionally repeats its eligible effect. A check that gives mate receives the universal final-score ×2 after all score operations.

## Roster and setup

- No reserve or bench. Every owned non-captured, non-destroyed piece occupies a legal White setup square. Free movement and swaps are allowed anywhere on ranks 1–3 when the resulting standard chess starting position is legal. Pawns may occupy ranks 2–3, never rank 1. The board therefore has a natural maximum of 24 setup squares; do not retain a separate prototype 16-piece deploy cap.
- Ownership changes only by paid shop recruitment or an explicit one-use creation/clone/destruction consumable. No direct clone, sale, destruction, bench, or hidden reducer path. A new piece must be committed to a vacant legal square in the same atomic transaction as payment/consumption; invalid, full, cancelled, or duplicate action means no cash, inventory, RNG, ID, or roster change.
- Apocalypse creates exactly two distinct fresh IDs, copied from its eligible target according to the card’s exact effect. Both placements are atomic. A duplicate event must not create two more. Intentional clone multiplicity, multiple checking-piece contributions, and card retriggers are not duplicate events.
- Ordinary White pieces captured by the opponent return between matches with the same identity and properties. A captured Glass piece is not automatically returned. On end-of-match cash-out, before the shop, the player may explicitly pay to reconstruct it for `floor(20% × current purchase value including modifications)`. A genuine decline permanently forfeits it. An unaffordable purchase attempt must be rejected without changing cash or piece state, with an explicit decline still available; do not silently turn insufficient funds into a decline. No debt, silent waiver, free recovery, or duplicate restoration. A Glass piece destroyed by its scoring shatter is permanently destroyed and is never reconstructible.
- Glass is a ×3 multiplier edition: its source vector `[0,1,0,3]` leaves chips unchanged and multiplies the current multiplier by three. On each actual scoring activation, it has a 20% shatter chance from the source’s `rand.Next(5)==0`; deterministic tests must cover each RNG bucket. Do not run a shatter draw during a preview. The original does not establish how shatter is resolved when an effect is intentionally retriggered and an earlier activation returns a shatter result; keep that interaction separately flagged until historical semantics are established.

## Economy, continuation, and transactions

- Capture cash is credited immediately once when the qualifying capture occurs; it survives a later draw. A draw does not receive ordinary match-end money. Checkmate/clear and loss outcomes apply their separately defined cash-out policies.
- On a successful clear, show the exact itemized cash-out, then the full shop. Optional Glass reconstruction decisions are presented on cash-out before shop. All payouts and reconstruction charges are once-only and reload-safe.
- Preserve historical normal/Jumbo/Mega pack declarations unless a specific implementation conflict is proved: Normal 3 choose 1 for $4; Jumbo 5 choose 1 for $6; Mega 5 choose 2 for $8. Preserve declared 2 consumable slots, 2 ordinary shop slots, and 5 Master Card slots. Rerolls change ordinary offers only; voucher/pack identities and sold/open choices are protected.
- Future boss identity and rule are selected independently, seeded and saved, with no repeat until the documented pool refresh. Roadmap shows ante targets and honest engine configuration, never future boss identity or effect. Reveal only the currently selected boss in the current encounter preview/play UI.

Boss evidence boundary: the current revival capture/castle/quiet +$2 definitions are prototypes, not original-source facts or owner-approved boss balance. In the final Unity snapshot, `Defunct/Bosses.cs:76–77` contains a disabled `The Wise` Boss Select attempt calling `ComputerSettings.modifyELO(1.5)`; it is source-described but not a verified functioning effect. It is the clearest candidate for a source-grounded first boss contract, with its historical/disabled status disclosed. Do not pass reward-only revival prototypes off as legacy bosses; mark all other incomplete historical effects separately until a source-backed choice is selected and implemented.

## Evidence and still-open historical questions

The owner-approved numbers above are product decisions, not claimed historical final balance. Original source references remain available in the historical GDD. In particular, final `PointScore.cs:125–144` gives BMM a flat experimental 20, not the approved 200×20 chips/mult profile. `PointScore.cs:28–29` calls `UnpinRevealedCheck` “Same as Cross Check,” but its `:84–100` detection helpers return false; the approved interposition definition is controlling. The final `UserStats.cs` values for discovered and double were swapped by owner direction; historical numbers remain visible only as source history. Other genuinely unresolved content includes the commented secret Chessvolution names/mappings, incomplete Master Card and consumable branches, unfinished ticket/voucher effects, and the source’s 13 score goals / 9 engine settings with index ambiguity. Do not substitute guessed catalog behaviors or use the 24-square geometry as a hidden smaller cap.

## Test-first gate

At frozen candidate `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`, first add executable behavioral contracts and run them unchanged against the candidate. Record expected-red failures separately from passing regressions. Do not weaken existing tests or change gameplay code in this gate. The initial contract suite must include the exact score profiles, independent capture bonus, 4-check/50-move boundary including final checkmate, draw carryover, intentional retrigger versus event-redelivery idempotency, all-owned rank-1–3 setup and no free reserve actions, Glass ×3/20% deterministic shatter, and Glass reconstruction quote/commit/decline/reload conditions. Explicitly distinguish any missing API contract from an assertion that already works. Implement only after independent review of the test-only checkpoint.

The first later implementation gate must complete a real interactive cycle before broader content or polish: arrange an owned army; make a legal scored check with a named Chessvolution upgrade, modified checking piece, owned Master Card and an intentional retrigger; finish a clear; show cash-out; purchase a piece; use a creation consumable and a destruction consumable; handle ordinary capture recovery and Glass capture/reconstruct or decline; face a real current Boss rule; and continue to the next blind with reload. Also show a draw path retaining capture cash without end reward, an ordinary skip and rejected boss skip, duplicate event rejection, and invalid/cancelled transaction no-ops. Controlled fixtures may supplement, not replace, actual interaction. Dot independently verifies exact SHA/diff, behavior, and actual visual evidence before each gate is accepted.

## Glass activation/reconstruction acceptance clarifications

- The historic Glass shatter test is a per-scoring-activation 1-in-5 roll. The original trace shows EditionEffects can be called again by an intentional Red Head retrigger. Do not collapse those activations into one roll or confuse their intended repeats with duplicate event delivery. How to handle a shatter result returned on an earlier activation before a later intentional retrigger is not established by the source; keep that narrowly scoped case open rather than inventing whether scoring continues.
- The reconstruction quote is based on the current full purchase value after piece base value and all edition, head, and aura purchase-cost deltas. Fixture: $5 Rook + $4 Glass + $5 Red Head + $4 Laminated Aura = $18; `floor(20% × $18) = $3`, leaving $2 from a $5 cash-out balance. An insufficient-funds accept attempt is a no-op and preserves the captured piece; only an explicit decline forfeits it. Resolve any pending Glass decision before Continue can advance to the shop. Reload/retry must not charge or restore twice.
- Reproduction must start from a legal opponent capture that removes the Glass identity from the active board. A scoring-shattered Glass identity is permanently destroyed and is not offered for reconstruction. Ordinary captured pieces continue the approved automatic next-encounter recovery policy.
