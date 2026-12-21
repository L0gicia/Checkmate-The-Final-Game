# Check scoring vertical slice (isolated, not in game flow)

## Design evidence

- `Checkmate The Final Game/Chess Mechanics/UserStats.cs:144-160` defines checks as level-1 base `[chips, multiplier]` plus per-level additions. `:162-186` gives the category catalog, including Direct Check base `[5,1]`, increment `[10,1]`, and Double Check `[30,3]`, increment `[20,2]`. `:189-195` adds each level change to both slots.
- `Consumables.cs:204-215,229-231` gives `Chaturanji` the first check in the list (Direct Check) and `consumeCVCard` calls `levelchange(1)`. David confirms Chessvolution upgrades are category-level upgrades.
- `Pieces.cs:127-128` names four piece score slots as `+pts`, `×pts`, `+mult`, `×mult`. Standard constructor seeds at `:261-302` are Pawn +1, Knight +3, Bishop +3, Rook +5, Queen +9; King +4 appears at `:306-312`.
- David confirms the game model: category establishes chips and multiplier; involved pieces add chips; future piece effects can modify either side and retrigger.

## Implemented contract

`src/roguelike/checkScore.ts` calculates category base + level increments + explicit additive piece chips, then multiplies the chips total by the category multiplier. It returns each component and a per-piece breakdown. The ordinary chess adapter does not call it. `src/roguelike/scoringLab.ts` wraps the calculator for exactly one sample legal move and the demo-only Chaturanji category upgrade/replay. Test fixtures use explicit piece inputs; this does not establish canonical balance or live behavior.

Examples:

- Direct level 1 + rook 5 + bishop 3: `(5 + 0 + 5 + 3) × 1 = 13`.
- Direct level 2 + rook 5: `(5 + 10 + 5) × (1 + 1) = 40`.
- Double Check level 2, no piece input: `(30 + 20) × (3 + 2) = 250`.

## Kept out / unresolved

- `Score.cs:100-140` does not use `checktype`; it applies `getPtscore()` to involved pieces and then multiplies score slots. `:136-140` interprets `[0]` as chip addition and `[1]` as chip multiplier, whereas ordinary `Pieces` seeds use `[5,0,0,0]`; a literal application would multiply chips by zero. Separately `Pieces.cs:127` declares `getPtscore()` as returning `string` despite the field being `double[]`.
- `PointScore.cs:123-149` gives direct rook 6, but its enum declares `DirectCheckRook` (`:13-17`) while evaluator uses nonexistent `DirectRook` (`:127-131`). No check detection or wired seed backs a 6 chip rook value; it is not used here.
- Check detection/category trigger rules, overlap stacking, piece multiplier/effect behavior, retriggers, card UI/use, tournament/boss/economy systems are not implemented or approximated.

## Scoring Lab fixture

`SCORING_LAB_FEN` positions a black king at e8, white rook at a1 and white king at h1. Only the exact legal move a1–e1 is recognized by the lab adapter as its sample direct rook check. Its visibly provisional rook contribution is +6 chips, drawn from the broken `PointScore.cs` candidate table, not promoted to global piece balance. Baseline is `(5 category + 6 fixture) × 1 = 11`. The original Chaturanji mapping upgrades `Checks.getAllChecks().get(0)` (Direct Check) once: replay is `(5 category + 10 level + 6 fixture) × 2 = 42`. The check scoring/replay is demonstrated; no tournament or automatic general check classifier is simulated.
