import base64
import json
from pathlib import Path
import tempfile
import unittest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from cryptography.exceptions import InvalidTag
from Services.secure_time import SecureTimeTracker, UntrustedTime, canonical
from Services.economy_authority import EconomyAuthority

class SecureTimeTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.monotonic = [100.0]
        self.private = Ed25519PrivateKey.generate()
        self.public = self.private.public_key().public_bytes(
            serialization.Encoding.Raw, serialization.PublicFormat.Raw)
        self.key = bytes(range(32))
        self.path = Path(self.tmp.name) / "clock.cache"
        self.clock = self.new_clock()

    def new_clock(self, account="user"):
        return SecureTimeTracker(account, self.public, self.key, self.path, lambda: self.monotonic[0])

    def envelope(self, nonce, **overrides):
        payload = dict(account_id="user", nonce=nonce, unix_seconds=1800000000,
                       valid_seconds=600, revision=7)
        payload.update(overrides)
        return {"payload": payload,
                "signature": base64.b64encode(self.private.sign(canonical(payload))).decode()}

    def test_verified_clock_uses_monotonic_and_expires(self):
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        self.monotonic[0] += 40
        self.assertEqual(self.clock.now(), 1800000040)
        self.monotonic[0] += 601
        with self.assertRaises(UntrustedTime):
            self.clock.now()

    def test_replay_and_wrong_nonce_rejected(self):
        signed = self.envelope(self.clock.begin_sync())
        self.clock.accept(signed)
        with self.assertRaises(UntrustedTime):
            self.clock.accept(signed)
        self.clock.begin_sync()
        with self.assertRaises(UntrustedTime):
            self.clock.accept(signed)

    def test_tampered_signature_and_wrong_account(self):
        signed = self.envelope(self.clock.begin_sync())
        signed["payload"]["unix_seconds"] += 99999
        with self.assertRaises(UntrustedTime):
            self.clock.accept(signed)
        signed = self.envelope(self.clock.begin_sync(), account_id="attacker")
        with self.assertRaises(UntrustedTime):
            self.clock.accept(signed)

    def test_reboot_cache_never_restores_authority(self):
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        restarted = self.new_clock()
        self.assertEqual(restarted.load_cache()["lease"]["revision"], 7)
        with self.assertRaises(UntrustedTime):
            restarted.now()
        with self.assertRaises(UntrustedTime):
            restarted.accept(self.envelope(restarted.begin_sync(), revision=6))

    def test_cache_encryption_authentication_and_account_binding(self):
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        raw = self.path.read_bytes()
        self.assertNotIn(b"unix_seconds", raw)
        with self.assertRaises(InvalidTag):
            self.new_clock("other").load_cache()
        self.path.write_bytes(raw[:-1] + bytes([raw[-1] ^ 1]))
        with self.assertRaises(InvalidTag):
            self.clock.load_cache()

    def test_delay_and_monotonic_regression_rejected(self):
        signed = self.envelope(self.clock.begin_sync())
        self.monotonic[0] += 6
        with self.assertRaises(UntrustedTime):
            self.clock.accept(signed)
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        self.monotonic[0] -= 1
        with self.assertRaises(UntrustedTime):
            self.clock.now()

    def test_refresh_cannot_move_verified_time_backward(self):
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        self.monotonic[0] += 10
        with self.assertRaises(UntrustedTime):
            self.clock.accept(self.envelope(self.clock.begin_sync(), unix_seconds=1800000009))
        self.assertEqual(self.clock.now(), 1800000010)

    def test_cache_failure_does_not_commit_authority(self):
        def fail_save(value):
            raise PermissionError("Simulated disk failure")
        self.clock.save_cache = fail_save
        with self.assertRaises(UntrustedTime):
            self.clock.accept(self.envelope(self.clock.begin_sync()))
        with self.assertRaises(UntrustedTime):
            self.clock.now()
        self.assertEqual(self.clock.minimum_revision, 0)

    def test_refresh_cache_failure_preserves_prior_lease(self):
        self.clock.accept(self.envelope(self.clock.begin_sync()))
        def fail_save(value):
            raise PermissionError("Simulated disk failure")
        self.clock.save_cache = fail_save
        with self.assertRaises(UntrustedTime):
            self.clock.accept(self.envelope(self.clock.begin_sync(), unix_seconds=1800000010, revision=8))
        self.assertEqual(self.clock.now(), 1800000000)
        self.assertEqual(self.clock.minimum_revision, 7)
    def test_insecure_endpoint_rejected_before_network(self):
        with self.assertRaises(ValueError):
            self.clock.sync_https("http://example.invalid/v1/time", "token")

class EconomyAuthorityTests(unittest.TestCase):
    def setUp(self):
        self.time = [1800000000]
        self.auth = EconomyAuthority(":memory:", lambda: self.time[0])
        self.addCleanup(self.auth.close)
        self.auth.create_account("alice")
        self.auth.create_account("bob")

    def test_claim_capped_idempotent_and_no_double_earn(self):
        self.time[0] += 86400
        first = self.auth.collect_offline("alice", "one")
        self.assertEqual(first["cash_awarded"], 28800)
        self.time[0] += 10
        self.assertEqual(first, self.auth.collect_offline("alice", "one"))
        second = self.auth.collect_offline("alice", "two")
        self.assertEqual(second["cash_awarded"], 10)

    def test_ad_ticket_bound_to_account_single_consumption(self):
        self.auth.issue_verified_reward_ticket("alice", "reward", "OfflineDouble")
        self.time[0] += 60
        with self.assertRaises(ValueError):
            self.auth.collect_offline("bob", "claim", "reward")
        first = self.auth.collect_offline("alice", "one", "reward")
        self.assertEqual(first["cash_awarded"], 120)
        self.assertEqual(first["data_processed"], 60)
        self.time[0] += 60
        with self.assertRaises(ValueError):
            self.auth.collect_offline("alice", "two", "reward")

    def test_expired_ticket_does_not_advance_claim_time(self):
        self.auth.issue_verified_reward_ticket("alice", "reward", "OfflineDouble")
        self.time[0] += 301
        with self.assertRaises(ValueError):
            self.auth.collect_offline("alice", "one", "reward")
        self.assertEqual(self.auth.collect_offline("alice", "one")["cash_awarded"], 301)

    def test_purchase_deduplication_and_cross_account_replay(self):
        self.assertTrue(self.auth.record_verified_purchase("alice", "google", "purchase", "tokens_100"))
        self.assertFalse(self.auth.record_verified_purchase("alice", "google", "purchase", "tokens_100"))
        with self.assertRaises(ValueError):
            self.auth.record_verified_purchase("bob", "google", "purchase", "tokens_100")
        self.assertEqual(self.auth.db.execute("SELECT tokens FROM accounts WHERE id='alice'").fetchone()[0], 100)

    def test_no_ads_grants_same_offline_benefit_without_ticket(self):
        self.auth.record_verified_purchase("alice", "apple", "license", "no_ads_lifetime")
        self.time[0] += 60
        self.assertEqual(self.auth.collect_offline("alice", "one")["cash_awarded"], 120)

    def test_raw_data_limits_income_and_backward_time_freezes(self):
        self.auth.db.execute("UPDATE accounts SET raw_data=5 WHERE id='alice'")
        self.time[0] += 100
        self.assertEqual(self.auth.collect_offline("alice", "one")["cash_awarded"], 5)
        self.time[0] -= 1
        with self.assertRaises(ValueError):
            self.auth.collect_offline("alice", "two")

    def test_token_limit_rolls_back_purchase_record(self):
        self.auth.db.execute("UPDATE accounts SET tokens=999999950 WHERE id='alice'")
        with self.assertRaises(ValueError):
            self.auth.record_verified_purchase("alice", "google", "limited", "tokens_100")
        self.assertEqual(self.auth.db.execute("SELECT COUNT(*) FROM purchases").fetchone()[0], 0)
        self.assertEqual(self.auth.db.execute("SELECT tokens FROM accounts WHERE id='alice'").fetchone()[0], 999999950)
    def test_invalid_catalog_cannot_grant_currency(self):
        with self.assertRaises(ValueError):
            self.auth.record_verified_purchase("alice", "google", "hack", "tokens_999999")

if __name__ == "__main__":
    unittest.main()



