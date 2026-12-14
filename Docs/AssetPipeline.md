# Blender → Unreal asset pipeline

The supplied scripts target Blender 4.2+ and Unreal Engine 5.5+ conventional FBX import APIs. They produce four static meshes representing three asset families. Blender and Unreal are not installed in the inspected environment, so generated geometry, FBX scaling, and editor import still require the runtime acceptance pass below. Python syntax and engine-independent contract tests can run without either engine.

## Layout and ownership

```text
Tools/Blender/
  generate_assets.py         Procedural bpy geometry and atomic FBX publication
  asset_server.py            Authenticated local generation endpoint
  pipeline_common.py        Allowlisted identities, safe paths, manifest checks
Tools/UnrealImport/
  watch_exports.py           Editor-thread polling and AssetImportTask imports
Art/Exports/
  batch_<id>/*.fbx           Immutable, complete source export batches
  manifest.json             Atomically published latest batch
Content/Art/Episode01/Hardware/  Unreal-generated .uasset files only
Content/Art/Episode02/Hardware/
Saved/AssetPipeline/
  last_generation.log       Most recent service invocation
  imported.json             Successful per-asset import digests
```

FBX is source content. Copying FBX into `Content` does not create a usable Unreal asset by itself. The watcher explicitly imports it and saves the resulting `.uasset` in `/Game/Art/...`. Keep source recipes in version control; use Git LFS for curated binary exports and `.uasset` files. Do not check generated transient `Saved` state into source control. Old source batches are retained to keep reimport references valid; remove them only after deciding which assets still reference them.

## Asset recipes

| Asset | Dimensions in centimeters | Destination | Notes |
|---|---|---|---|
| `SM_BedroomLaptop` | 36 × 25 × 24.15 | `/Game/Art/Episode01/Hardware` | Open late-2000s ivory chassis, keyboard, trackpad, framed emissive display |
| `SM_RetroServerShell` | 60 × 70 × 200 | `/Game/Art/Episode02/Hardware` | Separate frame posts and shelves, no filled interior |
| `SM_RetroServerDoor` | 54 × 2 × 188 | `/Game/Art/Episode02/Hardware` | Separate ventilated door, open/closed hinge metadata |
| `SM_QuantumArray` | 130 × 130 × 66 | `/Game/Art/Episode02/Hardware` | Four suspended cube cores with luminous open frames |

Dimensions refer to Blender axes before coordinate-system conversion; width and depth can map to different Unreal axes. All source coordinates use centimeters: `scale_length=0.01`, centimeter display units, applied object scale, FBX `apply_unit_scale=True`, `FBX_SCALE_UNITS`, global scale 1. Unreal uses scene-unit conversion and import scale 1. The import acceptance check must confirm physical scale; do not compensate with arbitrary 100× actor scale.

The mesh recipes leave small deliberate clearances between independent surfaces instead of embedding boxes in one another. Cleanup merges coincident vertices at 0.0001 cm, removes degenerate edges, recalculates face normals, and generates UV0 with Smart UV Project. These meshes contain disconnected closed shells; they are not watertight boolean solids intended for fabrication. Every final static mesh has its own bottom-center bounding-box origin. UV0 is texture-ready; Unreal generates a separate lightmap channel. Imported primitive material slots include `Metal_Chassis`, `Screen_Emission`, and `LED_Indicator`; FBX does not guarantee Blender node material fidelity. For production, create matching Unreal materials and assign emissive values explicitly in the mesh material slots. Auto-generated collision is only a starting point: replace it with deliberate simple collision before gameplay release.

The quantum array is authored now for Episode 2 showcase/late-game reuse. Generating the visual asset does not grant the Quantum Hardware License or bypass its story prerequisite.

## Generate assets directly

Use a dedicated background Blender process so the generator does not alter an artist's open document. Substitute the actual Blender installation path:

```powershell
& 'C:\Program Files\Blender Foundation\Blender 4.2\blender.exe' `
  --background --factory-startup --python-exit-code 1 `
  --python '.\Tools\Blender\generate_assets.py' -- --asset all
```

Allowed groups are `laptop`, `server`, `quantum`, and `all`. The server group exports the shell and door as separate files. A unique batch directory is created for each invocation. Every FBX is written under a temporary name and atomically renamed. The manifest appears only after all requested assets finish and their SHA-256 digests have been computed. A failed invocation does not replace the previous manifest. The latest manifest may contain only a requested subset; previously imported assets remain intact.

## Generate through a local server port

The service requires Python 3.10+ and uses only the standard library. It binds exclusively to `127.0.0.1`, rejects browser `Origin` requests, requires a bearer token, limits JSON bodies to 2 KiB, serializes requests, and caps Blender execution at 180 seconds. It accepts an asset group only; clients cannot submit Python, shell commands, executable paths, or export destinations. The trusted executable is fixed at service startup. Generation runs inside a new Blender process where bpy remains on the main thread.

```powershell
$env:AIAT_ASSET_TOKEN = python -c "import secrets; print(secrets.token_urlsafe(32))"
python .\Tools\Blender\asset_server.py `
  --blender 'C:\Program Files\Blender Foundation\Blender 4.2\blender.exe' --port 8765
```

In a second terminal with the same secret set in `AIAT_ASSET_TOKEN`:

```powershell
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8765/generate' `
  -Headers @{Authorization="Bearer $env:AIAT_ASSET_TOKEN"} `
  -ContentType 'application/json' -Body '{"asset":"all"}' -TimeoutSec 240
```

Keep the secret out of source files and logs. This endpoint is a local developer tool, not a public build service. Stop it with Ctrl+C. If launching via `Start-Process`, use `-WindowStyle Hidden` unless an interactive terminal is specifically desired.

## Watch and import in Unreal

Enable the Python Editor Script Plugin and Editor Scripting Utilities plugins. In the Unreal Output Log, select Python and run:

```python
import sys
sys.path.insert(0, r"C:\Users\Jekie\Desktop\VIBE CODING\GAMES\AI CEO\Tools\UnrealImport")
import watch_exports
watch_exports.start()
```

The watcher polls every two seconds via a Slate editor callback. It checks manifest schema, allowed asset identities/destinations, path containment, and complete-file digests before importing. Successful digests are persisted only after the import produces a saved asset. Missing assets are recreated even if their cached digest matches. Failed imports retry after ten seconds; identical error messages are not repeated every tick. Imports pause during PIE. Call `watch_exports.stop()` before reloading this Python module or when finished.

Do not enable a separate native Auto Reimport watcher for the same export directory, because two import mechanisms could race. For unattended imports, create an editor commandlet wrapper that calls `ExportWatcher.import_asset` once per validated entry; the Slate watcher requires an interactive editor loop. Python tooling is editor-only and must not be packaged into the mobile game.

## Door toggle integration

In Blender, `set_server_door_open(door, True)` previews a 105-degree swing around its stored hinge; `False` restores the closed pose. Generation exports the closed pose. Every mesh still has a bottom-center origin.

Create an Unreal actor with a root, shell static-mesh component, a `DoorHinge` scene component, and a door static-mesh component parented to `DoorHinge`. In the source coordinate convention, the shell placement is `(0,0,0)`, the closed door origin is `(0,-36.2,6)`, and the hinge is `(-27,-36.2,6)`. The door component offset from the hinge is `(27,0,0)`. Convert these coordinates consistently with the FBX import axes. A Boolean `bDoorOpen` drives a Timeline from 0 to 105 degrees of hinge yaw; reverse the Timeline on close. This retains bottom-center asset pivots while providing a proper side hinge. Disable door collision during the swing or use swept movement and stop on obstruction.

## Runtime acceptance pass

1. Generate `all` and confirm four FBX entries, valid UV0 layers, unit scales of `(1,1,1)`, finite bounds, and bottom-center origins. Inspect silhouettes and material assignments from front, rear, and underside.
2. Import all four files and compare Unreal mesh bounds with manifest dimensions, allowing only axis permutation and a 0.1 cm tolerance. Place the 200 cm server beside an Unreal 200 cm reference cube. Check front/up orientation and set actor scales to 1.
3. Open the rack door through 105 degrees. Confirm its hinge stays fixed, the shell remains still, and its collision does not obstruct repairs unexpectedly.
4. Regenerate `server`; confirm only the shell and door change. Stop generation halfway and verify the previous manifest remains importable. Restart the watcher and verify unchanged meshes are skipped.
5. Run `python -m unittest discover -s Tests -p test_asset_pipeline.py -v`. The tests cover tampered/truncated exports, path escape attempts, forbidden destinations, duplicate identities, request allowlisting, and atomic publication failure. They do not validate bpy execution, mesh appearance, or Unreal import.

## API references

- [Blender FBX export operator](https://docs.blender.org/api/current/bpy.ops.export_scene.html): export unit, selection, axis, and transform options.
- [Blender UV operators](https://docs.blender.org/api/5.0/bpy.ops.uv.html): Smart Project parameters, including radians for angle limits.
- [Unreal FbxStaticMeshImportData](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/FbxStaticMeshImportData?application_version=5.5): scene units, mesh combination, UVs, and pivot import settings.
- [Unreal LevelEditorSubsystem](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/LevelEditorSubsystem?application_version=5.5): editor play-state check.
- [Unreal Python module](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/module/unreal?application_version=5.5): Slate callback registration and teardown.

## Bootstrap the playable maps

After building the `AIAgencyTycoonEditor` target, run `Tools/UnrealImport/bootstrap_project.py` inside Unreal. This creates and saves missing `L_Bedroom` and `L_CyberStrike` maps with their native game-mode overrides. Geometry is assembled by those game modes when Play begins, so the saved maps themselves are intentionally blank. Existing maps are retained unchanged. The script refuses to change levels while unsaved map/content packages exist or PIE is active.

The root `Tools/Build.ps1` runs the bootstrap through `UnrealEditor-Cmd.exe -ExecutePythonScript` before previewing or packaging. To run manually from the Unreal Python console, save your current work first, then enter:

```python
import sys
sys.path.insert(0, r"C:\Users\Jekie\Desktop\VIBE CODING\GAMES\AI CEO\Tools\UnrealImport")
import bootstrap_project
bootstrap_project.main()
```

The module derives the project directory from its own `__file__`, so importing it works independently of the console's working directory. Do not paste its source into a bare `exec` without a file context. After completion, open `/Game/Maps/L_Bedroom` from the Content Browser and click Play. The native game mode constructs the prototype bedroom and dashboard at runtime.

If `Content/Data/DT_CampaignTasks.json` exists, bootstrap imports it into a new `/Game/Data/DT_CampaignTasks` asset using the native `AgencyTaskRow` schema. An existing DataTable is retained, allowing authored changes to survive repeated bootstrap runs. If a Blender export manifest exists, the bootstrap performs one synchronous validated import pass; if no manifest exists, the first-person preview uses its native prototype geometry. Invalid present source data raises an error instead of silently marking bootstrap successful.

Map creation uses [EditorLoadingAndSavingUtils](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/EditorLoadingAndSavingUtils?application_version=5.4), and each saved world's [default game mode](https://dev.epicgames.com/documentation/en-us/unreal-engine/python-api/class/WorldSettings?application_version=5.5) determines which runtime scene is constructed. This bootstrap has been syntax checked; executing it still requires a compiled Unreal editor installation.
