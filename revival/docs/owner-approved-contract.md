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
- Ordinary White pieces captured by the opponent return between matches with the same identity and properties. A captured Glass piece returns between matches with its same ID and properties, like other ordinary captures. Capture never rolls or creates a cash-out choice or fee. On each actual scoring check activation by a Glass participant, use the source 20% shatter roll; preview, quiet moves, captures, and non-participating Glass pieces do not roll. If shatter rolls, first hypothetically remove that exact piece from the resulting legal board. If removal would leave White's king attacked, cancel the shatter: keep the piece and its modifier fully intact, record the consumed roll and king-safety cancellation in the trace, and create no pending removal. Otherwise immediately remove that ID from the live board, permanently destroy it, and update engine position, board identity, saved state, and move history consistently. In multi-piece/retrigger cases, resolve in deterministic activation order against the board after prior removals; do not roll again after a piece is destroyed. A legal delivered mate is resolved on that move; do not create further turns. A Glass piece destroyed by its scoring shatter is permanently destroyed and is never reconstructible.
- Glass is a ×3 multiplier edition: its source vector `[0,1,0,3]` leaves chips unchanged and multiplies the current multiplier by three. On each actual scoring activation, it has a 20% shatter chance from the source’s `rand.Next(5)==0`; deterministic tests must cover each RNG bucket. Do not run a shatter draw during a preview. The original does not establish how shatter is resolved when an effect is intentionally retriggered and an earlier activation returns a shatter result; keep that interaction separately flagged until historical semantics are established.

## Economy, continuation, and transactions

- Capture cash is credited immediately once when the qualifying capture occurs; it survives a later draw. A draw does not receive ordinary match-end money. Checkmate/clear and loss outcomes apply their separately defined cash-out policies.
- On a successful clear, show the exact itemized cash-out, then the full shop. Captured Glass returns normally and creates no reconstruction choice or charge. Payouts are once-only and reload-safe.
- Preserve historical normal/Jumbo/Mega pack declarations as independent seeded size choices: Normal 3 choose 1 for $4; Jumbo 5 choose 1 for $6; Mega 5 choose 2 for $8. Offers are real eligible family items, drawn with replacement as in the legacy source; reserve-only items are excluded by owner roster policy. Preserve declared 2 consumable slots, 2 ordinary shop slots, and 5 Master Card slots. Rerolls change ordinary offers only; voucher/pack identities and sold/open choices are protected.
- Future boss identity and rule are selected independently, seeded and saved, with no repeat until the documented pool refresh. Roadmap shows ante targets and honest engine configuration, never future boss identity or effect. Reveal only the currently selected boss in the current encounter preview/play UI.

Boss evidence boundary: the revival capture/castle/quiet cash challenges remain reward-only prototypes and are excluded from gameplay boss selection. The terminal `Tournament.cs:276–286` has explicit `The Crusader` and `The Inquisition` Boss Select attempts that add four Black knights or bishops at row 2, files 0, 1, 6, and 7. `Game.cs:306–317` maps array row 2 to chess rank 6 and file indices 0,1,6,7 to a,b,g,h. The restoration implements both as current-only source-grounded board setups, verifies legal FEN and stable opponent IDs, and does not show future boss identity/rule on the roadmap.

## Evidence and still-open historical questions

The owner-approved numbers above are product decisions, not claimed historical final balance. Original source references remain available in the historical GDD. In particular, final `PointScore.cs:125–144` gives BMM a flat experimental 20, not the approved 200×20 chips/mult profile. `PointScore.cs:28–29` calls `UnpinRevealedCheck` “Same as Cross Check,” but its `:84–100` detection helpers return false; the approved interposition definition is controlling. The final `UserStats.cs` values for discovered and double were swapped by owner direction; historical numbers remain visible only as source history. Other genuinely unresolved content includes the commented secret Chessvolution names/mappings, incomplete Master Card and consumable branches, unfinished voucher effects (the existing revival voucher effects remain explicitly labeled prototypes), and the source’s 13 score goals / 9 engine settings with index ambiguity. Do not substitute guessed catalog behaviors or use the 24-square geometry as a hidden smaller cap.

## Test-first gate

At frozen candidate `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`, first add executable behavioral contracts and run them unchanged against the candidate. Record expected-red failures separately from passing regressions. Do not weaken existing tests or change gameplay code in this gate. The initial contract suite must include the exact score profiles, independent capture bonus, 4-check/50-move boundary including final checkmate, draw carryover, intentional retrigger versus event-redelivery idempotency, all-owned rank-1–3 setup and no free reserve actions, Glass ×3 and 20% deterministic scoring-check shatter, including king-safety cancellation and durable board-mutation replay. Explicitly distinguish any missing API contract from an assertion that already works. Implement only after independent review of the test-only checkpoint.

The first later implementation gate must complete a real interactive cycle before broader content or polish: arrange an owned army; make a legal scored check with a named Chessvolution upgrade, modified checking piece, owned Master Card and an intentional retrigger; finish a clear; show cash-out; purchase a piece; use a creation consumable and a destruction consumable; handle ordinary capture recovery including Glass returning with exact identity; face a real current Boss rule; and continue to the next blind with reload. Also show a draw path retaining capture cash without end reward, an ordinary skip and rejected boss skip, duplicate event rejection, and invalid/cancelled transaction no-ops. Controlled fixtures may supplement, not replace, actual interaction. Dot independently verifies exact SHA/diff, behavior, and actual visual evidence before each gate is accepted.

## Glass scoring activation and mutation replay acceptance

- Glass applies the ×3 multiplier and rolls once for each actual scoring activation, including intentional eligible retriggers. It never rolls on capture, quiet move, preview, or when it does not participate in the scored check.
- A successful roll is checked against the actual resulting board. Cancel destruction and keep the exact piece/modifiers intact if removal exposes White’s king. Otherwise permanently destroy that ID immediately. The consumed RNG draw and outcome are recorded.
- Persist the mutation with enough identity and move-boundary data to reconstruct FEN, board IDs, army, engine position, move history, and outcome after reload. Test a Cross interposition such as `Be2+` where removing the blocking Glass piece exposes the king.
- Captured Glass follows normal captured-piece recovery with its exact ID and modifiers. There is no reconstruction fee, choice, pending state, or cash-out interaction.
- If one Glass piece is activated more than once through an intentional retrigger, resolve activations in deterministic order against the board after prior mutations and never draw again once that ID is destroyed. The score effects already delivered on that move retain their intentional multiplicity.


## Superseding Glass decision — Dec 22, 2026, 21:00 Central

David superseded the earlier optional cash-out reconstruction rule. Captured Glass is ordinary capture recovery: same identity and modifiers return next encounter without payment or a cash-out choice. On a scoring activation, the roll is consumed once even if king safety cancels destruction. After a successful roll, remove the exact piece hypothetically from the actual post-move board; cancel and preserve it intact if White's king would be attacked, as in the Cross `Be2+` interposition. If safe, destroy it immediately and persist the mutation so the engine, live board, IDs, save/reload, replay and outcome agree. This decision overrides earlier paid-reconstruction bullets and test cases; retain those only in historical evidence as superseded.
