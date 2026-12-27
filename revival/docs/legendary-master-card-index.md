# Legendary Master Card index

The source declares a Legendary category and a $20 purchase / $10 sell price (`MasterCard.cs:31–50`, `createLegendary`). This roster preserves the five owner-approved identities and does not infer acquisition odds, pack eligibility, or a Legendary shop frequency. All five are typed in `MASTER_CARD_REGISTRY` with `packEligible: false`; ordinary acquisition remains blocked until its policy is resolved.

| Card | Status | Rule or reason deferred |
| --- | --- | --- |
| Magnus Carlsen | Effect implemented; ordinary acquisition blocked | When the held instance exists at the successful Start match commit for a Boss encounter, suppresses that encounter’s Boss-specific modifiers. Keeps the revealed Boss identity, ordinary Boss Elo baseline, restored base quota, standard allowances, normal cash-out, and progression. The committed boolean is saved; preview and invalid starts do not set it. Development fixture: `?dev-preview-carlsen-boss`. |
| Garry Kasparov | Inactive; acquisition blocked | The exact reviewed trigger and cap are not established. |
| Hikaru Nakamura | Inactive; acquisition blocked | The exact reviewed trigger and cap are not established. |
| Javokhir Sindarov | Inactive; acquisition blocked | Replaces Capablanca in the owner-approved roster. Owner thresholds are not established. |
| Viswanathan Anand | Inactive; acquisition blocked | The exact reviewed trigger and cap are not established. |

Carlsen suppression covers all 11 active Boss modifier paths: Crusader and Inquisition added pieces; Fifty-Move allowance; Stubborn and Various check-category limits; Wise and AI engine strength modifiers; One-Check and Press quota/check limits; Cheater card disabling; and Force of the Jedi card shuffling. It does not change orthodox chess legality, the standard Boss rating multiplier, base point curve, or normal cash-out and progression. The policy commits at `beginEncounter`, after the prep preview; unsuccessful starts return without storing suppression. The saved flag is authoritative after reload.

## Verification

Targeted tests exercise each modifier path with and without committed suppression, Carlsen and no-Carlsen controls, non-Boss behavior, standard rating/quota/allowance preservation, and active-save round-trip. Registry tests verify exact Legendary pricing and that all five remain unavailable in ordinary shop/dev-console grant paths. The production build check verifies the development fixture is excluded.
