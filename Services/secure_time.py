"""Authenticated clock leases and encrypted local caches; no hardcoded keys.

Reference client adapter for a future native platform bridge. Requires cryptography.
The server signing key never ships in the app; the cache key belongs in OS key storage.
A cached lease is never trusted after process restart without a fresh server exchange.
"""
from __future__ import annotations
import base64
import json
import math
import os
from pathlib import Path
import secrets
import time
import urllib.request
from urllib.parse import urlparse
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

MAX_CACHE_BYTES = 1024 * 1024

def canonical(value: dict) -> bytes:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()

class UntrustedTime(ValueError):
    pass

class SecureTimeTracker:
    def __init__(self, account_id: str, public_key: bytes, cache_key: bytes,
                 cache_path: Path, monotonic=time.monotonic):
        if not account_id or len(account_id) > 128:
            raise ValueError("Invalid account")
        if len(cache_key) != 32:
            raise ValueError("Use a 256-bit OS-keystore cache key")
        self.account_id = account_id
        self.public_key = Ed25519PublicKey.from_public_bytes(public_key)
        self.cipher = AESGCM(cache_key)
        self.cache_path = Path(cache_path)
        self.monotonic = monotonic
        self.anchor = None
        self.lease = None
        self.pending_nonce = None
        self.sent_at = None
        self.minimum_revision = 0
        self.aad = ("AIAGENCY_CACHE_V1:" + account_id).encode()

    def begin_sync(self) -> str:
        self.pending_nonce = secrets.token_hex(32)
        self.sent_at = self.monotonic()
        return self.pending_nonce

    def accept(self, envelope: dict) -> None:
        """Accept only one signed reply bound to this boot's outstanding nonce."""
        nonce, sent_at = self.pending_nonce, self.sent_at
        self.pending_nonce = None  # Consume even malformed/failed attempts.
        self.sent_at = None
        if nonce is None:
            raise UntrustedTime("No outstanding time challenge")
        try:
            payload = envelope["payload"]
            signature = base64.b64decode(envelope["signature"], validate=True)
            self.public_key.verify(signature, canonical(payload))
            received = self.monotonic()
            rtt = received - sent_at
            epoch, ttl, revision = payload["unix_seconds"], payload["valid_seconds"], payload["revision"]
            if (payload["account_id"] != self.account_id or payload["nonce"] != nonce
                or type(epoch) not in (int, float) or not math.isfinite(epoch)
                or epoch < 1700000000 or type(ttl) not in (int, float)
                or not math.isfinite(ttl) or not 0 < ttl <= 3600
                or type(revision) is not int or revision < self.minimum_revision
                or not math.isfinite(rtt) or not 0 <= rtt <= 5):
                raise UntrustedTime("Invalid or stale lease")
            if self.lease is not None and self.anchor is not None:
                elapsed = received - self.anchor
                if elapsed < 0:
                    raise UntrustedTime("Monotonic clock regressed during refresh")
                previous_floor = self.lease["unix_seconds"] + min(elapsed, self.lease["valid_seconds"])
                if epoch < previous_floor:
                    raise UntrustedTime("Server time went backwards")
            candidate = payload.copy()
            # Persistence and authority commit together: failed disk I/O retains prior state.
            self.save_cache({"lease": candidate})
            self.lease = candidate
            self.anchor = received
            self.minimum_revision = revision
        except UntrustedTime:
            raise
        except Exception as exc:
            raise UntrustedTime("Invalid signed lease") from exc

    def now(self) -> float:
        if self.lease is None or self.anchor is None:
            raise UntrustedTime("Fresh network verification required")
        elapsed = self.monotonic() - self.anchor
        if not math.isfinite(elapsed) or not 0 <= elapsed <= self.lease["valid_seconds"]:
            raise UntrustedTime("Time lease expired or monotonic clock regressed")
        return self.lease["unix_seconds"] + elapsed

    def sync_https(self, endpoint: str, bearer_token: str) -> None:
        """TLS validation stays enabled; reject redirects and unbounded responses."""
        parsed = urlparse(endpoint)
        if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.fragment or parsed.query:
            raise ValueError("Expected fixed HTTPS endpoint without query or credentials")
        if not bearer_token or "\r" in bearer_token or "\n" in bearer_token:
            raise ValueError("Invalid bearer session")
        nonce = self.begin_sync()
        url = endpoint + "?nonce=" + nonce
        request = urllib.request.Request(url, headers={
            "Authorization": "Bearer " + bearer_token, "Cache-Control": "no-store"})
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, req, fp, code, msg, headers, newurl):
                return None
        try:
            with urllib.request.build_opener(NoRedirect()).open(request, timeout=5) as response:
                data = response.read(8193)
                if response.status != 200 or response.url != url or len(data) > 8192:
                    raise UntrustedTime("Invalid time response")
                self.accept(json.loads(data))
        except Exception:
            self.pending_nonce = None
            self.sent_at = None
            raise

    def save_cache(self, value: dict) -> None:
        data = canonical(value)
        if len(data) > MAX_CACHE_BYTES:
            raise ValueError("Cache too large")
        nonce = os.urandom(12)
        encrypted = b"AAT1" + nonce + self.cipher.encrypt(nonce, data, self.aad)
        self.cache_path.parent.mkdir(parents=True, exist_ok=True)
        temporary = self.cache_path.with_name(self.cache_path.name + "." + secrets.token_hex(8) + ".tmp")
        try:
            with temporary.open("xb") as output:
                output.write(encrypted)
                output.flush()
                os.fsync(output.fileno())
            os.replace(temporary, self.cache_path)
        finally:
            if temporary.exists():
                temporary.unlink()

    def load_cache(self) -> dict:
        if self.cache_path.stat().st_size > MAX_CACHE_BYTES + 64:
            raise ValueError("Cache too large")
        encrypted = self.cache_path.read_bytes()
        if not encrypted.startswith(b"AAT1") or len(encrypted) < 32:
            raise ValueError("Invalid encrypted cache")
        data = self.cipher.decrypt(encrypted[4:16], encrypted[16:], self.aad)
        value = json.loads(data)
        # Hint only. This does not set anchor or grant rewards after a new boot.
        revision = value.get("lease", {}).get("revision", 0)
        if type(revision) is int and revision >= 0:
            self.minimum_revision = max(self.minimum_revision, revision)
        return value


