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
mimetypes.add_type("application/wasm", ".wasm")


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Checkmate locally without a hosted service.")
    parser.add_argument("--port", type=int, default=8765, help="preferred localhost port (default: 8765)")
    parser.add_argument("--no-open", action="store_true", help="start serving without opening a browser")
    args = parser.parse_args()

    server = None
    last_error = None
    for port in [args.port] + list(range(args.port + 1, args.port + 11)):
        try:
            server = ThreadingHTTPServer(
                ("127.0.0.1", port),
                partial(SimpleHTTPRequestHandler, directory=str(ROOT)),
            )
            break
        except OSError as error:
            last_error = error
    if server is None:
        raise SystemExit(f"Could not find an available localhost port near {args.port}: {last_error}")

    url = f"http://127.0.0.1:{server.server_port}/"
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
