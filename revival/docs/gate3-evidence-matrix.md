# Gate 3 evidence matrix

This matrix separates unseeded interactive evidence from controlled fixture evidence and automated reducer/test evidence. Gate 3 requires one full unseeded cycle; no combination of fixture-only rows closes that requirement. Evidence traces are in [stage4-live-cycle-evidence.md](stage4-live-cycle-evidence.md). The correction plan is [Gate 3](reconstruction/Checkmate_Correction_Plan.md#gate-3--required-representative-gameplay-cycle-before-broader-content-or-polish).

## Positive scenario

| Required behavior | Evidence and provenance | Assessment |
|---|---|---|
| Start normal unseeded run; rearrange persistent army | Natural browser run at `7854313` (trace: “Bounded natural UI follow-up”); f1 bishop moved to b3. | Observed unseeded UI. |
| Legal scoring checks including category overlap and checking capture | Natural trace has Bxf7+ checking capture, Nf3-e5+, Qh5+; capture and direct tags are exercised. No visible move with a distinct overlapping primary category was recorded. | Partial; category-overlap interaction missing. |
| Use named Chessvolution upgrade | Purchased/used Chessvolution · Chaturanji in unseeded trace `7854313`; visible level became Direct Check 2. | Observed unseeded UI. |
| Show modified piece, Master Card effect, and intentional retrigger in visible score trace | Natural trace `7854313` shows The True Knight active and its checking effect; controlled Inquisition fixture at `7f5a05d` shows Glass + Red Head on `white:b:f1`. Follow-up browser replay in current work recorded score 504 and SAN `Bxf7+ Kxf7`; independent reducer calculation is 28 chips × 18 = 504 with two non-shattering Glass activations. | Separate observations; no single unseeded visible trace combines all effects. |
| Buy a piece | Fresh isolated browser origin `127.0.0.1:8781`, one page, development-only shop fixture. Bought Tempered Rook for $8 from $20: visible diagnostic showed `phase shop`, encounter 0, cash $12, `piece:17 deployed` at a3, original encounter FEN. Reloading that same tab retained all fields and showed the offer as bought. Leave Shop advanced to `phase prep`, encounter 1; the diagnostic and roster showed cash $12 and `piece:17` deployed at a3 (17/24). A second reload retained that state and same FEN. The older missing-piece/$20 observation was not reproduced on the isolated origin; no production persistence defect was confirmed. Automated `tests/save.test.ts` also passes (27/27 at this check). | Paid purchase and shop/prep reload passed in a labeled dev fixture. This does not establish the full unseeded cycle. |
| Buy/use creation or clone with explicit targets; use destruction consumable | Apocalypse on two confirmed squares is visible in the earlier fixture trace at `24a1fb5`; Greed destroys three named pieces for $25 in unseeded trace `83d1e82`. | Both observed interactively, but creation is fixture-only; not in one unseeded run. |
| Capture ordinary piece and verify same-ID return | Unseeded trace `7854313`: `white:b:f1` captured then returned for Big Blind. | Observed unseeded UI. |
| Capture Glass piece and verify same-ID/modifier return without fee | Unseeded trace `7854313` applies Glass to the captured bishop; subsequent controlled response replay at current checkpoint scores `Bxf7+ Kxf7`, captures Glass `white:b:f1`, then continues to Ante 2 with that ID and Glass modifier at b3 after reload. Shop cash was $14 (the $13 payout plus $1 capture cash); no reconstruction fee. | Both captured-return paths observed; the no-fee next-ante return is fixture-backed. |
| Score shatter safety cancellation and permanent safe destruction | Deterministic owner-contract tests cover both safe destruction and safety cancellation with consumed RNG. A fresh-origin Glass safety fixture loaded a legal Cross setup, but the local app-scoped engine did not become ready and disabled board controls before a move could be made. | Automated coverage only; interactive demonstration remains unverified. |
| Clear and cash out once | Unseeded Small and Big cash-outs at `83d1e82` and `7854313`. Controlled replay: 504, then actual SAN `Bxf7+ Kxf7`, cash-out $9 + $4 = $13, credited once. | Observed in both scopes. |
| Buy/open/resolve pack | Cards of Chess pack purchase and The Princess selection in unseeded trace `7854313`; Apocalypse pack in fixture trace `24a1fb5`. | Observed interactively; source-backed consumable choice in unseeded run. |
| Preserve voucher through paid reroll/reload | Unseeded trace `83d1e82`: paid $5 reroll, reload while shop was open, Savings Mark remained and was later redeemed. | Observed unseeded UI. |
| Play next blind | Unseeded Big Blind trace `83d1e82` and natural trace `7854313`; current controlled replay reached Ante 2 Small prep and survived browser reload with Glass ID/modifier at b3. | Observed. |
| Encounter and demonstrate distinct source-grounded boss effect | Unseeded Inquisition trace `7854313` shows added h6 bishop playing Bxc1; saved Boss round-trip regression `eebe912` checks its exact SAN/FEN/IDs. | Inquisition effect demonstrated in actual play, but no completed natural Boss outcome. |
| Continue/finish | Controlled replay at current work reached cash-out and next ante after Black's actual `Kxf7`; this is a dev fixture. The unseeded Boss attempt at `eebe912` stopped at 144/150 after legal engine reply and reload. | Fixture continuation observed; unseeded full cycle not met. |

## Required negative and edge scenarios

| Required behavior | Evidence and provenance | Assessment |
|---|---|---|
| Loss, draw, ordinary skip, Boss no-skip | Reducer/owner contract tests cover terminal branches. Browser skip control and Boss no-skip were observed in unseeded traces `83d1e82` / `7854313`. | Terminal results automated; skip behavior also observed in UI. |
| Invalid/duplicate actions preserve board/score/cash/moves; invalid or cancelled targets consume nothing; unsafe phase use rejects | Contract and transaction suites at `7f5a05d` (targeted 58 pass; previous full suite 163 pass at `eebe912`) exercise these reducer boundaries. | Automated only. |
| Unsafe Glass removal cancels shatter and consumes RNG exactly once | Owner-contract tests cover the cancellation rule and RNG count. | Automated only; interactive check missing. |
| Reload | Natural active Boss reload at `eebe912` retained exact 144/150 PGN/FEN/IDs; latest controlled replay reloaded at cash-out/next ante and retained `white:b:f1` Glass at b3. | Observed in unseeded and fixture scopes, at different boundaries. |

## Latest controlled replay correction

The earlier `7f5a05d` note said the UI showed cash-out before Black had to reply. That wording was wrong. The reducer keeps the turn pending for Black after White reaches quota; cash-out follows Black's engine outcome. Replayed on a fresh isolated development origin using only the legal UI move. The development-only diagnostic after reload showed score **504**, state `cashout/done`, exact SAN **`Bxf7+ Kxf7`**, payout $13, and the shop displayed **$14**. Leaving the shop advanced to Ante 2 Small prep; an explicit reload restored that prep with `white:b:f1` and Glass at b3. Independent reducer/WASM verification at the same code stage returned legal UCI `g6f7` (SAN Bxf7) from the actual 36-piece Black-to-move Inquisition FEN, confirming the checked engine boundary; the browser line's observed SAN was Kxf7.

The Inquisition fixture's `bossOrdinal` is now 1, matching the first natural Boss encounter after the encounter transition increments the ordinal. The recruitment smoke fixture uses a synthetic cash-out only to create a valid market snapshot; it makes no claim of gameplay. Both routes and their diagnostic records are development-gated.

## Gate status and least-cost next action

Gate 3 remains **open**. The prior paid-recruit persistence anomaly did not reproduce in the clean, single-tab origin: shop reload and next-prep reload both retained the purchase, cash, ID, square, phase and encounter FEN. The small development-only QA diagnostic now exposes those fields for repeatable observation; it is absent from production output. No production behavior changed. An interactive Glass safety fixture could not proceed because the local engine was not ready and disabled input; contract tests remain its only evidence. Do not broaden content or publish.

## Current build attempt at `e2a7399`

A fresh normal unseeded run at `127.0.0.1:4390/Checkmate-The-Final-Game/` reached Small Blind after legal setup repositioning `white:b:f1` from f1 to b3. The scoped page consistently displayed “Preparing the isolated local Fairy-Stockfish engine…” and disabled all board inputs; score remained 0/70 and White moves 50/50. No chess moves or outcome occurred. The first attempt at the origin root was refused for an origin-wide service-worker scope; the correct app path was then used and the built app/engine files were served beneath that path. Gate 3 remains open because no actual reply or gameplay cycle could be produced in this browser.

Previous 504-point Glass/Red Head fixture evidence is at older code and is not a current score oracle after owner-selected historical base values at `52857b67`. Do not carry that total forward without recomputing from its exact checker inputs and sequence.
