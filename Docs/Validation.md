# Validation record

Date: 2026-11-02 (Africa/Johannesburg).

## Executed successfully

- 29 Python unit tests: 8 asset-pipeline tests, 3 task-data invariants, 8 economy-authority tests, and 10 trusted-clock/cache tests.
- Python syntax, JSON/project parsing, required project files, and generated-header include ordering: 29 checked files.
- PowerShell AST parsing for Tools/Build.ps1.
- Source ZIP creation and ZIP integrity verification through Tools/package_source.py.

Tests cover path traversal, altered/partial FBX manifests, atomic publication failure, task dependency cycles and gates, one-time offline claims, the 8-hour cap, raw-data limits, account-bound ad ticket reuse/expiry, duplicated store transactions, token-cap rollback, time nonce/signature replay, fresh-boot trust, authenticated cache tampering, backwards clock refresh, monotonic regression, slow replies, and failed-cache-write authority rollback.

## Not executed

- Unreal Header Tool, C++ compilation, native automation tests, PIE, cook/package, or rendering.
- Blender bpy execution, actual FBX generation, visual mesh review, scale/orientation confirmation, or Unreal mesh import.
- Physical Android/iOS input, device performance, purchase SDK, ad SDK, authenticated backend, or app-store release tests.

The environment exposed bundled Python 3.12 and cryptography 50.0.2. Unreal/Blender were not found in their usual installations or registered installed applications. Visual Studio 2017 components were present; that is not the documented toolchain for this Unreal 5.5 target.

See BuildAndUpload.md for the actual engine build and preview path. A source archive passing Python tests is not a compiled game.


## December 14 3D review branch

Passed 30 Python tests, the C++17 door clearance and easing test, and the project verifier. Blender 4.3.2 generated all four FBX assets. No Unreal 5.5 editor or build tool was available. Before merging, run the walkthrough in [Gameplay](Gameplay.md), including the two door gates, a fresh and legacy save, and a full Cyber Strike round. These source changes are not a compiled or packaged game.

To check the engine-independent door profile with a C++17 compiler:

```sh
c++ -std=c++17 -Wall -Wextra -Werror Tests/test_spatial_rules.cpp -o /tmp/agency-spatial-test
/tmp/agency-spatial-test
```
