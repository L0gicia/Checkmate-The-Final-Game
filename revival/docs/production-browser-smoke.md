# Ordinary production browser smoke

Run from `revival/`:

```sh
npm run test:browser:production
```

The command builds the production bundle, serves `dist/` under the app's normal `/Checkmate-The-Final-Game/` path on a temporary loopback port, and drives a fresh headless Chromium profile at 390×844 CSS pixels with touch input. The local server deliberately starts without isolation headers so the browser must use the app's normal service-worker bootstrap.

Observed in the production build:

- The fresh page completed the initial app-scoped service-worker reload and reported `crossOriginIsolated=true`, an active controller at `.../Checkmate-The-Final-Game/coi-serviceworker.js`, and `SharedArrayBuffer` availability. The controlled document and engine host responses carried COOP `same-origin` and COEP `require-corp`.
- The pinned production `engine-host.html`, `stockfish.js`, and `stockfish.wasm` loaded successfully; the WASM response used `application/wasm`. The engine became ready without a runtime or HTTP error.
- A fresh ordinary run was started through the visible setup controls. White played legal `e4`; the local engine replied with legal `...d5`; the game returned to White and saved the active encounter.
- A browser reload reinitialized the engine and restored the same `e4 d5` history. The page remained isolated and worker-controlled.
- The built bundle contains no development fixture routes, full-game test console, or `createForEngineContractProbe` string. The served production host contains no `UCI_Variant` or test-only enable message. The browser showed no dev fixture or variant selector.

The High Ground bridge checkpoint extends this smoke with a separate real-browser UCI probe: the candidate advertises the exact built-in variant, Black-center is terminal, White-center is not, and switching back to `chess` restores orthodox legal replies. The probe uses the same-origin engine-host message boundary; it does not select High Ground in the game or verify Boss scoring/save integration.

This is a short ordinary-game production smoke, not a complete match, scoring/cashout/shop test, mobile-device acceptance, or variant gameplay test. High Ground remains inactive.
