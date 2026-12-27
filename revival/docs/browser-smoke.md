# Deterministic mobile browser smoke

Run from `revival/`:

```sh
npm run test:browser
```

The harness uses the installed `/usr/bin/chromium` (override with `CHROMIUM_BIN`) in headless mode, Node's built-in WebSocket for Chrome DevTools Protocol, and the repository's existing Vite dependency. It installs no packages. The Vite test server binds loopback on an OS-assigned port under `/Checkmate-The-Final-Game/` and supplies the same COOP/COEP isolation policy required by the bundled engine. The browser is emulated at 390 × 844 CSS pixels with touch input enabled.

The live-play fixture is deterministic and starts with a prep roster, $20, The Princess and Deja Vu, but no scored move or outcome. The smoke applies both cards to the same bishop, repositions that identity on the setup grid, taps a legal checking move, observes the actual local engine reply and checks the score/check allowance, cash-out, market purchase, pack reveal and choice, saved shop snapshot after reload, and next encounter. The harness also opens the live inventory fixture to tap open consumable details and reorder an owned Master Card. It asserts phone viewport width, no horizontal overflow, no overlap among the hand, board and Master Card panel, and actual touch-pointer events.

The fixtures only prepare deterministic starting state. Board moves, scoring, engine response, cash-out, market purchase, pack selection, save serialization/reload and Master Card reorder run through the visible app and its normal reducers. The harness does not claim a production-build playthrough; it validates the current app in Vite's development runtime. Existing production build checks continue to guard against dev-console inclusion.

## Latest observed result

Against app checkpoint `0e52a680bb567387a28e1cadebe53fd408412b89`, `npm run test:browser` passed in headless Chromium 156.0.8078.79 at 390 × 844. The legal Bxf7+ check received a legal local-engine reply and scored 138/100, consuming one of four check opportunities. The shop transaction bought Captured Spoils and selected The Princess from a Normal Chaturanga Pack. The saved run reloaded in the shop with the purchased Master Card and held Princess intact; leaving the shop advanced to Your Enemy. The separate mobile inventory check reordered The True Rook behind Capture Focus, opened the consumable effect disclosure, and found no horizontal overflow or panel overlap. No JavaScript exceptions or unexpected failed app requests were reported. The engine's timed search may choose a different legal reply on another run.

Consolidated validation on the harness checkpoint: `npm test` passed (35 files, 428 tests); `npm run typecheck` passed; `npm run build` passed, including the production dev-console exclusion scan.

The test Vite server sets isolation headers directly, so this harness does not exercise the app's service-worker isolation bootstrap. The prior Cloud desktop browser observation in `browser-alpha-live-validation.md` covers normal-run reload separately; neither result is a release claim.
