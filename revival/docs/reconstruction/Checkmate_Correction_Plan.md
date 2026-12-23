# Checkmate correction plan and review gates

**Status: owner-approved behavior baseline; this checkpoint is docs/tests only. Gameplay implementation awaits Dot’s independent review of the test-only commit.** Source: original main `4bfe289c38445ca845982475d43771054b87cb26`; exact modern implementation checkpoint `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`. Working tree draft edits remain separate and untouched.

## Principles to preserve

- Original Checkmate names and chess-specific identity wherever evidence supports them.
- Standard legal chess and local single-player engine progression; no variant rule changes without separate decision.
- Owner’s ten-category priority and approved profiles, separate +15/+1-per-level capture bonus, and explicit score trace.
- Superseding owner decision **Restore historical scoring**: starter piece chips P/N/B/R/Q/K 1/3/3/5/9/4; Natural +25 chips; Laminated +10 additive multiplier; each checker resolves piece vector → Edition → Aura → held-order eligible Master Cards, with that checker's Red Head retrigger immediately following; Glass safety/RNG rules remain as specified and mate doubling is last.
- Stable individual piece IDs, promotions, castling identity, captures/recovery, save-safe transactions.
- Three distinct consumable families; Master Cards as ordered passive inventory; packs and vouchers as separate market entities.
- Current owner choices: no reserve; 1–3 setup, pawns 2–3; 50 White moves; rare jackpot clears; one stable voucher/ante; boss privacy on roadmap; original illustrated shop/organized collection.
- Balatro is reference for useful functional structure only. No borrowed art, branding, code, names, signature layout, or exact card expression.

## Dependency-ordered stages

## Mandatory order and independent review gate

1. **Owner approval is complete for this baseline.** Do not reopen approved score values or boundary/cash rules. Resolve only genuinely unsupported catalog/source gaps documented below.
2. **Write executable behavioral contract tests before changing gameplay logic.** On the restoration branch, include positive behaviors and explicit rejection tests for reserve/bench, free clone/sell/destroy, illegal chess, unsafe item timing, duplicate events, unauthorized variants, and future-boss spoilers. Do not encode unresolved mechanics as expected behavior.
3. **Implement the approved core rules needed for the complete cycle.** This includes the no-reserve lineup and legal setup, ordinary capture recovery including Glass, plus immediate safe scoring shatter with durable mutation replay, ten check categories/priority, separate capture bonus, owner-restored piece/aura values and per-checker scoring order, legal score participants and intentional retriggers, required Master Card/modifier effects, paid recruitment and real creation/destruction consumables. Write contracts first and make them green only after implementation. The broken legacy in-hand loop and effects for non-checking/off-board pieces remain unapproved.
4. **Then verify one representative complete original-intent cycle independently.** Require the exact positive and negative scenario in Gate 3 below, using real gameplay and not “as applicable.” Do not broaden unrelated catalog content or polish before it passes.
5. **Dot independently reviews every future milestone:** exact SHA/diff, acceptance checks in isolated cloud, actual screenshots/recorded evidence and play behavior, untouched original main/frozen artifact. David approves material design choices and any future release. Do not rely solely on Codex’s summary.

### Gate 0 — freeze and reconstruct (complete)
**Work:** historical reconstruction and four private review documents were delivered. David approved the core recommendations with amendments on Dec 22, 2026 at 18:37 Central. The exact restoration baseline is frozen at `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`; the separate old revival working copy remains untouched.

**Acceptance:** exact Git topology/count confirmed; source lineages and references link to immutable commits; source facts distinguished from broken proposals and owner decisions; audit of exact revival SHA excludes dirty draft; four review docs available in Library; no push or artifact update.

**Owner review:** completed for the contract in `revival/docs/owner-approved-contract.md`. This does not approve any release or public artifact.

### Gate 1 — behavioral contract tests (current test-only checkpoint)
Write contract tests first, run them against the unchanged baseline and record expected-red failures. This is the current gate: no production behavior changes. After Dot independently reviews the exact docs/tests checkpoint, implement approved behavior and rerun the same contracts green. Never describe expected-red tests as passing before implementation. Check/move boundary and draw cash treatment are approved, not open.

### Gate 2 — core rules and ownership correction (before the complete cycle)
Implement approved core rules before starting this cycle: remove free bench/reserve/clone/sale/destruction, support paid recruitment and eligible one-use creation/destruction consumables, preserve IDs and approved capture recovery, implement the ten-category primary order plus separate capture bonus, and wire the required named CV, modifier, Master Card, and intentional-retrigger effects. Contract tests must be written first, red on the unmodified baseline where expected, then green after each behavior is implemented.

### Gate 3 — required representative gameplay cycle (before broader content or polish)
**Required positive scenario (every item):** start a normal unseeded run and rearrange the persistent army; play legal scoring checks including a category overlap and a checking capture; use a named Chessvolution upgrade; show a modified piece and Master Card effect plus an intentional retrigger in the visible trace; buy a piece; buy/use a creation or clone consumable and a destruction consumable with explicit target confirmation; capture an ordinary piece and verify next-encounter ID return; capture a Glass piece and verify same-ID/modifier return without a fee, then demonstrate scoring shatter safety cancellation and permanent safe destruction; clear and cash out once; buy/open/resolve a pack; preserve the once-per-ante voucher through paid reroll/reload; play the next blind; encounter and demonstrate a source-grounded distinct boss effect; continue/finish. Record loss, draw, ordinary skip, boss no-skip, invalid/cancelled target, unsafe Glass removal cancellation with consumed RNG, and reload. All behavior is interactive; fixture-only evidence is insufficient for this cycle. **Negative scenario:** invalid/duplicate actions do not mutate board, score, cash or move count; unauthorized free ownership actions and boss skip reject; invalid/cancelled targets consume nothing; unsafe phase use rejects; no silent variant rule.

**Gate:** contract tests first with baseline expected-red failures; same tests must pass after core implementation. Then independently exercise this full cycle. No roster, capture, consumable, Master Card, modifier, retrigger or boss rule may be deferred beyond this gate.

### Gate 4 — voucher lifecycle and explicit market model
**Owner:** Codex following roster gate and complete-cycle gate. **Preserve:** purchased item states, cash accounting, protected packs, stable seeds. **Change:** one voucher-at-most, selected once at ante initialization from eligible pool, stable offer ID/price/status across Small/Big/Boss and rerolls/reload, one redemption transaction. No implicit replacement; do not invent a regeneration consumable. **Defer:** new voucher effects unless catalog supports exact behavior.

**Gate:** deterministic fixtures across three blind shops, reload, reroll, successful redeem, empty eligible pool, next ante; no duplicates/replacements/recharge. Define migration of existing v5 saves explicitly: infer already-owned/redeemed state; preserve existing open/shop state; never mint a second voucher during migration.

### Gate 5 — authoritative catalog and Field Guide redesign
**Owner:** Codex after the complete gameplay cycle. **Preserve:** registry-driven parity, no fabricated content. **Change:** distinct navigable family tiles/tabs, responsive grid, clear selected-item detail, keyboard/touch/focus and category pages. Distinguish live, prototype, planned, legacy-only. Render actual effects, costs, targets, trigger windows, rarity and risk from source-of-truth registries. Show named Chessvolution cards under their categories, not as previous names. **Defer:** unimplemented historical catalog entries until approved/live.

**Gate:** all registry entries searchable/visible and parity tested; item flow state unchanged after browsing; category navigation/back; focus restoration; actual desktop and narrow rendered screenshots; no developer prose wall; no future boss reveal in roadmap.

### Gate 6 — illustrated full-screen shop and ante roadmap
**Owner:** Codex after the complete gameplay cycle and catalog parity. **Preserve:** already reviewed item contents and transaction primitives; protected pack/voucher separation. **Change:** original authored illustrations/graphic motifs for each family, not text boxes or bare rectangles; compact price badge underneath each purchase tile; hover/focus/tap details; held inventory; normal reroll row distinct from fixed pack/voucher bays; shop replaces board; cash-out has itemized ledger screen before shop. Ante Guide uses one row per ante with base quota/base target and a single ×1.1/×1.2 legend, plus a separate generic Boss catalogue. It does not show the selected Boss. The current ante Boss is revealed in prep before Small Blind; future assignments are hidden. **Defer:** numeric rebalance until evidence and owner review.

**Gate:** real rendered screenshot evidence at desktop and ~390px narrow viewport showing shop tile art, bottom price, held inventory, tooltip/detail, collection navigation/detail, and the owner-approved Ante Guide (one row per ante with base quota/base target, one multiplier/cap legend, generic Boss catalogue with no selected identity, while current Boss remains revealed in prep); test purchase, unaffordable, reroll, sold, voucher lifecycle; screenshot artifacts privately in Library. Do not publish until David independently reviews visual evidence.

### Gate 7 — deeper mechanics/content only after gates 1–6
**Preserve:** fully tested engine/scoring/run loop. **Change/develop:** complete representative, working original consumables/Master Cards, pack family contents and actual boss rules one bounded batch at a time. **Defer:** speculative or historically commented names/effects; expensive Elo calibration until reference method is approved; unsupported assets. Audit license/provenance before reuse of original pixel art or engine variants.

**Gate:** each shipped item has an authoritative definition, real acquisition/use path, target/phase restrictions, save migration, visible guide entry, deterministic tests. Bosses selected without repeat under saved seed and shown only current preview.

## Source gaps (do not silently invent; owner-approved rules are settled)

1. Commented secret Chessvolution names Grant Acedrex, Short Assize and Tamerlane have no proven mapping to the two restored secret categories. Keep them unmapped until source evidence or a new owner choice exists.
2. Many historical Master Card, Chaturanga and Cards of Chess branches are empty, malformed, or comment/code contradictory. Preserve explicit source facts in the catalog appendix; choose no guessed implementations. Existing item behavior can be retained only when exact intent is supported.
3. The original `Tournament.cs` contains 13 score goals and 9 engine settings with index ambiguity. The approved browser run has eight antes; do not infer an old-to-new target mapping or call native UCI targets measured human ratings.
4. `Modifiers.cs` returns a shatter flag for Glass, and `Score.cs` intentionally repeats edition effects; the source does not establish whether later retriggers continue after an earlier activation reports shatter. Preserve intentional multiplicity in deterministic order; after exact-ID destruction, do not roll again for that piece.
5. Asset rights for legacy pixel art were not established. Continue with original graphics unless clear rights are obtained.

## People/roles

- **David (product owner):** review and decide the historical-vs-current open design points; visually review private screenshots before any public artifact release.
- **Codex:** read-only historical evidence and artifacts now; after explicit owner review, implement only the next approved bounded gate, preserve saves/history, and validate with deterministic tests and isolated cloud browser.
- **Dot:** independent review/installation after exact source milestone; no local Mac/UI/Chrome access without advance notice. Public artifact remains frozen until visual gate is independently accepted.

## Evidence index and chronology

### Original repository history

- 68 commits reachable from original supplied `main` (`git rev-list --count 4bfe289...`); 50 first-parent commits. First commit `9c57d433...` (GitHub API and local log history starts 2025-04-03); latest original main `4bfe289...` (2025-05-02). Git working refs observed: `main`, `revival/browser-chess`, `public-playtest`; no other local refs. The `--all` count is 115 because it includes revival/public branches, not because original main contains 115 commits.
- April 7 `8b2484b`: initial Unity project/scenes and settings.
- April 11 `f4c76c5`: scene rename `SampleScene`→`NewGame`.
- April 16 `a0b8264`/`1c16056`: consolidated mechanics declarations and asset/project expansion.
- April 23 `f1ef43b` / `57c28fb` / `b51fb99`: consolidation/defunct classes and detection/mechanics evolution.
- April 24 `0c81808` and `14b8cbb`: ChessDetection/CheckDetection declarations; later deletion `5594649`.
- April 25 `1ec9f39`: PointScore; `b39ca2b`: consumable changes.
- April 29 `805333a`: commit message “Modifiers fully complete, still need to work on boss and Master Card effects”; `c08c443`: “Shop created”; `1a3dc49`: “shop currency from captures and hopefully working check detections.” Subjects are chronology clues only, not test evidence.
- April 30 `203fb0d`: “Chaturanga Effects Completed” (snapshot still contains malformed/incomplete code).
- May 1 `40d0097`: “Making Shop”; `3cbf3c2`: says hope code can integrate into Unity.
- May 2 `4bfe289`: original main terminal snapshot.

### Immutable source citations (all at original main SHA)

- `UserStats.cs` category data, held consumables, limits: [lines 87–196](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/UserStats.cs#L87-L196).
- Piece score vector, ownership/capture/rebuy/clone/modifier slots: [Pieces.cs lines 122–210](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Pieces.cs#L122-L210).
- Legacy score sequencing and final multiplication: [Score.cs lines 100–141](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Score.cs#L100-L141).
- Family names/effects, named Chessvolution map, pack sizes, commented tickets: [Consumables.cs lines 54–117, 121–232, 236–299, 309–337](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Consumables.cs#L54-L117).
- Master Card rarities, prices, catalog, slots, effects: [MasterCard.cs lines 14–50, 62–128, 140–158, 178–298](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/MasterCard.cs#L14-L50).
- Modifier names/effects: [Modifiers.cs lines 5–25, 26–69, 73–104, 106–152](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Modifiers.cs#L5-L152).
- Shop weights/rerolls/packs: [Shop.cs lines 5–89](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Shop.cs#L5-L89).
- Tournament/engine targets and boss list/effect attempts: [Tournament.cs lines 138–334](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Tournament.cs#L138-L334).
- Board setup, 16-piece orthodox start, and render/controller: [Game.cs lines 59–140 and 142–255](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Game.cs#L59-L140).
- Scene build settings: [EditorBuildSettings.asset lines 7–12](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/ProjectSettings/EditorBuildSettings.asset#L7-L12).
- Old check-detection candidate: [CheckDetection.cs lines 7–149](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/CheckDetection.cs#L7-L149).
- Earlier definitions retained under defunct path: [Defunct/CheckScore.cs lines 24–47](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Defunct/CheckScore.cs#L24-L47), [Defunct/Bosses.cs lines 32–66](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Defunct/Bosses.cs#L32-L66). The terminal active Bosses class and names/effect attempts are in `Tournament.cs:186–334`; it is incorrect to cite a terminal `Bosses.cs` for those lines.

### Modern revival, audited at fixed SHA (not dirty worktree)

- Army and reserve operations: [army.ts at 228a449 lines 3–31, 67–110, 146–260](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/army.ts#L3-L260).
- Run, categories, static market offers and overlap policy: [anteRun.ts at 228a449 lines 10–158](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/anteRun.ts#L10-L158), reducer/action region from `beginEncounter` through `leaveShop` in same file.
- Category table: [checkScore.ts lines 9–53](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/checkScore.ts#L9-L53).
- Legal check classifier and tags: [classifyCheck.ts](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/classifyCheck.ts).
- Scoring effects and trace: [scoreEngine.ts lines 62–148](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/scoreEngine.ts#L62-L148).
- Eight-ante goals and three-slot structure: [progression.ts lines 1–21](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/progression.ts#L1-L21).
- Modern boss registry: [bosses.ts](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/bosses.ts).
- Save schema/migrations: [save.ts](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/save.ts).
- Field Guide and old-name mappings: [fieldGuide.ts](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/228a449e7bde7f8392d4ee9dd9819e4fdff16d65/revival/src/roguelike/fieldGuide.ts).

### Prior Balatro structural research

Private note `/workspace/balatro-research.md`, Library ID `libfile_db76829d848481918f273ed51fef1a94`, 276 lines. Official reference links in that note include [FAQ](https://www.playbalatro.com/faq/), [Steam product page](https://store.steampowered.com/app/2379780/Balatro/), [official press kit](https://www.playbalatro.com/press-kit), [developer timeline](https://localthunk.com/blog/balatro-timeline-3aarh). The note’s still/clip observations were visually inspected; they establish sample presentations only, not complete behavior unless supported by text. Parent-reported licensed-install code review is distinctly attributed to the parent, not re-verified here. Do not rely on exact source/art or copy expression.

## Coverage and limits

Covered: topology/count; source chronology; check categories; score/effect ordering; pieces and ownership; promotion/capture/castling identity at design level; modifiers; Master Cards; all three consumable families and names; packs; economy/interest/shops; tournament/blinds; bosses; engine/Elo; Unity scenes/assets/build settings; later owner decisions; current revival deviations; Balatro public structural references and private prior research note.

Not independently inspected in this read-only pass: every individual scene YAML object-reference GUID; every image’s license metadata or visual pixels; every individual line of every Master Card branch; Unity execution/build; licensed Balatro 1.0.1o live session. Some catalog branches are knowingly summarized where code is commented, incomplete, or syntactically malformed. No source code was changed, no public release or remote action performed. The dirty-diff checksum observed at start is `2f85a30aa2d5cd23e9ebaa28dbcc466d10343ac1808cb5106dfe84e6a3c05463`; files remain uncommitted and unmodified by this audit.

## Historical lineage and correction priority addendum

The lineage pass used targeted `git log --follow`, name-status, immutable `git show`, and selected diffs across original history. The supplied main has 68 reachable commits (50 first-parent); this is not a line-by-line review of every commit. Earliest mechanics found are Apr7 `8b2484b` root `Chess Mechanics/Board.cs`, `Game.cs`, `Pieces.cs`, `CheckScore.cs`, `MasterCard.cs`, `Tournament.cs`; Apr11 `f4c76c5` renames SampleScene→NewGame; Apr21 `1c16056` consolidates mechanics and adds ComputerSettings/Modifiers/catalogs; Apr24 `0c818089` adds nested Defunct/ChessDetection.cs; `5594649` is an R100 move despite “Delete” subject; Apr28 `fb472f6` moves CheckDetection into active path and ChessDetection back to Defunct as R100; Apr29 Shop appears in `c08c443`; Apr30 Chaturanga commits’ “completed” subjects conflict with code; May2 is terminal main. See GDD and deviation audit for per-mechanic snapshots and catalog inventories.

### Approved owner contract and exact implementation order

David approved the core recommendations with amendments on Dec 22, 2026 at 18:37 Central. Normative details, scoring profiles, evidence and fixture FENs are in the approved GDD/traceability docs. At minimum, preserve these now-resolved decisions: swapped Discovered/Double profiles; BMM 200×20/+100/+10; independent Capture bonus +15/+1 each level; 4 check opportunities and 50 White moves with checking move decrementing both; score then mate/draw/quota then exhaustion; mate doubles fully resolved score before pass/fail; draw advances, keeps earned capture cash and receives no ordinary end reward; ordinary skip grants random skip reward but no completion reward and Boss cannot skip; captured P/N/B/R/Q pays $1/$3/$3/$5/$9; no reserve; owned pieces freely reposition on legal ranks1–3 (pawns2–3); Apocalypse makes two fresh IDs; Glass ×3 / 20% only per actual scoring-check activation by a participant; captured Glass returns normally without fee; successful shatter destroys immediately only when removal preserves White king safety, otherwise cancel and keep exact Glass identity/modifiers, recording RNG and trace.

Historical pack sizes/prices and inventory slots remain declared defaults: Normal 3 choose1 $4, Jumbo 5 choose1 $6, Mega 5 choose2 $8; 2 held consumables, 2 shop slots, 5 Master Card slots. Do not invent missing item effects or secret Chessvolution mappings. Owner has explicitly mapped the first eight values of the 9-entry historical Elo array to the eight-ante run with blind multipliers 1/1.1/1.2; retain the ninth 3000 only as unassigned historical data because the source has no safe post-win end rule. Persisting an immediate safe Glass removal alongside legal move history is required; owner decision says resolve activation order and never roll again after destruction. Boss rule effects remain a separate source gap: `Defunct/Bosses.cs:76–77` makes `The Wise` the clearest source-described candidate (attempted 1.5 engine multiplier), but the code is disabled and not verified; the active three reward-only prototypes are revival additions, not historical facts.

### Gate 1 — tests and documentation only (current checkpoint)

1. Start from exact `228a449e7bde7f8392d4ee9dd9819e4fdff16d65` in a separate clean `restoration/original-vision` worktree. Preserve old dirty `revival/browser-chess` checkout and its diff checksum.
2. Add executable Given/When/Then tests for approved behaviors and explicit rejection of prohibited mechanics before changing production logic. Run unchanged candidate plus new suite; record expected-red contract failures with exact test names and passing baseline regressions. Do not make gameplay tests green by weakening expectations. Where original behavior is unavailable, report a missing implementation contract; do not add a guessed behavior test.
3. Commit docs/tests only, verify no gameplay files/package/lock changes and exact `git diff --check`. Push a normal non-force commit only to the existing restoration branch. Stop for Dot review.

### Gate 2 — approved gameplay implementation, only after independent test/doc review

Make the test-only contracts green by implementing the owner-approved rules, preserving legal chess, IDs, history, deterministic streams, save safety and existing engine transport. Stage contracts by dependencies but do not defer ownership rules: remove reserve/free actions; support rank1–3 lineup and atomic acquisition/creation/destruction; implement score/capture/mate/draw/run semantics and Glass lifecycle; then shop transitions required for one full cycle. Do not broaden catalog or polish while central behavior is unverified.

### Gate 3 — representative actual cycle before broad content or polish

Independently exercise: setup/rearrange → legal scoring check using a named Chessvolution upgrade, modified checking piece, owned Master Card, and intentional retrigger → successful clear/cash-out → shop purchase/recruit → use creation and destruction consumables → ordinary capture recovery and opponent Glass capture and normal identity recovery → real current Boss rule → next blind after reload. Include draw with earned capture cash retained and no ordinary reward, ordinary skip reward, blocked Boss skip, duplicate-event replay and invalid/cancelled actions. Seeded fixtures may speed setup but cannot replace actual game interactions. Dot checks exact SHA/diff, tests, screenshots/recording and play evidence independently; only after that gate may wider catalog/polish begin.

### True evidence gaps

The three commented secret Chessvolution mappings were supplied by David's explicit owner decision at Dec 23, 2026, 00:07 Central: Grant Acedrex → singly disambiguated check; Short Assize → doubly disambiguated check; Tamerlane → doubly disambiguated Bishop-capture mate. These are not source-established facts. Use approved level increments, with Tamerlane +100 chips/+10 mult and ordinary mate doubling separately. Their secret appearance/offer eligibility remains unresolved and unimplemented. Other historically broken/empty item branches still require evidence or owner design. The original 13 goal entries / 9 Elo entries need a deliberate mapping to the approved eight-ante run; this plan does not silently supply it.

### Stage 4 implementation note

The representative market slice now separates pack size from family: Normal 3→1/$4, Jumbo 5→1/$6, and Mega 5→2/$8, with independent seeded size draws and atomic choices. One seeded voucher offer is held per ante across the three shops and rerolls. The source-grounded Crusader and Inquisition are the only currently selectable bosses; their four-piece setup uses a6, b6, g6, h6 per the historical row/file mapping. Reward-only boss prototypes remain outside random selection. This checkpoint is not a complete catalog or market acceptance; ordinary skip rewards remain provisional and no browser playthrough has been claimed.


## Superseding Glass decision — Dec 22, 2026, 21:00 Central

Prior paid reconstruction, cash-out choice, and fee work are superseded. Remove those UI/reducer states; migrate captures without minting or deducting cash, while already destroyed IDs stay destroyed. Implement only scoring-check rolls. If rolled removal would expose White king, cancel and retain the exact piece/modifier; otherwise destroy immediately and keep actual FEN/IDs/engine/reload/history/outcome coherent.

## Greed and source-backed market clarification — Dec 22, 2026, 22:10 Central

David resolves Greed's source comment/code conflict: permanently destroy exactly three randomly selected eligible non-king pieces and grant **$25 total once**, not $25 per removal. Preserve source random selection/retry of Kings, filtered to active deployed non-kings under the no-reserve contract. Validate all three removals and the resulting legal lineup before any RNG, inventory, cash, or roster change; commit the exact destroyed IDs and one credit atomically, with event and held-card idempotency across save/reload. The two-slot shop uses the declared $5 reroll and source type weights; source-named common Master Cards The True Knight (+30 checking Knight chips) and The True Rook (+20 checking Rook chips) are the implemented Master Card slice. Current rarity details remain provisional where original constructors conflict. The Purple mapping for Sacrifice! is source-verified, but its capture-time Chaturanga reward remains unresolved: it is not newly offered or usable and old held copies are retained. Non-playing save snapshots normalize a separately validated legal next-army setup while preserving completed encounter PGN start and mutation replay. Browser acceptance now includes a dev-only seeded PREP fixture, with no score or terminal outcome inserted; all gameplay results must still come from visible legal interaction. Dot must review exact output and evidence before acceptance.
