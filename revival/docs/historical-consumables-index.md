# Historical consumable cohort — bounded implementation record

This checkpoint implements six source-named consumables from `Consumables.cs`. Effects and family membership below are source-supported; the $4 Chaturanga family price is the established revival trial price and does not claim a historical standalone price for its individual cards. No new odds, family, standalone market offer, or acquisition policy was added.

| Card | Implemented effect | Acquisition and transaction boundary |
|---|---|---|
| Cards of Chess: Cassia the God of Chess | Raises all ten check-category levels and the independent Capture Bonus level by one. | Eligible through the existing Cards of Chess pack. A successful use commits once; it does not call the Chessvolution-use progression path or alter offer visibility. |
| Chaturanga: Spanish Royal Coffers | Adds the sum of current held Master Card sell prices to cash. | Eligible through the existing Chaturanga pack. Cards remain held; no sale transaction runs. |
| Chaturanga: Swiss Gold Reserves | Adds `min($15, current cash)` to current cash. | Eligible through the existing Chaturanga pack. It does not replace or cap the bankroll at $15. |
| Chaturanga: The Copier | Copies the last successfully consumed eligible Chaturanga or Chessvolution card. | Eligible through the existing Chaturanga pack. Copier does not update last-used history and cannot copy itself. Missing, blocked, or legacy-unknown history is a no-op. |
| Chaturanga: Sissa the Inventor | Creates two uniformly selected eligible Chaturanga family cards, with replacement. | Eligible through the existing Chaturanga pack. Both inventory slots are preflighted; capacity failure leaves the item, IDs, seed counters, and event history unchanged. |
| Chaturanga: Time | Creates two uniformly selected eligible visible Chessvolution cards, with replacement. | Eligible through the existing Chaturanga pack. Both inventory slots are preflighted; capacity failure leaves the item, IDs, seed counters, and event history unchanged. |

The existing consumable-use policy still controls timing: prep/shop uses are available; a playing-phase use requires a safe White player turn, and Cards of Chess remain prep/shop-only. Successful Chaturanga/Chessvolution uses update a versioned last-used field, except Copier. Older saves migrate that field to `null`, because their history is not authoritative. New grants receive unique held IDs and do not recursively activate.

Save schema 21 used `checkmate.ante-run.v21`; the Master Pack addition below advances the current schema to 22 while preserving the v21/v20/v19 fallback chain. Carlsen’s committed suppression remains saved after the Boss cashout; the card can be sold in the post-encounter shop without invalidating that run, and the next encounter resets suppression. These are implementation and provenance decisions, not a balance claim or public release.

## Master Pack — source-backed typed output

Original `Consumables.cs:320–403` declares MC (Master Card) alongside CC, Chaturanga, Piece, and CV pack families. Its pack sizes and prices are Normal 3 offers / 1 choice / $4, Jumbo 5 / 1 / $6, and Mega 5 / 2 / $8. MC reveals Master Cards uniformly with replacement; regular shop rarity weights do not apply. The revival now has a distinct typed Master Pack offer and choice path, separate from consumable pack contents. It draws from currently implemented registry entries whose status is eligible, including Common, Uncommon, and Rare cards. Blocked Legendary identities and unresolved prototype cards remain excluded. The source-backed availability changes `packEligible` for live implemented cards because this typed choice path now exists; it does not change rarity or add Legendary acquisition.

Family selection is uniform among the four current eligible source families: Master Pack, Cards of Chess, Chaturanga, and Evolution Pack (Chessvolution). Piece Pack remains deferred. Offers are not filtered for owned IDs or remaining capacity during generation. At selection, the existing five-card Master inventory cap and no-duplicate-card-ID policy apply with a visible rejection reason; a paid pack may still be skipped when full. A valid choice adds fresh stable card-instance IDs without another charge. A multi-choice is validated as one transaction before any card is granted, and open/selected typed offers survive v22 save/reload. Invalid choice leaves the pack open, inventory and cash unchanged. No normal market price, supply, or odds were changed.

The Field Guide lists the live Master Pack and its eligible registry pool. Chaturanga Pollution remains deferred to a later modifier milestone; this work adds no standalone consumable price or Plastic application rule.
