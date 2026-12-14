"""Authenticated, loopback-only, allowlisted Blender batch service (stdlib only)."""
from __future__ import annotations

import argparse
import hmac
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import subprocess

from pipeline_common import parse_generation_request

MAX_BODY = 2048


class AssetServer(HTTPServer):
    def __init__(self, port: int, blender: Path, token: str):
        super().__init__(("127.0.0.1", port), Handler)
        self.blender = str(blender)
        self.token = token


class Handler(BaseHTTPRequestHandler):
    server_version = "AIATAssetServer/1"

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def reply(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        # No browser origin/CORS support: this is a local CLI-to-CLI service.
        if self.headers.get("Origin") or self.path != "/generate":
            self.reply(403, {"error": "Unsupported route or browser origin"})
            return
        expected = "Bearer " + self.server.token
        supplied = self.headers.get("Authorization", "")
        if not supplied.isascii() or not hmac.compare_digest(supplied, expected):
            self.reply(401, {"error": "Authentication required"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_BODY or self.headers.get("Transfer-Encoding"):
                raise ValueError("Invalid body length")
            if self.headers.get_content_type() != "application/json":
                raise ValueError("Content-Type must be application/json")
            asset = parse_generation_request(json.loads(self.rfile.read(length)))
        except (ValueError, UnicodeError) as exc:
            self.reply(400, {"error": str(exc)})
            return
        script = Path(__file__).with_name("generate_assets.py")
        command = [self.server.blender, "--background", "--factory-startup",
                   "--python-exit-code", "1", "--python", str(script), "--", "--asset", asset]
        # Single-threaded requests serialize all writes. The subprocess owns bpy
        # on its main thread; HTTP handlers never manipulate Blender UI state.
        logs = script.resolve().parents[2] / "Saved" / "AssetPipeline"
        logs.mkdir(parents=True, exist_ok=True)
        try:
            with (logs / "last_generation.log").open("w", encoding="utf-8") as log:
                process = subprocess.run(command, stdin=subprocess.DEVNULL, stdout=log,
                                         stderr=subprocess.STDOUT, timeout=180, check=False,
                                         creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            if process.returncode:
                self.reply(500, {"error": "Blender failed; inspect Saved/AssetPipeline/last_generation.log"})
            else:
                self.reply(200, {"status": "published", "asset": asset, "manifest": "Art/Exports/manifest.json"})
        except subprocess.TimeoutExpired:
            self.reply(504, {"error": "Generation exceeded 180 seconds"})
        except OSError:
            self.reply(500, {"error": "Blender could not be executed"})

    def log_message(self, fmt, *args):
        # Base logging includes only route/status, never auth headers/body.
        super().log_message(fmt, *args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--blender", type=Path, required=True)
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    blender = args.blender.resolve(strict=True)
    if not blender.is_file() or blender.name.lower() not in {"blender", "blender.exe"}:
        parser.error("--blender must identify the Blender executable")
    if not 1024 <= args.port <= 65535:
        parser.error("Port must be between 1024 and 65535")
    token = os.environ.get("AIAT_ASSET_TOKEN", "")
    if not 32 <= len(token) <= 256 or not token.isascii() or any(c.isspace() for c in token):
        parser.error("Set AIAT_ASSET_TOKEN to a random ASCII secret of 32-256 characters without whitespace")
    with AssetServer(args.port, blender, token) as server:
        print(f"Asset service listening at http://127.0.0.1:{args.port}/generate")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
