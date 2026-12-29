# Catalog provenance and competency assessment

## Reviewer disposition

**Initial assessment: not passed. Remediated read-only assessment: passed by Dot.** Dot independently checked the revised findings against original source, current snapshot, revival introduction commits, the seeded Boss selector, and save migration. This is a competence assessment only. It does not pass the game, certify playability, or authorize gameplay development. Development remains suspended until David explicitly authorizes it.

**Subsequent independent review: conditional competency pass.** David’s Dec 25 Central review identified the four deltas below. They are added here with source-grounded evidence and acceptance criteria; this addendum itself has not been independently reviewed by Dot. Do not read the earlier pass as a pass on these later findings. This is still documentation-only, and no gameplay work resumes pending Dot’s review and the narrow authorization described in the latest owner direction.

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
| A King that moves to reveal a discovered check is removed from the scoring participants. | In the pinned snapshot, `scorePlayerCheck()` adds `move.to` for a discovered check, then filters every King out at `anteRun.ts:236–240`. The owner-approved rule says the moved participant remains in a discovered-check score; King base value is 4 (`owner-approved-contract.md:31,37`; current `army.ts:30`). Original `Score.cs:100–102` explicitly appends `Game.getWillBeMovedPiece` when not already involved. This is a current implementation deviation, not a missing historical value. | Proposed legal FEN `4k3/8/8/8/8/8/4K3/4R3 w - - 0 1`, White `Kd2` reveals the rook on e1 against the Black king on e8. Assert primary `Discovered Check`, participant trace contains the moved King exactly once at 4 chips and the rook exactly once at 5; level-1 result is `(30+4+5)×3 = 117`. Preserve ordinary legal King selection/movement; the negative assertion is only that the King cannot be captured/destroyed or made an unauthorized consumable target. No interactive demonstration is recorded. |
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
| Purple Head on capture gives random Chaturanga consumable. | **Source-backed and implemented.** Original `Modifiers.cs:124–133`; actual Black capture commits one draw from the eligible Chaturanga pool in the separate saved `head-capture` stream. Full hand skips without a draw. |
| Blue Head awards a random visible Chessvolution card at Game End; Gold Head adds $3 at Game End. | **Source-backed and implemented.** Original `Modifiers.cs:138–146`; Blue draws once per surviving live White Blue Head in stable piece-ID order from eligible visible Chessvolution cards before cashout, using separate saved `head-win` stream. Gold Head remains mapped to Cards of Chess Gold. |

## Master Cards

The original common-card constructor sets rarity 0 to Common and base price $4 (`MasterCard.cs:31–50`). True Knight is declared Common at `:75` and adds +30 on a checking Knight at `:213–216`; True Rook is declared Common at `:78` and adds +20 on a checking Rook at `:225–228`.

| Current ID/name | Price, rarity, target, effect, status |
|---|---|---|---|
| `rook-tempering` / The True Rook | $4. **Source rarity Common; current `offerRarity()` incorrectly says Uncommon** because it classifies every `piece-bonus` as Uncommon (`anteRun.ts:284–287`). Checks by a Rook add +20 in the live scorer (`scoreEngine.ts:161`). **Historical and source-backed.** |
| `knight-drill` / The True Knight | $4. **Source rarity Common; current offer incorrectly says Uncommon** for the same rule. Checks by a Knight add +30 (`scoreEngine.ts:162`). **Historical and source-backed.** |
| `file-scholar` / File Scholar | $6, currently Uncommon, +2 multiplier on discovered checks (`scoreEngine.ts:78,163`). **Unauthorized revival prototype**; no source name/effect found. |
| `capture-focus` / Capture Focus | $6, currently Uncommon, ×1.5 chips on capture checks (`scoreEngine.ts:79,164`). **Unauthorized revival prototype**; no source name/effect found. |

`MasterCardInstance` now stores an optional validated `auraId` per owned card. Natural, Laminated, and Rainbow score once in the whole-check card phase for whole-check abilities; Aura identity is not copied with a terminal scoring descriptor. Cross-phase ordering for repeated per-piece abilities and any random acquisition/application policy remain gated rather than inferred.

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
| `Cards of Chess: Sacrifice!` | Cards of Chess pack; applies Purple Head to an owned nonking with empty Head slot. | **Source-supported live effect.** `Consumables.cs:64,77–78` maps the item; `Modifiers.cs:124–133` specifies actual capture reward. The existing eligible Chaturanga pack pool is the random output set; full capacity leaves inventory and RNG unchanged. |
| `Cards of Chess: Talent` | Cards of Chess pack; applies Blue Head to an owned nonking with empty Head slot. | **Source-supported live effect.** `Consumables.cs:66,79–80` maps the item; `Modifiers.cs:138–140` specifies visible Chessvolution reward at game end. Each surviving head grants one card on genuine win, before cashout. |
| `Cards of Chess: Sacrifice Pair` / `Sacrifice Trio` | Reducer rejects reserve-only action and retains card. Not generated. | **Unauthorized revival names/payouts**; reserve system conflicts with owner’s no-reserve rule. |
| `Recruitment: Tempered Rook` | Strategy/recruitment pack and regular $8 offer; when held, recruits a Tempered Rook to setup square. | **Unauthorized revival wrapper/product**, linked to `TEMPERED_ROOK`. |
| `Recruitment: Reserve Knight` | Rejected/held; reserve pieces prohibited. | **Unauthorized revival-only name**, not source-supported. |
| `Strategy: Rook Tempering` / `Strategy: Knight Drill` | Strategy pack; on use, adds True Rook/Knight Master Card. Descriptions say +2 although scorer adds +20/+30. | **Unauthorized revival wrappers** around source cards. |
| `Strategy: File Scholar` / `Strategy: Capture Focus` | Strategy pack; on use, add unsupported Master Cards. | **Unauthorized revival wrappers and effects.** |

The original Cards of Chess catalog also names Talent, Gold, Royalty, Double Trouble, Cassia the God of Chess, and Ascension (`Consumables.cs:54–117`). Current normal Cards of Chess pack pool excludes Double Trouble, Royalty, and Ascension. Double Trouble's described duplicate-and-destroy intent is source-visible, but the branch calls an unresolved `MasterCard.Add` and then resets the hand to a new empty list; its clone routine copies `scaling` by reference and also copies Aura/disabled fields. The revival now represents Master Card Aura identity, but independent progress-copy behavior and Aura-copy timing remain unestablished, so Double Trouble is deferred. Original Chaturanga names include The Copier, The Prodigy, The Wheat and Chessboard Problem, Sissa the Inventor, King Shirham, The Turk, Spanish Royal Coffers, Swiss Gold Reserves, The Gambler, The Princess, Time, Pollution, and Magnetic (`Consumables.cs:121–187`). The Prodigy is now in the existing Chaturanga pack pool and draws one item from eligible implemented Master Pack outputs. No standalone price or new odds are inferred.

### Piece Pack and Chaturanga Pollution

`Consumables.cs:320–403` declares Piece Pack as one of the five source pack families and assigns the shared Normal/Jumbo/Mega sizes and prices. The source samples its piece registry uniformly with replacement. Revival uses a deliberately narrower browser-game pool of P/N/B/R/Q, excludes fairy pieces and a second King, then places chosen pieces directly on distinct legal vacant setup squares. The current browser legal-move, army, save and UI paths do not expose fairy types; the exact pinned Fairy-Stockfish source does directly support all 14 source movement strings as recorded in `fairy-piece-capabilities.md`. This is a source-backed family with a documented integration boundary, not a new piece price or reserve mechanic. Choice generation does not filter capacity; actual selection/placement validates capacity and setup legality atomically, and skip remains available.

`Consumables.cs:178–179` gives Pollution the Plastic edition effect. Revival exposes it in the existing Chaturanga pack pool only, targeting an owned non-King with no current Edition and using the existing Plastic scoring bonus. No historical standalone price is claimed. Save schema 23 persists typed Piece Pack offers and choices and migrates the previous schemas.

### Ancient, Magnetic, and Rainbow modifier checkpoint

Original `Modifiers.cs:12–53,60–88` supports Ancient Edition, Magnetic Edition, Rainbow Aura, Metal Edition, and Gold Edition. Ancient doubles each participating activation's chips and has an independent 20% shatter roll. A successful roll permanently destroys the piece only if its removal leaves the White King safe; the current activation completes first, and Red Head can add a later activation/roll. Its mutation is versioned alongside Glass in save schema 25. Shatter Insurance and Crystal Resonance remain Glass-only; Shattered Crown counts actual permanent destruction from either Glass or Ancient. The Wheat and Chessboard Problem applies Ancient through the existing Chaturanga pack only, to a nonking with an empty Edition slot; no standalone price is inferred.

## Source-backed Metal and Gold modifiers

The source values are `Modifiers.cs:19–23` (Metal +$4; Gold Edition +$3) and `Modifiers.cs:121,144–146` (Gold Head +$3 win effect and +$4 value). `Consumables.cs:135–136,161–164` maps Chaturanga King Shirham to Gold Edition and The Turk to Metal Edition. `Consumables.cs:67,83–84` maps Cards of Chess Gold to Gold Head. The three consumables were added only to their existing source families; no standalone offer, new odds, or new family was created.

Metal applies ×2 once per distinct surviving live White Metal piece in a whole-check-adjacent in-hand phase after all checker and Red Head activations and before whole-check Master Cards. Gold Edition and Gold Head each add $3 per surviving live White piece at genuine encounter win, as separate named cash-out lines collected once. Neither pays on draw, skip, or loss; dead, captured, or sold pieces do not pay. Save schema 25 preserves the receipt and migrates schema 24/older cashout records with zero new lines. Rainbow Aura's exact ×1.5 multiplier ratio is directly tested.

Magnetic adds +3 multiplier per participating activation and Rainbow multiplies the activation multiplier by ×1.5 in the existing Aura phase. Existing purchase-value logic reflects source add-ons of +$3 for Ancient and +$4 for Magnetic/Rainbow, without changing base prices. Double Stamp repeats Natural or Laminated only; Rainbow neither receives a repeat nor consumes first-eligible-use state. David's Dec 29 owner correction resolves the applicator mapping: Chaturanga: Magnetic applies Magnetic; The Gambler applies Glitched. It does not change either Edition's source behavior or numeric identity.

### Glitched Edition transaction checkpoint

Original `Modifiers.cs:17–24,46–55` independently rolls 1-in-25 for +$15 and 1-in-25 for +30 additive multiplier on each eligible White checker activation. The revival uses separate deterministic roll domains keyed by the committed move transaction, encounter, stable piece ID, and activation number; a surviving Red Head retrigger receives a second independent pair. The score preview is pure, and only the committed scored-check transaction applies an earned $15 to cash. Each roll is traced, cash is kept separate from capture income, and the earned line is visible in cashout without being paid twice. Nonchecks and suppressed checks do not roll. Glitched adds +$5 to source piece purchase value. By Dec 29 owner-approved semantic mapping, The Gambler applies this existing Edition through the Chaturanga family; no new standalone price or odds were introduced.

### Gambler and Magnetic Chaturanga applicators — Dec 29 owner correction

The original `Consumables.cs` contains conflicting numeric Edition indices for these two named entries. David explicitly approved the semantic name mapping: The Gambler → existing Glitched Edition; Magnetic → existing Magnetic Edition. The Edition definitions were not swapped or modified. Both are now live targeted Chaturanga consumables, not standalone shop offers; eligible random Chaturanga rewards use the same existing pool. Each targets one owned deployed non-King with an empty Edition slot and uses the existing atomic held-ID transaction. Prep, shop, or a stable White turn are allowed; move/check counters remain unchanged. This is an owner-approved applicator mapping and does not claim the commented historical code had a working transaction.

### Remaining source-named consumables in this cohort

Royalty's commented code only sketches destroying a random non-King and adding a modified Queen and Rook. Modifier source/odds, placements, capacity/atomicity, and timing are not established, so it remains gated. Double Trouble's source branch is internally inconsistent, and clone semantics for persistent progress/Aura/disabled state are unresolved; it remains gated. No new ordinary offer, price, random pool, or effect was inferred for either.

## Tickets, packs, shop eligibility, and payouts

### Tickets

Current “Voucher” offers are Savings Mark ($6, +$1 to the old interest cap) and Match Purse ($1, +$3 next successful cash-out), both in `anteRun.ts:127–139`; both are **revival prototypes**. Original `Tickets` is commented out and has empty `effects()` (`Consumables.cs:236–299`). Owner says Match Purse was not created and that these effects must not be treated as approved. Owner’s later requirement calls the system **Ticket**, wants a new Ticket offer per ante, stable/sold through the ante’s three shops and rerolls, and generated in the shop before Your Friend. Current `leaveShop()` draws the next Ticket only while exiting a shop (`anteRun.ts:705–718`), while `main.ts:872–885` displays it only in the Shop. Thus next-ante Ticket does not appear before Your Friend. Ante 1’s pre-Friend shop timing remains unspecified. Current behavior and effects are not approval.

The commented source names thirteen T1→T2 pairs (`Consumables.cs:260–290`), but the enclosing class is commented and `effects()` is empty, so historical source establishes names/pairing only. David confirmed eleven purpose directions Dec 26, 2026 (12:55–12:57 PM Central), and reaffirmed Collector → Commissioner Dec 27 at 8:53 PM: Time Machine → Skynet (ante rewind); Check-thusiast → Mate-thusiast (extra checks); Move-thusiast → Pawn-thusiast (extra moves); Empty Score Sheet → Prodigy from the Ashes (extra Master Card slot); Trader → Corporate (discounts); Distributor → Manufacturer (additional ordinary shop slots); The Disabler → The Crippler (Boss manipulation/reroll); Collector → Commissioner (increased consumable capacity); Glutton → Stasher (higher interest cap); Backend → Hacker (cheaper rerolls); and Chess Psychic → Check Theorist (preferred check study, then scoring bonuses from held studies). Dec 29 owner direction approval additionally confirms purposes for Move-thusiast, Disabler, Time Machine, and Chess Psychic. Their exact ticket values/timing remain pending; see the owner-contract proposals. Copier → Emulator and Cryogenics → Ice Age remain unresolved. Existing seven Ticket alpha trial rules remain separate from historical implementation. Savings Mark/Match Purse remain blocked prototypes.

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
| Princess/Deja Vu/Greed/Apocalypse/Sacrifice!/Talent | Glass, Red/Purple/Blue Head targets, exactly 3 unique non-kings +$25 once, and two distinct legal clones atomically. | Invalid target, duplicate event, unsafe lineup, no capacity: no charge/card/RNG/roster mutation; Purple/Blue rewards are committed only by their actual capture/win transactions. | `Consumables.cs:63–89,140,173`; `Modifiers.cs:124–143`; owner decisions. |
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

## Direct owner decision update — Dec 26, 2026, 11:23–12:06 Central

David explicitly authorized the next bounded restoration from `8b8a31cac2cdb2a9c7c8212f62e98d98798b4471`. This supersedes the earlier “development remains suspended” gate for only the decisions listed here; it does not pass Gate 3 or authorize a release. Owner-approved mechanics below are product decisions and are not retroactively classified as historical source effects.

| Identity / decision | Provenance class and approved scope | Still unresolved / excluded |
|---|---|---|
| The Crusader / The Inquisition | Historical terminal Boss Select board setups. Keep existing behavior unchanged. | No implied score or economy effect. |
| The Fifty-Move Rule | Owner-approved Boss identity/rule: 50 White moves in that Boss encounter. | Not an orthodox halfmove draw. |
| The Stubborn | Owner-approved: first scored primary check category is the only scoring category for that Boss encounter. | No new category, scoring value, or fallback. |
| The Various | Owner-approved: selected primary categories cannot score more than once per encounter. | No alternate category fallback when the selected category repeats. |
| The Cheater | Owner-approved: one currently held Master Card is disabled after a scored check through the next check, then recovers; first check has no initial disabled card. | No card in hand means a no-op without RNG use; no card removal or new MC effect. |
| The Force of the Jedi | Owner-approved: deterministically reshuffle ordered Master Card instances after each scored check. | Preserve identities and all effects; manual ordering stays available; no hidden/locked mechanic. |
| The Press | Owner-approved final-tier Boss on Ante 8; quota is 6× base (750,000 points), replacing ordinary Boss 2× only there. | No engine Elo change or further ante. |
| Boss pools and persistence | Seeded random, no-repeat regular pool for Antes 1–7; distinct final pool for Ante 8; persist and reveal only the current ante Boss before Your Friend. | Do not reroll an active saved Boss or expose future assignments. |
| Movement allowance and legacy state | Ordinary encounter 100 White moves; The Fifty-Move Rule Boss 50. Preserve an active saved allowance; use saved PGN elapsed White moves only to reconstruct a missing allowance; fresh encounters use the new applicable cap. | Do not reinterpret as chess's 50-move rule or retroactively grant/refund moves in a started encounter. |

The Stubborn/Various suppressed-check path remains normal legal chess: every check spends its check opportunity and move; capture cash still credits once. A suppressed check has no points or scoring operations, so it has no Master Card retrigger, Glass activation/shatter roll, or after-scoring Boss effect. Preserve the owner-approved mate/draw/quota/exhaustion ordering. The Press target and active saved goal must be distinguished from ordinary `encounterAt(index).goal` values.

David also approved the following Boss concepts for documentation: The Wise (historical ×1.5 concept, engine cap stays separate); One-Check (one scoring check, proposed 1× target); The Clock (real clock, controls unresolved); Invincible (probable invulnerable Queen); Royal Coup/Revolution (opposite major/minor modifier suppression); Punisher, Creator, Atomizer, High Ground, Medusa, Taunter, Double Agent, and AI (possible Elo/quota changes); Stalingrad (hold a marked square for 16–25, square/timing unresolved); Volcano (center lava, cadence/cap unresolved); and Boss-emony (seven enhanced back-rank replacements, moves and legality unresolved). Botez Gambit has since received an exact owner-approved deadline and is implemented as recorded in the owner contract and Gate 3 matrix. The remaining incomplete concepts stay non-playable; do not invent details.

For a later separately authorized Master Card stage, preserve this direction: Rare Praggnanandhaa R copies the immediately right Master Card; Judit Polgar copies the leftmost; prevent recursion; historical True/False effects follow matching piece cycles; original Dagger is a right-MC Boss-select sacrifice; Giri has a Stuntman-like first-check chip bonus and 25% fewer moves; Wesley So adds chips reduced as pieces are lost. Exact copyable scoring/stateful effects, prices, rarity/eligibility, Giri/Wesley amounts, and other proposals remain unresolved. No art integration or 145-item bulk import is authorized here.

## Checkpoint boundary

Dot’s earlier independent PASS applies only to the remediated assessment before David’s four additional findings. This addendum and the related contract/matrix changes require independent Dot review. No gameplay, test code, assets, builds, protected branches, or public artifacts are changed here. Work remains stopped until that review and the next explicit narrow authorization.

## Focused test-only checkpoint — Dec 25 Central

At restoration HEAD `77c2d034a72173134eea79cac4eca6f6ecc0a4be`, the gameplay files remained unchanged. Added source/owner-anchored tests only, and replaced two existing assertions that encoded unsupported claims: `anteRun.test.ts` no longer treats “Chaturanga: Knight Drill” as a validated +2 implementation of True Knight; `fieldGuide.test.ts` no longer expects Chessvolution card names to be former category names or the revival pack-family list to be original. The new owner/source fidelity cases check moved-King scoring, normal King setup movement, True Rook/Knight price and effects, and guide naming/family claims.

Focused command: `npm test -- --run tests/sourceFidelityRegressions.test.ts tests/fieldGuide.test.ts tests/anteRun.test.ts`. Result against unchanged gameplay: **32 passed, 3 failed tests across 2 files** (9 soft assertion failures). The King case observes only the Rook in `pieceChips` and 105 points instead of the approved King +4/Rook +5 trace and 117; the True Rook and True Knight source Common rarity assertions each observe `uncommon`; the Field Guide case observes `Chaturanji`/`Sittuyin` in `previousNames` and the false “five original pack families” wording. Other assertions in the new card case, including the $4 offers and exact +20/+30 scoring totals, passed. The King ordinary setup movement assertion passed. This is an expected-red test checkpoint, not an implementation or acceptance pass.

Legendary remains an explicit **missing capability / expected-red gap**, not an inferred offer test: current `ShopRarity` and conditional-weight API has only Common/Uncommon/Rare (`anteRun.ts:171–175`), so there is no runtime classification path that can assert exact Legendary membership without inventing an item mapping, probability, or eligibility. The original declaration establishes the rarity label and $20 base price only (`MasterCard.cs:14–50`); no distribution test was added. Owner/source do not currently settle Legendary item membership or appearance odds.


## Independently authorized correction checkpoint — Dec 25 Central

Dot independently reviewed the expected-red test checkpoint `ab20588aee012d41f192a021634d8f7cb0a90c9f` and passed that bounded test-first slice. Dot then authorized only: moved-King participation in discovered-check scoring with existing protections intact; Common rarity for the source True Rook and True Knight with existing $4/+20/+30 data unchanged; and removal of the false Field Guide category-alias and original-pack-family claims. No new content, rarity odds, eligibility policy, pack behavior, scoring effects, or layout work was authorized.

The expected-red assertions now pass. `npm test -- --run tests/sourceFidelityRegressions.test.ts tests/fieldGuide.test.ts tests/anteRun.test.ts`: 35/35. Full `npm test`: 199/199 across 27 files. `npm run typecheck` and `npm run build` pass. The earlier red results above remain as historical evidence for the pre-fix implementation. No interactive browser playtest was performed for this narrow correction. Legendary remains a source-declared tier/base price and a missing runtime capability; no distribution, card membership, frequency, or eligibility was inferred.

## Content-provenance stage handoff — Dec 25 Central

The source pack-family label correction and fixed independent mapping tests are complete: original source names are MC (Master Card), CC (The Cards of Chess), Chaturanga, Piece, and CV (Evolution Pack), from `Consumables.cs:338–370`. The eight represented Chessvolution upgrade expectations in `tests/fieldGuide.test.ts` are now literal source/owner values rather than copied from `CHESSVOLUTION_CARDS`. `npm test -- --run tests/fieldGuide.test.ts` passes 4/4. The rest of the authorized content-provenance/fail-closed acquisition stage is not near completion and was not implemented in this checkpoint. Exact remaining test and implementation work is listed in `revival/STATUS.md` under “Content provenance stage checkpoint.”

## Bounded catalog restoration implementation checkpoint

The user-authorized follow-up implemented a central availability/provenance registry and fail-closed acquisition path. Source-supported and owner-approved identities are distinguished from revival prototypes, legacy-only wrappers, and unresolved entries. Only three source-named consumable pack families are freshly generated; revival Recruitment/Strategy substitutions and voucher prototypes are blocked. Pack output destinations stay within the already supported held-consumable path; malformed historical Master Card/Piece output typing is not implemented. Legendary remains source-tier and constructor-price metadata only.

Saved held IDs, offers, and pack identities/content remain preserved through migration/read validation. Runtime gates prevent unsupported held effects from running, stale unsupported offers from purchase, and unsupported pack choices from being granted. Already applied historical wrapper effects remain unknown; no invented compensation or reversal is performed. Source evidence still does not resolve family-specific prices, every current card price/rarity, conditional odds, Legendary item membership/appearance, or generation exclusion for owned/capacity-blocked offers. See the latest Gate 3 matrix and STATUS checkpoint for bounded test evidence. This does not establish natural-play or release acceptance.

Final checkpoint verification: targeted tests **66/66 across 4 files**; full suite **200/200 across 27 files**; typecheck and production build passed; `git diff --check` passed. The checks establish the exercised reducer and save-boundary behavior only. They do not resolve price/odds policy, historical prior effects, or natural-play acceptance.

## Corrective pass after Dot’s catalog review

The runtime-derived allowlist has been replaced by exact fixed offer facts and fixed status entries. The default for an unregistered ID is blocked/unresolved. Independent tests assert the full approved runtime offer set, reject plausible-prefix and piece-bonus additions, reject fixture IDs in production reducer paths, reject stale generated IDs, and retain a positive generated True Rook purchase. Price, rarity, and eligibility confidence are distinct; unknown values stay unknown.

New starts and ante transitions no longer draw or assign voucher IDs or advance a voucher RNG stream. Migration does not synthesize a missing ID; pre-existing saved IDs and redeemed flags remain intact and unavailable for new acquisition. Legendary records source rarity integer `3` and source base price `$20`, with no assigned content, eligibility, weights, or appearance. Pack grant validation checks a fixed family-to-card table and saved reveal membership; wrong-family picks are atomic rejections even after save/reload, while skipping an old blocked open pack remains allowed.

These corrections do not settle historical effects already applied by wrapper items, current prices/rarities/conditional odds where evidence is absent, typed Master Card/Piece output, or Gate 3 natural-play evidence. Targeted tests passed **102/102 across 5 files**; the full suite passed **202/202 across 27 files**; typecheck and production build passed; `git diff --check` passed. Dot’s consolidated review remains the next step; no further phase is started here.

## Dec 26 confirmed Boss policy implementation checkpoint

This bounded implementation follows David's direct Dec 26 owner decisions recorded in `owner-approved-contract.md`. It wires only the complete approved regular/final Boss pools, ordinary 100-White-move and Fifty-Move Rule 50-White-move allowances, The Press's Ante 8 6× goal, The Stubborn/The Various suppression, and persisted deterministic Cheater/Force effects. Active-save quota and allowance are retained; the current ante Boss is persisted and revealed while future Bosses remain undisclosed. The remaining Boss concepts and later Master Card directions stay unresolved and are not playable. No historical source re-audit, catalog import, odds, or new card rules were part of this checkpoint.

Consolidated validation passed: `npm test` **234/234 across 29 files**, `npm run typecheck`, `npm run build` (including the production dev-console exclusion scan), and `git diff --check`. No browser, touch, or natural-play acceptance is claimed. This checkpoint awaits independent review; no release is claimed.

### Dot review correction — final-tier roster and Stubborn primary selection

The existing original source file `Checkmate The Final Game/Chess Mechanics/Defunct/Bosses.cs` declares regular entries in `createRegBosses` (lines 36–56) and final entries in `createFinBosses` (lines 59–65). Its final declarations include AI, The Cheater, The Press, The Force of the Jedi, and The Invincible. The playable final pool is the complete owner-approved subset The Press/The Cheater/The Force of the Jedi; incomplete AI and Invincible remain excluded. The regular playable pool is Crusader/Inquisition/Fifty-Move Rule/Stubborn/Various. This source citation confirms tier classification only, not completion of the historical commented or defective effects.

The Stubborn implementation now compares its locked category against the normal classifier's selected highest-priority primary category. An overlapping legal direct/discovered/double check whose primary is Double Check is suppressed when Direct Check was locked; it no longer falls back to Direct Check. The deferred Boss-emony and endless-mode ideas are recorded in the owner contract without activation. Targeted Boss regressions passed **22/22 across 2 files**; consolidated `npm test` passed **236/236 across 29 files**; typecheck, production build with the dev-console exclusion scan, and `git diff --check` passed.

## Dec 26 owner-approved first Master Card cohort

At David's direct **Dec 26, 2026 12:55 Central** direction, Gemini's proposal is the baseline with the owner's corrections; the full 145-card proposal is not approved for bulk import. This first cohort is limited to the ten historical Common True/False cards and Praggnanandhaa R/Judit Polgar. Exact effect, source, rarity and price data are centralized in `MASTER_CARD_REGISTRY` in `src/roguelike/scoreEngine.ts`; runtime eligibility and offer facts derive from that registry. The True/False source declarations/effects are `MasterCard.cs:69–79,192–232`; cost/rarity mapping is `31–50`. Common is $4/$2 sell. The source-named Rare copiers are `107–108`, with Rare $10/$5 sell. Copy directions are owner-approved.

Copiers resolve only to definitions explicitly marked `copyEligible` in the typed registry. That allowlist contains the ten active True/False pure scoring effects and the two approved copiers; active status alone never grants copy eligibility. They run at the copier's held-card position, preserve stable card and copy-path IDs, and use a recursion path guard. Missing, self, cyclic, disabled or blocked targets do nothing; disabled slots are preserved and cannot shift the other copier's target. Existing Red Head and Glass order stays intact. No stateful effects are copyable. All cohort definitions declare no Master Pack output because the typed output policy remains unresolved; no pack family or pack-generation rule is added. Later roster/balance and the named Ticket concepts are documented in the owner contract only and remain unimplemented.

## Owner-approved seven-card whole-check Common trial cohort

The owner reviewed and approved these seven Gemini-proposed effects as a small Common trial cohort. They are product decisions, not historical source facts or a claim that the old Unity source implemented these effects. All are Common, cost $4, sell for $2, are offered through the typed `MASTER_CARD_REGISTRY`, and have Master Pack output disabled. Tempo retains Opening Move as a previous name; Twin Strike retains Double Trouble as a previous name.

## Legendary roster and Carlsen suppression

The source Legendary price rule is $20 to buy / $10 to sell (`MasterCard.cs:31–50`, `createLegendary`). The typed registry now records the five owner-approved identities in [legendary-master-card-index.md](legendary-master-card-index.md). Magnus Carlsen’s approved suppression effect commits only after a successful Boss `Start match`; the remaining four entries have no effect until their reviewed trigger/cap is established. All five remain blocked from ordinary offers and pack output. No odds or eligibility policy was inferred.

| Card | Approved effect |
|---|---|
| Tempo (formerly Opening Move) | +3 additive multiplier once per scored check |
| Sharp Eye | +30 chips once per scored check |
| Direct Pressure | +3 additive multiplier when Direct Check is the primary category |
| Hidden Blade | +4 additive multiplier when Discovered Check is the primary category |
| Twin Strike (formerly Double Trouble) | +5 additive multiplier when Double Check is the primary category |
| Captured Spoils | +20 chips on a checking capture; independent Capture bonus and capture cash are unchanged |
| Quiet Check | +20 chips and +2 additive multiplier on a noncapture check |

The pure score engine resolves a new `whole-check` phase after every per-piece activation, including eligible Red Head retriggers, and before points rounding. The phase operates once per scored check and therefore cannot scale with participant count or Red Head. Checkmate's existing ×2 remains a later run-transaction operation. Suppressed checks do not call the scoring transaction and receive no card effect. Pure copy cards resolve acyclic chains against a fixed snapshot of current held order, then execute the terminal pure effect at the original copier's position in the terminal effect's phase. The trace preserves each stable instance ID in the attribution path. Disabled slots remain in place; missing, disabled, blocked, self-targeting and cyclic chains no-op. Copy resolution does not mutate inventory or the terminal card's identity, rarity, price or modifiers. Captured Spoils has no cash operation.

### Rare roster checkpoint

See [`rare-master-card-index.md`](rare-master-card-index.md) for the reviewed R04/R08/R11–R15/R20 cohorts. R04 Bobby Fischer, R08 Fabiano Caruana, R12 Mikhail Botvinnik, R14 Vladimir Kramnik, and R20 Alireza Firouzja are live owner-reviewed board/scoring trials. R13 Tigran Petrosian and R15 Boris Spassky preserve their source amounts and qualify numeric type 1, which `Pieces.cs:256–310` explicitly assigns to Rook, Queen, and King; King discovered-check and castling participants are included. R11 Emanuel Lasker uses a deterministic immutable activation value keyed to run seed, encounter, committed move, held instance, checker identity, and activation index. This preserves the source 0–24 range and per-participant/Red Head cadence without mutating RNG counters, but does not claim to reproduce historical unseeded randomness. The exact Rare $10 buy/$5 sell rule is source-backed; no new pack policy or odds were introduced.

Test-first evidence: the five newly added behavioral/integration cases were run against the frozen `edbb027c7d3ca7b5fbc87577eac68cb2a47b6479` baseline before implementation. They failed because the seven typed definitions and whole-check phase did not exist; the pre-existing 17 targeted scoring/registry regressions passed. Acceptance coverage now verifies primary-category vs secondary-tag behavior, capture vs noncapture, one application despite Red Head and multiple checkers, copy/disabled/cycle behavior, a committed capture scoring transaction and mate ordering, paid shop purchase, save/reload, Field Guide, source provenance, and dev-console grantability.

Copy-chain correction: against `08a3c965d83e214ef7a79033773ec04293522218`, legal scoring-path regressions for both whole-check and per-piece chains failed when Judit Polgar's copy targeted Praggnanandhaa R, because the intermediate copier was treated as a nonterminal phase mismatch. The resolver now follows stable IDs to a terminal effect before phase dispatch. `[Praggnanandhaa R, Tempo, Judit Polgar]` applies three +3 whole-check effects (+9); a copied per-piece True Rook effect applies at each eligible activation, including Red Head. Reorder, disabled-slot, and cycle cases are covered through the live score adapter/reducer path.

## Owner-approved second Common trial cohort

These seven additional Gemini-reviewed proposals are owner-approved Common trial content, not historical source mechanics or balance. Each is Common, costs $4, sells for $2, and has Master Pack output disabled. Existing registry-driven offer generation, save identity, Field Guide, and dev-console paths apply; no new odds or pack rule is introduced.

| Card | Approved effect |
|---|---|
| Pawn’s Ambition | +30 chips and +6 additive multiplier only when Promotion Check is the primary category |
| Drawbridge | +30 chips and +6 additive multiplier only when Castling Check is the primary category |
| Checkmate Flourish | +35 chips on actual legal checkmate, before points rounding and the existing final mate ×2 |
| Light-Square Maestro | +20 chips and +2 additive multiplier on each participating checker activation whose post-move square is light |
| Dark-Square Maestro | +20 chips and +2 additive multiplier on each participating checker activation whose post-move square is dark |
| Even Tempo | +3 additive multiplier once per scored check on an even White move number |
| Odd Tempo | +35 chips once per scored check on an odd White move number; White move 1 is odd |

Square color is derived from the participant’s actual post-move square (`a1` is dark); each matching per-piece effect follows the normal Red Head retrigger policy. White move number is derived from already-saved encounter counters as `moveAllowance - movesLeft + 1`; Black plies and FEN fullmove numbers do not alter it. Checkmate Flourish consumes the legal checkmate fact from the post-move chess position and applies in the whole-check phase before the existing reducer’s mate double; it does not bypass check scoring, category selection, or match outcome rules.

Test-first evidence: legal-move/transaction and registry integration regressions were run against `dfcd81c9ebde960f1ca77511c6c1349e30dbee0b` before implementation. They failed because the seven typed definitions/effects and run move-number context were absent. Acceptance now covers legal Promotion and Castling primary categories, a legal secret-category checkmate and final doubling, mirrored post-move square colors with Red Head, White moves 1 and 2 under unrelated FEN fullmove numbers, plus $4 purchase, save/reload, Field Guide, provenance, and dev-console coverage.

## Owner-approved timing Common trial cohort

These four owner-reviewed Gemini proposals are Common trial content, not historical source mechanics or balance. Each is priced at $4 and sells for $2; Master Pack output remains disabled. Existing registry-driven shop offers, instance identity, save/reload, Field Guide, and dev-console grant paths are reused without adding odds, pack rules, or persistent state.

| Card | Approved effect |
|---|---|
| First Strike | +15 chips and +3 additive multiplier on the first legal checking move of the encounter, if that check scores |
| Closing Blow | +5 additive multiplier on White’s third or fourth checking move, if that check scores |
| Opening Salvo (previously Opening Gambit) | +15 chips and +3 additive multiplier on White moves 1–10 inclusive |
| Patience (previously Endgame Patience) | +20 chips and +4 additive multiplier on White move 20 onward |

Timing reads the existing saved counters before the legal move commits. White move number is `moveAllowance - movesLeft + 1`; checking-move ordinal is `bossCheckAllowance(encounterIndex, bossId) - checksLeft + 1`, because each legal checking move consumes one opportunity, including a suppressed check. This matters for One-Check, whose first and only scored check is checking move 1. These effects run only in the whole-check phase after a check has a valid score, exactly once regardless of checker count or Red Head. Thus a suppressed check consumes its checking ordinal but cannot score or trigger a card. The thresholds are encounter-local and use the existing approved Boss allowance; if a future Ticket changes the check allowance, persist its true starting allowance and use that value rather than reconstructing it from the currently remaining count.

Test-first evidence: legal score-transaction boundary cases were run against `2aa535fa9ef1349158d40059b2337ecfd9ae546b` before implementation and failed because the four card definitions were absent. Acceptance covers checking ordinals 1, 3, and 4; White move boundaries 1, 10, 11, 19, and 20 while FEN fullmove is unrelated; and a suppressed first check followed by a scored check. Registry/shop purchase at $4, save/reload identity, Field Guide timing, source-fidelity, and dev-console grants are also covered.

## Owner-approved board-position Common trial cohort

These six owner-reviewed Gemini proposals are Common trial interpretations, not historical source mechanics or balance. Each costs $4 and sells for $2; Master Pack output remains disabled. C29 has no name or trigger decision and is not added.

| Card | Approved trial interpretation |
|---|---|
| Center Control | +15 chips and +3 additive multiplier once per scored check when the moved piece lands on c3–f6 inclusive |
| Edge Raider | +15 chips and +3 additive multiplier once if any actual checking piece is on the outer rim (file a/h or rank 1/8), including a stationary discovered checker |
| Enemy Territory | +20 chips once if any actual checking piece is on ranks 5–8 |
| Long Shot (previously Long-Range Sniper) | +25 chips and +3 additive multiplier once if an actual checking Bishop, Rook, or Queen is at Chebyshev distance 4 or more from Black’s King |
| Point-Blank Check | +20 chips and +4 additive multiplier once if an actual checking piece is adjacent to Black’s King; a moved discovered-check initiator does not qualify unless it also appears in the actual attacker list |
| Knight on the Rim (previously Knight’s Rim Joke) | +30 chips and +5 additive multiplier per participating Knight activation on file a/h or rank 1/8; Red Head repeats the eligible activation |

The classifier supplies the actual post-move attackers separately from the moved piece included for discovered-check scoring. Whole-check position cards inspect the attackers once and never multiply for multiple attackers or Red Head. Center Control inspects only the moved piece’s destination. Knight on the Rim uses the ordinary participant sequence and Red Head behavior. All conditions use the legal post-move chess position; no inferred or off-board piece participates.

Test-first evidence: One-Check ordinal and legal board-position regressions were run against `5dcf3915b8f077b6026bfd8fb95349e5322fad66` before the fix and cohort implementation. Acceptance covers the One-Check only check (First Strike applies, Closing Blow does not), moved-piece center, rim checker from a discovered double check, Black-half rank, Chebyshev distance threshold, actual adjacent checker, and a moved discovered initiator adjacent to the King that does not qualify for Point-Blank Check. Knight-on-rim includes a legal checking Knight and Red Head. Registry, $4 purchase, save/reload, Field Guide, source-fidelity, and dev-console integration remain in the same checks.

## Owner-approved scoring/activation Common trial cohort

These five owner-reviewed Gemini proposals are Common trial content, not historical source mechanics or balance. Each costs $4 and sells for $2; Master Pack output stays disabled. C48 remains deferred because its Glass shatter semantics have not been settled. No new aura, cash payout, inventory mutation, or other mechanic is introduced.

| Card | Approved effect |
|---|---|
| Interest Keeper | +3 additive multiplier once per scored check when pre-move run cash is at least $15 |
| Aura Polish | +15 chips and +2 additive multiplier per participating checker activation with a currently supported Natural or Laminated aura |
| Fragile Flair | +4 additive multiplier per Glass checker activation, after Edition and Aura; the additive amount is not multiplied by that activation’s Glass |
| Plastic Fantastic | +20 chips per Plastic checker activation after Edition and Aura |
| Packed Satchel (previously Reserve Bench) | +2 additive multiplier once per scored check when the pre-move consumable inventory has at least one item |

Interest Keeper reads `run.cash` from the scoring transaction’s pre-move run snapshot; capture proceeds are recorded after score resolution and do not qualify retroactively. Packed Satchel reads the same snapshot’s existing `consumables` array and does not consume or alter inventory. Piece bonuses use the existing per-checker phase after Edition and Aura, retain held-card ordering and phase-aware copy behavior, and follow existing Red Head activation rules. Fragile Flair is applied during each actual Glass activation: a shattering activation completes its current Edition/Aura/card sequence, then the existing Glass rule prevents later Red Head activation; king-safety cancellation retains the current activation behavior.

Test-first evidence: legal scoring transaction tests were run against `2a651b5e7fccee7d51179f4b4ad0955fe1ac2907` before implementation and failed because the five card definitions were absent (the cash-snapshot transaction also required the actual captured piece identity). Acceptance covers cash $14 versus $15, a capture that raises $14 to $15 only after scoring, empty versus held consumable inventory with inventory preserved, Natural and Laminated activations, Plastic activation, and Glass with both completed Red Head retrigger and committed shatter stopping that retrigger. Registry/shop/save-reload, Field Guide, provenance, and dev-console grant integration are included.

## Owner-approved board-composition Common trial cohort

These eight owner-reviewed Gemini proposals are Common trial interpretations, not historical source mechanics. All cost $4 and sell for $2; Master Pack output stays disabled. Composition is evaluated once per scored check from the actual post-legal-move chess board before scoring shatter, using on-board White and Black pieces only; reserves are excluded. No board is changed.

| Card | Approved effect |
|---|---|
| Fianchetto Watch | +2 additive multiplier if a White Bishop is on b2 with a friendly Pawn on b3, or on g2 with a friendly Pawn on g3 |
| Connected Rooks | +25 chips if any two live White Rooks share a rank or file with no occupied square between them |
| Passed Pawn Pride | +30 chips per White Pawn with no Black Pawn ahead on its file or either adjacent file, capped at three |
| Minor Piece Harmony | +2 additive multiplier with at least three live White Knights and Bishops |
| Heavy Artillery | +2 additive multiplier with at least three live White Rooks and Queens; Kings do not count |
| Full Ranks | +2 additive multiplier with at least 14 live White on-board pieces, including the King |
| Pawn Shield | +4 chips per live White Pawn, capped at eight |
| Royal Escort | +2 additive multiplier when at least two friendly on-board pieces are adjacent to the White King |

The scorer builds composition from chess.js’ post-move board, so each condition shares the exact legal position used by the category scorer. Connected Rooks checks every square between the pair for any occupant. Passed Pawn Pride tests each White Pawn independently and counts a Black Pawn only when it is on the same or an adjacent file and a higher rank. Cap-based effects add once with the capped aggregate amount; boolean composition effects add once per scored check, not per piece, checker, or Red Head activation. Suppressed checks still have no score and therefore trigger no composition card.

Test-first evidence: legal scoring fixtures were run against `c0b1eab2a7364a0c417c65019e50fd344c1cf5cf` before implementation and failed because these eight definitions were absent. Acceptance covers both fianchetto colors and mismatched/no shelter; connected and blocked rooks; four passed pawns capped at three and Black Pawns on adjacent files; minor and heavy count thresholds; 13 versus 14 live White pieces; nine pawns capped at eight; and one versus two adjacent escorts. Registry/shop/save-reload, Field Guide, source-fidelity, and dev-console grant integration are included.

## Owner-approved pure-scoring Common trial cohort

These four owner-reviewed Gemini proposals are Common trial interpretations, not historical source mechanics or balance. Each costs $4 and sells for $2; Master Pack output remains disabled. Effects resolve once in the whole-check phase from the actual legal post-move position. No White move is committed, counter advanced, cash paid, or material model changed by the card itself.

| Card | Approved effect |
|---|---|
| Scholar’s Lesson (previously Scholar’s Mate Nod) | +35 chips and +6 additive multiplier when an actual White Queen checker is on f7; otherwise +2 additive multiplier if an actual White Queen checker is on another seventh-rank square. The branches are exclusive. |
| Rush to Judgment (previously Fool’s Rush) | +25 chips and +4 additive multiplier on White moves 1–5 inclusive, using the existing White-move counter. |
| Pawn Gambit (previously Queen’s Gambit) | +20 chips and +3 additive multiplier when the actual post-move on-board White Pawn count is below Black’s. |
| Material Edge (previously Exchange Up) | +15 chips and +3 additive multiplier when actual post-move on-board White standard material exceeds Black’s by at least 2 points, using P1/N3/B3/R5/Q9 and excluding Kings. |

Scholar’s Lesson examines actual checking attackers, not merely a Queen that moved or a discovered-check participant. The f7 branch wins if it qualifies; the other branch applies only when no actual checking Queen is on f7. Pawn Gambit and Material Edge use the same post-move board supplied by legal check classification, include promoted pieces by their live type, and exclude reserves. Suppressed or nonchecking moves have no scored transaction and trigger none of these effects. Copy cards retain the existing phase-aware terminal-effect behavior.

Test-first evidence: legal score-entry regressions ran against `e58ade74d076210fbf3fe8d53a52b3536c56205d` before definitions were added and failed because the new typed registry IDs were absent. Acceptance covers f7 and alternate seventh-rank Queen checkers, White move 1/5 versus 6, a legal noncheck returning no score, fewer versus equal Pawn counts, and material advantage above threshold versus a one-point advantage. Registry/shop/save-reload, Field Guide, source-fidelity, and dev-console grant integration are included.

## Owner-approved stateful/economy Common trial cohort

These four owner-reviewed Gemini proposals are Common trial implementations, not historical source mechanics or balance. Each costs $4 and sells for $2; all are excluded from copying and Master Pack output. Their state changes occur only at existing committed transaction boundaries.

| Card | Approved effect and transaction |
|---|---|
| Purse (C36, previously displayed as Pawn Broker) | Adds $2 as a separate cash-out line only when the encounter is actually cleared. Draw, skip, and loss pay $0. Cash is credited once by the existing collect-cash-out transaction. |
| Check Tax (C37) | Adds $1 immediately for each committed scored check, tracked in a separate cumulative `checkTaxEarned` ledger and included in held cash. Suppressed and nonchecking moves earn nothing; event IDs guard duplicate commits. Draw retains earned cash. No second terminal payout is added. |
| Capture Rebate (C40) | Adds $1 immediately on an actual White capture of a Black Pawn, capped at five per encounter. The legal move transaction supplies the captured piece type; the existing event guard makes each event idempotent. Normal capture income remains independent. The cap resets when the next encounter starts. |
| Bargain Hunter (C41) | Reduces the first successful paid regular-offer reroll in a shop by $1. Existing reroll count is the per-shop boundary; rejected rerolls do not increment it or use the reduction. Price is floored at $1 and no future Ticket stacking policy is introduced. |

These cards have `copyEligible: false`; payment, discount, and cash growth do not copy. Schema 13 persists and validates the separate check-tax amount/event ledger and the per-encounter capture-rebate amount/event ledger. Schema 14 persists the last committed checking White move and whether prior encounter check history is complete; schema 15 adds validated per-owned-instance progression for the four reviewed Uncommon growth trials, and schema-14 saves migrate with no fabricated growth. A schema-13-or-earlier playing save derives that history by replaying actual PGN moves only when the White-move count agrees with the saved committed-move count; otherwise neither gap card assumes a fabricated past. New encounters reset the history. These event lists preserve card idempotency independently from the bounded general event cache. Earlier saves migrate with zero economic ledgers and empty event lists; prior cash-out receipts receive a zero Purse line, preserving their total. The cash-out receipt displays Purse separately, and the run HUD labels Check Tax as already earned. Pack output remains disabled for all Master Card trials.

Test-first evidence: reducer and legal-move tests ran before these definitions/state changes and failed at the absent transaction effects. Acceptance covers win/draw/loss/skip outcomes; repeated Check Tax and capture events, suppressed checks, draw retention, Pawn versus non-Pawn legal captures, the five-rebate cap and next-encounter reset, failed and paid rerolls, second-reroll price, schema-12 migration, shop purchase/save-reload, Field Guide, dev-console grants, and provenance.

## Owner-approved committed White-move gap Common trial cohort

Tempo Gainer (C58) adds 3 multiplier once per scored check when the previous actual committed White checking move is 1–4 White moves earlier. Patient Setup (C59) adds 15 chips and 3 multiplier once per scored check after six intervening committed nonchecking White moves since the previous actual check, or six quiet White moves from encounter start before any check. A committed suppressed check updates history because it was an actual checking move; it cannot receive a scoring effect itself. Rejected/duplicate move events do not change history. Both are Common $4/$2 owner-reviewed proposals, remain copy-eligible as pure score modifiers, and are excluded from packs. Each existing copy resolver applies these whole-check effects once at the copier’s held position; copies do not change history.

Test-first legal move coverage checks gaps 1 and 4 versus 5 for Tempo Gainer, and five versus six intervening quiet moves both after a prior check and from encounter start for Patient Setup. Schema 13 migration derives the last check from PGN replay only when the replayed White-move count matches `moveAllowance - movesLeft`; otherwise it marks history incomplete and leaves both conditions inactive until the next encounter. Saves validate the counter against committed moves.

## Owner-approved Uncommon pure-scoring trial cohort

These seven Uncommon Master Cards are owner-reviewed Gemini proposal trials, not historical cards or source-established effects. Their price is grounded in the original `MasterCard.cs:31–50`: Uncommon costs $6 and sells for half, $3. This uses the existing Uncommon rarity representation without changing rarity weights, source odds, or pack contents. Each offer is `packEligible: false`.

| Stable ID / display name | Reviewed trial trigger | Acceptance boundary |
|---|---|---|
| `overtime` / Overtime | ×2 multiplier on a scored check if pre-commit `checksLeft === 1`. | Category-independent, including One-Check’s only legal scored check; does not alter allowance or move count. Suppressed checks consume normal allowance but have no scoring effect. |
| `battery-alignment` / Battery Alignment | ×1.5 on primary Discovered Check or Double Check. | Exact primary category only. |
| `crossfire` / Crossfire | ×1.75 on primary Cross Check. | Capture or discovered tags alone do not qualify. |
| `en-passant-specialist` / En Passant Specialist | ×2 on primary En Passant Check. | No chip or cash fallback. |
| `twin-notation` / Twin Notation | ×1.5 on primary Singly Disambiguated Check or Doubly Disambiguated Check. | Excludes Doubly Disambiguated Bishop Capture Mate. |
| `golden-ledger` / Golden Ledger (previously Zugzwang Ledger) | +2 chips per full pre-move dollar, counting at most $25. | Reads cash before move/capture payout; $24.99 counts as $24, values above $25 cap at 50 chips. No multiplier. |
| `empty-throne` / Empty Throne | ×2.4 if exactly one held Master Card slot is occupied, including itself. | Disabled cards still occupy a slot. No capacity change. |

All effects execute once per scored check in held-slot order, after piece and Red Head activations and before the existing mate double. Multipliers use fixed-point arithmetic. Pure scoring copies resolve to terminal effects at the copier’s held position and preserve the full attribution path; they do not copy state or economy effects. Test-first coverage exercises actual legal category checks and overlapping tags, One-Check commitment, cash boundaries, occupied and disabled slots, copy factor order, and unchanged inventory. Registry, shop price/rarity, save purchase/reload, Field Guide, and dev-console integration are included in the acceptance surface.

## Owner-approved Uncommon board, cash, and Boss trial cohort

This second seven-card Uncommon group is also an owner-reviewed proposal trial, not historical content. The historical price rule remains $6 buy / $3 sale from `MasterCard.cs:31–50`; odds, weights, packs, and inventory capacity are unchanged. Every card is `packEligible: false`.

| Stable ID / display name | Reviewed trial trigger | Acceptance boundary |
|---|---|---|
| `consumable-hoarder` / Consumable Hoarder | Multiplies by `1 + 0.4n`, where `n` is the actual pre-move held consumable count. | 0→×1, 1→×1.4, 2→×1.8; reads existing capacity and does not change inventory. |
| `high-roller` / High Roller | ×1.5 when pre-move cash is at most $4. | Reads cash before any move or capture payout. |
| `boss-slayer` / Boss Slayer | ×1.5 in an actual Boss encounter. | Derived from the run’s existing Boss encounter tier; does not suppress or disable a Boss. |
| `open-file-highway` / Open File Highway | ×1.5 when an actual checking Rook or Queen attacks the Black King along the same file. | No Pawn of either color may occupy that file anywhere on the post-move board; a stationary discovered checker qualifies. |
| `long-diagonal` / Long Diagonal | +20 chips then ×1.5 when an actual checking Bishop or Queen attacks along a1–h8 or h1–a8. | The checker and Black King must share the same full-board diagonal; merely standing on one does not qualify. |
| `kings-march` / King’s March | ×1.5 when White legally moves its King to rank 4 or higher and that move produces the scored check. | The review interprets participation as the moved White King in a legal move that yields a check, including a discovered check; it does not treat adjacent kings as legal checkers. |
| `pawn-storm` / Pawn Storm | +15 chips and +2 additive multiplier for each live White Pawn on ranks 6–7. | One aggregate application per scored check, capped at four Pawns; reads the actual post-move pre-shatter board snapshot. |

All seven are whole-check effects in held order, after per-piece/Red Head activations and before mate doubling. Multiplicative factors use the existing fixed-point ordered phase. Pawn Storm adds chips before its additive multiplier. Copies remain pure, score-only terminal effects applied at copier position. Acceptance coverage uses legal moves for open files and a pawn-occupied file, both full-diagonal and off-diagonal slider checks, a moved-King discovered check and a lower-rank exclusion, cash $4 versus above, Boss versus ordinary tiers, consumable counts 0/1/2, and Pawn Storm’s cap. Registry, shop, save/reload, Field Guide, dev console, and provenance are covered.

## Owner-approved Uncommon modifier-synergy trial cohort

This owner-reviewed Gemini proposal group is not historical. All eight cards use the original Uncommon $6/$3 buy/sale rule (`MasterCard.cs:31–50`), remain excluded from packs, and leave market odds and modifier implementations unchanged.

| Stable ID / display name | Reviewed trial trigger | Acceptance boundary |
|---|---|---|
| `lacquer-master` / Lacquer Master | +2 additive multiplier per live White Laminated piece, capped at six pieces. | Counts each exact live White identity once from the post-move board before Glass shatter. |
| `verdant-grove` / Verdant Grove | +10 chips per live White Natural piece, capped at eight pieces. | Uses the same exact live ID snapshot; captured, recovered, reserve, and absent pieces are excluded. |
| `mod-collector` / Mod Collector | ×1.75 when at least five distinct live White piece IDs have any supported Edition, Aura, or Head. | Each piece counts once regardless of how many zones it has. If the mapping is incomplete or non-unique, this card no-ops. |
| `glass-resonance` / Crystal Resonance (previously Glass Resonance) | +25 chips per actual Glass checker activation after Edition and Aura. | It adds no shatter roll. A surviving Red Head may cause the normal second activation. |
| `crimson-echo` / Crimson Echo | +15 chips and +3 additive multiplier only on an actual Red Head retrigger. | No effect on primary activation; if primary Glass shatter prevents the retrigger, there is no Echo. |
| `polymer-press` / Polymer Press (previously Polycarbonate Shield) | +5 additive multiplier per Plastic checker activation after Edition and Aura. | No cash effect. |
| `pure-ivory` / Pure Ivory | +20 chips and +3 additive multiplier per participating activation with no Edition, Aura, or Head. | Legacy Tempered modifier IDs count as an Edition and make the activation ineligible. |
| `layered-craft` / Layered Craft | ×1.25 per participating activation with at least two distinct modifier zones. | Edition, Aura, and Head are separate zones; a zone contributes only once even if legacy metadata repeats its marker. |

Board-wide modifier counts require a complete one-to-one mapping from every post-move live White board square to a deployed Army piece ID. The move identity path moves IDs across castling, promotion, and capture; unavailable, duplicate, stale, reserve, or recovered IDs fail closed. Whole-check effects run once from the pre-shatter board snapshot after piece activations. Per-activation effects run after Edition and Aura in held Master Card order, and follow existing Glass and Red Head activation outcomes. Eligible copies resolve to the same phase and retain their attribution path. U35 and U43 remain deferred because once-per-move duplication and shatter-payment policies have not been approved. Acceptance tests cover exact counts and caps, identity-map gaps, legal castling/promotion/capture, Glass survival/shatter, Red Head activation, copy ordering, no-modifier and legacy-Tempered exclusions, registry/shop/save/reload, Field Guide, and dev-console grants.

## Common proposal roster coverage checkpoint C01–C60

This checkpoint uses the exact reviewed candidate mapping. “Live” means present as the stated historical card or owner-approved Common trial; it does not claim final balance. Stateful cards outside this completed cohort remain unimplemented, and every reviewed trial stays excluded from packs.

| C numbers | Coverage |
|---|---|
| C01–C05 | Historical live Commons: True Knight, True Rook, True Pawn, True Bishop, True Queen. |
| C06–C16 | Live trial: Tempo, Sharp Eye, First Strike, Closing Blow, Direct Pressure, Hidden Blade, Twin Strike, Pawn’s Ambition, Drawbridge, Captured Spoils, Quiet Check, respectively. |
| C17–C28 | Live trial: Checkmate Flourish, Opening Salvo, Patience, Even Tempo, Odd Tempo, Light-Square Maestro, Dark-Square Maestro, Center Control, Edge Raider, Enemy Territory, Long Shot, Point-Blank Check. |
| C29 | Deferred: no name or trigger decision. |
| C30–C35 | Live trial: Knight on the Rim, Fianchetto Watch, Connected Rooks, Passed Pawn Pride, Minor Piece Harmony, Heavy Artillery. |
| C36–C43 | C36 Purse (previously displayed as Pawn Broker), C37 Check Tax, C40 Capture Rebate, and C41 Bargain Hunter are live. C38 Quick Win Bonus, C39 Thrifty Tactician, C42 Frugal Guard, and C43 Salvage Rights are reviewed stateful/economy proposals but remain unimplemented; their exact mechanics are not in this bounded approval. |
| C44–C49 | C44 Interest Keeper, C46 Aura Polish, C47 Fragile Flair, and C49 Plastic Fantastic are live. C45 Pack Rat is deferred pending typed pack support. C48 Red Head Stamp is deferred until Glass shatter/retrigger semantics are settled. |
| C50–C56 | Live trial: Full Ranks, Pawn Shield, Royal Escort, Scholar’s Lesson, Rush to Judgment, Pawn Gambit, Material Edge. |
| C57 | Underdog Grit deferred because initial-material normalization is unresolved. |
| C58–C59 | Live trial: Tempo Gainer and Patient Setup use persisted committed White-move gap history; legacy history is derived only from deterministic matching PGN replay, otherwise the effects remain inactive until the next encounter. |
| C60 | Packed Satchel is live and reads existing pre-move consumable inventory without consuming it. |

U01–U05 False cards are historical live Common cards and are not C-numbered. The live C-number set is C01–C28, C30–C37, C40–C41, C44, C46–C47, C49–C56, and C58–C60. Deferred decisions are C29, C45, C48, and C57. Reviewed but not implemented are C38, C39, C42, and C43. Pack generation remains unresolved globally and disabled for every trial card.

## Cash-out and encounter progression corrective checkpoint

Corrected source references in the exact machine-readable provenance entries without re-auditing content: True Knight constructor/effect `MasterCard.cs:75,213–216`; True Rook `78,225–228`; Princess `Consumables.cs:140,173–174`; Deja Vu `65,81–82`; Greed `70,91–101` with the owner-approved $25 total; “Apcoalypse” source spelling at `68,85–89`, represented as the approved Apocalypse name.

Interest now follows the owner formula, receipts itemize capture cash as already earned without adding it twice, draw retains capture cash, and collection is reload-safe. Older untracked capture ledgers are marked unknown. Ordinary run seeds are fresh; explicitly supplied seeds remain deterministic. Only the source-grounded Boss pool is drawn, without repeats per eligible-pool cycle, and the current ante identity is saved/revealed before Your Friend. Unsupported skip rewards and Ticket effects remain unavailable; legacy flags persist without applying unsupported effects. Existing base and unused-move values remain visibly unresolved. Targeted tests passed **124/124 across 8 files**; consolidated suite passed **209/209 across 27 files**; typecheck, production build, and `git diff --check` passed.

## Owner identity decision — Dec 26, 2026 Central

David’s direct design decision sets the intended Legendary Master Card identities to exactly Magnus Carlsen, Garry Kasparov, Hikaru Nakamura, Javokhir Sindarov, and Viswanathan Anand; Sindarov replaces the historical Jose Capablanca identity. All Rare and Legendary identities are real chess players. Keep the historical source declarations intact as historical evidence. This identity decision does not authorize card effects, eligibility, odds, or new Rare cards. Sindarov’s eventual effect must be distinct and based on verified play style; the historical Capablanca effect is not inherited. Proposed card ideas and separately commissioned art stay outside implementation unless David approves the specific mechanics; the art staging is unchanged.


## Owner-reviewed Uncommon positional trial cohort

These seven owner-approved trial proposals use the source Uncommon $6/$3 purchase/sale prices. They do not establish new pack outputs or acquisition policy. U38 retains its stable `glass-resonance` ID and now displays Crystal Resonance, with Glass Resonance retained as a previous-name alias.

| Uncommon ID / name | Exact trial rule | Safety boundary |
|---|---|---|
| U34 `two-pigs-on-the-seventh` / Two Pigs on the Seventh | Two or more distinct live White Rooks on rank 7: ×2 multiplier. Exactly one: +4 additive multiplier. | Reads the actual post-move board once per scored check. |
| U46 `position-matters` / Position Matters (formerly Mirror Opening) | ×1.5 at the rightmost occupied held slot; otherwise +4 multiplier. | A copy executes at the copier's slot; disabled occupied slots retain their position. |
| U47 `patron-of-the-arts` / Patron of the Arts | +2 additive multiplier per occupied held slot, including itself. | No rarity bonus; disabled occupied slots count. |
| U51 `apocalypse-prophet` / Apocalypse Prophet | ×1.5 with at least three live White Knights, Bishops, Rooks, or Queens of one type. | Counts only the live post-move board; no two-Queen exception. |
| U52 `minimalist-army` / Minimalist Army | ×1.5 when the committed encounter-start board had at most eight White pieces including King. | Reads the persisted encounter-start FEN; later captures cannot qualify it. Missing/invalid start context no-ops. |
| U55 `center-anchor` / Center Anchor (formerly Central Outpost) | +20 chips and ×1.5 if an actual checker is on d4/e4/d5/e5 and a live White Pawn geometrically defends that square. | Uses actual checker squares, not moved-piece participation alone. |
| U56 `color-complex` / Color Complex (formerly Opposite-Color Chaos) | +5 additive multiplier when both sides retain Bishops, each side's Bishops are internally same-color, and the two sides occupy opposite colors. | Bishopless or mixed-color positions do not qualify. |

All are whole-check effects applied in held order. Copies retain the copier's held-slot position. Legal score transactions, boundary/failure cases, card registry and shop purchase, save/reload, Field Guide, developer console, and provenance are covered.


## Owner-reviewed Uncommon tactical-board trial cohort

These five are conservative owner-reviewed trial definitions, not historical content. Each uses source Uncommon $6/$3 prices, remains copy-eligible under the existing pure-scoring copy rule, and introduces no pack or odds policy. All apply once in held order during the whole-check phase.

| Uncommon ID / display name | Trial trigger | Acceptance boundary |
|---|---|---|
| U27 `smothered-crown` / Smothered Crown | +10 chips per Black-occupied square adjacent to the Black King, capped at six. | Counts only in-board adjacent occupied squares; no attacked-square or extra Knight bonus. |
| U28 `forked-tongue` / Forked Tongue | ×1.5 when one actual White checker legally attacks the Black King and Black Queen or Rook. | Legal capture geometry is evaluated independently of turn and rejects absolute-pinned pseudo-attacks; no next-move capture is required. |
| U29 `skewer-line` / Skewer Line | ×1.75 when an actual checking White slider has an unobstructed ray through the Black King to the first Black Queen/Rook beyond it. | Blockers and wrong/nonchecking pieces do not qualify. |
| U30 `pin-and-win` / Pin & Win | +15 chips and +5 additive multiplier per distinct absolutely pinned live Black piece, capped at two. | Requires a Black piece between its King and a compatible White Rook/Bishop/Queen on a true pin ray. |
| U32 `back-rank-guillotine` / Back-Rank Guillotine | ×1.5 on an actual horizontal rank-8 Rook/Queen check to a Black King on rank 8 when every in-board adjacent rank-7 escape square is occupied by a Black Pawn. | Edge files inspect only adjacent files that remain on the board. |

U31 Desperado and U33 Windmill remain unimplemented and unclaimed; no speculative triggers were added. Tests cover legal checking moves and negative geometry, including a pinned pseudo-attack, blocked skewer ray, wrong geometry, pin cap, and edge-file back rank. Registry, shop, save/reload, Field Guide, developer console, and provenance paths are covered.

## Owner-reviewed Uncommon persistent-growth trial cohort

This owner-reviewed Gemini group uses the established Uncommon $6 purchase / $3 sale rule. These definitions are proposal trials, not historical content. Each owned instance persists its own growth in save schema 15. Copies read the terminal source instance's current score effect without copying or changing its progression; fresh purchases start with no progress. Disabled instances do not activate or grow. The four cards remain excluded from packs.

| Uncommon ID / display name | Reviewed trigger and progression | Acceptance boundary |
|---|---|---|
| U12 `evolutionary-scholar` / Evolutionary Scholar | Starts at ×1; +0.12× per successful use of an actual Chessvolution card while owned, capped at ×2.8. | Successful category study or `Chessvolution: Chaturanga` use counts; pack opening, unrelated studies, and rejected use do not. No family mappings change. |
| U18 `opening-book` / Opening Book | Starts +0; after the first successfully scored check on White move 1–8 in an encounter, adds +1 for later scored checks, capped at +16. | Triggering score uses the old value; only committed scored checks grow it. Per-encounter idempotency is stored with the card instance. |
| U19 `checkmate-collector` / Checkmate Collector | Starts ×1; +0.25× after a genuine checkmate clears the score quota, capped at ×2.75. | Under-quota mate, draw, non-mate quota clear, and opponent mate do not grow it. |
| U20 `shopkeepers-favor` / Shopkeeper’s Favor | Starts +0; +1 for each completed $5 cumulatively paid on rerolls while owned, capped at +20. | Stores exact paid reroll cash including remainder; rejected/free rerolls and ordinary purchases do not count. |

Acceptance tests exercise actual consumable, committed score, quota-clearing mate, paid reroll, disabled-instance and copy-scoring paths, plus exact save/reload and schema-14 migration with no fabricated prior growth. Registry, shop purchase, Field Guide, developer console, and provenance are included. Existing market odds, pack policy, and inventory capacity remain unchanged.
# Owner-reviewed Uncommon growth and cashout checkpoint

This checkpoint adds three owner-reviewed Gemini proposal trials at the existing source-backed Uncommon price of $6/$3: Shattered Crown (+0.15× per distinct White piece permanently destroyed, capped at ×2.8), Bounty Hunter’s Tally (+5 chips per distinct Black non-Pawn captured by White, capped at +125), and Dividend (+$2 on a genuine win when pre-reward cash is at least $25). Captures and sales do not count as White destruction; actual Glass destruction and Greed’s three distinct IDs do. Capture identities are scoped to the encounter and board piece ID. Growth is saved per held instance and affects later checks only. Dividend is a separate cashout receipt line and does not copy.

The Dagger of the Greater Good is source-supported from `MasterCard.cs` and `Score.cs`: at Boss encounter start it removes only the immediate right held card without sale proceeds, then adds half that card’s sell value to each checker activation. Fractional values are retained by the existing fixed-point multiplier scorer. It is not copy-eligible and does nothing when disabled or without a right neighbor.

Save schema 16 persists the new per-instance growth and sacrifice state and migrates schema 15 payout records with a zero Dividend line. These are trial rules and implementation provenance; this entry does not assert final balance.

The next owner-reviewed Uncommon trial cohort ($6/$3 each) adds Castle Keep, Promotion March, Double Stamp, and Shatter Insurance. Castle and promotion effects use committed legal move flags and stable White piece identities; schema 17 stores castle and promotion evidence, and schema 16 migration leaves missing evidence unknown so active legacy encounters fail closed. Double Stamp repeats only the selected built-in Natural or Laminated Aura vector once per held instance per check, after the ordinary Aura application; a copied descriptor keeps its own held-card identity. Shatter Insurance pays one $3 transaction per encounter only after an actual owned White Glass piece is removed by a scoring shatter. Captures, Greed destruction, and safety-canceled rolls do not qualify. All four are owner-reviewed trials and do not alter pack eligibility or source odds.

## Source-backed Master Pack typed output

The later Master Pack implementation supersedes earlier checkpoint statements that all active Master Cards were excluded from pack output. Original `Consumables.cs:320–403` defines the MC family and source sizes/prices; the typed revival path uses seeded uniform-with-replacement draws from active implemented registry entries. `packEligible` now mirrors live eligibility for implemented Common, Uncommon, and Rare identities. Blocked Legendary and unresolved prototype entries remain excluded. This enables only the source-declared Master Pack family and does not change regular market offer generation, rarity, or acquisition odds. Inventory duplicate/capacity rules run only at choice time; skip remains valid at full capacity. Details and the exact choice/save contract are recorded in `historical-consumables-index.md`.

### R19 Ian Nepomniachtchi provenance correction

The historical declaration is Common (“Ian Nepomniatchi,” `MasterCard.cs:82–85`), while the owner-approved Gemini roster correction of Dec 26, 2026, 12:55 PM CT promotes Ian Nepomniachtchi to Rare R19. These are separate facts and the registry records them separately. The source effect (`MasterCard.cs:240–246`) increments scaling for type 0 and resets it for type 1; the original piece constructors define type 0 as Pawn/Knight/Bishop and type 1 as Rook/Queen/King (`Pieces.cs:261–310`). Revival behavior is per-instance, commit-only scaling: each minor activation increments by one and applies the new additive multiplier, while each major activation resets progress to zero. Red Head retriggers follow the same activation order. No Ding Liren extension or copied growth is implemented.

## Owner-approved acquisition policy implementation

The owner-approved acquisition corrections supersede older checkpoint notes in this file that describe replacement draws or no held-item exclusion. White capture cash is credited from the actual legal move's captured Black piece type as Pawn/Knight/Bishop/Rook/Queen = $1/$1/$1/$2/$3; capture scoring and saved cash are unchanged. Master Card ordinary-shop selection and Master Packs choose Common 70% / Uncommon 25% / Rare 5% first, then uniformly within the eligible tier; ordinary draws exclude Legendary cards. New ordinary shop batches and all newly generated family-pack reveals are without replacement and omit currently held Master Card or consumable IDs. Piece Packs omit repeated piece types. Capacity does not filter ordinary offers or block pack opening; destination checks remain at purchase/choice boundaries. Previously saved/revealed offers are not rewritten.

Sissa and Time consume themselves before sampling up to two distinct eligible family cards, bounded by resulting held capacity and excluding every other currently held consumable ID. With a full two-card hand containing Sissa or Time, the transaction can commit one output. RNG advances only for generated outputs; if no eligible output remains, the original item/IDs/RNG/event history stay unchanged. This is an owner-approved transaction policy, separate from the historical source's replacement draw description. Targeted transaction coverage is in `tests/soloMove.test.ts`, `tests/anteRun.test.ts`, `tests/masterCardPack.test.ts`, `tests/piecePack.test.ts`, and `tests/historicalConsumables.test.ts`.

## Superseding Legendary and Ascension implementation checkpoint

The older paragraphs in this assessment describing Legendary effects, membership, and acquisition as gated are historical checkpoint notes and are superseded by David’s Dec 27 explicit approval. The current five-card roster and reviewed trial formulas are documented in `legendary-master-card-index.md`; canonical identity is **Viswanathan Anand**. Original source supports Legendary price $20/$10 and Carlsen’s Boss suppression; the other four score formulas are owner-reviewed trials, not historical source effects. Ascension is now the only acquisition path, at 0.3% independently per revealed slot in Cards of Chess and Chaturanga packs. Ordinary market and Master Pack generation still exclude Legendary. Runtime/save/guide tests cover the transaction and v37→v38 migration; direct-header production browser validation for an Ascension acquisition fixture remains pending.


## Dec 28 Legendary approval correction

David superseded the earlier balance caps for Kasparov, Nakamura, and Anand: their approved increments are uncapped gameplay growth. Sindarov also gains uncapped +0.25× Mult for each genuine encounter win with an actual White non-Pawn deficit worsened by at least three from encounter start; the growth is added to each conditional scoring factor and does not trigger on draw/loss/skip. These are owner-approved trial mechanics, not historical source claims. The current source/save/guide implementation is schema 39 and stores the latest committed board FEN for fail-closed win qualification.
