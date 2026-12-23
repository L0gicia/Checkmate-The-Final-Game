# Owner contract test baseline results

Frozen gameplay baseline: `228a449e7bde7f8392d4ee9dd9819e4fdff16d65` on `restoration/original-vision`. Commands: `npm run typecheck`; `npm test -- --reporter=dot` in `revival/`. No production source, package manifest, lockfile, or gameplay behavior changed in this checkpoint.

## Exact verification

- `npm run typecheck`: passed.
- Full suite: **116 passed, 22 expected-red, 138 total across 18 files**. All 17 pre-existing test files pass. Five contract tests pass: legal move fixtures, duplicate event rejection, intentional Red Head/multiple-checker trace, two distinct Master Card instances, and ordinary capture identity recovery.
- The 21 expected-red test cases are executable acceptance failures against the frozen candidate; individual assertions within tests are soft where necessary so all fixture cases run and report.

## Expected-red contract coverage

1. Ten exact category names, all level-one profiles and increments; legal classification/scoring fixtures for Direct, Discovered, Double, Promotion, Castling, Cross, En Passant, single SAN disambiguation (`8/8/8/8/4k3/8/8/KN1N4 w - - 0 1`, `b1c3`, `Nbc3+`), double SAN disambiguation (`Ba1xd4+`), and a distinct doubly-disambiguated bishop-capture mate. Owner priority governs the primary category. Current discovered/double products reflect the pre-owner swap.
2. Separate capture bonus at level 1 and level 3; legal capture-check totals for pawn $1, knight $3, bishop $3, rook $5, queen $9 through the actual solo-move commit path, with repeat event delivery unable to pay twice.
3. Moved-piece participation in discovered-check score trace, four-check and 50-White-move counters, all-fourth-check/last-move boundary, mate ×2 after effects, a mate that misses quota, nonterminal move exhaustion, and quota clear on the final checking move before exhaustion.
4. Draw continuation preserving earlier capture cash and paying no ordinary completion reward; seeded ordinary skip reward and rejected Boss skip remain separate.
5. Named Chessvolution card `Chaturanga` raises the Capture Check bonus level and consumes only once. Master Card intentional copies and Red Head retriggers remain distinct from event redelivery (the former trace/idempotency tests pass).
6. No-reserve setup across ranks 1–3, pawn rank restrictions, full natural 24-square lineup, paid square-targeted recruitment, Apocalypse creation of exactly two distinct placed IDs with copied properties and atomic no-op on cancel/invalid/full/replay, and rejection of free piece mutations at both army and run reducer boundaries.
7. Glass ×3 is a multiplier effect, not a chip multiplier: the actual score trace applies `multiply-multiplier` to the current multiplier (`5` category chips + `6` Rook chips = `11`; multiplier `1×3`; `33` points before mate doubling). Then actual atomic scoring activation/shatter is checked separately, rather than a probability-only helper. Reconstruction quote uses full current purchase value and a real legal opponent capture removed from the active board. Exact example: $5 Rook + $4 Glass + $5 Red Head + $4 Laminated Aura = $18; floor(20%) is $3, leaving $2 from $5. Insufficient-funds acceptance must preserve the captured identity and cash; only explicit decline forfeits it, and Continue cannot bypass the unresolved choice. Exact ID, edition, head, aura and modifier properties survive a paid reconstruction/reload. Multi-retrigger behavior after an earlier shatter return is intentionally not fixed by tests.
8. Normal/Jumbo/Mega pack data remains separate from pack families and protected shop slots: 3 choose 1 for $4; 5 choose 1 for $6; 5 choose 2 for $8. Voucher selection is at most one stable seeded instance per ante, unchanged through all three blind shops, reload and regular reroll; new ante identity is distinct. Existing pack lifecycle tests still verify protected IDs/sold state.

## Evidence limits and unresolved Boss input

The current run Bosses in `bosses.ts` are revival reward-only prototypes and are not represented as historical effects. The original `Defunct/Bosses.cs` is commented/disabled and its effects are incomplete; e.g. `The Wise` has a Boss Select attempt at `ComputerSettings.modifyELO(1.5)` (lines 76–77), but no verified final working Boss behavior. Treat this as a source-described candidate only; other original names/effects have separate attempted/comment-only status in the historical GDD. No boss-effect test freezes an unapproved prototype as source fact. The owner-approved first-cycle gate must use one clearly identified source-grounded effect or record the precise owner decision needed if no source effect can be implemented faithfully.

Historical Glass source references: `Modifiers.cs:17–24` assigns Glass $4 purchase add-on, `:35–41` gives ×3 and `rand.Next(5)==0`; `Pieces.cs:288–293` gives a Rook $5 base, `Modifiers.cs:118–121` gives Red Head $5, and `:87–89` gives Laminated Aura $4. `Score.cs:107–120` intentionally invokes edition effects again for the Red Head retrigger. The resulting per-activation shatter sequence is tested; how later activations behave after an earlier shatter return remains unestablished.
