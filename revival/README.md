# Checkmate browser revival

A local, browser-first solo chess roguelike prototype. The run is structured as eight antes of three Small/Big/Boss encounters (24 total), with a visible preview, quota, and 50-White-move allowance. The player faces bundled Fairy-Stockfish 1.1.12 WebAssembly locally. Clears go through itemized cash-out and a chess market with paid regular-offer rerolls and protected voucher/pack state. Seeded offer streams and versioned local save/continue are included. The first three encounter profiles retain the established settings; later ladder entries are explicitly unbalanced placeholders. Hotseat Practice and Scoring Lab remain separate modes.

## Run locally

```bash
npm ci
npm run typecheck
npm test
npm run build
```

For the built app, extract the complete `dist/` package and use `Start-Checkmate.command` (macOS/Linux) or `Start-Checkmate.bat` (Windows). The launcher serves only on loopback at `/Checkmate-The-Final-Game/`; the app installs an uncached service worker only within that folder for shared-memory WebAssembly support. The engine panel includes an exact-scope removal page. See `public/PORTABLE-README.txt` for direct localhost instructions and `docs/engine-provenance.md` for artifact/source hashes and tested browser limits.

The local run is saved in browser local storage. A version or data mismatch is reported without removing the stored copy; Restart Run is an explicit replacement action. Later ante targets, payouts and engine settings are placeholders, not balance or Elo claims.
