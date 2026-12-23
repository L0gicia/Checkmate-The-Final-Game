CHECKMATE LOCAL TWO-ANTE DEMO

Extract the entire ZIP to a normal folder first. Do not open index.html from inside a ZIP preview.

Easiest launch: double-click Start-Checkmate.bat on Windows, or
Start-Checkmate.command on macOS/Linux. It starts a loopback-only server and
opens your browser. Keep the launcher window open while you play. Python 3 is
needed; the launcher uses only the standard library.

Manual local-only steps, if you prefer them:
  python3 Start-Checkmate.py --no-open

Run that command from this folder, then open:
  http://127.0.0.1:8765/Checkmate-The-Final-Game/

The default port is intentionally stable because browser saves belong to the
origin and browser profile. If port 8765 is occupied, the launcher will stop
with guidance instead of silently switching ports. Reuse the already-running
Checkmate tab, or close only a duplicate Checkmate launcher. Do not stop an
unknown process. You can deliberately choose another port, for example
  python3 Start-Checkmate.py --port 8766
but that is a different origin with a separate local save. Different browsers
and browser profiles also keep separate saves; existing data is not moved.

Directly opening index.html from file:// can leave the startup help visible
because browser security blocks module workers or WebAssembly for local files.
Follow this note or use a launcher; do not remove browser security protections.

The first mode is Solo Ante Run. You play White. Fairy-Stockfish replies locally.
The solo run includes an eight-ante structural ladder, a persistent individual
White roster, market cash-out and shop transitions. Later encounter quotas and
engine settings remain placeholders, not calibrated balance. The Chess Market
recruitment preview includes a modified rook that enters reserve; rearrange it
in the next encounter preview. Captured roster pieces return automatically
between encounters. Restart Run starts a new run and replaces its save only
after that explicit action.

Hotseat Practice and Scoring Lab are optional practice modes. The Scoring Lab
uses a labeled provisional +6 rook fixture and a visible highest-base-category
overlap policy. Neither practice mode affects the solo ante run.

All files under engine/ are local. Fairy-Stockfish 1.1.12 single-threaded UCI
files, full GPLv3 notice and exact upstream source archive are included there.
The app installs a service worker only under the app folder to provide the
cross-origin isolation required by its shared-memory WebAssembly build. It
does not cache requests. “Remove this app’s isolation worker” in the engine
panel unregisters that exact app-scoped worker.
