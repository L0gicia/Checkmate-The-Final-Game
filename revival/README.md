# Checkmate browser revival

A local, browser-first solo chess prototype. The default Solo Ante Run has the player play White against a real local Stockfish 19 Lite WebAssembly worker, with two configured engine strength targets. Hotseat Practice and the scoring challenge remain separate modes.

Run a development preview with `npm install && npm run dev`. Verify with `npm ci && npm run typecheck && npm test && npm run build`.

For the built portable folder, run `cd dist && python3 -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. A local-only server is required for browser Worker/WASM loading; the game does not contact an external service. See `PORTABLE-README.txt`, `STATUS.md`, `docs/architecture.md`, `docs/engine-provenance.md`, and `docs/audit.md`.
