# Server Room Defense: Cyber Strike

This is a native C++ prototype framework for the later crisis episode. The agency dashboard exposes a preview entry; the final campaign should unlock it only after the required story milestone. The source creates its own arena, pawn, primitive meshes, lights, cabinets, enemies, defenses and HUD. No authored level or Blueprint asset is required beyond the project's bootstrap map.

## Entry and exit

`AAgencyDefenseGameMode::TravelToDefense(WorldContext)` reopens the current map with `game=/Script/AIAgencyTycoon.AgencyDefenseGameMode`. The game instance, economy and monetization subsystems survive this travel. `ReturnToTycoon()` reopens the map with `AgencyGameMode`. Entering the mode generates a unique local crisis ID. Exiting removes reward bindings, stops the crisis and destroys the world actors through normal level travel. A retreat retains valuation losses already recorded and adds no arbitrary extra penalty.

The preview is deliberately a local simulation. A live service should issue the crisis ID, persist its wave/checkpoint and settlement status, and reject replayed settlements. Restarting the application must not reset a server-authoritative active crisis. The prototype does not implement that backend or a mid-crisis save.

## Controls and mobile wiring

| Action | Native desktop | Touch / UMG |
|---|---|---|
| Move | WASD | Drag from anywhere below the HUD in the left screen half; or `SetMoveStick` |
| Aim deployment | Arrow keys | Drag in the right screen half; or `SetAimStick` |
| Repair | Hold Space near an array | Repair toggle on the prototype HUD; or call `SetRepairHeld` on press/release |
| Firewall | F | Firewall HUD action / `DeployFirewall` |
| Neural cleaning turret | T | Turret HUD action / `DeployTurret` |
| AI Threat Analysis Sweep | R | Sweep HUD action / `RequestThreatSweep` |
| Return to agency | Escape | Return HUD action |

Native touch sticks record their origin when a finger lands, use a 70-pixel radius and a 15% dead zone, reject a second finger claiming an occupied stick, and release movement when the left finger lifts. The upper 190 pixels are reserved for HUD actions. Stick setters accept normalized vectors; `(0,1)` means screen up. Inputs reject nonfinite vectors and clamp diagonal magnitude. The orthographic camera adapts to aspect ratio so the whole grid remains visible. A shipping UMG HUD should use safe-area anchors, touch-sized buttons and DPI scaling; the Canvas HUD is a functional diagnostic fallback, not a final mobile layout. Verify touch hitboxes on target devices; all actions also have explicit UMG-callable methods.

## Arena, targeting and damage

The room is a 14 by 10 logical grid with 120 cm cells. Three arrays occupy `(11,2)`, `(11,5)` and `(11,8)`; enemies enter at corresponding points in column zero. The CEO moves on the floor with `UFloatingPawnMovement` and a swept sphere, constrained to the room bounds. Cabinets use fixed collision boxes. If the imported mesh `/Game/Art/Episode02/Hardware/SM_RetroServerShell` exists, it replaces the cabinet's visual mesh and is fitted to the same visual bounds. Its import dimensions cannot change the gameplay collider. The cube fallback remains usable without Blender exports.

Enemies use reciprocal four-neighbor grid routes, not a navmesh. Breadth-first search is bounded by 140 cells. Cabinets are legal destination cells; other cabinets and deployed defenses block transit. Every deployment checks occupancy, proximity to threats, a 12-defense cap, and routes from every entry/live enemy cell to every surviving array. A cached waypoint is invalidated if a new placement blocks it. This prevents barricades from making an unbeatable sealed room or stranding an enemy at an unreachable nearest array.

| Parameter | Prototype value |
|---|---:|
| Waves | 3 |
| Threats per wave | `5 + 3 × wave`: 8, 11, 14 |
| Spawn interval | 1.35 seconds; at most one spawn per tick |
| Concurrent threat cap | 40 |
| Botnet health | `38 + 4 × (wave - 1)` |
| Virus health | `22 + 4 × (wave - 1)` |
| Botnet / virus speed | 95 / 150 cm per second |
| Botnet / virus attack | 8 / 5 damage, 1 second cooldown |
| Array health | 100 |
| Firewall / turret health | 150 / 70 |
| Turret | 12 damage each 0.6 seconds, 420 cm range |
| Repair | `24 × (1 - labor pressure)` HP per second within 150 cm |
| Labor pressure | `0.15 + 0.10 × wave`: 25%, 35%, 45% |
| Tactical deployment budget | First six placements free; then 75 Cash/firewall or 120 Cash/turret |

Botnets attack nearby firewalls before resuming array attacks; faster viruses route toward arrays. Turrets acquire the nearest threat within range and use hitscan damage. Deployment checks and actor creation happen before Cash is charged, avoiding a charge for an invalid or failed spawn. Repair is a proximity action on a surviving cabinet; collapsed cabinets require the later rebuild progression. Repair delta is capped at 0.1 seconds per frame to avoid large hitch grants. The labor strike is currently a repair-capacity modifier; negotiation-based strike resolution is a future narrative hook.

`AAgencyServerCabinet::ApplyHit` clamps health, ignores nonpositive/nonfinite damage and emits collapse only on the live-to-zero transition. The mode deduplicates the server locally and calls `ApplyServerCollapse(crisisId + serverId, 0.08)`. The persistent economy applies the valuation event once. Three collapses therefore leave `V × 0.92³ = 0.778688 V`, a 22.1312% total reduction. Cash and Tokens are not secretly deducted. All arrays lost ends the crisis; clearing wave three with a surviving array wins. Rewards cannot restart a finished crisis.

## Rewarded sweep

The mode calls `CanRequestReward("ThreatSweep")`, sets its pending flag **before** calling `RequestReward`, and waits for the verified/mock `OnRewardGranted` callback. This ordering also handles an immediate No-Ads entitlement grant. Only a pending request for this placement in an active crisis applies the sweep. The flag clears before damage is applied, so a duplicate callback cannot trigger a second sweep. The sweep deals 100 damage to a snapshot of active threats, safely tolerating destruction/removal while iterating.

`OnRewardFailed` clears the pending request and displays the reason. A 120-second timeout guards against an adapter that never calls back. EndPlay unbinds both result delegates. The shared economy enforces the 180-second placement cooldown and applies the same cooldown to premium benefits. The included provider is a development mock; production needs the server-verified ad receipt adapter described in the economy documentation. For an asynchronous production provider, add a request ID to result delegates so a late result from an expired request can never match a newer request.

## Verification and remaining production work

The Unreal toolchain was not available in this workspace, so these sources have been reviewed but **not compiled or played**. Validate the following after installing the declared engine version:

1. Build the Editor target and run the bootstrap map. Enter the crisis, place a turret and firewall, repair an array, and return to the agency; Cash and valuation must persist across both travels.
2. Test routes at edges, full corridors, server-adjacent cells and enemy-occupied cells. No placement should strand a threat or charge on rejection. Destroying a firewall must immediately reopen its cell.
3. Damage one array to zero repeatedly. It should produce one 8% devaluation event. Collapse all three; loss should end spawns and disable sweeps. Survive all three waves; win should end exactly once.
4. Trigger a successful, failed, repeated and late sweep callback. Test No-Ads synchronous completion, cooldown rejection, world travel during a pending request, and shipping builds with the development mock unavailable.
5. On a touch device, move and aim simultaneously, lift fingers in either order, open the HUD buttons and rotate orientation. Check native hitbox behavior, safe areas, finger reassignment and suspend/resume input release.
6. Profile a complete third wave on minimum mobile hardware. The prototype uses bounded BFS and capped actor counts but still ticks individual actors and searches actor arrays. A shipping version should pool threats, batch decisions at 5–10 Hz, and replace Canvas/debug visuals with authored UI/VFX.

The module is single-player local gameplay. Authoritative replication, backend crisis checkpoints, disconnect recovery, live ad/store integrations, final game balance, audio, animation and polished mobile UI remain explicit integration work.

## API references

- [Epic: movement input vectors](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Engine/UPawnMovementComponent/AddInputVector)
- [Epic: gameplay utility and level travel APIs](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/UGameplayStatics)
- [Epic: two-dimensional vector API](https://dev.epicgames.com/documentation/en-us/unreal-engine/API/Runtime/Core/TVector2)
