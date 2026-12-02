#!/usr/bin/env python3
"""Serve the prebuilt investor library on Railway or locally using only Python stdlib."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent / "site"


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Robots-Tag", "noindex, nofollow, noarchive")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def do_GET(self):
        clean = urlsplit(self.path).path
        if clean in ("/portfolio-investment", "/portfolio-investment/"):
            self.path = "/index.html"
        super().do_GET()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8080"))
    print(f"Serving independent investor library on 0.0.0.0:{port}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", port), partial(Handler, directory=str(ROOT))).serve_forever()
