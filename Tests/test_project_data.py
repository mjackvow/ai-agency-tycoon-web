"""Validate authored task data and integration invariants independent of Unreal."""
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class TaskDataTests(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads((ROOT / "Content/Data/DT_CampaignTasks.json").read_text(encoding="utf-8-sig"))
        self.catalog = {row["Name"]: row for row in self.rows}

    def test_unique_ids_order_and_acyclic_dependencies(self):
        self.assertEqual(len(self.rows), len(self.catalog))
        self.assertEqual(len({row["Order"] for row in self.rows}), len(self.rows))
        visited, visiting = set(), set()
        def visit(name):
            self.assertIn(name, self.catalog)
            self.assertNotIn(name, visiting, "Prerequisite cycle")
            if name in visited:
                return
            visiting.add(name)
            for prerequisite in self.catalog[name]["Prerequisites"]:
                visit(prerequisite)
            visiting.remove(name)
            visited.add(name)
        for name in self.catalog:
            visit(name)

    def test_every_gate_is_created_by_a_prerequisite(self):
        gates = {row["StartsGate"]: row["Name"] for row in self.rows if row["StartsGate"] != "None"}
        for row in self.rows:
            required = row["RequiredGate"]
            if required == "None":
                continue
            self.assertIn(required, gates)
            ancestors = set()
            def collect(name):
                for predecessor in self.catalog[name]["Prerequisites"]:
                    if predecessor not in ancestors:
                        ancestors.add(predecessor)
                        collect(predecessor)
            collect(row["Name"])
            self.assertIn(gates[required], ancestors)

    def test_campaign_unlocks_rooms_before_requiring_their_stations(self):
        ordered = sorted(self.rows, key=lambda row: row["Order"])
        self.assertEqual(ordered[0]["Name"], "CollectParts")
        self.assertEqual(ordered[-1]["Name"], "DataCenterOwnership")
        previous = []
        for row in ordered:
            self.assertEqual(row["Prerequisites"], previous)
            previous = [row["Name"]]
        self.assertEqual(self.catalog["GarageUplink"]["Prerequisites"], ["GarageLease"])
        self.assertEqual(self.catalog["FacilityCommission"]["Prerequisites"], ["FacilityDeal"])
        self.assertEqual(self.catalog["DataCenterOwnership"]["StationTag"], "FacilityTerminal")

    def test_campaign_defaults_and_legacy_episode_budget(self):
        self.assertEqual(sum(row["CashReward"] for row in self.rows if row["Episode"] == 1), 1550)
        self.assertEqual({row["Episode"] for row in self.rows}, {1, 2, 3})
        for row in self.rows:
            self.assertGreaterEqual(row["CashReward"], 0)
            self.assertIn(row["Kind"], {"Network", "Negotiation", "Interaction"})
            self.assertEqual(row["CashReward"] == 0, row["Kind"] == "Interaction")

if __name__ == "__main__":
    unittest.main()

