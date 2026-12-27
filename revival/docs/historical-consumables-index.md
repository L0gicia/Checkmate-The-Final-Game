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

Save schema 21 uses `checkmate.ante-run.v21` and preserves schema 20 (`v20`), 19 (`v19`), and earlier key fallbacks. Carlsen’s committed suppression remains saved after the Boss cashout; the card can be sold in the post-encounter shop without invalidating that run, and the next encounter resets suppression. These are implementation and provenance decisions, not a balance claim or public release.
