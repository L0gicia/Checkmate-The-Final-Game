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
