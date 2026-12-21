CHECKMATE LOCAL TWO-ANTE DEMO

Open this folder from a local-only web server so the included Stockfish web
worker can load its matching WebAssembly file. Python 3 is enough; no install,
account, remote server, or internet connection is needed after download.

From this folder, run:
  python3 -m http.server 8000 --bind 127.0.0.1

Then open:
  http://127.0.0.1:8000/

The first mode is Solo Ante Run. You play White. Stockfish replies locally.
After its first reply, Start Ante 2 resets the board and raises the engine's
configured UCI_Elo target. This prototype advances manually and is not yet
win-gated. Restart Ante 1 cancels any pending engine reply and resets the run.

Hotseat Practice and Scoring Lab are optional practice modes. The Scoring Lab
uses a labeled provisional +6 rook fixture and a visible highest-base-category
overlap policy. Neither practice mode affects the solo ante run.

All files under engine/ are local. Stockfish 19 Lite single-threaded UCI
engine files and full GPLv3 license/source notice are included there.
