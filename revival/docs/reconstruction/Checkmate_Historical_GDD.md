# Checkmate: historically grounded game design reconstruction

**Owner-approved design reconstruction and historical evidence.** David approved the amended behavior baseline on Dec 22, 2026 at 18:37 Central. This checkpoint authorizes documentation and executable tests only; gameplay implementation is gated on independent review. Original repository snapshot: [`4bfe289c38445ca845982475d43771054b87cb26`](https://github.com/L0gicia/Checkmate-The-Final-Game/tree/4bfe289c38445ca845982475d43771054b87cb26), named by the owner as original `main`. Current browser revival is separately audited at `228a449e7bde7f8392d4ee9dd9819e4fdff16d65`; uncommitted `army.ts` and `anteRun.ts` edits were intentionally not consulted for this reconstruction.

## 1. Product identity and intended loop

Checkmate is a chess roguelike/deck-builder using standard chess as its tactical playfield. The legacy code explicitly maps its custom scoring and item systems to recognizable functional archetypes: Master Cards/Jokers, Chaturanga Cards/Tarot, Chessvolution Cards/Planet upgrades, and The Cards of Chess/Spectral-style effects (`Consumables.cs`, source lines 54, 121, 191). Balatro is structural inspiration only. The owner’s current instruction is to preserve Checkmate’s chess identity and create original graphics, names, code, layout, and rules; do not import Balatro branding, artwork, source, exact card designs, or wholesale UI.

**Current owner-confirmed direction, higher priority than conflicting legacy draft:** a single player plays standard chess against a local chess engine whose strength increases over progression; an ante comprises Small, Big, and Boss blind encounters; each match has a quota and a 50-White-move allowance; most ordinary checking patterns should take multiple scoring moves, while rare tactical combinations and genuinely powered builds may jackpot-clear in one move; there is no hard minimum scoring-move count or anti-synergy score cap. See owner decisions relayed in the task history (not original Git evidence). Score clears are distinct from ordinary chess outcomes and engine strength.

Historical run controls include `baseChecks=4` and `baseMoves=100` (`UserStats.cs:139–140`), with separate counters in `Game.cs:12–24`. Owner approves four check opportunities and 50 White moves. A committed White move decrements moves; a check decrements both. Resolve all score effects, then mate/draw/quota, and only then fail on exhausted counters if no outcome already applies. The successful fourth check and the move-50 score count.

**Turn/run loop (owner-updated):** preview an encounter → arrange owned lineup on legal White setup squares → play legal chess against engine → score qualifying check event(s) with an explainable chips × multiplier trace → resolve quota/allowance/chess outcome → show itemized cash-out where the approved outcome allows it → enter full-screen shop → buy/re-roll/choose packs/use eligible items → continue to next blind according to the approved transition policy. Owner says ordinary blinds can be skipped for a random skip reward without normal match-completion rewards; bosses cannot be skipped. `Tournament.cs:157–159` independently shows `opponentskipped()` advances. Checkmate doubles the fully resolved move score once and then passes/fails against quota. Draw advances, retains capture cash already earned, and receives no ordinary end-of-match reward.

## 2. Board and army

- Standard chess rules remain the current base: ordinary legal piece moves, check, mate, draw, castling, en passant, promotion. Legacy project experimented with Fairy-Stockfish/custom move encodings. Three-check is not presently shipped and is not part of the current gameplay baseline; this does not retire its possible later boss/variant consideration. Do not change ordinary chess terminal semantics without explicit owner approval.
- Original Unity source starts with a conventional 16-piece White lineup and conventional Black opponent array (`Game.cs` lines 193–255). Legacy `Pieces.cs` models separate owned (`YourPieces`) and captured lists, with capture moving an object between them and rebuy restoring it (lines 138–160). That is source behavior/design, not current owner policy: owner now specifies automatic return of ordinary captured pieces, including Glass, next encounter with identity/modifiers. The earlier proposed paid Glass reconstruction rule is superseded by the Dec 22 21:00 Central decision.
- Current owner decision: **no reserve or bench**. Every owned, uncaptured piece must occupy a setup square on ranks 1–3 (pawns ranks 2–3); the 24 squares are the natural capacity. Ownership changes only through paid recruitment or a genuine one-use creation/clone/destruction consumable. Ordinary captures auto-return next encounter. Captured Glass returns normally with identity/modifiers; a safe scoring shatter permanently destroys its ID, while king-exposing removal is canceled.
- Setup can freely rearrange/swap owned pieces over ranks 1–3 where the resulting chess starting position is legal; ranks 2–3 for pawns follows standard chess legality. The historical source creates a standard 16-piece lineup. Twenty-four is the natural maximum from the approved three White ranks, not a separate 16-piece deployment cap. Recruiting/creating/cloning must choose a vacant legal setup square before payment/consumption commits. King safety, unique IDs, castling rights, save/resume, and promotion identity require explicit validation.
- Legacy `copyPiece` clones current fields (including modifiers) but does not establish a robust unique identity/inventory transaction (`Pieces.cs` lines 164–181). This is a design seed, not evidence that clone is properly integrated.

## 3. Check categories, upgrades, and score

Legacy final `UserStats.cs` creates eight instantiated categories with base chips/multiplier and per-level additive increments (lines 144–196):

| Check category | Base chips × mult | Increase per level |
|---|---:|---:|
| Direct Check | 5 × 1 | +10 chips, +1 mult |
| Capture Check | 20 × 2 | +15, +1 |
| Double Check | 30 × 3 | +20, +2 |
| Discovered Check | 30 × 4 | +30, +3 |
| Promotion Check | 35 × 4 | +15, +2 |
| Castling Check | 60 × 7 | +30, +3 |
| Cross Check | 100 × 8 | +40, +4 |
| En Passant Check | 120 × 12 | +35, +3 |

Legacy formula is not fully established: category code adds per-level terms, while `Score.cs` modifies global chip and multiplier buckets then multiplies them at the end. `Pieces.cs` defines each piece contribution as four slots `+chips`, `×chips`, `+mult`, `×mult` (lines 127–128). `Score.cs` lines 100–141 includes the moved/checking piece, then implicated-piece effects, then all own pieces “in hand”, with a Red Head retrigger, and final chips × mult. The ordering is plainly inspired by staged effect resolution; it is not safe to treat the exact sequence as correct because there are indexing/loop defects and no focused tests in this historical project.

**Historical mapping (source model):** the eight historic Chessvolution card names correspond by index to eight original categories: Direct→Chaturanji; Capture→Chaturanga; Double→Courier Chess; Discovered→Shatranj; Promotion→Xiangqi; Castling→Shogi; Cross→Makruk; En Passant→Sittuyin (`Consumables.cs:204–232`). This preserves the old source mapping only. Under current owner policy, Chaturanga remains the named capture-bonus upgrade; Capture Check is no longer the sole primary category. The other seven source mappings remain as named Chessvolution upgrades. These are card names, not alternate names for checks; Chaturanga must remain distinct from the Chaturanga utility family.

**Classification confidence:** names/base numbers are explicit source data; final legal trigger definitions are incomplete. Owner now supplies a ten-category highest-eligible priority and an independent checking-capture bonus. The revival’s one-primary-category rule aligns in broad shape, but its eight-category registry does not implement the owner taxonomy. Do not infer all tag scores stack; use the owner’s pairwise order and capture-bonus separation in the Owner Clarification Addendum below; only unestablished trigger definitions remain open.

## 4. Piece score and modifiers

- `Pieces.cs` gives each object a point profile and purchase/rebuy price fields; its constructor derives buy cost from the first point slot and rebuy at half (lines 122–177). The intended per-piece score profile is additive/multiplicative chips/mult, not a one-time final total.
- `Modifiers.cs` contains three distinct slots/families: Heads, Editions, Auras. Historic head names: Purple, Blue, Red, Gold (lines 106–122); effects include consumable on capture, retrigger on check, a random Chessvolution card at game-end, or $3 at game-end (lines 124–150). Edition names Ancient, Gold, Glass, Metal, Plastic, Magnetic, Glitched and costs are lines 17–24; implementation attempts include multipliers, flat chips/mult, hand effects, money, and break risk at lines 26–65. Aura names Natural, Rainbow, Laminated at lines 85–90, with attempted +25 chips, ×1.5 mult, and +10 mult on check at lines 92–103.
- These source effects are candidates, not certified behavior: several signatures, field names, types, and method calls conflict or are malformed. Do not silently map one slot’s rules into another, assume all listed effects worked, or flatten risk semantics.
- Current owner additionally wants the authoritative live Field Guide to enumerate actual pieces, effect timing/targets/risk, cards, categories, and verified legacy names, separately labeling non-live candidates.

### Superseding owner decision: restore historical piece scoring

David explicitly selected **Restore historical scoring** after review of the documented source/revival deltas. This is a current owner decision, not a conclusion that the malformed historical project executed correctly. Restore the default piece-chip constructors from `Pieces.cs:261–312`: Pawn 1, Knight 3, Bishop 3, Rook 5, Queen 9, King 4. Restore the on-check aura vectors at `Modifiers.cs:85–101`: Natural `[25,1,0,1]` adds 25 chips; Laminated `[0,1,10,1]` adds 10 multiplier. A multiplier change is additive, not a multiplier-of-two operation.

The approved runtime order is category and independent capture bonus, then each eligible participating checker in deterministic board-square order: base piece vector, Edition, Aura, eligible held Master Cards in inventory order; a Red Head immediately repeats that same checker sequence once before the next checker. This order covers multiple checking pieces and the moved participant in discovered checks. Glass remains ×3 with an independent deterministic 20% roll per activation; a rolled destruction is canceled if removing the exact piece from the post-move board exposes White's king, while preserving the consumed roll and intact piece. The current activation's score effects finish before destruction; destroyed pieces receive no later activation, including the pending Red Head repeat. A safe-survival or king-safety cancellation can proceed to that repeat. Mate doubling is last. Duplicate event delivery is still idempotent. The legacy “in hand” loop remains out of scope because its indexing is broken; no non-checking/off-board trigger is inferred.

## 5. Master Cards

Historic registry groups Common, Uncommon, Rare, and Legendary; constructor prices are $4/$6/$10/$20 and sale is half, with a five-slot target in `UserStats.cs` lines 138–142 and `MasterCard.cs` lines 14–50. Historical catalog names are present in `MasterCard.cs` lines 69–128:

- Common: The False Knight, False Bishop, False Pawn, False Rook, False Queen; The True Knight, True Bishop, True Pawn, True Rook, True Queen; Emanuel Lasker; Overtime; Ian Nepomniatchi; Wesley So; Alireza Firuzja. New Heights and Sacrificial Piece commented out.
- Uncommon block (the code mistakenly constructs several at rarity 0): The Dagger of the Greater Good, Anish Giri, Vladimir Kramnik, Mikhail Botvinik, Tigran Petrosian, Boris Spassky.
- Rare block also contains several rarity-1 constructions: Ding Liren, JeansGate, Mikhail Tal, Gukesh Dommaraju; rare/rarity-2 copy concepts Praggnanandhaa R and Judit Polgar. One-Two, The Student, Extra Check, Horde, Beth Harmon, Phiona Mutesi, Josh Waitzkin, Tigran Petrosian are commented candidates.
- Legendary: Magnus Carlsen, Garry Kasparov, Hikaru Nakamura, Jose Capablanca, Viswanathan Anand. Bobby Fischer, Anatoly Karpov, Alexander Alekhine are comments.

`MasterCard.cs` lines 178–298 documents many intended triggers/effects (piece-specific chips/mult; scaling; move allowance; a card consuming another; copying neighbor/leftmost; scaling across checks; edition assignment; boss suppression), but the live switch is incomplete/malformed and some declared cards have no effect branch. The five-slot cap and half sale are explicit data; lifecycle/ordering expectations are suggested by ordered list and left/right references, not reliably implemented. Current revival’s much smaller four-card registry is a deliberate prototype subset, not historical catalog completion.

## 6. Consumable families and packs

`Consumables.cs` explicitly labels The Cards of Chess as Spectral-equivalent, Chaturanga Cards as Tarot-equivalent, and Chessvolution as a category-level upgrade family. Names/effects are uneven:

- **The Cards of Chess** names: Sacrifice!, Deja Vu, Talent, Gold, Apocalypse (source typo “Apcoalypse”), Royalty, Greed, Double Trouble, Cassia the God of Chess, Ascension (`Consumables.cs` lines 54–117). Implemented-looking branches assign Heads; copy target piece twice; Greed destroys three random non-kings and grants money (comment says $25, code adds $25 per iteration); duplicate one Master Card and clear hand (internally inconsistent); increment every check level; several are commented/empty. Royalty is commented. Owner resolved Greed on Dec 22, 2026, 22:10 Central: destroy exactly three eligible active non-kings atomically, pay $25 total once; the $25-per-piece source loop is a defect. The runtime follows the source random selection/retry-king semantics while limiting candidates to deployed pieces under the approved no-reserve contract.
- **Chaturanga utility** names: The Copier, The Prodigy, The Wheat and Chessboard Problem, Sissa the Inventor, King Shirham, The Turk, Spanish Royal Coffers, Swiss Gold Reserves, The Gambler, The Princess, Time, Pollution, Magnetic (`Consumables.cs` lines 121–187). Targeted effects assign editions, make a Master Card, create two cards, copy last-used, or grant cash. Several use nonexistent/inconsistent APIs or wrong descriptions; e.g. Swiss Gold Reserves says doubles money up to $15 and implementation adds min(15,current cash), not literal doubling. Preserve names only where owner confirms they remain desired; clearly mark unimplemented.
- **Chessvolution** eight names above; intended +1 category level on use (lines 191–232).
- **Owner-only amendment (Dec 23, 2026, 00:07 Central):** David maps the three commented titles Grant Acedrex to singly disambiguated check, Short Assize to doubly disambiguated check, and Tamerlane to doubly disambiguated Bishop-capture mate. This mapping is an owner decision, not a historical source fact. Apply the already-approved level increments; Tamerlane adds +100 chips/+10 multiplier and then normal mate doubles separately. Secret appearance/offer eligibility remains unresolved and is not implemented pending original evidence or further owner confirmation.
- Generic consumable model has buy/sell value fields (lines 7–24), but family-specific constructors and transactions are incomplete/inconsistent.
- **Packs**: nested `Pack` class in `Consumables.cs` starts around line 309. Size/choice/price draft: Normal = 3, choose 1, $4; Jumbo = 5, choose 1, $6; Mega = 5, choose 2, $8 (lines 309–337). Source continues with item-family definitions and random-pack code; exact family eligibility and presentation are not confirmed by a working scene. Modern browser revival has two protected pack slots and a smaller two-choice reveal, a conscious prototype simplification.
- **Tickets/vouchers** are commented-out code in `Consumables.cs` lines 236 onward; tier names are drafts, effects are empty. Voucher behavior cannot be claimed as legacy fact. Owner’s current rule supersedes: generate at most one voucher once at ante initialization; preserve its identity, price, and availability across all three blind shops, reload, pack flows, and regular rerolls; only a specifically authorized voucher-generating consumable could change it.

## 7. Economy, shop, and run progression

- `UserStats.cs` lines 90–141 declares two consumable slots, two shop slots, money, interest variables, max interest and five Master Card slots. Preserve these defaults unless direct owner instruction or justified tuning supersedes them. `calcInterest()` does not compile because it refers to undefined `money`; its numeric expression is interest × floor(min(money, maxinterest×10)/10), with interest=1 and maxinterest=10, so the declared proposal is +$1 per $10 cash, capped at $10 payout at the initial interest multiplier. The inline comment is imprecise, but these numbers align with the formula; working integration remains unverified.
- `Shop.cs` lines 5–89 declares type weights: piece 4, Master Card 20, ChessEV 4, Chaturanga 4; base reroll $5; two shop slots from `UserStats.cs:112`; and two packs. Preserve these numeric declarations as default proposals unless later evidence/owner input changes them. Type names are inconsistent, generation adds to `InShop` on reroll without clearing, and protected packs are regenerated/cleared with shop lifecycle. Not a sound executable oracle.
- `Tournament.cs` lines 138–165 proposes score goals indexed by tournament and engine targets `[500,700,900,1100,1400,1700,2100,2500,3000]`; three games per tournament (`gamenum` starts 1, game result increments, boss defeat resets and increments tournament). `Game.cs` lines 28–55 scales base target 1.0x/1.5x/2x across three encounters, and `UserStats.cs` sets base checks 4 and moves 100. The modern owner direction instead sets 50 White moves; this is a direct supersession, not a reconciliation of broken constant. The historical `baseptreq` is not clearly indexed or bounded and includes extreme values, so progression does not define a usable final balance curve.
- Final `Game.cs:324–334` awards capture currency during White’s capture move before terminal resolution; `getPieceValue` at `Game.cs:489–505` is P $1, N $3, B $3, R $5, Q $9. Apr29 `1a3dc49` is the capture-currency implementation trail. This supports retaining already-earned capture cash on a draw (recommendation, not a direct owner ruling); the owner explicitly withholds ordinary end-of-chess-game monetary rewards on draw.
- Historical economy declarations include two consumable slots, two shop slots, five Master Card slots, interest starting at 1 and maxinterest 10 (`UserStats.cs:90–141`). Preserve those defaults as source proposals unless later owner direction or justified balance evidence changes them. The formula is interest × floor(min(money, maxinterest×10)/10), implying +$1 per $10 cash up to $10 at initial interest; it references undefined `money` and does not compile, so amount semantics are a declared proposal rather than verified payout.
- Owner-approved current model includes itemized cash-out then dedicated shop; cash and score are distinct. At audited revival SHA 228a449, Match Purse is $1 and adds $3 once to the next successful payout; $7/$3 is not the value at that snapshot.

## 8. Bosses and opponents

Historic `Tournament.cs` regular boss candidate names include The Punisher, The Creator, The Volcano, The Atomizer, The Crusader, The Inquisition, Stalingrad, Viva la Revolution; comments include The Clock, The Wise, One-Check, The Fifty-Move Rule, The High Ground, Royal Coup, Botez, The Stubborn, The Various, The Taunter, Medusa, Double Agent. Final boss candidates are AI, The Cheater, The Press, The Force of the Jedi, The Invincible; all final constructors are comments at `Tournament.cs` lines 255–262. Existing attempts are `Tournament.cs` lines 268–334, with obvious syntax/state/legality defects. Defeat payout declarations are lines 216–226. A seen/unseen no-repeat pool is proposed at lines 188–214 but uses runtime unseeded random and does not establish ante integration. There is no terminal `Bosses.cs` file at these cited lines; `Bosses` is a class inside `Tournament.cs`.

Modern revival has three cash-reward prototype bosses (`capture-contract`, `castle-dividend`, `quiet-study`) and two source-grounded board-rule bosses. Current owner direction: draw and reveal the selected Boss at the start of its ante, before Small Blind; persist that draw through reload. Never disclose future ante assignments in the Ante Roadmap. The roadmap shows approximate/native opponent targets and quota summaries plus a generic Boss catalogue. Do not use 3-check Fairy-Stockfish as ordinary round rules; it changes terminal semantics and needs separate approval.

**Owner-approved ante targets (Dec 23, 2026):** `Tournament.cs:140–146` contains the nine-value historical base array `[500,700,900,1100,1400,1700,2100,2500,3000]`. David specified per-ante Small=base, Big=`round(base×1.1)`, Boss=`round(base×1.2)`. The eight-ante standard run consumes only the first eight bases; the ninth 3000 remains documented but unassigned because the source increments its tournament index without a complete post-Ante-8 termination/continuation policy and the Elo field reference is malformed. Do not add a ninth playable ante by inference. All target labels are approximate engine target strengths, never calibrated human ratings. The pinned Fairy build has maximum UCI_Elo 2850, so Ante 8 Boss requests ~3000 and uses 2850. The guide has one row per ante (base quota/base target and multiplier legend), plus a generic possible-Boss catalogue. Owner clarified that the seeded current-ante Boss is revealed at ante start before Small Blind and remains saved; assignments for future antes remain secret.

## 9. Visual identity, scenes, and UI evidence

The final original `main` build settings contain only `Assets/Scenes/NewGame.unity` (`ProjectSettings/EditorBuildSettings.asset` lines 7–12). Tree also includes `Assets/InGame.unity`, `Assets/OpponentSelect.unity`, `Assets/Shop.unity`, scene PNGs (Capsule/Circle/Square), and a bundled `Assets/Scenes/pixel chess_v1.2/...` art pack with board/piece sprites. The history renames `SampleScene.unity` to `NewGame.unity` in April 11 commit `f4c76c5`; later files were added. Scene names existing in Git do not prove they were build-enabled or correctly connected. No `.prefab` files appear in original main tree search; scene YAML and MonoBehaviour references should be checked before any future wiring claim. Editor layout is present under `UserSettings/Layouts`, not a player-facing screen spec.

`Game.cs` contains a simple generated 8×8 tile loop (`BoardRenderer` lines 59–82), sprite spawner, and controller calling `Main.InitializeGame()` (`GameController` lines 112–140); however many methods referenced are missing/malformed. `Pieces.cs` has `Resources.Load<GameObject>("Pieces/" + pieceAbbreviation)` (lines 20–33), but inspected tree’s sprites are under the pixel-chess asset pack, not proven to be a matching `Resources/Pieces` prefab. Thus visual identity evidence is mixed: a pixel chess asset pack is present; procedural board rendering was proposed; no fully verified player UI composition is shown by source alone.

Owner’s current UX direction: collection is organized into navigable category tiles/tabs and responsive grids with item detail on hover/focus/tap; it should not be a giant text wall/dropdown. Shop is vibrant/original with genuine illustrated/graphic card fronts, hover/focus/tap detail, visible small price badges attached underneath each purchasable tile, held inventory clearly visible, rerollable ordinary row separate from protected packs/voucher. Need actual rendered review evidence before release. This does not authorize copying Balatro UI.

## 10. Scope, unresolved points, and evidence confidence

**Confirmed by direct source/code declaration:** category names/base/increments; eight exact Chessvolution names/order; broad consumable-family equivalence; Master Card rarity labels/cost formula/cap; pack size/choose/cost proposals; named boss candidates; target engine array; three-game tournament structure and 100 historical moves; source tree and enabled scene.

**Confirmed only as owner’s later product decisions:** ten category values/priority, independent Capture bonus and per-level growth, 4 checks plus 50 White moves and terminal order, draw cash behavior, no-reserve rank1–3 setup, Apocalypse two-clone behavior, Glass purchase/shatter rules (later amended by owner decision), eight antes/skip policy, increasing engine, one voucher per ante, spoiler-free roadmap, current-only random boss preview, and visual tile/hover/bottom-price requirements. Cite owner conversation history, not the legacy repository.

**Unverified/incomplete:** exact category trigger predicates/overlap precedence in legacy; comprehensive score formula and effect ordering; all Master Card and modifier branches; exact card frequency/pools/rarities; whether a legacy “shop” ever ran end-to-end; exact vouchers/interest rules; precise cash-out/rewards; final bosses’ integrated behavior; Unity scene hookups/prefab mapping; commercial asset license of pixel pack; actual Unity playability. No source license was identified as evidence that old assets can be reused in the new browser implementation; verify before importing.

**Balatro comparison source boundary:** prior private research file `/workspace/balatro-research.md`, Library ID `libfile_db76829d848481918f273ed51fef1a94`. It records official Playstack/LocalThunk and Steam screenshots/FAQ/press-kit observations and a parent-reported installed-code review (which was not independently run from this audit environment). Official press-kit still observations: shop regions show cash, held strip, regular offers, voucher, pack offers, reroll and Next Round; collection still shows a paginated category grid/back control; pack-choice still shows a selected card tooltip and Skip. Official FAQ/store page establishes family-level descriptions and three blinds per ante but not every transaction implementation detail. The note explicitly distinguishes screenshots/clips from playable observation and labels uncertain mechanics. Structural reference only.

## 11. Historical lineage and catalog audit addendum

Scope: targeted path history, snapshots, and selected diffs across 68 commits reachable from original main; not a claim that every line in every commit was inspected. “Earliest” means earliest relevant source located, not earliest brainstorm.

| Mechanic | Earliest → evolution → terminal original snapshot | Evidence/status |
|---|---|---|
| Board/chess | Apr 7 `8b2484b` `Chess Mechanics/Board.cs` and `Game.cs`; Apr 11 `f4c76c5` renames SampleScene to NewGame; Apr 21 `1c16056` consolidates under nested project; May 2 `4bfe289` final Board/Game. | 8×8/FEN shape and standard 16-piece concept exist early; many methods incomplete/invalid. Final source does not prove a playable Unity loop. |
| Engine | Apr 7 Game.cs lacks complete client; Apr 21 `ComputerSettings.cs`; final `Tournament.cs:140–146`. | Original native target array: 500,700,900,1100,1400,1700,2100,2500,3000. Configured values, not calibrated player ratings. Modern first-ante Big/Boss 1500/1900 and later curve are separate configured targets, also not measured human Elo; Skill 0 opener uncalibrated. |
| Detection/categories | Apr 7 CheckScore.cs has empty createChecks; Apr 24 `0c818089` adds `Defunct/ChessDetection.cs`; `5594649` says delete but Git records R100 move to active ChessDetection; Apr 28 `fb472f6` moves CheckDetection active and ChessDetection back to Defunct, unchanged; final UserStats.cs:144–196 has eight categories and CheckDetection.cs is malformed. | Older Defunct/CheckScore.cs had 11 entries including Skewer/Fork and disambiguated checks. April 24 ChessDetection path is under `Checkmate The Final Game/Chess Mechanics/Defunct/`. |
| Ownership/capture | Apr 7 Board/Game; Apr 21 Pieces roster; final Pieces.cs:122–181. | Source uses a captured list and half-price rebuy. Owner overrides this lifecycle: ordinary captures return next encounter with identity/modifiers; opponent-captured Glass returns normally; scoring-shattered Glass is permanently destroyed only when exact removal keeps White king safe. |
| Modifier/score | Apr 7 Pieces has four score slots; Apr 21 Modifiers; Apr 29 “fully complete” commit claim; final Score.cs:58–141. | Declared effects do not prove valid integration. Score.cs contains Balatro-specific explanatory wording; do not propagate. |
| Master Cards | Apr 7 MasterCard trigger comments; Apr 21 expanded registry; Apr 29–30 effect edits; final MasterCard.cs. | Five slots/prices explicit. Effect body and rarity construction conflict. |
| Consumables | Chaturanga shell empty Apr7; no earlier Cards of Chess family found; catalogs by Apr21; Apr25/30 edits; final Consumables.cs:54–232. | Eight Chessvolution names map to category levels; other families are partial/broken. Owner says Chessvolution names are actual cards, not former check names. |
| Economy/shop | Apr21–23 UserStats cash/interest/slots; Apr29 `c08c443` creates Shop; terminal Shop.cs. | Proposed odds/rerolls not reliable transaction evidence; current hierarchical weighting is later intent. |
| Tickets/packs | Terminal Consumables.cs:236–299 commented Tickets; 309–407 Pack. | Ticket effects empty, comment says no time. Normal/Jumbo/Mega propose 3 choose1 $4; 5 choose1 $6; 5 choose2 $8. Open/close UI is commented. |
| Ante/boss | Apr7 Tournament includes 13 score targets; final Tournament.cs:138–262. | 13 point entries vs 9 ELO, index starts Tourneynum=1 although comment says round 0. Bosses class is in Tournament.cs, not Bosses.cs. Eight regular constructors; final-boss constructors commented. |
| Unity | SampleScene Apr7; rename Apr11; InGame/OpponentSelect/Shop added May1; final build settings enables only Assets/Scenes/NewGame.unity. | Scene labels are not proof of wiring. Shop NextGameButton/RerollButton serialized persistent calls empty at Shop.unity:5293–95, 6395–97. Only tracked C# meta is Assets_dst placeholder GUID `edb469a08a26895489cbf37c849b6933`; no gameplay-script mapping. No prefab in final tree. Pixel chess sprites/boards have .meta; rights and hookup unknown. |

Catalog details: Master Card names are False Knight/Bishop/Pawn/Rook/Queen; True Knight/Bishop/Pawn/Rook/Queen; Emanuel Lasker; Overtime; Ian Nepomniatchi; Wesley So; Alireza Firuzja; The Dagger of the Greater Good; Anish Giri; Vladimir Kramnik; Mikhail Botvinik; Tigran Petrosian; Boris Spassky; Ding Liren; JeansGate; Mikhail Tal; Gukesh Dommaraju; Praggnanandhaa R; Judit Polgar; Magnus Carlsen; Garry Kasparov; Hikaru Nakamura; Jose Capablanca; Viswanathan Anand. Branches attempt piece-type bonuses, scaling, allowance, edition and neighbor effects; some names have no branch and rarity constructors conflict. Chaturanga names: The Copier, The Prodigy, The Wheat and Chessboard Problem, Sissa the Inventor, King Shirham, The Turk, Spanish Royal Coffers, Swiss Gold Reserves, The Gambler, The Princess, Time, Pollution, Magnetic. Swiss Gold Reserves says double cash up to $15 in a comment but code adds min(15,current cash). Cards of Chess: Sacrifice!, Deja Vu, Talent, Gold, Apcoalypse, Royalty, Greed, Double Trouble, Cassia the God of Chess, Ascension. Royalty/Ascension are commented; Greed’s $25 comment conflicts with per-loop $25. Chessvolution: Chaturanji, Chaturanga, Courier Chess, Shatranj, Xiangqi, Shogi, Makruk, Sittuyin; Grant Acedrex, Short Assize, Tamerlane commented. Heads: Purple/Blue/Red/Gold. Editions: Ancient/Gold/Glass/Metal/Plastic/Magnetic/Glitched. Auras: Natural/Rainbow/Laminated. Boss active constructors: The Punisher, The Creator, The Volcano, The Atomizer, The Crusader, The Inquisition, Stalingrad, Viva la Revolution; other names and final candidates are comments. `Tournament.cs:276–286` attempts to add four Knights/Bishops at `[2,0]`, `[2,1]`, `[2,6]`, `[2,7]` on select; `Game.cs:306–317` proves row 2 is rank 6, giving a6,b6,g6,h6. Tickets and upgrade pairs are in commented code with no effects.

Functional crosswalk from prior research (`balatro-research.md`, Library `libfile_db76829d848481918f273ed51fef1a94`): chips×mult ordered scoring; Joker-like persistent Master Cards; Planet-like Chessvolution levels; Tarot-like Chaturanga; Spectral-like Cards of Chess; paid choose/skip packs; persistent voucher; cash-out/shop before next blind; browsable category collection. Official press-kit visuals/FAQ were consulted; installed-code details in research were owner-reported, not independently live-tested. Preserve functional roles only; original Checkmate names, rules, art, layout and implementation. Owner wants original illustrated shop fronts, price badges below items, organized visual Collection, and no future-boss spoilers on roadmap.

Corrections and limits: ordinary capture recovery is owner-confirmed next-encounter return with identity/modifiers, including Glass; the prior optional paid Glass reconstruction and its 20% fee are superseded by David’s Dec 22, 2026, 21:00 Central decision. Glass rolls only when a participating piece gives a scoring check. On a shatter roll, cancel destruction and keep all Glass properties if removing it would expose White’s king; otherwise permanently destroy it immediately. Persist this exact board mutation while retaining the legal pre-mutation move record and deterministic replay state. Twenty-four setup squares are the natural rank1–3 board geometry. Standard pawn placement on ranks2–3 follows chess legality. No Unity execution, engine match, runtime scene wiring test, asset-rights check, licensed Balatro session, or human-Elo calibration was performed. Dirty revival changes were excluded; checksum is in the deviation audit.

## 12. Item-by-item terminal catalog appendix

Every item below is listed from the terminal original snapshot `4bfe289c38445ca845982475d43771054b87cb26`. “Attempted” means a branch or comment expresses an effect; it does not mean it compiled, was reachable, or worked in Unity. “Declared” means registered/configured without a complete live effect. Historical source line ranges are included for traceability.

### 12.1 Master Cards

Registry/rarity/prices are `MasterCard.cs:14–50`; named registry blocks `69–128`; effect branches `178–298`. Rarity constructor prices are Common $4, Uncommon $6, Rare $10, Legendary $20; sale is half; `UserStats.cs:141–142` sets five slots. Several cards in Uncommon/Rare blocks are mistakenly constructed as rarity 0/1.

| Name | Source effect/target/phase | Status |
|---|---|---|
| The False Knight | On Check, if passed checker piece name is Knight, +6 mult (`193–196`). | Attempted; field/API consistency unverified. |
| The False Bishop | Same for Bishop, +6 mult (`197–200`). | Attempted. |
| The False Pawn | Same for Pawn, +10 mult (`201–204`). | Attempted. |
| The False Rook | Same for Rook, +4 mult (`205–208`). | Attempted. |
| The False Queen | Same for Queen, +3 mult (`209–212`). | Attempted. |
| The True Knight | On Check by Knight, +30 chips (`213–216`). | Source-backed common $4 card; implemented in the bounded market/scorer slice. |
| The True Bishop | On Check by Bishop, +30 chips (`217–220`). | Attempted. |
| The True Pawn | On Check by Pawn, +50 chips (`221–224`). | Attempted. |
| The True Rook | On Check by Rook, +20 chips (`225–228`). | Source-backed common $4 card; implemented in the bounded market/scorer slice. |
| The True Queen | On Check by Queen, +15 chips (`229–232`). | Attempted. |
| Emanuel Lasker | On Check: random integer 0–24 added to mult (`234–237`). | Attempted; unseeded. |
| Overtime | No effect body (`82`, `238`). | Registered, no-op. |
| Ian Nepomniatchi | On Check: if piece type equals 1 or Ding Liren helper applies, reset scaling; else type 0 increments mult; then modifies score (`84`, `240–246`). | Attempted; condition/type/global scaling ambiguous and malformed. |
| Wesley So | Scaling initialized to `[100,1,0,1]`, then applies it on check (`85`, `247–248`). | Attempted +100 chips profile; constructor’s declared scaling type is inconsistent. |
| Alireza Firuzja | Empty branch (`86`, `249`). | Registered no-op. |
| The Dagger of the Greater Good | On Boss Select, if a card is to the right, add half its sale value to scaling mult and remove that card (`90`, `184–190`). | Attempted; no-op at end; syntax/transaction concerns. |
| Anish Giri | On Boss Select adds 75 moves (`91`, `180–181`). | Attempted; wrongly constructed Common. |
| Vladimir Kramnik | On Boss Select adds 4 moves (`92`, `182–183`). | Attempted; wrongly constructed Common. |
| Mikhail Botvinik | Empty branch (`93`, `250`). | Registered no-op. |
| Tigran Petrosian | On Check: +5 mult if the checker matches type test or Ding Liren helper (`94`, `251–254`). | Attempted; condition and duplicate/commented concept ambiguous. |
| Boris Spassky | On Check: +25 chips under similar type/Ding condition (`95`, `255–258`). | Attempted. |
| Ding Liren | Referenced by `hasMonarchoCommunism()` helper (`101`, `292–298`); no direct effect branch. | Registered as a flag/condition, not standalone behavior. |
| Mikhail Tal | Comment suggests random check-level increase; branch rolls 1 in 4 and contains malformed braces around a level change (`103`, `260–265`). | Attempted, broken/ambiguous target. |
| Gukesh Dommaraju | Set Gold edition on the passed piece when type/Ding condition matches (`105`, `266–269`). | Attempted; trigger/target condition unclear. |
| Praggnanandhaa R | Calls the card to its right (`107`, `272–273`). | Attempted; bounds/recursion guard absent. |
| Judit Polgar | Calls leftmost held card (`108`, `274–275`). | Attempted; recursion behavior not defined. |
| Magnus Carlsen | Comment says disable every boss (`116–117`); `Tournament.cs:268–270` checks presence and breaks before boss effect. | Cross-file attempted suppression, not fully validated. |
| Garry Kasparov | On Check adds 0.5 to ×mult scaling (`118–119`, `276–278`). | Attempted. |
| Hikaru Nakamura | On Check adds 0.5 to ×chips scaling (`121–122`, `279–281`). | Attempted. |
| Jose Capablanca | On Check adds 50 chips to scaling (`124–125`, `282–284`). | Attempted. |
| Viswanathan Anand | On Check adds 10 mult to scaling (`127–128`, `285–287`). | Attempted. |
| New Heights | Comment at `MasterCard.cs:80`; no effect text. | Comment-only, not registered. |
| Sacrificial Piece | Comment at `MasterCard.cs:83`; no effect text. | Comment-only, not registered. |
| One-Two | Comment at `MasterCard.cs:99`; no effect text. | Comment-only. |
| The Student | Comment at `MasterCard.cs:100`; no effect text. | Comment-only. |
| Extra Check | Comment at `MasterCard.cs:104`; no effect text. | Comment-only. |
| Horde | Comment at `MasterCard.cs:106`; no effect text. | Comment-only. |
| Beth Harmon | Comment at `MasterCard.cs:109` says increase ×mult by 0.5 for every Queen check given. | Comment-only; effect not registered. |
| Phiona Mutesi | Comment at `MasterCard.cs:110`; no effect text. | Comment-only. |
| Josh Waitzkin | Comment at `MasterCard.cs:111`; no effect text. | Comment-only. |
| Tigran Petrosian (commented candidate) | Comment at `MasterCard.cs:112` says “exchange sac specifically”; active Tigran also registered in Uncommon block. | Comment-only extra concept, distinct from active branch and unclear. |
| Bobby Fischer | Comment at `MasterCard.cs:120` says increase ×chips by 0.5 for every check. | Comment-only; not registered. |
| Anatoly Karpov | Comment at `MasterCard.cs:123`; no effect text. | Comment-only. |
| Alexander Alekhine | Comment at `MasterCard.cs:126` initializes a commented scaling profile noted as ×mult. | Comment-only; no live registration. |

### 12.2 The Cards of Chess

Catalog/effect lines `Consumables.cs:54–119`. Each constructor sets buy cost 4 and apparent sell half (`57–60`), though helper calls and syntax are inconsistent.

| Name | Source effect/target/phase | Status |
|---|---|---|
| Sacrifice! | Assign `Heads` index 0 (Purple) to passed piece (`76–78`). | Mapping is source-verified. The historical Purple capture-time random Chaturanga reward is not wired because the eligible pool remains unresolved; the card is retained for old saves but excluded from new offers and use. |
| Talent | Assign Head index 1 (Blue) (`79–80`). | Attempted. |
| Deja Vu | Assign Head index 2 (Red) (`81–82`). | Current registry/pack/reducer applies Red; Red's bounded score retrigger is implemented. |
| Gold | Assign Head index 3 (Gold) (`83–84`). | Attempted. |
| Apcoalypse | Calls copy helper twice and adds both copies (`85–89`). | Attempted: explicitly two clones; no capacity/ID transaction. Source spelling is “Apcoalypse.” |
| Royalty | Comment says destroy one random nonking and add a randomly modified queen and rook (`90`). | Comment-only; branch commented. |
| Greed | Comment says destroy 3 nonkings and gain $25; loop adds $25 per destruction (`91–101`). | Owner resolved Dec 22, 2026, 22:10 Central: exactly three eligible active non-kings destroyed atomically for $25 total once. The per-loop $25 source behavior is a defect. Runtime selection retains the source random-list/retry-King rule over deployed candidates, filtered by the no-reserve contract. |
| Double Trouble | Comment says duplicate one random Master Card and destroy the others; code creates a clone, adds original+clone, then sets hand to empty list (`102–109`). | Attempted but contradictory/inconsistent hand mutation. |
| Cassia the God of Chess | Increment every check level by 1 (`110–113`). | Attempted global level-up; slot/state/transaction not shown. |
| Ascension | Empty commented branch (`114–116`). | Comment-only/no effect. |

### 12.3 Chaturanga utility consumables

Catalog/effects `Consumables.cs:121–190`.

| Name | Source effect/target/phase | Status |
|---|---|---|
| The Copier | Add last-used consumable (`147–149`). | Attempted; empty/invalid last-used handling absent. |
| The Prodigy | Randomly choose from all Master Cards and add it (`150–152`). | Attempted; slot/cash/duplicate behavior unclear. |
| The Wheat and Chessboard Problem | Assign Edition index 0 (Ancient) to passed piece (`153–154`). | Attempted. |
| Sissa the Inventor | Add two random Chaturanga cards (`155–160`). | Attempted; capacity handling not atomic. |
| King Shirham | Assign Edition index 1 (Gold) (`161–162`). | Attempted. |
| The Turk | Assign Edition index 3 (Metal) (`163–164`). | Attempted. |
| Spanish Royal Coffers | Add sale value of every held Master Card (`165–168`). | Attempted, no sale of cards itself stated. |
| Swiss Gold Reserves | Comment says double cash up to $15; code adds `min(15,current cash)` (`169–170`). | Contradictory amount/effect. |
| The Gambler | Comment says Glitched, but assigns Edition index 5 (`171–172`); index 5 is Magnetic in registry. | Direct name/index mismatch. |
| The Princess | Assign Glass edition index 2 (`173–174`). | Attempted. |
| Time | Add two random Chessvolution cards (`175–180`). | Attempted; capacity handling unclear. |
| Pollution | Assign Plastic edition index 4 (`181–182`). | Attempted. |
| Magnetic | Assign edition index 6 (`183–185`); index 6 is Glitched in registry. | Direct name/index mismatch. |

### 12.4 Chessvolution cards and category mapping

`Consumables.cs:191–232`; checks and exact bases/increments are `UserStats.cs:144–196`. Each listed card stores a check reference by index and use raises that level by one (`229–231`).

| Card name | Check category | State |
|---|---|---|
| Chaturanji | Direct Check | Registered and visible; +1 level branch. |
| Chaturanga | Capture Check | Registered and visible; +1 level branch; separate from Chaturanga utility family. |
| Courier Chess | Double Check | Registered and visible; +1 level branch. |
| Shatranj | Discovered Check | Registered and visible; +1 level branch. |
| Xiangqi | Promotion Check | Registered and visible; +1 level branch. |
| Shogi | Castling Check | Registered and visible; +1 level branch. |
| Makruk | Cross Check | Registered and visible; +1 level branch. |
| Sittuyin | En Passant Check | Registered and visible; +1 level branch. |
| Grant Acedrex; Short Assize; Tamerlane | No active category mapping | Comment-only alternatives at `208–211`, not in visible list. |

### 12.5 Heads, Editions, Auras

Source: `Modifiers.cs:17–24` (editions/costs), `26–69` (edition attempts), `85–103` (auras), `117–150` (heads). Effect arrays use the legacy four-slot score shape; malformed type calls mean their meaning is a proposal.

| Item | Declared cost / attempted effect | Status |
|---|---|---|
| Head Purple | $3; on captured, if hand has space, random Chaturanga consumable (`118`, `124–133`). | Attempted; capture/hand APIs inconsistent. |
| Head Blue | $3; at Game End add random visible Chessvolution (`119`, `138–143`). | Attempted; no capacity guard visible. |
| Head Red | $5; on Check returns “retrigger” (`120`, `134–137`). | Attempted; caller/retrigger semantics unclear. |
| Head Gold | $4; at Game End add $3 (`121`, `144–146`). | Attempted. |
| Edition Ancient | $3; on Check applies score vector `[0,2,0,1]`; 1-in-5 returns shatter (`18`, `26–34`). | Attempted; presumably ×chips 2 under vector convention, unverified. |
| Edition Gold | $3; Game End adds $3 (`19`, `61–64`). | Attempted. |
| Edition Glass | $4; on Check applies `[0,1,0,3]`; 1-in-5 shatter (`20`, `35–41`). | Attempted; presumed ×mult 3. |
| Edition Metal | $4; “On Check: In Hand” applies `[0,1,0,2]` (`21`, `57–60`). | Attempted; presumed ×mult 2. |
| Edition Plastic | $3; on Check `[15,1,0,1]` (`22`, `42–43`). | Attempted +15 chips. |
| Edition Magnetic | $4; on Check `[0,1,3,1]` (`23`, `44–45`). | Attempted +3 mult. |
| Edition Glitched | $5; independent 1-in-25 branches add $15 money and +30 mult (`24`, `46–55`). | Attempted, unseeded and malformed. |
| Aura Natural | $3; +25 chips on Check (`87`, `92–96`). | Attempted. |
| Aura Rainbow | $4; ×1.5 mult on Check (`88`, `97–98`). | Attempted, type mismatch in call. |
| Aura Laminated | $4; +10 mult on Check (`89`, `99–101`). | Attempted, malformed syntax. |
| Aura Alternate | Commented at `86`, no active constructor/effect. | Comment-only. |

### 12.6 Bosses, ticket pairs and packs

All boss classes are in `Tournament.cs`. Candidate registration is `232–262`; effect attempts `268–334`; payout fields `216–226`; selection pool `188–214`.

| Boss name | Source effect/target/phase | Status |
|---|---|---|
| The Punisher | On Move toggles engine target to 3200, restores saved value when internal elapsed count reaches zero (`288–298`). | Attempted, timing/state broken or undefined. |
| The Creator | Every tenth move chooses a piece and loops for a random empty square (`299–309`). | Attempted, unsafe/unbounded loop and board legality unclear. |
| The Volcano | Branch is commented (`315`). | Registered but no active behavior. |
| The Atomizer | On Captured tries to capture pieces in neighboring squares except pawns (`316–328`). | Attempted; range conditions and null logic incorrect. |
| The Crusader | On Boss Select adds four black knights at row 2, files 0,1,6,7 (`276–280`). | Attempted; occupancy/legality not checked. |
| The Inquisition | On Boss Select adds four black bishops at same squares (`281–286`). | Attempted. |
| Stalingrad | On Move for moves 16–25 fails if selected square is empty or black (`310–314`). | Attempted; rule meaning/side test unclear. |
| Viva la Revolution | Constructor present (`245`), no corresponding effect branch found. | Registered without effect branch. |
| The Clock | Commented constructor (`233`); a timer field is also commented (`196`). | Comment-only. |
| The Wise | Commented constructor (`234`); empty/commented branch (`273–275`). | Comment-only/no-op. |
| One-Check | Commented constructor (`241`). | Comment-only. |
| The Fifty-Move Rule | Commented constructor (`242`). | Comment-only. |
| The High Ground | Commented constructor (`243`). | Comment-only. |
| Royal Coup | Commented constructor (`246`). | Comment-only. |
| Botez | Commented constructor (`247`). | Comment-only. |
| The Stubborn | Commented constructor (`248`). | Comment-only. |
| The Various | Commented constructor (`249`). | Comment-only. |
| The Taunter | Commented constructor (`250`). | Comment-only. |
| Medusa | Commented constructor (`251`). | Comment-only. |
| Double Agent | Commented constructor (`252`). | Comment-only. |
| AI | Commented final-boss constructor (`256`). | Comment-only. |
| The Cheater | Commented final-boss constructor (`257`). | Comment-only. |
| The Press | Commented final-boss constructor (`258`); empty On Captured branch (`329–331`). | Comment-only/no-op. |
| The Force of the Jedi | Commented final-boss constructor (`259`). | Comment-only. |
| The Invincible | Commented final-boss constructor (`260`). | Comment-only. |
| Boss-emony | Commented final-boss constructor (`261`). | Comment-only. |

Ticket class is wholly inside comment block `Consumables.cs:236–299`; `effects()` is empty (`293–295`).

| Ticket / proposed upgrade | Exact source declaration | Status |
|---|---|---|
| Collector → Commissioner | `Consumables.cs:261,278` | Commented declaration; no effect. |
| Copier → Emulator | `262,279` | Commented declaration; no effect. |
| Time Machine → Skynet’s Time Displacement Equipment | `263,280` | Commented declaration; no effect. |
| Cryogenics → Ice Age | `264,281` | Commented declaration; no effect. |
| Backend → Hacker | `265,282` | Commented declaration; no effect. |
| Distributor → Manufacturer | `266,283` | Commented declaration; no effect. |
| Glutton → Stasher | `267,284` | Commented declaration; no effect. |
| Chess Psychic → Check Theorist | `268,285` | Commented declaration; no effect. |
| Check-thusiast → Mate-thusiast | `269,286` | Commented declaration; no effect. |
| Move-thusiast → Pawn-thusiast | `270,287` | Commented declaration; no effect. |
| Empty Score Sheet → Prodigy from the Ashes | `271,288` | Commented declaration; no effect. |
| Trader → Corporate | `272,289` | Commented declaration; no effect. |
| The Disabler → The Crippler | `273,290` | Commented declaration; no effect. |

| Pack class/family | Exact source behavior | Status |
|---|---|---|
| Normal / Jumbo / Mega | Type 0: 3 choose 1 $4; type 1: 5 choose 1 $6; type 2: 5 choose 2 $8 (`Consumables.cs:309–336`). | Numeric declarations; no complete open/close flow. |
| MC / Master Pack | Random entries from all Master Cards (`338–355`). | Declared pool; eligibility/rarity unspecified. |
| CC / The Cards of Chess | Random entries from all Cards of Chess (`340–359`). | Declared pool. |
| Chaturanga / Chaturanga Pack | Random entries from Chaturanga registry (`342–363`). | Declared pool. |
| Piece / Piece Pack | Random entries from all pieces (`344–367`). | Declared pool; individual purchase/placement transaction absent here. |
| CV / Evolution Pack | Random entries from all Chessvolution cards (`346–371`). | Declared pool. |
| Pack offer, open, choose, skip | Two pack offers in Shop.cs; `createRandomPack()` uniform over five family keys and three size types (`389–405`); open/close are comments (`374–387`). | Selection idea exists; UI and save-resume lifecycle incomplete. |

Pack class at `Consumables.cs:309–407`: type 0 Normal: 3 items choose1 $4 (`321–326`); type1 Jumbo: 5 choose1 $6 (`327–330`); type2 Mega: 5 choose2 $8 (`331–335`). Family keys: MC→Master Pack; CC→The Cards of Chess; Chaturanga→Chaturanga Pack; Piece→Piece Pack; CV→Evolution Pack (`338–348`). Random contents sample from the entire registry (`351–372`); a random pack chooses uniformly among 5 families and 3 size types (`389–405`). `openPack()` and `closePack()` are comments (`374–387`); `useInPack()` applies item and decrements choice, but no complete interface/eligibility transaction is shown. Pack capacities/prices are source declarations; working flow is unverified.


## Approved owner design baseline — Dec 22, 2026

This section consolidates David’s approved amendments. It supersedes earlier owner-policy summaries in this draft. Tables and catalog entries above remain historical source evidence where they differ.

### Ten primary categories and independent capture bonus

Priority is fixed, weakest to strongest; select the highest eligible primary category, regardless of levels. The approved values override historical values where the owner explicitly amended them. A qualifying checking capture also receives the independent Capture bonus (+15 chips/+1 multiplier at level 1, then +15/+1 per Capture-bonus level). It is not a primary category. Chessvolution **Chaturanga** upgrades the Capture bonus and is distinct from the Chaturanga utility family.

| # | Category | Level 1 chips × mult | Per-level increase |
|---:|---|---:|---:|
| 1 | Direct Check | 5×1 | +10/+1 |
| 2 | Discovered Check | 30×3 | +20/+2 |
| 3 | Double Check | 30×4 | +30/+3 |
| 4 | Promotion Check | 35×4 | +15/+2 |
| 5 | Castling Check | 60×7 | +30/+3 |
| 6 | Cross Check | 100×8 | +40/+4 |
| 7 | En Passant Check | 120×12 | +35/+3 |
| 8 | Singly Disambiguated Check | 140×14 | +40/+4 |
| 9 | Doubly Disambiguated Check | 160×16 | +50/+3 |
| 10 | Doubly Disambiguated Bishop Capture Mate (BMM) | 200×20 | +100/+10 |

The Discovered/Double profiles are intentionally swapped from the final `UserStats.cs` table by owner instruction. Historical `PointScore.cs:125–144` BMM=20 is a flat experimental point value, not this approved chips×mult profile. `PointScore.cs:28–29` labels `UnpinRevealedCheck` “Same as Cross Check,” but `:84–100` detection helpers are false-returning stubs; owner-approved Cross is interposition, not simply taking the checker.

### Match, terminal and cash rules

An ante has Small, Big, Boss; the standard run has eight antes. Each blind has 4 check opportunities and 50 White moves. Spend one move per committed White move and one check per check event; checking moves spend both. Score including every intentional repeat first; then resolve checkmate, draw, and quota before counter exhaustion. A successful fourth-check/move-50 score counts. Mate doubles the fully resolved move score once before quota pass/fail. Draw advances, retains previously earned capture cash, and has no ordinary end-of-match reward. Historical capture income is P $1, N $3, B $3, R $5, Q $9 (`Game.cs:324–334`, `489–505`) and is credited once on the capture event. Ordinary blind skip gives a random skip reward and no normal match completion reward; boss skip is prohibited.

### Ownership, setup and Glass

There is no reserve/bench or free clone/sale/destruction. Every owned non-captured piece occupies a legal White setup square on ranks 1–3; pawns use ranks 2–3. This is a natural 24-square bound, not a separate 16-piece deployment cap. Existing pieces can freely move/swap in the zone. Only paid recruitment or a real one-use creation/clone/destruction consumable changes ownership. Creation requires vacant legal placement and commits all cost, IDs, and inventory changes atomically. Apocalypse creates two distinct fresh IDs; duplicate delivery does not create more. Ordinary opponent captures, including Glass, return between matches with identity/modifiers and no fee or cash-out choice. Glass is ×3 and rolls the source 20% `rand.Next(5)==0` only on actual scoring checks by that Glass participant; capture, quiet move, preview, and non-participant do not roll. After a successful roll, hypothetically remove the exact piece on the resulting board. If that exposes White’s king to attack, cancel destruction, keep the piece and modifier intact, and record the consumed roll plus safety exception in trace. Otherwise destroy immediately and update live chess, IDs, engine, save, replay and outcome. Resolve multiple activations in deterministic order against the changed board. No new roll after a piece is destroyed. Mate is resolved on its actual delivered move.

### Verified legal category examples and pair compatibility

All listed moves were checked legal with chess.js 1.4.0; Black is not in check before the White move. `E` in the matrix means evidenced/compatible, `I` impossible by move form or standard SAN definition, and `U` not established. Compatibility is descriptive; priority chooses only one primary category. Capture bonus is independent.

| Category | FEN | Move | Result |
|---|---|---|---|
| Direct | `4k3/8/8/8/8/8/3R4/K7 w - - 0 1` | d2e2 | Re2+ |
| Discovered | `4k3/8/8/8/8/4N3/8/K3R3 w - - 0 1` | e3c4 | Nc4+ |
| Double + Discovered + Direct | `8/5k2/8/8/8/5N2/8/K4R2 w - - 0 1` | f3g5 | Ng5+ |
| Promotion + Direct | `8/1P6/8/4k3/8/8/8/K7 w - - 0 1` | b7b8q | b8=Q+ |
| Castling + Direct | `5k2/8/8/8/8/8/8/4K2R w K - 0 1` | e1g1 | O-O+ |
| Cross (White starts in check) | `4r3/8/8/1B5k/8/8/8/4K3 w - - 0 1` | b5e2 | Be2+: interposes on e-file and checks h5 |
| Cross contrast | same FEN | b5e8 | Bxe8+: captures checker, does not interpose; not Cross under approved rule |
| En passant + Direct | `8/4k3/8/3pP3/8/8/8/K7 w - d6 0 1` | e5d6 | exd6+ |
| Single SAN disambiguation + Direct | `8/8/8/8/4k3/8/8/KN1N4 w - - 0 1` | b1c3 | Nbc3+ |
| Double SAN disambiguation + Direct | `NK2N3/8/N3k3/8/8/8/8/8 w - - 0 1` | a8c7 | Na8c7+ |
| BMM + double disambiguation + capture | `7k/B3N3/6K1/8/3p4/8/8/B5B1 w - - 0 1` | a1d4 | Ba1xd4# |

Direct is verified compatible with Cross, single/double SAN disambiguation, and BMM; promotion and en passant can also carry capture bonus without making capture a second primary category. A move cannot be promotion+castling, promotion+en-passant, or castling+en-passant. Standard SAN single/double disambiguation cannot combine with promotion, castling, or en passant. Capture can coexist with promotion and SAN disambiguation. Other pairings remain unestablished, not presumed impossible.

### Remaining source gaps

Only material unresolved facts: exact mappings for commented secret Chessvolution names; mechanics declared only in broken/commented original card branches; the historical 13 score-goal / 9 engine-setting array mapping; and mechanics declared only in broken/commented original card branches. Do not reopen owner-approved values or substitute guessed content.


### Superseding owner decision: Glass capture and shatter (Dec 22, 2026, 21:00 Central)

The prior paid reconstruction cash-out decision is superseded. Captured Glass is returned normally with stable identity/modifiers. A 20% roll occurs only on an actual scoring check activation of a Glass participant. After a successful roll, test the actual resulting position with that exact piece removed. If White’s king would be attacked, cancel the removal and retain the piece fully intact; the roll remains consumed and the trace reports the exception. Otherwise remove/destroy immediately and keep chess.js, engine FEN, board IDs, saved state and replay/outcome aligned. Cross `Be2+` is a required safety-cancellation fixture.
