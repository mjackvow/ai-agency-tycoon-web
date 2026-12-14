"""Run with Blender 4.2+: blender --background --factory-startup --python THIS -- --asset all.

All dimensions are centimeters. Only objects in the generated collection are
replaced. Each invocation publishes an immutable FBX batch, then its manifest.
"""
from __future__ import annotations

import argparse
import math
import os
import sys
import uuid
from pathlib import Path

import bmesh
import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from pipeline_common import ASSET_GROUPS, DESTINATIONS, atomic_json, sha256_file

PROJECT = Path(__file__).resolve().parents[2]
COLLECTION_NAME = "AIAT_Generated"


def material(name, color, metallic=0.0, emission=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1)
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = 0.48
    shader.inputs["Emission Color"].default_value = (*color, 1)
    shader.inputs["Emission Strength"].default_value = emission
    return mat


def prepare_scene():
    if bpy.app.version < (4, 2, 0):
        raise RuntimeError("Blender 4.2 or newer is required")
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 0.01
    bpy.context.scene.unit_settings.length_unit = "CENTIMETERS"
    collection = bpy.data.collections.get(COLLECTION_NAME)
    if collection:
        for obj in list(collection.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
    else:
        collection = bpy.data.collections.new(COLLECTION_NAME)
        bpy.context.scene.collection.children.link(collection)
    return collection, {
        "Metal_Chassis": material("Metal_Chassis", (0.11, 0.15, 0.20), 0.65),
        "Plastic_Ivory": material("Plastic_Ivory", (0.74, 0.72, 0.64)),
        "Keycap": material("Keycap", (0.055, 0.065, 0.085)),
        "Screen_Emission": material("Screen_Emission", (0.035, 0.42, 0.55), emission=1.8),
        "LED_Indicator": material("LED_Indicator", (0.12, 0.85, 0.31), emission=3.0),
        "Quantum_Core": material("Quantum_Core", (0.29, 0.12, 0.80), 0.35, 1.5),
    }


def box(name, dimensions, location, mat, collection):
    """Unbeveled boxes share no interior volume in these recipes."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dimensions
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for owner in list(obj.users_collection):
        owner.objects.unlink(obj)
    collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def finish_mesh(name, pieces):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in pieces:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name + "_Mesh"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bm = bmesh.new()
    try:
        bm.from_mesh(obj.data)
        bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.0001)
        bmesh.ops.dissolve_degenerate(bm, edges=list(bm.edges), dist=0.00001)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(obj.data)
    finally:
        bm.free()
    obj.data.update()
    corners = [obj.matrix_world @ Vector(v) for v in obj.bound_box]
    minimum = Vector(tuple(min(v[i] for v in corners) for i in range(3)))
    maximum = Vector(tuple(max(v[i] for v in corners) for i in range(3)))
    pivot = Vector(((minimum.x + maximum.x) / 2, (minimum.y + maximum.y) / 2, minimum.z))
    original_cursor = bpy.context.scene.cursor.location.copy()
    bpy.context.scene.cursor.location = pivot
    try:
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR", center="BOUNDS")
    finally:
        bpy.context.scene.cursor.location = original_cursor
    bpy.ops.object.mode_set(mode="EDIT")
    try:
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.025)
    finally:
        bpy.ops.object.mode_set(mode="OBJECT")
    obj.data.uv_layers.active.name = "UV0"
    obj["units"] = "cm"
    obj["pivot"] = "bottom_center"
    return obj


def build_laptop(collection, mats):
    pieces = []
    add = lambda name, dims, loc, slot: pieces.append(box(name, dims, loc, mats[slot], collection))
    add("LaptopBase", (36, 25, 2), (0, 0, 1), "Plastic_Ivory")
    # Keys sit above the chassis; a small gap prevents overlapping shells.
    for row in range(4):
        for col in range(12):
            add(f"Key_{row}_{col}", (2.25, 1.55, 0.20), (-14.85 + col * 2.7, -2 + row * 2, 2.12), "Keycap")
    add("Trackpad", (9, 4.5, 0.08), (0, -8, 2.06), "Metal_Chassis")
    # Open lid, built from disjoint frame rails and an inset display panel.
    add("LidLeft", (1.5, 1.4, 22), (-17.25, 11, 13.15), "Plastic_Ivory")
    add("LidRight", (1.5, 1.4, 22), (17.25, 11, 13.15), "Plastic_Ivory")
    add("LidTop", (32.8, 1.4, 1.5), (0, 11, 23.40), "Plastic_Ivory")
    add("LidBottom", (32.8, 1.4, 1.5), (0, 11, 2.90), "Plastic_Ivory")
    add("Display", (32.6, 0.5, 18.8), (0, 10.9, 13.15), "Screen_Emission")
    add("PowerLED", (0.6, 0.3, 0.08), (14, -8, 2.06), "LED_Indicator")
    return [finish_mesh("SM_BedroomLaptop", pieces)]


def build_server(collection, mats):
    pieces = []
    add = lambda name, dims, loc, slot="Metal_Chassis": pieces.append(box(name, dims, loc, mats[slot], collection))
    add("RackBase", (60, 70, 4), (0, 0, 2))
    add("RackTop", (60, 70, 4), (0, 0, 198))
    for x in (-28, 28):
        for y in (-33, 33):
            add(f"Post_{x}_{y}", (4, 4, 191.8), (x, y, 100))
    for z in (20, 54, 88, 122, 156, 190):
        add(f"Shelf_{z}", (51.8, 61.8, 1), (0, 0, z))
    shell = finish_mesh("SM_RetroServerShell", pieces)
    door_parts = []
    for x in (-25.5, 25.5):
        door_parts.append(box("DoorSide", (3, 2, 188), (x, -36.2, 100), mats["Metal_Chassis"], collection))
    for z in (7.5, 192.5):
        door_parts.append(box("DoorRail", (47.8, 2, 3), (0, -36.2, z), mats["Metal_Chassis"], collection))
    for z in range(16, 190, 12):
        door_parts.append(box("DoorVent", (47.8, 1, 4), (0, -36.2, z), mats["Metal_Chassis"], collection))
    door = finish_mesh("SM_RetroServerDoor", door_parts)
    # Both meshes retain bottom-center pivots. Animate a parent hinge in Unreal.
    door["hinge_local_cm"] = [-27.0, 0.0, 0.0]
    door["closed_location_cm"] = list(door.location)
    door["open_degrees"] = 105.0
    return [shell, door]


def set_server_door_open(door, is_open):
    """Preview the modular hinge toggle while retaining a bottom-center origin.

    Export the door CLOSED; Unreal reproduces this with a hinge scene component.
    """
    closed = Vector(door["closed_location_cm"])
    hinge = closed + Vector(door["hinge_local_cm"])
    angle = math.radians(door["open_degrees"]) if is_open else 0.0
    rotation = Quaternion(Vector((0, 0, 1)), angle)
    door.location = hinge + rotation @ (closed - hinge)
    door.rotation_euler = rotation.to_euler()
    door["is_open"] = bool(is_open)


def build_quantum(collection, mats):
    pieces = [box("QuantumPlinth", (130, 130, 8), (0, 0, 4), mats["Metal_Chassis"], collection)]
    for x in (-31, 31):
        for y in (-31, 31):
            label = f"Cube_{x}_{y}"
            pieces.append(box(label + "Foot", (42, 42, 5), (x, y, 10.6), mats["Metal_Chassis"], collection))
            # Core floats inside an open frame; no core/rail interpenetration.
            pieces.append(box(label + "Core", (33, 33, 33), (x, y, 40), mats["Quantum_Core"], collection))
            for dx in (-23, 23):
                for dy in (-23, 23):
                    pieces.append(box(label + "Pillar", (3, 3, 52), (x + dx, y + dy, 40), mats["Metal_Chassis"], collection))
            for z in (15.5, 64.5):
                for dy in (-23, 23):
                    pieces.append(box(label + "RailX", (42.8, 3, 3), (x, y + dy, z), mats["Screen_Emission"], collection))
                for dx in (-23, 23):
                    pieces.append(box(label + "RailY", (3, 42.8, 3), (x + dx, y, z), mats["Screen_Emission"], collection))
    return [finish_mesh("SM_QuantumArray", pieces)]


def export_assets(objects, export_root):
    batch = "batch_" + uuid.uuid4().hex
    output = export_root / batch
    output.mkdir(parents=True, exist_ok=False)
    entries = []
    for obj in objects:
        destination = output / (obj.name + ".fbx")
        temporary = output / (obj.name + ".pending.fbx")
        bpy.ops.object.select_all(action="DESELECT")
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        placement = obj.location.copy()
        dimensions = list(obj.dimensions)
        obj.location = (0, 0, 0)
        try:
            result = bpy.ops.export_scene.fbx(
                filepath=str(temporary), check_existing=False, use_selection=True,
                object_types={"MESH"}, global_scale=1.0, apply_unit_scale=True,
                apply_scale_options="FBX_SCALE_UNITS", axis_forward="-Y", axis_up="Z",
                use_space_transform=True, bake_space_transform=False,
                use_mesh_modifiers=True, mesh_smooth_type="FACE", use_tspace=True,
                add_leaf_bones=False, bake_anim=False, use_custom_props=True,
                path_mode="AUTO", embed_textures=False,
            )
            if "FINISHED" not in result or not temporary.is_file() or temporary.stat().st_size == 0:
                raise RuntimeError("FBX export failed: " + obj.name)
            os.replace(temporary, destination)
        finally:
            obj.location = placement
        entry = {
            "name": obj.name, "file": batch + "/" + destination.name,
            "destination": DESTINATIONS[obj.name], "sha256": sha256_file(destination),
            "dimensions_cm": dimensions, "assembly_location_cm": list(placement),
            "materials": [m.name for m in obj.data.materials], "pivot": "bottom_center",
        }
        if "hinge_local_cm" in obj:
            entry["hinge_local_cm"] = list(obj["hinge_local_cm"])
            entry["open_degrees"] = obj["open_degrees"]
        entries.append(entry)
    # Published last: a watcher never observes half of a batch. Old batches are
    # deliberately retained; prune them manually after validating source control.
    atomic_json(export_root / "manifest.json", {
        "schema_version": 1, "units": "cm", "batch": batch,
        "blender_version": bpy.app.version_string, "assets": entries,
    })
    return entries


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--asset", choices=sorted(ASSET_GROUPS), default="all")
    args = parser.parse_args(argv)
    collection, mats = prepare_scene()
    objects = []
    builders = {"laptop": build_laptop, "server": build_server, "quantum": build_quantum}
    for name, build in builders.items():
        if args.asset in ("all", name):
            objects.extend(build(collection, mats))
    export_root = PROJECT / "Art" / "Exports"
    entries = export_assets(objects, export_root)
    print("Published", len(entries), "meshes to", export_root)


if __name__ == "__main__":
    main()
