"""Run: blender -b --factory-startup --python-exit-code 1 --python web/src/world/export-blender.py"""
from pathlib import Path
import sys
import bpy

root = Path(__file__).resolve().parents[3]
sys.path.insert(0,str(root/'Tools'/'Blender'))
import generate_assets

collection, materials = generate_assets.prepare_scene()
out = root/'web'/'public'/'world'
out.mkdir(parents=True, exist_ok=True)
for label, function in (
    ('agency-laptop',generate_assets.build_laptop),
    ('agency-quantum',generate_assets.build_quantum),
):
    objects = function(collection,materials)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=str(out/(label+'.glb')),export_format='GLB',use_selection=True)
