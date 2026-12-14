"""Create the starter project's missing Unreal maps and optional imported assets.

Run after compiling AIAgencyTycoonEditor, either with -ExecutePythonScript or
by importing this module and calling main() from the Unreal Python console.
Existing maps and DataTables are never overwritten by this bootstrap.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import sys

import unreal

PROJECT = Path(__file__).resolve().parents[2]
MAPS = (
    ("/Game/Maps/L_Bedroom", "/Script/AIAgencyTycoon.AgencyGameMode"),
    ("/Game/Maps/L_CyberStrike", "/Script/AIAgencyTycoon.AgencyDefenseGameMode"),
)


def require_clean_editor():
    """Do not discard unsaved user work when switching to a new blank map."""
    level_editor = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    if level_editor and level_editor.is_in_play_in_editor():
        raise RuntimeError("Stop Play In Editor before running project bootstrap.")
    dirty = list(unreal.EditorLoadingAndSavingUtils.get_dirty_map_packages())
    dirty.extend(unreal.EditorLoadingAndSavingUtils.get_dirty_content_packages())
    if dirty:
        names = ", ".join(package.get_name() for package in dirty[:8])
        raise RuntimeError("Save or intentionally discard pending editor changes first: " + names)


def create_missing_maps():
    # Verify both native types before changing the editor's active world.
    classes = {}
    for _, class_path in MAPS:
        mode = unreal.load_class(None, class_path)
        if mode is None:
            raise RuntimeError("Native class is unavailable; build the Editor target first: " + class_path)
        classes[class_path] = mode
    unreal.EditorAssetLibrary.make_directory("/Game/Maps")
    for asset_path, class_path in MAPS:
        disk_path = PROJECT / "Content" / (asset_path.removeprefix("/Game/") + ".umap")
        if disk_path.exists() or unreal.EditorAssetLibrary.does_asset_exist(asset_path):
            unreal.log("AIAT bootstrap kept existing map: " + asset_path)
            continue
        require_clean_editor()
        world = unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
        if world is None:
            raise RuntimeError("Could not create a blank editor world for " + asset_path)
        world.get_world_settings().set_editor_property("default_game_mode", classes[class_path])
        if not unreal.EditorLoadingAndSavingUtils.save_map(world, asset_path):
            raise RuntimeError("Could not save map: " + asset_path)
        if not disk_path.is_file():
            raise RuntimeError("Save reported success but map file is missing: " + str(disk_path))
        unreal.log("AIAT bootstrap created " + asset_path + " using " + class_path)


def import_task_table_if_present():
    source = PROJECT / "Content" / "Data" / "DT_CampaignTasks.json"
    asset_path = "/Game/Data/DT_CampaignTasks"
    if not source.is_file():
        unreal.log_warning("AIAT task JSON is absent; the runtime fallback task table will be used.")
        return
    if unreal.EditorAssetLibrary.does_asset_exist(asset_path):
        unreal.log("AIAT bootstrap kept existing DataTable: " + asset_path)
        return
    if source.stat().st_size > 1024 * 1024:
        raise ValueError("Task JSON exceeds the bootstrap size limit")
    rows = json.loads(source.read_text(encoding="utf-8-sig"))
    if not isinstance(rows, list) or not rows or any(not isinstance(row, dict) for row in rows):
        raise ValueError("Task JSON must contain a nonempty array of DataTable rows")
    row_struct = unreal.load_object(None, "/Script/AIAgencyTycoon.AgencyTaskRow")
    if row_struct is None:
        raise RuntimeError("AgencyTaskRow is unavailable; compile the Editor target first")
    unreal.EditorAssetLibrary.make_directory("/Game/Data")
    factory = unreal.DataTableFactory()
    factory.set_editor_property("struct", row_struct)
    table = unreal.AssetToolsHelpers.get_asset_tools().create_asset(
        "DT_CampaignTasks", "/Game/Data", unreal.DataTable, factory)
    if table is None:
        raise RuntimeError("Could not create the episode DataTable")
    if not unreal.DataTableFunctionLibrary.fill_data_table_from_json_file(table, str(source), row_struct):
        raise RuntimeError("Task JSON import failed; inspect the Unreal Output Log")
    imported_rows = unreal.DataTableFunctionLibrary.get_data_table_row_names(table)
    if len(imported_rows) != len(rows):
        raise RuntimeError("Task import row count differs from the source JSON")
    if not unreal.EditorAssetLibrary.save_loaded_asset(table, only_if_is_dirty=False):
        raise RuntimeError("Could not save the episode DataTable")
    unreal.log("AIAT bootstrap imported " + str(len(imported_rows)) + " episode tasks")


def import_mesh_manifest_if_present():
    manifest_path = PROJECT / "Art" / "Exports" / "manifest.json"
    if not manifest_path.is_file():
        unreal.log("AIAT Blender manifest is absent; prototype geometry remains available.")
        return
    # One-shot synchronous import is valid under -ExecutePythonScript; no Slate
    # callback is required and no background thread touches UObjects.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from watch_exports import ExportWatcher, EXPORT_ROOT, STATE_PATH
    from pipeline_common import atomic_json, validate_manifest
    if manifest_path.stat().st_size > 65536:
        raise ValueError("Manifest exceeds 64 KiB")
    entries = validate_manifest(json.loads(manifest_path.read_text(encoding="utf-8")), EXPORT_ROOT)
    watcher = ExportWatcher()
    for entry in entries:
        asset_path = entry["destination"] + "/" + entry["name"]
        if watcher.imported.get(entry["name"]) == entry["sha256"] and unreal.EditorAssetLibrary.does_asset_exist(asset_path):
            continue
        watcher.import_asset(entry)
        watcher.imported[entry["name"]] = entry["sha256"]
        atomic_json(STATE_PATH, {"schema_version": 1, "digests": watcher.imported})


def main():
    require_clean_editor()
    create_missing_maps()
    import_task_table_if_present()
    import_mesh_manifest_if_present()
    marker = PROJECT / "Saved" / "Bootstrap" / "complete.json"
    marker.parent.mkdir(parents=True, exist_ok=True)
    temporary = marker.with_suffix(".tmp")
    temporary.write_text(json.dumps({"schema_version": 1, "success": True}), encoding="utf-8")
    os.replace(temporary, marker)
    unreal.log("AIAT bootstrap complete. Open /Game/Maps/L_Bedroom and click Play.")


if __name__ == "__main__":
    main()

