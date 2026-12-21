# Revival backlog and stage gates

## Stage 1 complete

- Correctness fixes: atomic legal solo move/event handling including promotion; protected, stable pack sale state; distinct Master Card inventory and consumable/stat state; authoritative phase/turn and duplicate-event rejection; bounded UCI failure/recovery behavior.
- Review evidence and limitations are recorded in `../STATUS.md` Checkpoint 13.

## Stage 2 complete; awaiting review

- Dynamic eight-ante / 24-encounter structure, independent ante and encounter indices, encounter preview, final-encounter win gate, purpose-keyed seeds, versioned local saves and load validation are in place.
- Later quota/engine ladder entries are placeholders; do not treat them as tuned content. Browser evidence and limits are in `../STATUS.md` Checkpoint 14.

## Stage 3 — individual army

Begin after Stage 2 review. Define stable piece IDs, board-square mapping, deployment/reserve/injured/destroyed lifecycle and legal lineup validation. Do not add scoring effects, roster shop offers or boss content until identity, captures, promotion and persistence are tested.

## Later stages (deferred)

- Complete scoring events and ordered passives.
- Economy and all three consumable families.
- Difficulty tiers and boss content.
- Accessibility/polish and balance/content.

Do not silently resolve open scoring, balance, or encounter design questions; keep them in `progression-questions.md` until decided.
