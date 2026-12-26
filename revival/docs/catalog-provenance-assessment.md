# Catalog provenance and competency assessment

## Reviewer disposition

**Initial assessment: not passed. Remediated read-only assessment: passed by Dot.** Dot independently checked the revised findings against original source, current snapshot, revival introduction commits, the seeded Boss selector, and save migration. This is a competence assessment only. It does not pass the game, certify playability, or authorize gameplay development. Development remains suspended until David explicitly authorizes it.

**Subsequent independent review: conditional competency pass.** David’s review identified the four deltas below. They are added here with source-grounded evidence and acceptance criteria; this addendum itself has not been independently reviewed by Dot. Do not read the earlier pass as a pass on these later findings. This is still documentation-only, and no gameplay work resumes pending Dot’s review and the narrow authorization described in the latest owner direction.

The reviewed implementation snapshot is [`e073ebc6ea9246369814329a9fde129cefbeb606`](https://github.com/L0gicia/Checkmate-The-Final-Game/tree/e073ebc6ea9246369814329a9fde129cefbeb606), on `restoration/original-vision`. Original source reference is [`4bfe289c38445ca845982475d43771054b87cb26`](https://github.com/L0gicia/Checkmate-The-Final-Game/tree/4bfe289c38445ca845982475d43771054b87cb26). The prototype pack/voucher work was introduced in [`b89922742575f3575406588bf9ec6894da155b1d`](https://github.com/L0gicia/Checkmate-The-Final-Game/commit/b89922742575f3575406588bf9ec6894da155b1d); subsequent market additions/corrections are in [`5021a15187cae93c90e8e4e8844025563fd070d6`](https://github.com/L0gicia/Checkmate-The-Final-Game/commit/5021a15187cae93c90e8e4e8844025563fd070d6). Source evidence and owner decisions are distinguished below. Owner decisions come from the parent conversation and are not claims about what the original source implemented.

### Pinned source map

- Original [`Pieces.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Pieces.cs#L122-L137) and [King/Pawn-through-King constructors](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Pieces.cs#L261-L312), [`MasterCard.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/MasterCard.cs#L14-L50) and [rarity/card factory](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/MasterCard.cs#L62-L128), [`Score.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Score.cs#L100-L127), and [`Modifiers.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Modifiers.cs#L17-L146) establish the original object/effect model and its limitations.
- Original [`Consumables.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Consumables.cs#L54-L405), [`Shop.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Shop.cs#L5-L89), and [`UserStats.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/UserStats.cs#L90-L141) are the catalog, Ticket/SkipTag, pack, offer, and capacity evidence.
- Original [`Tournament.cs`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/4bfe289c38445ca845982475d43771054b87cb26/Checkmate%20The%20Final%20Game/Chess%20Mechanics/Tournament.cs#L140-L146) has the historical target list; `:276–286` contains Crusader/Inquisition rules and is cited inline below.
- Reviewed snapshot [`anteRun.ts` scoring participation](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/roguelike/anteRun.ts#L217-L250), [shop registry and rarity](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/roguelike/anteRun.ts#L108-L180), [`fieldGuide.ts`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/roguelike/fieldGuide.ts#L18-L68), [`bosses.ts`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/roguelike/bosses.ts#L31-L43), [`save.ts`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/roguelike/save.ts#L100-L160), and [`main.ts`](https://github.com/L0gicia/Checkmate-The-Final-Game/blob/e073ebc6ea9246369814329a9fde129cefbeb606/revival/src/main.ts#L32-L45) are the implementation paths checked in the read-only assessment.

## Historical model and loop

The original code models pieces, Master Cards, and one-use consumables as different objects. `Pieces.cs:122–137` gives a piece a score vector plus separate Head, Edition, and Aura fields. `MasterCard.cs:24–35` gives a Master Card rarity, cost, scaling, and its own Aura field; `:130–137` clones that Aura. `Score.cs:100–121` attempts per-checker piece/Edition/Aura/Master Card ordering and a Red Head retrigger. The owner-approved modern order is in the current [`owner-approved-contract.md`](owner-approved-contract.md#superseding-owner-decision-restore-historical-piece-scoring): it is a product decision and does not certify the malformed original loop.

`UserStats.cs:90–109` declares separate two-slot consumable and shop counts; `:138–141` declares four checks and five Master Card slots. `Shop.cs:5–39` declares the 4/20/4/4 type weights, reroll base $5, two ordinary slots, and two random packs. `Consumables.cs:309–405` declares the five pack families and Normal/Jumbo/Mega size/price values. The original pack code is not type-correct: its `List<Consumables>` is populated with Master Cards and Pieces, so those family names do not establish a working typed selection transaction.

The source is incomplete and sometimes malformed. For example, `Game.cs:28–34` has an older 1/1.5/2 score scaling experiment; `Tournament.cs:140–146` has nine engine values and mismatched identifiers; `PointScore.cs:97–100` has empty detection helpers; and `Consumables.cs:236–299` comments out Tickets with empty effects. Historical names and attempted effects are evidence, not necessarily executable behavior. Owner-approved corrections supersede them where recorded.

## Classification key

- **Historical**: exact name or attempted effect appears in the pre-revival source. This does not imply the source implementation worked.
- **Owner-approved**: later explicit owner direction controls current intended behavior, even when it differs from source.
- **Unauthorized prototype**: introduced in revival/restoration without matching source evidence or an owner approval.
- **Unresolved**: source is absent, malformed, contradictory, or an owner decision has not specified the behavior.
- **Legacy-only**: retained to read/preserve saved state; it must not be presented as new catalog content merely because a reducer recognizes it.

## Live scoring and modifier ledger

### Additional independently verified findings

| Finding | Evidence and classification | Observable acceptance criterion (proposed; not run) |
|---|---|---|
| A King that moves to reveal a discovered check is removed from the scoring participants. | In the pinned snapshot, `scorePlayerCheck()` adds `move.to` for a discovered check, then filters every King out at `anteRun.ts:236–240`. The owner-approved rule says the moved participant remains in a discovered-check score; King base value is 4 (`owner-approved-contract.md:31,37`; current `army.ts:30`). Original `Score.cs:100–102` explicitly appends `Game.getWillBeMovedPiece` when not already involved. This is a current implementation deviation, not a missing historical value. | Proposed legal FEN `4k3/8/8/8/8/8/4K3/4R3 w - - 0 1`, White `Kd2` reveals the rook on e1 against the Black king on e8. Assert primary `Discovered Check`, participant trace contains the moved King exactly once at 4 chips and the rook exactly once at 5; level-1 result is `(30+4+5)×3 = 117`. Assert the King does not become a legal capture/target for any roster action. No interactive demonstration is recorded. |
| The current rarity model has no Legendary tier. | Original `MasterCard.cs:18–20,27,31–50,62–67` declares the Legendary collection, rarity value 3, a $20 constructor price, and invokes `createLegendary()`. Current `ShopRarity` and conditional weight objects at `anteRun.ts:170–175` contain only Common, Uncommon, Rare. This establishes a missing source-declared rarity category in the current model, not any distribution, eligible card, or frequency. The original rarity construction itself has misclassified cards and commented candidates; it is not a trustworthy distribution table. | Proposed registry/guide contract: represent the source-declared Legendary label and source $20 price where an exact source item is actually labeled rarity 3; do not create or assign a current Legendary offer from an inferred mapping. Assert no Legendary probabilities/weights are shown until owner/source evidence establishes them. No current generated Legendary card or UI result is claimed. |
| The Field Guide misstates historical names and pack provenance. | `fieldGuide.ts:20,59–62` supplies eight Chessvolution card names as each check category’s `previousNames`; source `Consumables.cs:204–227` names those cards, not previous names for the check categories. `fieldGuide.ts:51–53,64–68` presents current pack definitions as prototype/current content and says the browser “wires five original pack families”; current runtime families at `anteRun.ts:151–165` include revival-only `recruitment` and `strategy`, while original source `Consumables.cs:338–370` names MC, CC, Chaturanga, Piece, and CV. The latter source is malformed and does not prove working typed transactions. | Proposed rendered-guide assertions: Chessvolution names appear as source-named upgrades/candidates with explicit mapping evidence, never as previous check names. Mark source family names separately from revival family substitutions and clearly mark current implementations/prototypes/unresolved typed outputs. The actual guide has not been visually reverified in this docs-only pass. |
| Eligibility policy for owned or temporarily blocked offers was over-prescribed in the prior report. | Current code can leave owned/capacity-blocked items in `run.offers` and disable the corresponding button (`anteRun.ts:306–318`; `main.ts:846–857`). There is no owner decision establishing that such items must be excluded at generation. The earlier proposed negative test “no duplicate/unpurchasable offers” asserted a policy that was not established. | **Unresolved.** Do not require the generator to exclude already-owned or temporarily capacity-blocked items absent owner direction. Regardless of generation policy, verify visible disabled/reason state and that failed/invalid/cancelled purchase preserves cash, inventory, IDs, shop slot and RNG; successful purchase disappears only after commit. Decide pool exclusion separately. |

| Current behavior | Classification and exact evidence |
|---|---|
| Ten categories: Direct, Discovered, Double, Promotion, Castling, Cross, En Passant, singly disambiguated, doubly disambiguated, doubly-disambiguated Bishop capture mate. Current values/order are `checkScore.ts:16–27`. | **Owner-approved.** Exact profiles and priority are in `owner-approved-contract.md:14–31`. Historical source tables differ; see `Checkmate_Historical_GDD.md:64–70` and `:247–267`. |
| Capture as an independent +15 chips/+1 multiplier bonus per level; four White checks and 50 moves; scoring → mate/draw/quota → exhaustion. | **Owner-approved.** Current contract `owner-approved-contract.md:6–14`; source baseline differs or is incomplete. |
| Starter chips P/N/B/R/Q/K = 1/3/3/5/9/4. | **Owner-approved with source evidence.** Current `army.ts:30`; original `Pieces.cs` constructors (historical GDD `:247–252`). |
| Natural +25 chips; Laminated +10 additive multiplier. | **Owner-approved with source evidence.** Current `scoreEngine.ts:69–72`; original `Modifiers.cs:85–101`. Neither Aura is currently in normal item generation. |
| Glass ×3, 20% roll on each actual checking activation; cancellation if removal exposes White’s king; captured Glass returns normally. | **Historical base plus superseding owner decision.** Current contract `owner-approved-contract.md:48–50,74–85`; original `Modifiers.cs:17–41`. The paid reconstruction rule in older docs is superseded. The Princess is the only current normal generated card applying Glass. |
| Plastic +15 chips. | **Historical attempted effect, wired but not normally offered.** Original `Modifiers.cs:42–43`; current `scoreEngine.ts:67`. |
| `tempered` Edition +2 chips and “Tempered Rook” recruit, price $8. | **Unauthorized prototype.** Current `army.ts:31,35` and `anteRun.ts:125`; original Edition is Ancient (`Modifiers.cs:17–34`), whose vector/shatter attempt is different. “Tempered” is not the original Edition name. |
| Red Head retrigger. | **Historical name/effect plus owner-approved bounded ordering.** Original `Modifiers.cs:134–137`; current `scoreEngine.ts:169–170`; owner contract `:39–41,76–80`. |
| Purple Head on capture gives random Chaturanga consumable. | **Historical attempted behavior, unresolved operational pool.** Original `Modifiers.cs:124–133`; current held Sacrifice! is a no-op and is not newly offered (`anteRun.ts:34,566`). |
| Blue Head awards a random visible Chessvolution card at Game End; Gold Head adds $3 at Game End. | **Historical candidates, not implemented or generated.** Original `Modifiers.cs:138–146`; current `PIECE_HEADS` only has Purple/Red (`scoreEngine.ts:73`). |

## Master Cards

The original common-card constructor sets rarity 0 to Common and base price $4 (`MasterCard.cs:31–50`). True Knight is declared Common at `:75` and adds +30 on a checking Knight at `:213–216`; True Rook is declared Common at `:78` and adds +20 on a checking Rook at `:225–228`.

| Current ID/name | Price, rarity, target, effect, status |
|---|---|---|---|
| `rook-tempering` / The True Rook | $4. **Source rarity Common; current `offerRarity()` incorrectly says Uncommon** because it classifies every `piece-bonus` as Uncommon (`anteRun.ts:284–287`). Checks by a Rook add +20 in the live scorer (`scoreEngine.ts:161`). **Historical and source-backed.** |
| `knight-drill` / The True Knight | $4. **Source rarity Common; current offer incorrectly says Uncommon** for the same rule. Checks by a Knight add +30 (`scoreEngine.ts:162`). **Historical and source-backed.** |
| `file-scholar` / File Scholar | $6, currently Uncommon, +2 multiplier on discovered checks (`scoreEngine.ts:78,163`). **Unauthorized revival prototype**; no source name/effect found. |
| `capture-focus` / Capture Focus | $6, currently Uncommon, ×1.5 chips on capture checks (`scoreEngine.ts:79,164`). **Unauthorized revival prototype**; no source name/effect found. |

`MasterCardInstance` stores only `{id, cardId}` (`anteRun.ts:49`), so the original per-instance Aura field is not represented. This is a known fidelity gap, not a reason to invent Aura rolls.

Strategy wrappers are not original consumables. `Strategy: Rook Tempering` and `Strategy: Knight Drill` descriptions claim +2 chips (`anteRun.ts:42–43`), but using them adds the True Rook/Knight Master Card, whose live effect is +20/+30. `pieceChipBonus()` returns +2 for those IDs (`anteRun.ts:253–256`) but has no live caller; `soloMove.ts` passes only permanent run bonuses and the scorer applies the Master Card directly. This dead helper and the wrapper text are internally contradictory. File Scholar/Capture Focus wrappers lead to the unsupported effects above.

## Consumable IDs and aliases

Normal-shop generation is `SHOP_OFFERS` (`anteRun.ts:118–126`); pack generation comes from `eligiblePackConsumables()` (`:159–165`). Save validation accepts every `CONSUMABLE_DEFINITIONS` key (`save.ts:25,285`) and reducers can still use many legacy IDs. Current definitions and actual status:

| Held ID(s) | Effect/availability | Classification |
|---|---|---|
| `Chessvolution: Chaturanji Study` | $4 regular offer or Chessvolution pack; raises Direct Check one level. | **Historical name/mapping** (`Consumables.cs:204–206`), current display adds “Study”; price/rareness not established in source. |
| `Chessvolution: Chaturanga Study` | $4 regular offer or Chessvolution pack; raises independent Capture bonus one level. | **Historical name; owner-approved Capture bonus interpretation.** Source name/index `Consumables.cs:205–207`; price/rareness not established. |
| `Chessvolution: Courier Chess Study` | $4 regular offer or pack; raises Double Check. | **Historical name/mapping**, source `:206–207`; price/rareness unresolved. |
| `Chessvolution: Shatranj Study` | $4 regular offer or pack; raises Discovered Check. | **Historical name/mapping**, source `:209–215`; price/rareness unresolved. |
| `Chessvolution: Xiangqi Study` | $4 regular offer or pack; raises Promotion Check. | **Historical name/mapping**, source `:212–215`; price/rareness unresolved. |
| `Chessvolution: Shogi Study` | $4 regular offer or pack; raises Castling Check. | **Historical name/mapping**, source `:212–215`; price/rareness unresolved. |
| `Chessvolution: Makruk Study` | $4 regular offer or pack; raises Cross Check. | **Historical name/mapping**, source `:212–215`; price/rareness unresolved. |
| `Chessvolution: Sittuyin Study` | $4 regular offer or pack; raises En Passant Check. | **Historical name/mapping**, source `:212–215`; price/rareness unresolved. |
| `Chessvolution: Chaturanga` | Legacy alias; raises both `Capture Bonus` and `Capture Check` keys. Not a normal offer. | **Historical name, legacy representation only.** The duplicate key behavior is not a second approved level. Reducer `anteRun.ts:634–641`. |
| `Chessvolution: Singly Disambiguated Check Study` | Legacy category-string alias; still raises that category if held. | **Legacy-only revival alias**, not source card identity. Owner-approved source name is Grant Acedrex; secret offer eligibility is unimplemented (`owner-approved-contract.md:87`). |
| `Chessvolution: Doubly Disambiguated Check Study` | Same legacy behavior. | **Legacy-only revival alias**, not source card identity. Owner-approved source name is Short Assize; offer eligibility unresolved. |
| `Chessvolution: Doubly Disambiguated Bishop Capture Mate Study` | Same legacy behavior. | **Legacy-only revival alias**, not source card identity. Owner-approved source name is Tamerlane; offer eligibility unresolved. |
| `Chaturanga: The Princess` | $4 regular offer and sole Chaturanga pack content; applies Glass to eligible non-king with empty Edition slot. | **Historical name/effect**, source `Consumables.cs:140,173–174`; price and regular-market rarity are unresolved. Current reducer/UI allow live-turn use although registry says shop. |
| `Chaturanga: Direct Study` | Not normal generated; Direct Check level +1 when used. | **Unauthorized revival prototype**, introduced in revival study work (`7dc1586`, later `5021a15`). |
| `Chaturanga: Capture Study` | Not normally generated; reducer is a no-op because `Capture Check` is not a primary category. | **Unauthorized revival prototype**, functionally unavailable. |
| `Chaturanga: Knight Drill` | Not normally generated; permanent +2 chips to checking Knights. | **Unauthorized revival prototype**, no matching source name/effect. |
| `Chaturanga: Tempered Training` | Not normally generated; applies Tempered +2 chips. | **Unauthorized revival prototype**, no matching source name/Edition. |
| `Chaturanga: Laminated Polish` | Not normally generated; applies Laminated Aura +10 multiplier. | **Unauthorized revival wrapper** around an owner-approved Aura, but no matching source consumable. |
| `Cards of Chess: Deja Vu` | Cards of Chess pack; applies Red Head to eligible piece. | **Historical name/effect**, source `Consumables.cs:81–82`; owner-approved mapping. |
| `Cards of Chess: Greed` | Cards of Chess pack; destroys three eligible deployed non-kings, pays $25 total once. | **Historical name plus explicit owner correction** to source’s per-loop payout defect. Current reducer `anteRun.ts:575–593`. |
| `Cards of Chess: Apocalypse` | Cards of Chess pack; creates two distinct copies at legal vacant setup squares atomically. | **Historical name plus owner-approved modern placement/identity rules**, source `Consumables.cs:85–89`. |
| `Cards of Chess: Sacrifice!` | Old saves can retain it; current use returns unchanged and does not consume it. Not offered. | **Historical name/mapping**, effect incomplete until Purple capture reward pool is resolved (`Consumables.cs:76–78`; `anteRun.ts:566`). |
| `Cards of Chess: Sacrifice Pair` / `Sacrifice Trio` | Reducer rejects reserve-only action and retains card. Not generated. | **Unauthorized revival names/payouts**; reserve system conflicts with owner’s no-reserve rule. |
| `Recruitment: Tempered Rook` | Strategy/recruitment pack and regular $8 offer; when held, recruits a Tempered Rook to setup square. | **Unauthorized revival wrapper/product**, linked to `TEMPERED_ROOK`. |
| `Recruitment: Reserve Knight` | Rejected/held; reserve pieces prohibited. | **Unauthorized revival-only name**, not source-supported. |
| `Strategy: Rook Tempering` / `Strategy: Knight Drill` | Strategy pack; on use, adds True Rook/Knight Master Card. Descriptions say +2 although scorer adds +20/+30. | **Unauthorized revival wrappers** around source cards. |
| `Strategy: File Scholar` / `Strategy: Capture Focus` | Strategy pack; on use, add unsupported Master Cards. | **Unauthorized revival wrappers and effects.** |

The original Cards of Chess catalog also names Talent, Gold, Royalty, Double Trouble, Cassia the God of Chess, and Ascension (`Consumables.cs:54–117`). Current normal pack pool excludes them. Some source branches are commented or contradictory; they remain **source candidates, not approved working content**. Original Chaturanga names include The Copier, The Prodigy, The Wheat and Chessboard Problem, Sissa the Inventor, King Shirham, The Turk, Spanish Royal Coffers, Swiss Gold Reserves, The Gambler, The Princess, Time, Pollution, and Magnetic (`Consumables.cs:121–187`). Only The Princess is in the current normal pool. Do not infer the absent names’ mechanics/prices from revival analogies.

## Tickets, packs, shop eligibility, and payouts

### Tickets

Current “Voucher” offers are Savings Mark ($6, +$1 to the old interest cap) and Match Purse ($1, +$3 next successful cash-out), both in `anteRun.ts:127–139`; both are **revival prototypes**. Original `Tickets` is commented out and has empty `effects()` (`Consumables.cs:236–299`). Owner says Match Purse was not created and that these effects must not be treated as approved. Owner’s later requirement calls the system **Ticket**, wants a new Ticket offer per ante, stable/sold through the ante’s three shops and rerolls, and generated in the shop before Your Friend. Current `leaveShop()` draws the next Ticket only while exiting a shop (`anteRun.ts:705–718`), while `main.ts:872–885` displays it only in the Shop. Thus next-ante Ticket does not appear before Your Friend. Ante 1’s pre-Friend shop timing remains unspecified. Current behavior and effects are not approval.

The commented source names thirteen T1→T2 pairs: Collector→Commissioner; Copier→Emulator; Time Machine→Skynet’s Time Displacement Equipment; Cryogenics→Ice Age; Backend→Hacker; Distributor→Manufacturer; Glutton→Stasher; Chess Psychic→Check Theorist; Check-thusiast→Mate-thusiast; Move-thusiast→Pawn-thusiast; Empty Score Sheet→Prodigy from the Ashes; Trader→Corporate; The Disabler→The Crippler (`Consumables.cs:260–290`). These are historical *names and intended upgrade pairings only*: the enclosing class is commented and `effects()` is empty. None authorizes current Savings Mark/Match Purse effects or a new effect mapping.

### Packs

Original families: `MC`, `CC`, `Chaturanga`, `Piece`, `CV` (`Consumables.cs:338–370`). Current family IDs are `recruitment`, `strategy`, `chessvolution`, `chaturanga`, `cards-of-chess` (`anteRun.ts:22,151–165`). Recruitment/Strategy are **unauthorized substituted families**; they replace typed Piece/Master Card families. Two protected pack slots and size/price values match source declarations. Current fresh packs use `eligiblePackConsumables()`, while legacy-size slots use `reveals` pairs (`anteRun.ts:493–510`). The `reveals` definitions and legacy family prices are revival data.

| Current family | Fresh eligible contents and status | Legacy reveal/status |
|---|---|---|
| recruitment | Tempered Rook only; **prototype** | Tempered Rook / Reserve Knight; both **prototype** |
| strategy | Four Strategy wrappers; **prototype** | File Scholar / Capture Focus / Rook Tempering / Knight Drill; **prototype** |
| chessvolution | Eight source-named study consumables; **historical names**, current $4 offer price not sourced | Four configured pairs, but fresh path draws from all eight |
| chaturanga | The Princess only; **source-backed effect**, no source pack family price beyond pack-size declaration | Princess duplicated in pair; fresh path draws from one-item pool |
| cards-of-chess | Deja Vu, Greed, Apocalypse; **source/owner-supported subset** | Two configured pairs; fresh path draws from three-item pool |

`ProtectedPackSlot.offers` is typed `Consumable[]`, and both `buyPack()` and the UI disable all packs when held consumable capacity is insufficient (`anteRun.ts:25,493–528`; `main.ts:895`). Selection then routes every family to the held consumable hand. That prevents Master Card/Piece types from being represented and wrongly blocks those purchases on consumable capacity. Historical pack code itself is not type-correct, so a faithful replacement needs an owner-authorized typed contract. Current choose-one selection cannot replace the tentative choice without deselecting; selected card is only transferred on Confirm. Opened packs are charged once, and Skip currently gives no refund.

### Shop rarity and eligibility

Original type weights are Piece 4, Master Card 20, ChessEV 4, Chaturanga 4 (`Shop.cs:7–10`). Current type weights match (`anteRun.ts:172`). Rarity weights 70/20/10 etc. and current `offerRarity()` assignments (`anteRun.ts:173–175,284–287`) have no source distribution. The two historically Common True cards are misclassified Uncommon. `fieldGuide.ts:45` renders the raw weights as percentages (4%, 20%, 4%, 4%), totaling 32% instead of normalized probabilities.

`offersForShop()` selects from the static `SHOP_OFFERS` array and removes only already-chosen entries for that shop (`anteRun.ts:306–318`). It does not filter already-owned cards, full Master Card/consumable capacity, or full roster. `main.ts:846–857` disables several such actions, but this observation does not establish whether the generator should exclude them. Some blocked controls do not explain why: for example, a full held-consumable hand uses the generic Buy label while disabled. The owner-approved requirement is accurate, non-mutating blocked feedback; generation exclusion remains unresolved.

### Skip and match cash

Original `SkipTag` is commented out and has no effect (`Consumables.cs:300–308`). Current ordinary skip awards a seeded $1–$5 only after the player clicks; it is provisional (`anteRun.ts:721–727`). Owner now requires a stable, predetermined actual reward shown before choice. Boss skip is rejected. No source-supported skip reward catalog is established.

Current `BASE_PAYOUTS=[5,7,9]` and unused-move formula are in `anteRun.ts:110,439–447`; no matching original formula was located in reviewed source. `Tournament.cs:216–225` has $15 regular and $25 final Boss prize fields, but not a demonstrated runtime payout. Interest is explicitly superseded by latest owner decision: $1 per full $5 held, cap $5. Do not infer other economy changes from that correction.

## Run seed, Boss, naming, migration

- Fresh default startup initializes `run = createAnteRun(undefined, 'prep')` (`main.ts:32`); the function default is fixed `'checkmate-default-seed'` (`anteRun.ts:321`). `startSoloRun()` later uses `crypto.randomUUID()` (`main.ts:430–433`). The initial fresh ordinary run therefore is not random under current code. New requirement: every fresh ordinary run gets a genuinely random seed.
- Boss is stored in run state at creation and held through an ante; current selection does not expose future identities. This aligns with stable current Boss/no-future reveal requirement. However `bossForOrdinal()` offsets using `BOSS_REGISTRY.length` (5) instead of playable pool length (2) (`bosses.ts:31–40`). Dot independently reproduced seed `audit-0`: ordinals 0–5 = Inquisition, Crusader, Crusader, Inquisition, Crusader, Crusader. The claimed no-repeat-per-pool-cycle property fails at ordinal 4/5. Existing `bosses.test.ts:32–36` covers only first two.
- Current encounter labels are Small Blind/Big Blind/Boss Blind (`anteRun.ts:10`, `progression.ts:4`). Owner explicitly directs Your Friend → Your Enemy → current named Boss. The reviewed original `Tournament.cs`/C# sources did not contain these phrases; this is owner-approved presentation language, not an original-source quote.
- Owner says Ticket is generated in the shop before Your Friend. Current next-ante Ticket is drawn on shop exit and becomes visible only in a later shop. Ante 1’s pre-Friend shop timing remains unresolved; do not silently create a new phase.
- `migrateRunData()` fabricates Savings Mark as fallback Ticket ID (`save.ts:110`). Old saves lacking `packSlots` get a second pack family selected from today’s pool (`save.ts:141–156`), which can create Strategy/Recruitment offers. These are migration-generated prototype content, not merely preserved saved IDs.
- Existing saved consumables/offers accept all current definition IDs (`save.ts:25,33–47,285`). Do not silently rewrite old IDs, grant effects, or discard user-held state. New-generation eligibility and legacy preservation need separate tests.

## Prototype lineage and test-confidence problems

The report’s reviewed snapshot is e073. Revival history traces Strategy pack family and Match Purse into `b899227`; the market additions/fixes are in `5021a15`. Savings Mark is present by `ad2b345`; Master Card scoring prototypes by `cf0df70`; study prototypes by `ad2b345`/`7dc1586`; Tempered Rook by `4e73005`. None of these revival commits establishes historical authority.

Existing tests often verify parity with the current registry, not fidelity to source/owner authority:

- `tests/fieldGuide.test.ts:18–42` checks that every current definition/offer/voucher appears in the guide and asserts both prototype Ticket offers and current pack/content configuration.
- `tests/anteRun.test.ts:189–219` asserts all five current pack families and Match Purse behavior; it does not assert the original five typed families or source rarity.
- `tests/devConsumableBench.test.ts:17–84` checks exact outcomes for 22 reducer-backed actions, including unsupported prototypes. Passing means code runs as written, not that the item is authorized.
- `tests/bosses.test.ts:32–36` title/assertion overstates no-repeat coverage; it checks the first two outputs only.
- Save tests accepting `validOffer()` or `consumableIds` demonstrate serialization compatibility, not approval for new generation.

## Authority-anchored acceptance matrix (proposed; not run)

| Area | Positive observation required | Negative/edge observation required | Authority |
|---|---|---|---|
| Fresh run/seed | Empty-save first ordinary run obtains distinct fresh seed; saved reload preserves exact seed/current Boss. | No initial fallback to constant seed; no reroll on reload. | Latest owner clarification; current `main.ts:32,430–433`; `anteRun.ts:321`. |
| Boss draw | Current Boss visible before Your Friend, stable across reload and three encounters; no future Boss shown. | Consecutive two-item pool cycles have no repeated pair member. `audit-0` ordinal 4/5 catches current failure. | Owner rule; source Crusader/Inquisition `Tournament.cs:276–286`; selector `bosses.ts:31–40`. |
| True Rook/Knight | Source offer Common/$4; legal checking Rook adds exactly +20, Knight +30 in trace. | No Uncommon classification or +2 wrapper claim. Do not impose a pool-exclusion rule for owned/full inventory without owner decision; blocked transaction must preserve state and explain why. | `MasterCard.cs:31–50,75,78,213–228`; current button state `main.ts:846–857`. |
| Eight ordinary Chessvolution names | Each individually raises only its mapped category once; Chaturanga raises independent Capture bonus. | No undiscovered secret or legacy category alias in normal generation absent approval. | `Consumables.cs:204–227`; owner-approved Capture bonus. |
| Princess/Deja Vu/Greed/Apocalypse | Glass target, Red target, exactly 3 unique non-kings +$25 once, and two distinct legal clones atomically. | Invalid target, duplicate event, unsafe lineup, no capacity: no charge/card/RNG/roster mutation; Sacrifice! remains disabled/no-op until resolved. | `Consumables.cs:76–89,140,173`; owner decisions. |
| Packs | Price normal/jumbo/mega correctly and route output to family’s real object type; two pack IDs remain stable. | Full held consumable hand does not block Master Card/Piece packs; invalid selection does not charge twice; no wrapper families in fresh generation. | `Consumables.cs:309–405`, modern no-reserve contract, owner pack UI rules. Typed Master Card/Piece behavior requires owner-approved interpretation because source is malformed. |
| Offer pool/rarity | Source/owner-supported offer type and source-declared rarity/price are represented accurately; Common True cards remain Common; the original Legendary tier is represented as a category without inferred distribution. | No unsupported prototypes are newly offered. **Do not assert** that owned/capacity-blocked offers must be removed from the pool until eligibility policy is approved. Any disabled/rejected transaction preserves state and explains why. | `Shop.cs:5–89`; original `MasterCard.cs:14–50,62–67`; current `anteRun.ts:170–175,284–303`. Conditional rarity weights, Legendary population/odds, and owned/full-capacity generation policy remain unresolved. |
| Ticket | Correctly named Ticket appears in shop before Your Friend, refreshes each ante, stable/sold across three shops/rerolls/reload. | Do not run unauthorized Savings Mark/Match Purse effects; clarify Ante 1 pre-Friend shop and approved Ticket candidates/effects. | Owner clarification; `Tickets` source commented/empty at `Consumables.cs:236–299`. |
| Skip | Actual stable reward shown before choice and identical amount awarded once. | Duplicate event no extra award; Boss skip unchanged. | Owner UX/product clarification; original SkipTag commented/empty `Consumables.cs:300–308`. |
| Economy | Interest `min(5, floor(heldCash/5))` before payout. | Do not infer unresolved base/unused-move payout or Ticket effects. | Latest owner clarification; current `anteRun.ts:113–116` is obsolete. |
| UI transactions | Choose-one tentative selection replaces; multi-select remains explicit; inspection does not commit; completed purchases disappear. | Failed/cancelled purchase keeps exact offer; no automatic refill before authorized reroll/refresh. | Owner UX clarifications; current `main.ts:775–780,846–858,872–896`. |

## Correction sequence and remaining backlog

1. Keep implementation suspended until Dot independently reviews this addendum and the owner authorizes a narrow next task.
2. Keep all unresolved choices marked unresolved. They need owner input only when a proposed implementation depends on them; they must not be used to justify guesses or hold up independently testable, already-approved behavior.
3. For any later authorized implementation, write source/owner-anchored failure-first behavioral tests, including the King-discovered check case above; do not change registry-parity tests to make unsupported content appear valid.
4. Separate source-declared rarity categories from offer membership and conditional probabilities; represent Legendary only where a source item’s rarity is explicit, and do not infer appearance odds.
5. Correct guide provenance through exact source-backed labels and a rendered projection test. Keep newly generated content to the approved/source-backed whitelist while preserving old saves without granting invented effects.
6. Keep selection, setup, play, cash-out, shop, and pack interactions distinct. Verify typed output and affordability separately, with action feedback and idempotent transactions. Keep the owner-described UI and responsive/accessibility work bounded to the acceptance criteria above.
7. After each exact checkpoint, preserve the existing evidence matrix’s separation of unseeded UI, controlled fixture, and automated evidence. A dev fixture cannot close the natural-cycle gate. Do not publish or update protected branches as part of the documentation correction.

The same pending UX acceptance includes: inspect consumables from their own hand by hover/focus or non-consuming tap; inspect pack offers before an explicit confirm, with a choose-one selection replacing its previous tentative selection; successful purchases vacate their slots until an authorized refresh; show the actual predetermined skip reward before the choice; reveal only the current ante’s Boss at its start and preserve it through reload; keep Master Card acquisition/manual order instead of sorting by name/effect; and keep the developer command/test surface out of normal production and ordinary saves. These are owner requirements, not historical mechanics.

## Checkpoint boundary

Dot’s earlier independent PASS applies only to the remediated assessment before David’s four additional findings. This addendum and the related contract/matrix changes require independent Dot review. No gameplay, test code, assets, builds, protected branches, or public artifacts are changed here. Work remains stopped until that review and the next explicit narrow authorization.
