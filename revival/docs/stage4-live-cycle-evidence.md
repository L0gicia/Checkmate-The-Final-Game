# Stage 4 live-cycle checkpoint evidence

Status: observed local browser interaction in the development build; fixture-backed and not a release claim. Dot review remains required.

## Fixture boundary

- Entry route: `http://localhost:3000/?dev-live-play` (development-only). On load the app removes the query parameter and saves a normal run snapshot.
- Seed selection: first seed `qa-live-play-N` for which `seededValue(seed, 'glass', 0) < 0.2`; the observed run was `qa-live-play-8` (also visible in the deterministic market offer IDs).
- The fixture supplied only a normal Small Blind prep state, $20 starting cash, held The Princess and Deja Vu, and a reproducible Glass roll. It did not set a board outcome, score, market purchase, or terminal phase.
- Visible controls applied Glass and Red Head to `white:b:f1`, moved that bishop to b3 in setup, and began the real encounter.

## Observed click and result trace

| Action | Observed result |
|---|---|
| Use The Princess on `white:b:f1` | Prep board identified `white:b:f1` as Glass ×3 piece chips. |
| Use Deja Vu on the same bishop | Prep board identified the Red Head score retrigger. |
| Reposition f1 bishop to b3; begin Small Blind | Legal encounter began at 0/70 points and 50 moves. |
| Play b3xf7+ through the board | The real legal check scored; live Stockfish answered. The match cleared at 49 White moves remaining. |
| Open cash-out | UI showed Base $5, unused moves +$4, interest +$2, total $11. |
| Continue and buy The True Knight | Shop showed $32 and charged $4; owned Master Card instance persisted. |
| Buy Cards of Chess pack; choose Apocalypse | Pack cost $4; held Apocalypse appeared. |
| Use Apocalypse on `white:n:b1`, squares a3/c3, explicitly confirm both copies | Two fresh copies `piece:17` and `piece:18` appeared; hand consumed. |
| Reload while in shop | Market purchase, both copies, and sold pack choice remained. |
| Leave shop; reload next prep | Big Blind preview and copies on a3/c3 remained. |
| Skip Big Blind; begin Boss | Boss preview and live board showed The Crusader, four added Black knights at a6,b6,g6,h6, 0/150 and 50 moves. No Boss skip control appeared. |

The screenshot deliverable from this browser session shows the live Crusader encounter. A prior unseeded browser interaction was also observed: e4, Stockfish e5, Nf3, Stockfish Qe7, reload, with the board and 48/50 allowance restored. That sequence is separate and was not represented as this fixture's run.

## Remaining limits

- This is a bounded dev fixture, not an unseeded run or a full Boss win. No Boss moves/outcome were played after reaching the current Boss.
- The fixture's seed is for Glass determinism. All check, engine reply, score, cash-out, shop decisions, purchases, use, transitions, and Boss setup above came from visible app interaction.
- Automated replay coverage also round-trips actual scoring-shatter cash-out/draw with retained capture cash and a separate legal `Qg7#` Glass mutation fixture. The terminal loss replay keeps the mate SAN and exact destroyed ID in its mutation ledger.

## Follow-up: normal unseeded run and Boss engine failure

This follow-up began by using the app's visible **Restart run** control from the previous fixture. The app created a fresh run with a random run ID, natural 16-piece starting army, no held items, and no preloaded cash or score. No development query parameter, fixture state, or forced outcome was used.

| Action | Observed result |
|---|---|
| Small Blind: e4, engine c5; Nf3, engine Nc6; Bc4, engine a6; Bxf7+, engine Kxf7 | Bishop was captured; score reached 48/70. |
| Nf3-e5+, engine Ke6; Qg4+ | Quota cleared. Cash-out showed base $5, unused-move payout +$4, interest +$0; after continuing, shop cash was $10. |
| Buy The True Knight for $4; reroll regular offers for $5; reload shop | The card remained owned; regular offers changed to Chessvolution · Shatranj and Master Card · The True Rook; protected packs and voucher remained. |
| Leave to Big Blind prep; reload | Captured bishop `white:b:f1` returned to its original setup square. |
| Big Blind: e4/e5, Nf3/Nf6, Bc4/d5, Bxd5/a6, Bxf7+/Kxf7, Nf3-e5+ | The True Knight was active: the bishop check scored 48/105 and the knight check cleared quota. Cash-out showed base $7 and unused-move payout +$4; continuing showed $15 shop cash. |
| Buy Chessvolution · Chaturanji; redeem Savings Mark voucher for $6; buy Normal Cards of Chess for $4 and choose Greed | Chaturanji showed Direct Check level 2. Voucher redemption and pack purchase were charged in the visible shop. |
| Use Greed | The UI listed exactly `white:p:a2`, `white:q:d1`, and `white:p:c2` as destroyed and increased cash from $1 to $26 once. |
| Buy Normal Chaturanga pack for $4, choose The Princess, apply it to `white:b:f1` | The bishop showed Glass ×3; the modifier remained in the next setup. |
| Start the current Crusader Boss; play legal e4 | The app accepted e4 but Stockfish failed. Visible message: “Uncaught [object Object] Use Retry local engine; no extra move or score was recorded.” One Retry produced the same error. No further retries were made. |

The normal unseeded run therefore demonstrated a scored legal match, two cash-outs, a paid Master Card, paid reroll, voucher redemption, paid named Chessvolution, Greed, paid Glass card, capture return, and persistence through reload. It did not reach a Boss reply or outcome. The actual Boss setup displayed four added Black knights on a6, b6, g6, and h6. Earlier fixture evidence remains separate: it demonstrates Apocalypse's two-copy use and Boss setup, but does not substitute for the unseeded path. Existing tests/fixture assertions, not this browser run, cover skip visibility, draw/loss/mate, invalid operations, and other edge conditions.

Browser evidence is a local UI observation; the visible local engine failure is a concrete unresolved blocker for natural Boss play. No code changed as part of this follow-up evidence capture.

## Bounded natural UI follow-up: scoring, market, Boss and reload

A fresh local origin (`127.0.0.1:8774`) was used to avoid modifying the existing saved run at the other port. There was one short exploratory opening (e4 d5 Nc3 Nf6 Qh5 Nxh5, then Bb5+ Nd7 Bxd7+ Bxd7; score 57/70). It was restarted once through the visible app control for the purposeful playtest below. This was not a seeded dev fixture and no outcome or score was preloaded.

| Action | Observed result |
|---|---|
| In Small prep move `white:b:f1` from f1 to b3, begin, play Bxf7+ | Legal check scored 48/70 (24 chips × 2); captured White bishop was taken by engine `...Kxf7`. |
| Play Nf3; engine Nc6. Play Ne5+; engine Nxe5. Play e4; engine Nf6. Play Qh5+ | Legal checks scored 9 and 13 more; quota reached 70/70. Cash-out displayed base $5 + unused-move $4 + interest $0 = $9. |
| Continue to market; buy The True Rook for $4; buy Jumbo Sealed Chaturanga Pack for $6 | Market showed $10 cash after collecting payout, then $6 after Master Card purchase and $0 after pack purchase. Opened pack, selected one of five visible The Princess choices, and took it. The True Rook remained owned with instance `rook-tempering:0`. |
| Apply The Princess to captured `white:b:f1`; leave shop | The card applied Glass ×3 to exact captured ID `white:b:f1` and was consumed. Big prep displayed that same ID returned at b3 with Glass. |
| Skip Big Blind; begin Boss | Skip advanced without a Big cash-out to the actual Inquisition setup. Preview and board showed Black bishops at a6, b6, g6, h6; 0/150 score and 50 White moves. No Boss skip control was present. |
| Boss: Bxf7+; engine Bxf7; e4 / engine d6; Qh5 / engine Bxh5; Nf3 / engine Bh3; d3 / engine Bxc1 | Bxf7+ scored 144/150 (24 chips × 6 after Glass). Trace recorded the 20% shatter roll did not trigger. The engine captured the White bishop on f7. The h6 Boss bishop later captured the White queen on h5; the bishop on h3 then captured the c1 bishop. The purchased True Rook stayed owned but did not activate because no Rook gave check. Score remained 144/150. |
| Reload while still in the active Boss | The page returned to a new Small Blind prep with the natural 16-piece starter army, no Master Card, no Glass modifier, no prior match trace, and no visible “Continued saved run” notice. The previously visible Boss state (Inquisition, 144/150, 45 moves left and its move history) did not restore. This is a concrete persistence failure observed on this isolated local origin; its root cause was not established in this playtest. No claim is made that the Boss was won, drawn, or lost. |

For the last pre-reload position, deterministic `chess.js` enumeration against the exact visible move sequence found no immediate White checking move. The position was materially down: White had lost the Queen and both Bishops, and Black retained Queen, Rooks, Knight and multiple Bishops. We stopped rather than extend the playtest through speculative non-check moves. This does not establish that no later win or check exists; it means the genuine Boss outcome gate remains open. The visible browser currently shows the post-reload fresh Small prep, not the vanished Boss board.

## Current natural-play attempt at scoring-restoration checkpoint `e2a7399`

- Rebuilt exact commit `e2a7399ad5e94a7d400dfe414fd0d2339c1decb1` with `npm run build`, then opened a fresh isolated local origin at `127.0.0.1:4390`. The run began from the normal Small Blind preview with the unmodified 16-piece roster, $0, 0/70 score, 50 White moves, no held items or preloaded outcome. Moved the ordinary White bishop from f1 to b3 through setup controls and began the encounter.
- The first root URL attempt reported `Refusing origin-wide service-worker scope; serve Checkmate beneath /Checkmate-The-Final-Game/`, so it was not used for game moves. Opened the proper app-scoped `/Checkmate-The-Final-Game/` path and served the built app's files from that same exact path. On reload the app reported `Preparing the isolated local Fairy-Stockfish engine…`; all board controls remained disabled. A subsequent fresh accessibility snapshot retained that exact readiness state, 0/70 score and 50 moves. No White or Black move was recorded; no result, cash-out or market interaction is claimed. Stopped this bounded attempt without repeated retries.
- This is not a completed natural run. Existing historical natural/fixture evidence above retains its own original SHAs. In particular, prior fixture scoring totals (including 504) predate the restored starter chips at `52857b67`; do not reuse those as current expected totals without recomputing the exact score input. Current owner-contract test at `e2a7399` verifies the new first-shatter and second-shatter behaviors separately.
