"""Start from Unreal's Python console. All imports occur on the editor thread.

    import sys; sys.path.insert(0, r'<project>/Tools/UnrealImport')
    import watch_exports; watch_exports.start()
    watch_exports.stop()

Never enable Unreal Auto Reimport for Art/Exports at the same time as this watcher.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import unreal

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "Tools" / "Blender"))
from pipeline_common import atomic_json, contained_path, validate_manifest

EXPORT_ROOT = PROJECT / "Art" / "Exports"
STATE_PATH = PROJECT / "Saved" / "AssetPipeline" / "imported.json"
_watcher = None


class ExportWatcher:
    def __init__(self):
        self.handle = None
        self.next_poll = 0.0
        self.last_error = None
        self.busy = False
        self.imported = {}
        try:
            state = json.loads(STATE_PATH.read_text(encoding="utf-8"))
            if isinstance(state, dict) and isinstance(state.get("digests"), dict):
                self.imported = state["digests"]
        except (OSError, ValueError):
            pass

    def start(self):
        self.handle = unreal.register_slate_post_tick_callback(self.tick)
        unreal.log("AIAT export watcher started: " + str(EXPORT_ROOT))

    def stop(self):
        if self.handle is not None:
            unreal.unregister_slate_post_tick_callback(self.handle)
            self.handle = None

    def tick(self, delta_seconds):
        now = time.monotonic()
        if self.busy or now < self.next_poll:
            return
        self.next_poll = now + 2.0
        # Importing during PIE can invalidate assets used by the game instance.
        level_editor = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
        if level_editor and level_editor.is_in_play_in_editor():
            return
        manifest_path = EXPORT_ROOT / "manifest.json"
        if not manifest_path.is_file():
            return
        self.busy = True
        try:
            if manifest_path.stat().st_size > 65536:
                raise ValueError("Manifest exceeds 64 KiB")
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            entries = validate_manifest(manifest, EXPORT_ROOT)
            for entry in entries:
                asset_path = entry["destination"] + "/" + entry["name"]
                if self.imported.get(entry["name"]) == entry["sha256"] and unreal.EditorAssetLibrary.does_asset_exist(asset_path):
                    continue
                self.import_asset(entry)
                self.imported[entry["name"]] = entry["sha256"]
                atomic_json(STATE_PATH, {"schema_version": 1, "digests": self.imported})
            self.last_error = None
        except Exception as exc:
            message = type(exc).__name__ + ": " + str(exc)
            if message != self.last_error:
                unreal.log_error("AIAT import failed; will retry: " + message)
                self.last_error = message
            self.next_poll = time.monotonic() + 10.0
        finally:
            self.busy = False

    @staticmethod
    def import_asset(entry):
        options = unreal.FbxImportUI()
        options.set_editor_property("import_mesh", True)
        options.set_editor_property("import_as_skeletal", False)
        options.set_editor_property("import_animations", False)
        options.set_editor_property("import_materials", True)
        options.set_editor_property("import_textures", False)
        options.set_editor_property("automated_import_should_detect_type", False)
        options.set_editor_property("mesh_type_to_import", unreal.FBXImportType.FBXIT_STATIC_MESH)
        mesh_options = options.get_editor_property("static_mesh_import_data")
        mesh_options.set_editor_property("combine_meshes", True)
        mesh_options.set_editor_property("auto_generate_collision", True)
        mesh_options.set_editor_property("generate_lightmap_u_vs", True)
        mesh_options.set_editor_property("import_uniform_scale", 1.0)
        mesh_options.set_editor_property("convert_scene", True)
        mesh_options.set_editor_property("convert_scene_unit", True)
        mesh_options.set_editor_property("transform_vertex_to_absolute", False)
        mesh_options.set_editor_property("bake_pivot_in_vertex", False)
        task = unreal.AssetImportTask()
        task.set_editor_property("filename", str(contained_path(EXPORT_ROOT, entry["file"])))
        task.set_editor_property("destination_path", entry["destination"])
        task.set_editor_property("destination_name", entry["name"])
        task.set_editor_property("automated", True)
        task.set_editor_property("replace_existing", True)
        task.set_editor_property("replace_existing_settings", True)
        task.set_editor_property("save", True)
        task.set_editor_property("options", options)
        # A factory selects the conventional FBX path, avoiding dependence on
        # project-specific Interchange pipelines and their default import presets.
        task.set_editor_property("factory", unreal.FbxFactory())
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        imported_paths = task.get_editor_property("imported_object_paths")
        expected = entry["destination"] + "/" + entry["name"]
        if not imported_paths or not unreal.EditorAssetLibrary.does_asset_exist(expected):
            raise RuntimeError("No saved static mesh produced for " + entry["name"])
        unreal.log("AIAT imported " + expected)


def start():
    global _watcher
    stop()
    _watcher = ExportWatcher()
    _watcher.start()


def stop():
    global _watcher
    if _watcher is not None:
        _watcher.stop()
        _watcher = None
