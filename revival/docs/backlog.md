# Revival backlog and stage gates

## Stage 1 complete

- Correctness fixes: atomic legal solo move/event handling including promotion; protected, stable pack sale state; distinct Master Card inventory and consumable/stat state; authoritative phase/turn and duplicate-event rejection; bounded UCI failure/recovery behavior.
- Review evidence and limitations are recorded in `../STATUS.md` Checkpoint 13.

## Stage 2 complete; awaiting review

- Dynamic eight-ante / 24-encounter structure, independent ante and encounter indices, encounter preview, final-encounter win gate, purpose-keyed seeds, versioned local saves and load validation are in place.
- Later quota/engine ladder entries are placeholders; do not treat them as tuned content. Browser evidence and limits are in `../STATUS.md` Checkpoint 14.

## Stage 3 complete; awaiting review

- `army.ts` holds an individual, stable-ID White roster and reserve/captured/destroyed/sold states, with legal lineup and castling checks, 24/16 caps, and one unsellable King. The market recruits one inspectable provisional Tempered Rook into reserve; prep supports legal bench/deploy, clone, sale with UI confirmation, and permanent non-king reserve destruction.
- Normal captures, en passant, castling rook movement, and promotion preserve/move the correct instance identity. Captures of White pieces recover automatically before the next encounter, keeping their original ID and modifiers. A score fixture verifies that a standard rook and recruited rook are attributed to their actual IDs and distinct base-chip values.
- Save schema 2 migrates schema 1 runs using standard starting-piece IDs and legal live PGN replay. Invalid, corrupt or unreconstructable records remain in localStorage. The launcher now fixes the default origin at loopback port 8765, fails with duplicate-launcher/reuse guidance on conflict, and documents that alternate ports/profiles have separate saves.
- Regression counts and browser evidence are in `../STATUS.md` Checkpoint 15. Still provisional: piece values, recruited-rook modifier effect, prices, recovery policy, and the later 8-ante balance ladder. No new modifier dispatcher, card catalogue or extra roster effects were started.

## Later stages (deferred)

- Complete scoring events and ordered passives.
- Economy and all three consumable families.
- Difficulty tiers and boss content.
- Accessibility/polish and balance/content.

Do not silently resolve open scoring, balance, or encounter design questions; keep them in `progression-questions.md` until decided.
