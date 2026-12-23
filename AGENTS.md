# Repository guidance

- Keep revival work under `revival/`; preserve Unity legacy project files and assets.
- Browser revival is static and local. Solo Ante Run uses only a bundled, offline browser chess engine; Hotseat Practice and Scoring Lab remain separate practice modes. Do not add remote AI, multiplayer backend, hosted game services or paid services.
- Keep chess rules in the domain adapter and UI in the browser layer. Pin dependencies and include licenses.
- Treat legacy mechanics as evidence with confidence and defects recorded in `revival/docs/audit.md`; do not resolve ambiguities silently.
- Do not import legacy assets into browser code without clear rights.

## Restoration branch contract

- On `restoration/original-vision`, read `revival/docs/owner-approved-contract.md` before changing gameplay. David's Dec 22 approved amendments supersede earlier provisional policies: ten category profiles (including swapped Discovered/Double and BMM 200×20), independent Capture bonus, 4 check opportunities plus 50 White moves with score/mate/draw/quota before exhaustion, draw/capture-cash behavior, no-reserve ranks1–3 lineup, Apocalypse two-copy creation, and Glass lifecycle.
- Write executable acceptance tests first and record expected-red behavior at the frozen baseline. During the contract gate, only docs/tests may change; no production gameplay code or dependency/lock changes. Do not weaken established tests to produce green.
- Keep true source gaps separate from owner decisions. Never infer missing catalog effects or source-array mappings. Intentional retriggers/multiple checker contributions must remain distinct from duplicate event delivery.
- A later core implementation must pass the representative full gameplay cycle in `revival/docs/owner-approved-contract.md` before broad content/polish. Dot independently reviews exact SHA/diff, actual interactions and evidence before every gate.
