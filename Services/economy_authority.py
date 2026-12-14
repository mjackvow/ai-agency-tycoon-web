"""SQLite reference for server-owned, serialized offline claims and payment grants.

Call behind authenticated HTTPS; account_id comes from verified session middleware.
No HTTP server, store verification SDK or ad mediation integration is included.
run write transactions per account in production; never trust a client rate/timestamp.
"""
from __future__ import annotations
from contextlib import contextmanager
import json
import math
import sqlite3
import time

CATALOG = {"no_ads_lifetime": ("entitlement", "NoAdsLifetime"),
           "quantum_license": ("entitlement", "QuantumHardwareLicense"),
           "tokens_100": ("tokens", 100)}
MAX_CASH = 10**12

class EconomyAuthority:
    def __init__(self, path: str, server_time=time.time):
        self.db = sqlite3.connect(path, isolation_level=None, timeout=10)
        self.db.execute("PRAGMA foreign_keys=ON")
        self.server_time = server_time
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS accounts(
          id TEXT PRIMARY KEY, cash INTEGER NOT NULL DEFAULT 500,
          tokens INTEGER NOT NULL DEFAULT 0, raw_data INTEGER NOT NULL DEFAULT 100000,
          rate INTEGER NOT NULL DEFAULT 1, last_claim INTEGER NOT NULL, revision INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS claims(
          account TEXT NOT NULL, request_id TEXT NOT NULL, payload TEXT NOT NULL,
          PRIMARY KEY(account,request_id), FOREIGN KEY(account) REFERENCES accounts(id));
        CREATE TABLE IF NOT EXISTS purchases(
          provider TEXT NOT NULL, transaction_id TEXT NOT NULL, account TEXT NOT NULL,
          product TEXT NOT NULL, PRIMARY KEY(provider,transaction_id));
        CREATE TABLE IF NOT EXISTS entitlements(
          account TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY(account,name));
        CREATE TABLE IF NOT EXISTS reward_tickets(
          ticket TEXT PRIMARY KEY, account TEXT NOT NULL, placement TEXT NOT NULL,
          expires INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0);
        """)

    def close(self):
        self.db.close()

    @contextmanager
    def transaction(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
            self.db.execute("COMMIT")
        except Exception:
            self.db.execute("ROLLBACK")
            raise

    def now(self) -> int:
        value = self.server_time()
        if not math.isfinite(value) or value < 1700000000:
            raise ValueError("Unhealthy authoritative time")
        return int(value)

    def create_account(self, account: str):
        if not account or len(account) > 128:
            raise ValueError("Invalid account")
        self.db.execute("INSERT OR IGNORE INTO accounts(id,last_claim) VALUES(?,?)", (account, self.now()))

    def issue_verified_reward_ticket(self, account: str, ticket: str, placement: str):
        """INTERNAL: call only after ad-provider SSV signature + user/placement verification."""
        if placement != "OfflineDouble" or not ticket:
            raise ValueError("Unsupported reward")
        self.db.execute("INSERT INTO reward_tickets VALUES(?,?,?,?,0)",
                        (ticket, account, placement, self.now() + 300))

    def collect_offline(self, account: str, request_id: str, reward_ticket: str | None = None) -> dict:
        if not request_id or len(request_id) > 128:
            raise ValueError("Invalid idempotency key")
        with self.transaction():
            previous = self.db.execute("SELECT payload FROM claims WHERE account=? AND request_id=?",
                                       (account, request_id)).fetchone()
            if previous:
                return json.loads(previous[0])
            row = self.db.execute("SELECT cash,raw_data,rate,last_claim,revision FROM accounts WHERE id=?",
                                  (account,)).fetchone()
            if not row:
                raise ValueError("Unknown account")
            cash, raw_data, rate, last, revision = row
            now = self.now()
            if now < last:
                raise ValueError("Server clock regressed; economic writes suspended")
            seconds = min(8 * 3600, now - last)
            base = min(raw_data, seconds * rate)
            doubled = self.db.execute(
                "SELECT 1 FROM entitlements WHERE account=? AND name='NoAdsLifetime'",
                (account,)).fetchone() is not None
            if reward_ticket and not doubled:
                cursor = self.db.execute(
                    "UPDATE reward_tickets SET consumed=1 WHERE ticket=? AND account=? AND placement='OfflineDouble' AND expires>=? AND consumed=0",
                    (reward_ticket, account, now))
                if cursor.rowcount != 1:
                    raise ValueError("Expired, reused or mismatched ad ticket")
                doubled = True
            amount = base * (2 if doubled else 1)
            if cash + amount > MAX_CASH:
                raise ValueError("Wallet limit")
            self.db.execute("UPDATE accounts SET cash=?,raw_data=?,last_claim=?,revision=revision+1 WHERE id=?",
                            (cash + amount, raw_data - base, now, account))
            result = {"cash_awarded": amount, "data_processed": base, "seconds": seconds,
                      "cash": cash + amount, "revision": revision + 1, "request_id": request_id}
            self.db.execute("INSERT INTO claims VALUES(?,?,?)", (account, request_id, json.dumps(result)))
            return result

    def record_verified_purchase(self, account: str, provider: str, transaction_id: str, product: str) -> bool:
        """INTERNAL: only verified store API results, bound to this app/account, reach here.
        No public 'receipt_is_valid' boolean. Restore/refund/subscription adapters are separate.
        """
        if provider not in ("apple", "google") or product not in CATALOG or not transaction_id:
            raise ValueError("Unknown purchase")
        with self.transaction():
            if not self.db.execute("SELECT 1 FROM accounts WHERE id=?", (account,)).fetchone():
                raise ValueError("Unknown account")
            prior = self.db.execute("SELECT account,product FROM purchases WHERE provider=? AND transaction_id=?",
                                    (provider, transaction_id)).fetchone()
            if prior:
                if prior != (account, product):
                    raise ValueError("Purchase replayed for another account/product")
                return False
            self.db.execute("INSERT INTO purchases VALUES(?,?,?,?)", (provider, transaction_id, account, product))
            kind, value = CATALOG[product]
            if kind == "tokens":
                balance = self.db.execute("SELECT tokens FROM accounts WHERE id=?", (account,)).fetchone()[0]
                if balance + value > 1_000_000_000:
                    raise ValueError("Token wallet limit")
                self.db.execute("UPDATE accounts SET tokens=tokens+?,revision=revision+1 WHERE id=?", (value, account))
            else:
                self.db.execute("INSERT OR IGNORE INTO entitlements VALUES(?,?)", (account, value))
                self.db.execute("UPDATE accounts SET revision=revision+1 WHERE id=?", (account,))
            return True


