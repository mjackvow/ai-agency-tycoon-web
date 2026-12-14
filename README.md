# AI Agency Tycoon

A first-person Unreal Engine tycoon prototype. Build a DIY server in your bedroom, win clients, scale into a garage workshop, then commission and take ownership of a data center.

**Start here:** [Build, preview, and upload instructions](Docs/BuildAndUpload.md).

## What is implemented

- Three connected 3D spaces with WASD movement, mouse look, and E to interact.
- Twelve story objectives with persistent completion, retries, and one-time rewards.
- Inertial negotiation balancing and a branched network-rotation puzzle.
- Cyber Strike grid defense with a mobile CEO, repairs, firewalls, turrets, bot/virus waves and valuation losses.
- A local economy/save subsystem and development reward mock with shared cooldowns.
- Blender recipes for a bedroom laptop, modular server rack/door and quantum cube array.
- Atomic FBX export, authenticated loopback generation service and Unreal editor import watcher.
- Signed/encrypted clock reference, transactional offline claim/purchase ledger and automated Python checks.

Target: **Unreal 5.5**, **Blender 4.2+**, **Windows first**, mobile input integration hooks. Native gameplay creates primitive rooms/props so initial play does not depend on manually authored art.

## Quick preview on an Unreal workstation

~~~powershell
.\Tools\Build.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Action Preview
~~~

The helper builds the module and bootstraps the maps before opening Unreal. Click Play from the default Player Start. Optional `-BlenderPath` generates and imports the procedural asset batch. See the build guide for installation, manual steps and Windows packaging.

## Documentation

| Brief | Implementation / design |
|---|---|
| Core vision, state schema, saves, folders | [Architecture](Docs/Architecture.md) |
| Blender asset generation and watch/import | [Asset pipeline](Docs/AssetPipeline.md) |
| To-Do manager and non-tapping mini-games | [Gameplay](Docs/Gameplay.md) |
| Cyber Strike action/tower defense | [Cyber Strike](Docs/CyberStrike.md) |
| Economy, security and 50/50 revenue model | [Security and economy](Docs/SecurityAndEconomy.md) |
| Build and source handoff | [Build and upload](Docs/BuildAndUpload.md) |

## Checks

~~~powershell
python -m pip install -r Services/requirements.txt
python -m unittest discover -s Tests -v
python Tools/verify_project.py
~~~

Python tests cover manifest integrity/path safety, clock spoof/replay/cache tampering, offline claim caps, ticket reuse and purchase duplication. Native gameplay also includes Unreal automation tests for mini-game rules.

**Validation limit:** Unreal and Blender were unavailable in the authoring environment. No successful C++ build, generated FBX, rendered in-engine screenshot, packaged executable or mobile test is claimed. Complete the engine acceptance checks before treating this as a playable release. The native economy cache is a development implementation; the encrypted Python reference and real provider/backend adapters are not yet linked into the mobile runtime.

To create the source handoff ZIP: `python Tools/package_source.py`. No deployment, upload, purchase or external publication is performed.


## Browser edition

The separate [browser build](web/README.md) runs on desktop and phone browsers while preserving the Unreal project for native packaging. The repository-root Vercel configuration builds and serves only `web/dist`.
