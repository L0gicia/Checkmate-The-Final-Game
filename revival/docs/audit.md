# Legacy gameplay audit

Repository inspected at `4bfe289c38445ca845982475d43771054b87cb26` (main); the public remote has only `main`. No root `LICENSE` or `AGENTS.md` exists. Unity 6.0 project with URP 2D and legacy Lizard source in MIT license; browser code does not copy legacy assets. Unity could not be run here.

| System | Evidence and source | Confidence | State / interpretation |
|---|---|---:|---|
| Check based scoring | `UserStats.cs:144-196` provides active category base pairs and per-level additions; David confirms category score initializes chips/multiplier, involved pieces add chips, and Chessvolution upgrades the category. `Score.cs:100-140` shows involved-piece effects and final multiplication, but also has defects described in `check-scoring-slice.md`. | Medium for model, high for category arithmetic inputs | Implemented as an isolated, pure category progression calculator with explicit piece-chip inputs and a breakdown. It is not connected to chess check detection or normal chess mode. Legacy piece seed values are injectable fixtures, not canonical balancing. |
| Master Cards | `MasterCard.cs` defines rarity collections, held-card cap from `UserStats` (5), catalog names, score hooks and copy-neighbor hooks. `Score.cs` loops effects during check scoring. | Medium | Effects are conceptually mostly check-time; code includes broken constructors, references and inconsistent effect dispatch. Card UI object hooks exist in `Consumables.cs`, not evidence of a live hand. |
| Consumables | `Consumables.cs` catalogs The Cards of Chess, Chaturanga cards, Chessvolution cards; `UserStats.cs` starts with 2 slots, tracks last used and applies effects. | Medium | Intended effects include cloning pieces, modifying editions/check levels, money and adding consumables. Code is syntactically invalid in places, uses unresolved types, and no reliable use flow was found. |
| Tournaments | `Tournament.cs` has base-point requirement ladder, target ELO ladder, game and tournament counters, fail state and skip/defeat advancement. | Medium | Indexing/symbol errors; progression and win/fail flow incomplete. No authoritative round semantics beyond comments/arrays. |
| Upgrades / economy | `UserStats.cs` has money, consumable slots, shop slots, interest/max-interest and card capacity; `Shop.cs` weighted categories, reroll base cost 5, two packs; `MasterCard.cs`/`Consumables.cs` buy/sell fields. | Low-medium | No consistent buy/sell transaction; weighted roll code has type/logic issues; interest refers to undefined variables. Treat numbers as design notes, not balanced rules. |
| Bosses | `Tournament.cs` declares regular/final boss pools, unseen/seen selection, prizes 15/25, names and a Crusader every-10-move example; Magnus card comment disables boss blind. | Medium for names/intent; low for mechanics | Boss arrays/effect implementation are incomplete and malformed; visualizer expects Resources/Bosses assets not found at that path. No reliable boss behavior should be ported yet. |

## Scene and hookup observations

Unity scenes: `Assets/InGame.unity`, `Assets/OpponentSelect.unity`, `Assets/Shop.unity`, `Assets/Scenes/NewGame.unity`, plus template `Assets/Settings/Scenes/URP2DSceneTemplate.unity` and stale `Assets_dst/Checkmate.unity`. `NewGame` and `Shop` contain canvas/text/button objects (e.g. Items Here, YourMoney, Reroll, Packs, ScoringMenu, GameScore, Points, Mult); `OpponentSelect` has Points, MasterCardArea, Consumables, ScoringMenu and GameStats. Scene YAML references Unity package scripts but no project-authored gameplay script GUID appears connected to these scene objects in the inspected excerpts. Script visualizer classes expose public prefab/parent fields, but no demonstrated scene hookup. `InGame`/`OpponentSelect` include default camera/UI scaffolding; scene wiring is not reliable evidence of functioning gameplay.

## Browser milestone boundary

First revival slice is ordinary local two-player chess only. Roguelike scoring/cards/economy/tournament/boss mechanics remain out until intended rules are reconciled. Preserve the Unity project unchanged. Do not reuse historical image assets until their ownership/license is known.

## Check scoring decision (not implemented)

David confirmed the category-first model. The legacy category arithmetic is traceable, while exact piece-score wiring remains ambiguous: `Score.cs:100-140` uses `getPtscore()` and ignores `checktype`; `Pieces.cs:127-128` declares a four-slot array but its getter returns `string`, and default piece constructors seed +chips values while the score modifier interprets slot 1 as a multiplier. `PointScore.cs` contains a conflicting, broken direct rook value of 6.

**Current assumption, per David:** use `UserStats.cs` category bases and level increments; pass involved piece +chips explicitly. Keep piece values injectable and isolated until their wiring is confirmed. See `check-scoring-slice.md`.
