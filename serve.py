"""Serve School Watch on this computer only, telling the browser never to keep old copies of the pages,
scripts or data, so every reload shows the latest files.

    python serve.py [port] [folder]      (defaults: 8770, the folder this file is in)
"""
import functools
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class NoCache(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, *args):  # keep the window quiet
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8770
    root = sys.argv[2] if len(sys.argv) > 2 else str(Path(__file__).resolve().parent)
    handler = functools.partial(NoCache, directory=root)
    print(f"School Watch is running at http://127.0.0.1:{port}/  (close this window to stop)")
    ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
