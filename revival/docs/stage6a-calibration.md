# Stage 6A — opponent strength calibration pilot

## Result

No human-equivalent Elo rating is established. No human-rated or online-player anchor data was available or used. The app continues to show `Elo estimate: uncalibrated`; this pilot does not justify replacing the opening tier or later placeholders with claimed human Elo bands.

The three configured opponents are distinct controller settings, not player ratings:

| Encounter | Stockfish Skill Level | Search per engine move | Pilot reference |
|---|---:|---:|---:|
| Opening Lessons | 0 / 20 | 200 ms | Native UCI_Elo 1320 |
| Rising Rival | 5 / 20 | 400 ms | Native UCI_Elo 1700 |
| Boss Board | 8 / 20 | 600 ms | Native UCI_Elo 2200 |

These reference numbers are Stockfish's own `UCI_Elo` settings, not measured human Elo. The bundle reported `UCI_Elo` range 1320–3190 and `Skill Level` range 0–20. The app sends `UCI_LimitStrength false`, then `Skill Level`, then `go movetime`; it does not send UCI_Elo. So the bundled native 1320 floor is not the configured beginner opponent. The configured values and the in-game limits were left unchanged.

## Reproducible pilot

From `revival/`, with the existing lockfile-installed dependencies and no additions:

```sh
npm ci
npm run build
node scripts/benchmark-opponent-strength.mjs
```

The runner checks its candidate settings against `src/engine/anteStrength.ts`, checks the live UCI options/ranges, and plays with two independent processes loading the exact bundled Stockfish 19 Lite single-threaded WASM engine. It uses chess.js to validate/apply every UCI move. Each matchup uses two fixed opening prefixes and both colors, four games total. Candidate and reference use the same per-move time budget for that matchup. It caps at 100 plies and labels a cap as a truncated draw. The fixed opening suite ID is `checkmate-stage-6a-v1`. Stockfish Skill Level exposes no UCI random seed in this build, so engine move randomness is not reproducible; the fixed opening and color schedule are reproducible.

Recorded run: 2026-12-22, Linux x64, Node v24.22.3, AMD EPYC 9V74 cloud host with 3 logical cores available, 365 seconds. Raw per-game moves-to-end/truncation and environment metadata are in [opponent-calibration-stage-6a.json](opponent-calibration-stage-6a.json).

| Candidate vs native reference | Wins–draws–losses | Score | Truncated by 100-ply cap |
|---|---:|---:|---:|
| Skill 0 / 200 ms vs 1320 | 1–1–2 | 37.5% | 1 of 4 |
| Skill 5 / 400 ms vs 1700 | 3–1–0 | 87.5% | 1 of 4 |
| Skill 8 / 600 ms vs 2200 | 3–1–0 | 87.5% | 1 of 4 |

The run is useful only as an ordering smoke test. Four games per pair, one truncated result in every pair, only two opening prefixes, and uncontrolled Skill Level randomness leave wide uncertainty. No pool-equivalent Elo point estimate or interval is reported. The ratings-like target used for each reference is an engine control, not an external anchor scale. The score quota and roguelike clear rate were not measured by these chess games.

## Sources and exact engine evidence

- Official Stockfish UCI options and commands: <https://github.com/official-stockfish/Stockfish/wiki/UCI-%26-Commands>
- Stockfish.js v19.0.2 upstream release/docs: <https://github.com/nmrugg/stockfish.js/tree/v19.0.2>
- The exact app bundle and checksums/provenance: `engine/PROVENANCE.txt`, `engine/Stockfish-README.md`, and the adjacent GPLv3 `engine/Stockfish-Copying.txt`. Corresponding Stockfish.js source archive is included beside the runtime.
- Observed live UCI options: `option name Skill Level type spin default 20 min 0 max 20`; `option name UCI_LimitStrength type check default false`; `option name UCI_Elo type spin default 1320 min 1320 max 3190`.

The actual hosted user entry point was also opened in isolated cloud Chromium (390 px and desktop). A fresh run started from the Small Blind preview, accepted e2–e4, and received legal `...e5`; the UI said `Opening Lessons`, `Skill 0/20 · 200 ms search`, and `Elo estimate: uncalibrated`. No browser errors occurred. This is an actual first-opponent smoke check, not an actual multi-ante balance playthrough. David's Mac/Chrome and Desktop were not used.

## Next evidence needed

To publish human-equivalent ranges, run a larger paired, color-balanced tournament against a credible anchor pool tied to a documented human rating pool and equivalent time controls, with independent engine processes, a larger fixed opening suite, enough completed games to estimate uncertainty, out-of-sample validation, and exact platform/runtime provenance. Keep UCI native target, internal engine-pool estimate, and human-scale estimate as separate fields. Calibrate check-score quota clears separately from ordinary chess results. The historical point quotas are owner-approved; engine-strength entries remain provisional until this evidence exists.
