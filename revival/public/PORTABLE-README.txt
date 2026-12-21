CHECKMATE LOCAL TWO-ANTE DEMO

Extract the entire ZIP to a normal folder first. Do not open index.html from inside a ZIP preview.

Easiest launch: double-click Start-Checkmate.bat on Windows, or
Start-Checkmate.command on macOS/Linux. It starts a loopback-only server and
opens your browser. Keep the launcher window open while you play. Python 3 is
needed; the launcher uses only the standard library.

Manual local-only steps, if you prefer them:
  python3 -m http.server 8000 --bind 127.0.0.1

Run that command from this folder, then open:
  http://127.0.0.1:8000/

Directly opening index.html from file:// can leave the startup help visible
because browser security blocks module workers or WebAssembly for local files.
Follow this note or use a launcher; do not remove browser security protections.

The first mode is Solo Ante Run. You play White. Stockfish replies locally.
After its first reply, Start Ante 2 resets the board and raises the engine's
configured UCI_Elo target. This prototype advances manually and is not yet
win-gated. Restart Ante 1 cancels any pending engine reply and resets the run.

Hotseat Practice and Scoring Lab are optional practice modes. The Scoring Lab
uses a labeled provisional +6 rook fixture and a visible highest-base-category
overlap policy. Neither practice mode affects the solo ante run.

All files under engine/ are local. Stockfish 19 Lite single-threaded UCI
engine files and full GPLv3 license/source notice are included there.
