# Revival backlog and stage gates

## Restoration gate (current; supersedes the older queued-work order below)

- Use only `restoration/original-vision` from frozen `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`; preserve the dirty revival checkout and public artifact. Current gate is owner-contract docs/tests only.
- Normative behavior is in `owner-approved-contract.md`; do not follow later sections below where they conflict. Add expected-red executable contracts before gameplay changes. Record a clean baseline and distinguish intentional missing behavior from broken regressions.
- After a docs/tests-only review gate, implement the approved core rules. Then independently verify the specified actual full cycle before broad catalog or polish. No deployment in this checkpoint.

## Current checkpoint 29 — historical point quota restoration

- David directed restoration from `Tournament.cs:140–149`: Round0 index 0, Tournament number begins at 1, so the active eight ante base point targets are 100 / 250 / 750 / 3000 / 7500 / 15000 / 40000 / 125000.
- Use the approved interpretation of `Game.cs:28–34`: Your Friend 1×, Your Enemy 1.5×, Boss 2×. This is an interpretation of intended scaling; the source's apparent game-number fallback is an indexing mismatch.
- Keep `encounterAt(index).goal` as the single runtime target source; keep existing in-progress save goals; the next encounter uses the restored table. Preserve four checks, 50 White moves, eight antes, engine policy, legal scoring, and terminal order.
- Targeted tests assert all 24 goals, both prior save curves, threshold/fourth-check/mate behavior, guide/preview projection, and existing legal scoring. Final suite **223/223 across 28 files**, typecheck, production build, and diff check pass. No rating calibration is implied by restoring historical point values.

## Prior checkpoint 28 — superseded rare-jackpot quota balance

- Accepted policy: ordinary baseline checks should generally take multiple scoring moves; a rare tactical combination or powered-up build may clear a blind in one. Do not add a hard minimum or cap strong synergy.
- First-ante quotas are provisionally 70/105/150 (from 60/90/125); the existing 1.45 growth remains. Exact fixtures are 9 direct, 48 capture, 160 double/discovered, 848 Cross, 1,512 En Passant Cross. The 848 fixture now reaches 18/24 goals; 1,512 reaches 23/24. These are fixture comparisons, not measured tactic frequency or clear rates.
- Active and migrated saves keep their saved goal; newly started encounters use the revised target. Category values, increments, overlap selection, 50-move allowance, score transaction and terminal ordering are unchanged.
- Deterministic test/build and cloud fixture evidence are recorded in `../STATUS.md` Checkpoint 28. At that superseded checkpoint, later quotas were still provisional; Checkpoint 29 restored the approved eight-ante historical quota curve. Do not claim balance calibration from these fixtures.

## Next queued checkpoint — ownership and lineup semantics (after Checkpoint 28)

- No reserve or bench mechanic. Every owned, non-captured piece belongs to the encounter-start lineup; normal free removal is not allowed. Allow every existing piece to rearrange freely on legal White setup squares across ranks 1–3, including the king where the resulting position is legal; pawns remain on ranks 2–3; cap 24 and validate with chess.js.
- Change roster only through paid shop recruitment or genuine one-use creation/clone/destruction consumables; target a legal vacant starting square. Invalid/cancel/full-capacity actions have no mutation, RNG advancement, or charge. Captures preserve identity until configured next-setup recovery. Remove direct normal clone/sell/destroy and bench/deploy controls at reducer and UI level; Master Card resale is separate.
- Preserve old saves and board history. If reserve/bench state can't be migrated safely, keep the old save recoverable/exportable and report the blocker; never silently discard pieces or assign IDs. Validate starter, rank-3 purchase/create, king/pawn placement, capture/recovery, cancel, capacity, save migration, and stable IDs before release.

## Prior checkpoint 26 — provisional engine and economy review

- Later opponent settings now use a monotone provisional native UCI_Elo curve through Ante 8; the first ante and Skill 0 opener are unchanged. Native targets remain distinct from measured ratings; see `stage6-progression-balance.md`.
- Match Purse is $1 for a one-use $3 next-successful-cash-out bonus. Deterministic cashout tests establish a positive net only when the next match succeeds; failure loses the $1.
- Historical note: Cross Check 848 met 21/24 goals and En Passant Cross Check 1,512 met 23/24 before David selected rare jackpot clears. Checkpoint 28's provisional adjustment was superseded by Checkpoint 29's approved historical quota curve. Clear rates remain uncalibrated; later engine settings remain provisional.
- Exact tests, build and limitations are in `../STATUS.md` Checkpoint 26. An isolated cloud UI check verified Roadmap and Field Guide labels, but no complete-match run or human Elo calibration was performed. Boss behavior is deferred.

- Implemented the queued encounter-prep board, phase-aware shared consumable hand and registry-backed Ante Roadmap. Evidence and precise verification limits are in `../STATUS.md` Checkpoint 23.
- Before public artifact refresh, complete a genuinely narrow viewport check and smoke the production package. The cloud tab exposed no viewport setter; do not claim mobile/narrow verification based on the 1180×757 measurement.
- Stage 6 remains gated. Begin with reproducible no-cost strength calibration against credible anchors using the exact bundled Stockfish/controller, paired and color-balanced positions, sample size and uncertainty. Keep configured UCI Skill separate from calibrated strength; conventional chess playing strength and roguelike clear difficulty require separate reports. No direct Skill→Elo formula. If human anchors are unavailable, use a clearly named internal/reference pool and state what human evidence is missing.

## Release gate — board geometry and prep identity

- A legal sparse board must still render 64 equal grid cells (8×8), with square cell boxes and no board overflow. Sparse left/right mirrored cases and available wide viewport measurements are recorded in `../STATUS.md` Checkpoint 19; narrow viewport remains unverified because the browser surface did not expose viewport resizing.
- Clicking a piece row is inspection only. Moving a deployed piece to Reserve requires an explicit confirmation, retains its stable ID in the roster, and offers an accessible same-ID deploy action. The h1 Rook flow was exercised through reload and match start in a controlled browser fixture; David's local save was not touched.

# Stage 6A calibration follow-up

- The first paired internal Stockfish pilot is recorded in `stage6a-calibration.md` and `opponent-calibration-stage-6a.json`. It does not establish human-equivalent Elo or a precise reference-pool rating. Keep all current configs as named settings and leave later opponent/quota entries provisional.
- Before introducing rating bands, collect a larger paired/color-balanced dataset against a credible human-rating anchor pool under comparable time controls, include uncertainty and out-of-sample validation, and separately simulate/test score-quota clear difficulty. Preserve exact UCI command settings and engine provenance in every result.
- No 3-check or check-averse opponent policy was added; any variant policy needs separate rules, terminal and strength evidence.

## Stage 5A reviewed; Stage 5B partial checkpoint

### Stage 5B continuation — checkpoint 21

- Two independent protected pack identities persist across regular rerolls. The first remains Chaturanga; the second is seeded among Recruitment, Strategy, Chessvolution and Cards of Chess. All five families reveal family-specific eligible items, with choose/skip and no refund after purchase. Voucher bay now has Savings Mark and the one-use Match Purse payout bonus.
- Schema 4 migrates schema-3 sealed/open/sold first-slot state, preserving ID, offers, cash and sold status, and adds a deterministic second sealed slot. Field Guide is projected from current registries and displays family contents, prices and both voucher effects. Regular market odds remain hierarchical and provisional.
- Evidence and limits: `../STATUS.md` Checkpoint 21. CLI typecheck, tests and build pass; no browser interaction was performed in this checkpoint. Release branch `public-playtest` remains frozen at `819b0e261f9da2b008bc98499c02b8a6fdd64113`, whose receipt maps to source `3f15fc986bd10e0362ada1b7bdba806127c45b6d`.
- Stage 5B still needs review. Do not advance to Stage 6 before review. Keep the earlier open balance/effect questions and mobile-layout limitation visible.

### Stage 5B review — checkpoint 22

- Cloud-browser development-fixture gate passed for second pack purchase, open-pack reload, choice, ordinary reroll and persistence of sold protected slots; first-pack skip and post-skip reroll also passed. The 750×309 cloud viewport had no horizontal page overflow. No Mac interaction or unseeded match was performed. Exact evidence is in `../STATUS.md` Checkpoint 22.
- The artifact-only public release is now `09185c71318d4c82ad77dfc57ccf457fceda97f9`, mapped to validated source `c3bf4dd766ba39b017872fe485bb54f3c4a60b88`. Nested project page, Stockfish reply, HTTPS JS/WASM response and WASM MIME/checksum were verified; full details are in `../STATUS.md` Checkpoint 22. Match Purse's $7 price for a one-time $3 payout is a flagged dominated-value question.
- Before Stage 6, implement the requested interactive prep board, delayed modifier inspection and shared phase-aware consumable hand with safe play-turn use and atomic cancellation. Also add the read-only Ante Roadmap sourced from encounter/opponent registries, with every configured target/tier, current/next position and future boss-rule preview. Label placeholder tiers and uncalibrated difficulty plainly; don't invent human-equivalent Elo. Stage 6 must independently plan bounded, reproducible engine calibration against credible anchors, fixed paired/color-balanced tests, uncertainty/sample sizes, and clearly separated conventional-chess and roguelike clear difficulty; do not convert UCI skill to Elo. Use human ratings only with defensible human anchors, otherwise label the reference-pool scale. Full criteria are recorded in `../STATUS.md` Checkpoint 22; none of these UI or calibration features are implemented yet.

- The Field Guide is available from every mode and transition screen, generated from the authoritative game registries, section-filtered, read-only, and labels live/prototype/wired-not-offered/planned/legacy-only entries. Alias coverage and registry parity tests are in place. Exact evidence is recorded in `../STATUS.md` Checkpoint 17.
- Master Cards remain visible and display-sortable during play, with trigger order separate. Shop inventory now exposes exact card instance, live effect, purchase/refund prices and exact-instance resale. Duplicate sale/refund is guarded.
- The first Stage 5B slice adds held one-use Chessvolution studies for all eight categories and a targeted Chaturanga Tempered Training item that modifies one persistent non-king piece ID. Save validation accepts these items without resetting existing level/cash/offer/pack state. Browser and test evidence is in `../STATUS.md` Checkpoint 18.
- Checkpoint 20 adds Laminated Polish and an explicitly confirmed reserve-only Cards of Chess Sacrifice Pair. Regular shop offers now use provisional hierarchical type → conditional rarity → uniform eligible item weights, with protected packs/vouchers excluded and the odds disclosed in the game and Field Guide.
- Stage 5B is not complete. Still implement two independently protected pack slots and five viable pack families, another voucher, broader Master Card/offer variety, actual browser reload/resume of a purchased/open pack, and more transaction/migration coverage. Narrow viewport layout remains unverified. Do not advance to Stage 6 before the remaining Stage 5 gate.

## Stage 1 complete

- Correctness fixes: atomic legal solo move/event handling including promotion; protected, stable pack sale state; distinct Master Card inventory and consumable/stat state; authoritative phase/turn and duplicate-event rejection; bounded UCI failure/recovery behavior.
- Review evidence and limitations are recorded in `../STATUS.md` Checkpoint 13.

## Stage 2 complete; awaiting review

- Dynamic eight-ante / 24-encounter structure, independent ante and encounter indices, encounter preview, final-encounter win gate, purpose-keyed seeds, versioned local saves and load validation are in place.
- At that historical checkpoint, later quota/engine ladder entries were placeholders; the point-quota status was superseded by the owner-approved restoration in Checkpoint 29. Browser evidence and limits are in `../STATUS.md` Checkpoint 14.

## Stage 3 complete; reviewed

- `army.ts` holds an individual, stable-ID White roster and reserve/captured/destroyed/sold states, with legal lineup and castling checks, 24/16 caps, and one unsellable King. The market recruits one inspectable provisional Tempered Rook into reserve; prep supports legal bench/deploy, clone, sale with UI confirmation, and permanent non-king reserve destruction.
- Normal captures, en passant, castling rook movement, and promotion preserve/move the correct instance identity. Captures of White pieces recover automatically before the next encounter, keeping their original ID and modifiers. A score fixture verifies that a standard rook and recruited rook are attributed to their actual IDs and distinct base-chip values.
- Save schema 2 migrates schema 1 runs using standard starting-piece IDs and legal live PGN replay. Invalid, corrupt or unreconstructable records remain in localStorage. The launcher now fixes the default origin at loopback port 8765, fails with duplicate-launcher/reuse guidance on conflict, and documents that alternate ports/profiles have separate saves.
- Regression counts and browser evidence are in `../STATUS.md` Checkpoint 15. Still provisional: piece values, recruited-rook modifier effect, prices, recovery policy, and the later 8-ante balance ladder. No new modifier dispatcher, card catalogue or extra roster effects were started.

## Stage 4 complete; awaiting review

- `scoreEngine.ts` replaces the prototype adapter with pure fixed-point arithmetic, immutable operation traces, primary category plus independent tags, checker instance attribution, edition/aura/head slots, ordered genuine Master Cards, bounded retrigger and explicit final points rounding. The selectable default overlap policy remains highest unupgraded category product.
- Cross Check now means White starts in check, answers legally, and gives check on the same move. A newly classified prior capture fixture therefore changes from Capture Check to Cross Check; this is the category's intended current primary tag behavior, with existing outcome precedence untouched. EP check retains overlapping discovered/cross tags and EP is primary under default base products.
- Save schema 3 preserves schemas 1/2 and maps existing `tempered` modifier IDs into the edition slot. The live score UI distinguishes chips, multiplier and points and exposes each trace operation. Master Card display sort does not change trigger order; keyboard-visible Earlier/Later buttons change persistent trigger order.
- A focused legal category-reference page is available in `docs/stage4-scoring.md`. David's full in-game Field Guide was recorded for Stage 5, when authoritative catalogs and effects are wired; it is intentionally not duplicated or expanded here.
- Browser fixture `?dev-preview-score-trace` delivered a legal direct check with recruited `piece:17`, displayed `16 chips × 1 = 16 points` and an attributed source trace, then received Stockfish's legal `...Kd8` reply. This is a controlled development fixture, not a balanced/ordinary run. Automated fixtures cover all eight tag/category definitions, underpromotion (existing solo test), castling, en passant overlap, Cross, card order arithmetic, same-ID rejection, save migration and duplicate event handling.
- Validation evidence and known limits are in `../STATUS.md` Checkpoint 16. Stage 5 should integrate the Field Guide as a view-only projection of authoritative registries and then fill the broader consumable/catalog/transaction behavior; no new shop catalog or event-driven cash effects were added in this checkpoint.

## Later stages (deferred)

- Field Guide projection from authoritative piece/modifier/scoring/card/voucher/pack/consumable registries, accessible during play, prep and market.
- Broader economy and all three consumable families.
- Difficulty tiers and boss content.
- Accessibility/polish and balance/content.

Do not silently resolve open scoring, balance, or encounter design questions; keep them in `progression-questions.md` until decided.
