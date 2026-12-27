# Deterministic scoring fixture snapshot

Reproduce the structured JSON with `npm run --silent scoring:snapshot` from `revival/`. The command calls the same `scorePlayerCheck` path used by the score tests; each fixture and its no-held-Master-card baseline must classify as a legal scored check or the script exits with an error. The JSON includes compact ordered scoring-phase deltas, held-card identities, and each fixture's calculator output with held cards removed.

This is a compact calculator diagnostic, not a playability estimate, acquisition model, or full-run balance result. Fixtures use documented legal positions; they do not model repeated encounters, shop access, card availability, move selection, or the likelihood of constructing these positions.

| Fixture | Primary check | Held-card slice | Points |
| --- | --- | --- | ---: |
| Direct baseline | Direct | none | 10 |
| Direct Pressure control | Direct | Common Direct Pressure | 40 |
| Common additive pair | Direct | Common Tempo + Direct Pressure | 70 |
| Battery Alignment | Double | Uncommon ×1.5 category factor | 228 |
| Crossfire | Cross | Uncommon ×1.75 category factor | 1,526 |
| En Passant Specialist | En Passant | Uncommon ×2 category factor | 3,666 |
| Major-piece activations | Direct | Rare Petrosian + Spassky | 210 |
| Copied Direct Pressure | Direct | Rare Praggnanandhaa R + Common Direct Pressure | 70 |
| Double Stamp aura interaction | Double | Uncommon Double Stamp with Natural and Rainbow participant Auras | 528 |

The ordinary Direct baseline is 10 points. The Ante 1 Your Friend goal is 100; the selected Ante 5 Your Friend goal is 7,500 and Ante 8 Boss goal is 250,000. All are configured owner-approved historical point quotas. Every fixture scoring at least 100 reaches the configured Ante 1 example; none reaches either later goal. Cross Check and En Passant fixtures are larger than an ordinary check but remain below the middle quota. This is expected fixture output, not a claim about encounter clear rates. Engine strength settings remain separately provisional and uncalibrated.

The copy case is a useful attribution check: a single Direct Pressure scores 40 points; with Praggnanandhaa R to its left, the same ability runs once in the copier slot and once for its owned source, yielding 70. The JSON shows both source IDs and the ordered multiplier changes, so the increase is attributable to the existing copy rule rather than an extra untraced score. The Double Stamp trace likewise shows its supported Natural aura repeat once while the Rainbow aura applies in its own participant phase.

No material scoring invariant violation or unexplained outlier appeared in this bounded set. The sample is intentionally small and cannot establish balance for full runs, rare availability, or chained synergies beyond these examples.
