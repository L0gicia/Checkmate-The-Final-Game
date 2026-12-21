# Checkmate browser revival

A local, browser-first solo chess prototype. The default Solo Ante Run has the player play White against a real local Stockfish 19 Lite WebAssembly worker, with two configured engine strength targets. Hotseat Practice and the scoring challenge remain separate modes.

Run a development preview with `npm install && npm run dev`. Verify with `npm ci && npm run typecheck && npm test && npm run build`.

For the built portable folder, double-click `dist/Start-Checkmate.bat` on Windows or `dist/Start-Checkmate.command` on macOS/Linux. Each starts a loopback-only server and opens the browser. If preferred, use `cd dist && python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. A local-only server is needed for browser Worker/WASM loading; the game does not contact an external service. Extract the ZIP before launching. See `dist/OPEN-ME-FIRST.txt`, `PORTABLE-README.txt`, `STATUS.md`, `docs/architecture.md`, `docs/engine-provenance.md`, and `docs/progression-questions.md`.
