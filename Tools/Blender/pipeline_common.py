"""Engine-independent validation for the Blender -> Unreal asset pipeline."""
from __future__ import annotations

import hashlib
import json
import os
import re
import tempfile
from pathlib import Path

ASSET_GROUPS = frozenset({"laptop", "server", "quantum", "all"})
ASSET_NAMES = frozenset({"SM_BedroomLaptop", "SM_RetroServerShell", "SM_RetroServerDoor", "SM_QuantumArray"})
DESTINATIONS = {
    "SM_BedroomLaptop": "/Game/Art/Episode01/Hardware",
    "SM_RetroServerShell": "/Game/Art/Episode02/Hardware",
    "SM_RetroServerDoor": "/Game/Art/Episode02/Hardware",
    "SM_QuantumArray": "/Game/Art/Episode02/Hardware",
}


def contained_path(root: Path, relative: str) -> Path:
    """Reject absolute paths, drive escapes, traversal and symlink escapes."""
    if not isinstance(relative, str) or not relative or "\\" in relative or ":" in relative:
        raise ValueError("Expected a relative POSIX path")
    candidate = Path(relative)
    if candidate.is_absolute() or ".." in candidate.parts:
        raise ValueError("Path escapes the export root")
    resolved = (root.resolve() / candidate).resolve()
    if not resolved.is_relative_to(root.resolve()):
        raise ValueError("Path escapes the export root")
    return resolved


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def atomic_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    handle, temp = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(handle, "w", encoding="utf-8", newline="\n") as stream:
            json.dump(payload, stream, indent=2, allow_nan=False)
            stream.write("\n")
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def validate_manifest(manifest: dict, export_root: Path, verify_hash: bool = True) -> list[dict]:
    if not isinstance(manifest, dict) or manifest.get("schema_version") != 1 or manifest.get("units") != "cm":
        raise ValueError("Unsupported manifest schema or units")
    entries = manifest.get("assets")
    if not isinstance(entries, list) or not 1 <= len(entries) <= len(ASSET_NAMES):
        raise ValueError("Invalid asset count")
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            raise ValueError("Invalid asset entry")
        name = entry.get("name")
        if not isinstance(name, str) or name not in ASSET_NAMES or name in seen:
            raise ValueError("Unexpected or duplicate asset name")
        seen.add(name)
        if entry.get("destination") != DESTINATIONS[name]:
            raise ValueError("Unexpected Unreal destination")
        relative = entry.get("file", "")
        if not isinstance(relative, str) or not relative.endswith("/" + name + ".fbx"):
            raise ValueError("Asset filename does not match its identity")
        path = contained_path(export_root, relative)
        expected = entry.get("sha256", "")
        if not isinstance(expected, str) or not re.fullmatch(r"[0-9a-f]{64}", expected):
            raise ValueError("Invalid content digest")
        if verify_hash and (not path.is_file() or sha256_file(path) != expected):
            raise ValueError("Export missing or incomplete: " + relative)
    return entries


def parse_generation_request(payload: object) -> str:
    if not isinstance(payload, dict) or set(payload) != {"asset"}:
        raise ValueError("Request must contain only the asset field")
    asset = payload["asset"]
    if not isinstance(asset, str) or asset not in ASSET_GROUPS:
        raise ValueError("Unknown asset group")
    return asset
