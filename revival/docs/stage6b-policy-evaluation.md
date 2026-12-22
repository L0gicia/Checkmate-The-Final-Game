# Stage 6B — below-floor opener policy evaluation

## Decision

The candidate below-floor opener did not demonstrate a reduction against the existing Skill Level 0 controller: all four paired games reached the 80-ply diagnostic cap, so there are **zero completed outcomes** and no meaningful win-rate comparison. Capped games are censored outcomes, not draws, and are excluded from completed-game scores. This pilot cannot support an Elo claim or show that the opener is gentler. The unsupported weakening policy is not shipped.

The middle comparison also does not establish a reliable ordering: UCI_Elo 1500 scored 2 wins, 1 loss, 1 capped (3 completed games, 66.7% of completed points) against native 1320. The late comparison had 1 win, 1 loss and 2 capped (2 completed games, 50%). These tiny, incomplete samples are descriptive only and have no useful confidence interval.

## Candidate evaluated (not shipped)

The experimental opener searched with the bundled Stockfish 19 Lite at native `UCI_LimitStrength=true`, `UCI_Elo=1320`, MultiPV 3 and 200 ms, then used the run's deterministic opponent stream to select rank 2 or 3 on 50% of committed replies when alternatives were available. This was an explicit controller policy, not a fake UCI rating. It was compared at the same nominal per-move time to the prior `UCI_LimitStrength=false`, Skill Level 0, 200 ms controller. Middle/late candidates were native UCI_Elo 1500/350 ms and 1900/450 ms, compared to native 1320/350 ms and 1500/450 ms respectively.

The production weakening edit was reverted because the matchup evidence failed the precondition of demonstrating a genuinely weaker opener.

## Final configured ladder

The later configured early-game tiers now use the engine's actual native controls. The opener remains the already shipped Skill Level 0 profile while below-floor evidence is absent.

| Encounter | Controller sent | Search budget | Roadmap wording |
|---|---|---:|---|
| Opening Lessons | `UCI_LimitStrength=false`, `Skill Level=0` | 200 ms | Skill Level 0/20; rating uncalibrated |
| Rising Rival | `UCI_LimitStrength=true`, `UCI_Elo=1500` | 400 ms | provisional native Stockfish UCI_Elo target 1500; not measured human rating |
| Boss Board | `UCI_LimitStrength=true`, `UCI_Elo=1900` | 600 ms | provisional native Stockfish UCI_Elo target 1900; not measured human rating |
| Encounters 4–24 | `UCI_LimitStrength=false`, prior Skill Level placeholders 9–20 | 650–1650 ms | labeled structural placeholders, not calibrated |

The increasing native targets are controller settings, not human-equivalent ratings. No unsupported numbers below the bundled native floor are sent. The in-game Roadmap and live opponent label distinguish native targets from measured ratings. Match progression, save schema, move budget and outcome rules are unchanged.

## Pilot evidence

The reproducible run used the exact bundled JS/WASM in two independent Node child processes, chess.js legal move application, two fixed opening prefixes, both colors per pair, four games per pair, and an 80-ply cap. It ran on Linux x64, Node v24.22.3, AMD EPYC 9V74 cloud host (3 available logical cores), and took 267 seconds. Raw games and alternative-choice counts are in [opponent-policy-stage-6b.json](opponent-policy-stage-6b.json). The pilot harness is [benchmark-opponent-policy-stage6b.mjs](../scripts/benchmark-opponent-policy-stage6b.mjs).

| Candidate vs reference | Completed W-D-L | Capped | Interpretation |
|---|---:|---:|---|
| Seeded 1320 alternatives vs old Skill 0 | 0 completed | 4/4 | no comparative result |
| Native 1500 vs native 1320 | 2-0-1 | 1/4 | 3 completed; too small |
| Native 1900 vs native 1500 | 1-0-1 | 2/4 | 2 completed; too small |

The machine/engine pool is not a human-rated pool. Native `UCI_Elo` is a Stockfish setting and must not be described as human Elo. Stockfish's supported native option range was observed in the previous Stage 6A verification as 1320–3190; Skill Level is separately 0–20, and native `UCI_Elo` governs only with `UCI_LimitStrength=true`. Official references: [Stockfish UCI options](https://github.com/official-stockfish/Stockfish/wiki/UCI-%26-Commands) and [Stockfish.js v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2).

## Verification and next evidence

The final source/config tests verify the exact UCI command mode and advertised range, every ladder setting's supported range, native target monotonicity, and Roadmap labels. `npm run typecheck`, `npm test` (98/98), `npm run build`, `git diff --check`, and `node --check scripts/benchmark-opponent-policy-stage6b.mjs` passed. The production build did not contain the development-only native-target fixture query. In isolated cloud Chromium, the actual bundled worker handled a controlled Big Blind fixture at UCI_Elo 1500 and replied legally after e4; the Roadmap visibly labeled 1500 and 1900 as native settings, not measured player ratings. A separate normal play saved/reloaded with `e4 c5` history intact. The controlled fixture is not a played match or balance result. David's Mac, Chrome and Desktop were not accessed.

Before a weaker opener can ship, use a deterministic legal-position decision-quality diagnostic with curated positions that expose move quality and checking concessions, compare it to Skill Level 0, and evaluate choices with an independent stronger engine. Report this separately from Elo. Any human-equivalent estimate still needs credible human-rating anchors and out-of-sample data. Score-quota clear rate is a separate measurement from ordinary chess game outcomes.
