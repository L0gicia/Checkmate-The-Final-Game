# Private alpha browser validation

Checkpoint: `2056b5d7caaf3cd29281d2a74d0750699750f867` on `restoration/original-vision`.

## Actual browser evidence

Observed in Chrome against the local app at `/Checkmate-The-Final-Game/`. The browser viewport was 1180 × 757 CSS pixels; `document.documentElement.scrollWidth` matched its 1165-pixel client width, so the desktop page had no horizontal overflow.

The `dev-live-play` route used deterministic seed `qa-live-play-8`. It supplied a prep run, $20, The Princess and Deja Vu, but no board result or score. Through the visible game UI I applied Glass and Red Head to `white:b:f1`, moved it to b3, started the encounter, played legal Bxf7+, and observed a local Fairy-Stockfish reply of d6. The scored check reached 138/100, consumed one of four checks, and displayed the Glass shatter transaction. Cash-out raised cash to $34. In the market I bought Common Captured Spoils for $4, opened a Normal Chaturanga Pack for $4, selected The Princess from the revealed choices, and returned to the shop with the pack removed and the held-card count updated.

Reloading that fixture returned to its initial scratch state. This is expected: `revival/docs/dev-full-game-test-console.md` and the route implementation explicitly disable normal save reads and writes for development fixtures. This is not evidence of a normal-run persistence failure.

Separately, the ordinary run path was restarted through the visible control and survived reload with its active encounter restored. In that saved run I confirmed the Reinforcements skip, observed the free Mega Piece Pack, skipped its reward, and reached the next encounter. Reload restored Ante 1, encounter 2, Your Enemy, with the skipped-reward message and Fast Track's $10 preview intact. The local engine subsequently reported ready.

## Coverage boundary

The legal check, engine response, scoring, cash-out, shop purchase and pack choice were observed in the deterministic development fixture, which uses the production gameplay reducers. Normal save/reload and next-encounter progression were observed separately on an ordinary run. This does not claim that one production-build run covered every step in a single uninterrupted path, or that the dev fixture itself persists.

The mobile-sized browser pass was not completed. The connected Chrome tab exposed a fixed 1180-pixel viewport and no viewport emulation control. The separate native Chromium launch attempt could not connect to an X server (`Missing X server or $DISPLAY`), so it did not provide another viewport. No mobile interaction result is claimed.

No code behavior was changed during this validation. No material product regression was established by the observed fixture reset; it is documented scratch behavior. This checkpoint is private-alpha evidence, not a public release claim.
