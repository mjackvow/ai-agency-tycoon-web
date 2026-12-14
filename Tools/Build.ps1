[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$EngineRoot,
    [ValidateSet('Check','Editor','Bootstrap','Preview','Package')][string]$Action = 'Preview',
    [string]$BlenderPath
)
$ErrorActionPreference = 'Stop'
$ProjectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$ProjectFile = Join-Path $ProjectRoot 'AIAgencyTycoon.uproject'
$EngineRoot = (Resolve-Path -LiteralPath $EngineRoot).Path
$BuildTool = Join-Path $EngineRoot 'Engine\Build\BatchFiles\Build.bat'
$Editor = Join-Path $EngineRoot 'Engine\Binaries\Win64\UnrealEditor.exe'
$EditorCmd = Join-Path $EngineRoot 'Engine\Binaries\Win64\UnrealEditor-Cmd.exe'
$Automation = Join-Path $EngineRoot 'Engine\Build\BatchFiles\RunUAT.bat'
foreach ($Required in @($ProjectFile, $BuildTool, $Editor, $EditorCmd, $Automation)) {
    if (-not (Test-Path -LiteralPath $Required -PathType Leaf)) { throw "Missing: $Required" }
}
if ($Action -eq 'Check') { Write-Output 'Unreal paths found. This does not verify the C++ compiler or SDK.'; exit 0 }
if ($BlenderPath) {
    $BlenderExecutable = (Resolve-Path -LiteralPath $BlenderPath).Path
    & $BlenderExecutable --background --factory-startup --python-exit-code 1 --python (Join-Path $PSScriptRoot 'Blender\generate_assets.py') -- --asset all
    if ($LASTEXITCODE -ne 0) { throw 'Blender asset generation failed.' }
}
& $BuildTool AIAgencyTycoonEditor Win64 Development $ProjectFile -WaitMutex
if ($LASTEXITCODE -ne 0) { throw 'Unreal C++ build failed. Read the first compiler error above.' }
if ($Action -eq 'Editor') { exit 0 }
$Bootstrap = Join-Path $PSScriptRoot 'UnrealImport\bootstrap_project.py'
$BedroomMap = Join-Path $ProjectRoot 'Content\Maps\L_Bedroom.umap'
$DefenseMap = Join-Path $ProjectRoot 'Content\Maps\L_CyberStrike.umap'
$CampaignTable = Join-Path $ProjectRoot 'Content\Data\DT_CampaignTasks.uasset'
if ($Action -eq 'Bootstrap' -or $BlenderPath -or -not (Test-Path -LiteralPath $CampaignTable) -or -not (Test-Path -LiteralPath $BedroomMap) -or -not (Test-Path -LiteralPath $DefenseMap)) {
    $BootstrapMarker = Join-Path $ProjectRoot 'Saved\Bootstrap\complete.json'
    if (Test-Path -LiteralPath $BootstrapMarker) { Remove-Item -LiteralPath $BootstrapMarker }
    & $EditorCmd $ProjectFile "-ExecutePythonScript=`"$Bootstrap`"" -unattended -nosplash -nullrhi | Out-Host
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $BootstrapMarker) -or -not (Test-Path -LiteralPath $BedroomMap) -or -not (Test-Path -LiteralPath $DefenseMap)) {
        throw 'Map bootstrap did not complete. See Saved\Logs and Docs\BuildAndUpload.md.'
    }
}
if ($Action -eq 'Bootstrap') { exit 0 }
if ($Action -eq 'Preview') {
    Start-Process -FilePath $Editor -ArgumentList @("`"$ProjectFile`"", '/Game/Maps/L_Bedroom') -WindowStyle Normal
    Write-Output 'Editor launched. Click Play to preview; see Docs\Gameplay.md for controls.'
    exit 0
}
$Archive = Join-Path $ProjectRoot 'Builds\Windows'
& $Automation BuildCookRun "-project=$ProjectFile" -noP4 -platform=Win64 -clientconfig=Development -build -cook -stage -pak -archive "-archivedirectory=$Archive" -utf8output
if ($LASTEXITCODE -ne 0) { throw 'Packaging failed. See Saved\Logs and the AutomationTool log.' }
Write-Output "Packaged Windows files: $Archive"



