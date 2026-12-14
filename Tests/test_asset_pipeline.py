"""Run without Blender or Unreal: python -m unittest discover -s Tests."""
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Tools" / "Blender"))
from pipeline_common import atomic_json, contained_path, parse_generation_request, sha256_file, validate_manifest


class PipelineValidationTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.mesh = self.root / "batch_1" / "SM_BedroomLaptop.fbx"
        self.mesh.parent.mkdir()
        self.mesh.write_bytes(b"representative FBX bytes")
        self.manifest = {
            "schema_version": 1, "units": "cm", "assets": [{
                "name": "SM_BedroomLaptop", "file": "batch_1/SM_BedroomLaptop.fbx",
                "destination": "/Game/Art/Episode01/Hardware", "sha256": sha256_file(self.mesh),
            }],
        }

    def test_accepts_valid_manifest(self):
        self.assertEqual(validate_manifest(self.manifest, self.root)[0]["name"], "SM_BedroomLaptop")

    def test_rejects_partial_or_modified_export(self):
        self.mesh.write_bytes(b"truncated")
        with self.assertRaises(ValueError):
            validate_manifest(self.manifest, self.root)

    def test_rejects_traversal_and_absolute_paths(self):
        for invalid in ("../out.fbx", "/out.fbx", "C:/out.fbx", "folder\\out.fbx"):
            with self.subTest(path=invalid), self.assertRaises(ValueError):
                contained_path(self.root, invalid)

    def test_rejects_unexpected_content_destination(self):
        self.manifest["assets"][0]["destination"] = "/Game/Unrelated"
        with self.assertRaises(ValueError):
            validate_manifest(self.manifest, self.root)

    def test_rejects_duplicate_identity(self):
        self.manifest["assets"].append(dict(self.manifest["assets"][0]))
        with self.assertRaises(ValueError):
            validate_manifest(self.manifest, self.root)

    def test_request_is_strictly_allowlisted(self):
        self.assertEqual(parse_generation_request({"asset": "server"}), "server")
        for invalid in ({"asset": "all", "code": "anything"}, {"asset": "../script"}, {"asset": []}, [], None):
            with self.subTest(payload=invalid), self.assertRaises(ValueError):
                parse_generation_request(invalid)

    def test_atomic_publication_replaces_valid_json(self):
        target = self.root / "manifest.json"
        atomic_json(target, self.manifest)
        self.assertEqual(json.loads(target.read_text()), self.manifest)
        atomic_json(target, {"revision": 2})
        self.assertEqual(json.loads(target.read_text()), {"revision": 2})
        self.assertEqual(list(self.root.glob("*.tmp")), [])

    def test_failed_serialization_preserves_previous_manifest(self):
        target = self.root / "manifest.json"
        atomic_json(target, {"revision": 1})
        with self.assertRaises(ValueError):
            atomic_json(target, {"bad": float("nan")})
        self.assertEqual(json.loads(target.read_text()), {"revision": 1})


if __name__ == "__main__":
    unittest.main()
