# Checkmate browser revival

A local, browser-first solo chess prototype. The default Solo Ante Run has the player play White against a real local Stockfish 19 Lite WebAssembly worker through a Small → Big → Boss match sequence. Each match has a check-scoring quota and a visible 50-White-move allowance. Match clears go to an itemized cash-out, then a full-screen chess market with priced upgrades, held Chaturanga consumables, a persistent voucher, a sealed pack, and paid regular-offer rerolls. Hotseat Practice and Scoring Lab remain separate modes.

## Get the revival branch

Clone this branch once (the original `main` and legacy Unity project remain separate):

```sh
git clone --single-branch --branch revival/browser-chess https://github.com/L0gicia/Checkmate-The-Final-Game.git
cd Checkmate-The-Final-Game/revival
npm ci
npm run dev
```

Open the localhost URL printed by Vite. To update an existing checkout later, run `git pull --ff-only origin revival/browser-chess` from the repository root, then `cd revival && npm ci && npm run dev`. For a built local copy, use the `dist/Start-Checkmate` launcher described below.

Run a development preview with `npm install && npm run dev`. Verify with `npm ci && npm run typecheck && npm test && npm run build`.

For the built portable folder, double-click `dist/Start-Checkmate.bat` on Windows or `dist/Start-Checkmate.command` on macOS/Linux. Each starts a loopback-only server and opens the browser. If preferred, use `cd dist && python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. A local-only server is needed for browser Worker/WASM loading; the game does not contact an external service. Extract the ZIP before launching. See `dist/OPEN-ME-FIRST.txt`, `PORTABLE-README.txt`, `STATUS.md`, `docs/architecture.md`, `docs/engine-provenance.md`, and `docs/progression-questions.md`.
