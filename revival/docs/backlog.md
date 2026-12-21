# Revival backlog and stage gates

## Stage 1 complete; awaiting review

- Correctness fixes: atomic legal solo move/event handling including promotion; protected, stable pack sale state; distinct Master Card inventory and consumable/stat state; authoritative phase/turn and duplicate-event rejection; bounded UCI failure/recovery behavior.
- Review evidence and limitations are recorded in `../STATUS.md` Checkpoint 13.

## Stage 2 — run architecture and deterministic state

Start only after Stage 1 review. Define explicit run/match/shop transitions, stable seeded random streams for opponent/offers/reveals, and persistence/replay boundaries. Add transition and reload tests before changing progression or balance. Keep fixture-only paths visibly separated from normal play.

## Later stages (deferred)

- Persistent individual army and piece identity.
- Complete scoring events and ordered passives.
- Economy and all three consumable families.
- Difficulty tiers and boss behavior.
- Accessibility/polish and balance/content.

Do not silently resolve open scoring, balance, or encounter design questions; keep them in `progression-questions.md` until decided.
