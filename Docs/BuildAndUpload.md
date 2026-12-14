# Build, preview, and share the game

This is an Unreal C++ source project with procedural Blender assets. There is no compiled executable in the source ZIP. The local environment used to author it did not have Unreal, Blender, or the Unreal C++ toolchain available. Python contract/security checks have run; Unreal Header Tool, compilation, PIE, cooking, mesh scale, and mobile touch input still need the checks below.

## Install on the machine that will build

1. Install Unreal Engine **5.5** through Epic Games Launcher. The project targets 5.5 APIs. Later versions require a normal engine-version upgrade and verification.
2. Install Visual Studio 2022 with **Game development with C++**, MSVC v143 and the Windows SDK required by your Unreal version. Follow Epic's [version-specific compiler setup](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine?application_version=5.5).
3. Install Blender **4.2 or newer** for the procedural mesh generation. Blender is optional for the first primitive-geometry gameplay preview.
4. Extract the source ZIP to a short writable path such as `C:\Games\AI_Agency_Tycoon`. Keep the entire folder tree together.

The root `AIAgencyTycoon.uproject` opens the project. Do not open individual C++ files as if they were a complete game. Unreal compiles C++ and converts source assets into cooked game content during [packaging](https://dev.epicgames.com/documentation/en-us/unreal-engine/packaging-your-project).

## One command for an editor preview

Close any Unreal editor instance using this project, then open PowerShell in the extracted project folder:

~~~powershell
.\Tools\Build.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Action Preview
~~~

This checks engine paths, builds the editor module, creates missing native-mode maps through Unreal Python, then opens the bedroom level. Click **Play**. If PowerShell blocks a downloaded script, review its contents and use Windows file Properties → Unblock; do not disable system-wide script policy.

For procedural assets in the same run:

~~~powershell
.\Tools\Build.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Action Preview -BlenderPath 'C:\Program Files\Blender Foundation\Blender 4.2\blender.exe'
~~~

The bootstrap imports a generated asset manifest when present. If you generate later, start the watcher described in [AssetPipeline.md](AssetPipeline.md). Gameplay uses primitive fallbacks until imported meshes are available. Check [Gameplay.md](Gameplay.md) for the actual input controls and [CyberStrike.md](CyberStrike.md) for defense.

## Manual editor workflow

If you prefer the editor:

1. Right-click `AIAgencyTycoon.uproject` → **Generate Visual Studio project files** (or associate it with the installed Unreal version first).
2. Build the **AIAgencyTycoonEditor**, **Development Editor**, **Win64** target in Visual Studio. Close any running editor while performing this first build.
3. Open the project. If the bedroom map has not been created, use the empty startup level and run the following in the Output Log's **Python** mode, replacing the path:

~~~python
import runpy
runpy.run_path(r"C:\Games\AI_Agency_Tycoon\Tools\UnrealImport\bootstrap_project.py", run_name="__main__")
~~~

4. Open `/Game/Maps/L_Bedroom`, then click Play. Bootstrap refuses to discard unsaved map edits.
5. Native fallback task rows work without an imported DataTable. To customize tasks, import `Content/Data/DT_CampaignTasks.json` using row struct **AgencyTaskRow** and assign the table to the controller's ToDo component, as described in Gameplay.md.

A blank/black viewport before Play is expected for the empty generated map: the native game mode creates the prototype room during BeginPlay. This is a systems prototype with a functional developer HUD, not finished production artwork.

## Build a Windows executable

After the editor preview works, close the editor and run:

~~~powershell
.\Tools\Build.ps1 -EngineRoot 'C:\Program Files\Epic Games\UE_5.5' -Action Package
~~~

The output goes into `Builds/Windows`. Distribute **the whole packaged folder**, including its executable, content files, and prerequisites. The source ZIP is not a playable download. Alternatively use Unreal's **Platforms → Windows → Package Project** with Development configuration. Build/cook/stage/package are the standard [Unreal Automation Tool stages](https://dev.epicgames.com/documentation/en-us/unreal-engine/build-operations-cooking-packaging-deploying-and-running-projects-in-unreal-engine).

The development build includes mock rewarded-ad benefits. Shipping builds do not approve rewards from that mock. No production ads, payment processing, or backend URL is configured.

## Upload or send the source to someone who will build it

Send `Dist/AI_Agency_Tycoon_Source.zip` using your preferred file service, or commit the extracted source project to your Git repository. The recipient installs Unreal/Visual Studio/Blender, extracts it, and follows this guide. There is no automatic website upload that turns an Unreal source ZIP into a game.

For a repository, include `Source`, `Config`, `Content`, `Tools`, `Services`, `Docs`, `Tests`, curated `Art`, and the `.uproject`. Exclude `Binaries`, `Intermediate`, `Saved`, `DerivedDataCache`, local credentials and private keys. The supplied `.gitignore` covers these. Install Git LFS before committing binary Unreal/Blender assets; `.gitattributes` declares their formats.

No upload or repository publication has been performed. Re-create the handoff after changes with:

~~~powershell
python .\Tools\package_source.py
~~~

To share a playable game after successful packaging, ZIP the complete `Builds/Windows` output instead and label it as a Windows development build.

## Android/iOS later

The gameplay APIs expose touch/motion controls, but mobile certification is a separate milestone. Configure the matching Android SDK/NDK or Apple signing toolchain for the chosen Unreal release, replace the developer HUD with responsive UMG safe-area layouts, test on physical devices, and wire verified store/ad adapters. No APK/IPA or store-ready build is supplied.

## If a build fails

Keep the first Unreal Header Tool/C++ error and `Saved/Logs/AIAgencyTycoon.log`. Do not delete source files to fix a compile failure. A missing compiler/Windows SDK is an environment setup issue; an unknown engine API or generated-header error needs a source fix for the selected engine version. This project has not yet completed that engine validation pass.



