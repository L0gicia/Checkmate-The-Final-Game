#!/usr/bin/env python3
"""Serve the extracted Checkmate demo on loopback and open the user's browser."""

from __future__ import annotations

import argparse
import mimetypes
import threading
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


ROOT = Path(__file__).resolve().parent
APP_PATH = "/Checkmate-The-Final-Game/"
mimetypes.add_type("application/wasm", ".wasm")


class ScopedHandler(SimpleHTTPRequestHandler):
    def do_GET(self) -> None:
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", APP_PATH)
            self.end_headers()
            return
        super().do_GET()

    def translate_path(self, path: str) -> str:
        if not path.startswith(APP_PATH):
            return str(ROOT / ".checkmate-outside-scope")
        return super().translate_path(path[len(APP_PATH) - 1 :])


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Checkmate locally without a hosted service.")
    parser.add_argument("--port", type=int, default=8765, help="preferred localhost port (default: 8765)")
    parser.add_argument("--no-open", action="store_true", help="start serving without opening a browser")
    args = parser.parse_args()

    try:
        server = ThreadingHTTPServer(
            ("127.0.0.1", args.port),
            partial(ScopedHandler, directory=str(ROOT)),
        )
    except OSError as error:
        raise SystemExit(
            f"Could not start Checkmate at http://127.0.0.1:{args.port}{APP_PATH} ({error}). "
            "The port may already be in use. If Checkmate is already open, reuse that tab; "
            "otherwise close only your duplicate Checkmate launcher and try again. "
            "Do not stop an unknown process. To intentionally use a separate browser origin, "
            "choose another port with --port (for example --port 8766); browser saves are "
            "specific to the port and browser profile."
        )

    url = f"http://127.0.0.1:{server.server_port}{APP_PATH}"
    print(f"Checkmate is running locally at {url}", flush=True)
    print("Leave this window open while playing. Press Ctrl+C here to stop the local server.", flush=True)
    if not args.no_open:
        threading.Timer(0.4, webbrowser.open, args=(url,)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Stopping the local Checkmate server.", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
