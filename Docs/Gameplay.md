# First-person campaign

Open `L_Bedroom` and press Play from the default start. The native game mode builds a connected bedroom, workshop, and data center in the same level. A character with collision and an eye-level camera lets the player walk between real equipment stations. The rooms are prototype geometry.

| Input | Action |
|---|---|
| WASD / mouse | Walk / look around |
| E | Use the equipment or door under the crosshair (within 2.5 m) |
| Arrow keys + Space or Enter / click | Select and rotate network tiles |
| A/D, Left/Right, or on-screen buttons | Balance a contract |
| Escape | Cancel the current activity and return to first-person controls |
| C | Enter the separate Cyber Strike sandbox |
| R / B | Request the inference boost / attempt a verified hardware gate bypass |

## Story

| Chapter | What the player does | What changes |
|---|---|---|
| The bedroom | Pick up salvaged parts, assemble a server at the workbench, wire it, sign and deliver the repair shop pilot, renew the contract, and bring the first rack online | The parts leave the shelf and the installed board appears in the tower. The workshop lease unlocks the first door. |
| The garage workshop | Walk into the new space, connect the workshop racks, and negotiate a data center takeover | The signed deal unlocks the data center door. |
| The data center | Walk the rack aisle, commission the core, and accept the handover at the operations terminal | The HUD confirms ownership. The player can still explore the facility. |

Tasks complete in order. The player can cancel or retry a puzzle without losing progress. The pilot keeps its existing 60-second deployment gate. Completion, cash rewards, gate state, and data center ownership use the existing save system. After reload, the player starts in the bedroom and can reopen doors already unlocked by completed contracts. Saves that already completed `WireBedroom` skip the new pickup and assembly steps.

## Editing the campaign

`Content/Data/DT_CampaignTasks.json` is the import source. The bootstrap imports it to `/Game/Data/DT_CampaignTasks` using `AgencyTaskRow`. The native catalog in `AgencyCampaignRows.inl` provides the same campaign without the asset. Keep both in sync when changing default objectives. The previous Episode 1 table is retained as a legacy source; the campaign uses its own table so an existing Episode 1 import cannot replace the new objectives.

Each row names a station, prerequisites, a reward, and an activity kind. Use `Interaction` for a physical step, `Network` for reciprocal port routing, or `Negotiation` for the contract slider. The default campaign keeps the first-person view while the activity interface is open. The existing optional `CameraAnchorTag` still supports a custom camera. Stable task IDs identify progress in saves.

The network activity requires reciprocal ports, both client sinks, and no disconnected active tiles. The negotiation activity accumulates progress while the marker stays inside the moving target and below its speed limit. Both use the existing rule implementations.

## Unreal playtest

1. Start fresh. Confirm the camera begins at eye level, WASD follows the camera heading, walls and furniture block movement, and an equipment prompt only appears within reach and in view.
2. Press E at the garage door before signing. It must stay closed. Then collect the salvaged kit and assemble at the workbench; confirm both visual changes and that the next objective points to wiring.
3. Start and cancel each mini-game, then complete it. Confirm that input returns to mouse look, cash is paid once, and the pilot gate survives a reload.
4. Finish the bedroom contract chain. Open the garage door and walk through. Check the facility door stays locked until the takeover agreement.
5. Commission the data center core and accept the handover. Restart and confirm ownership persists and the player can reopen the unlocked doors. Also try an existing save with `WireBedroom` completed.
6. Enter and exit Cyber Strike, verify task progress is retained, and repeat the walk-through in a packaged Development build. Run `AIAgency.Gameplay.Network.ReciprocalFlow` in Unreal Automation.

## Room design brief

The Unreal greybox tests the walk-up task loop at player eye height with no paid asset work. The 8 × 7 m bedroom is asymmetric, with salvage and assembly on the left and networking on the right. The 11 × 7 m workshop keeps its equipment against the north side and its circulation lane clear. The 14 × 7 m data center uses repeated rack bays around a central aisle, with the operations terminal deliberately off-center. The two partition openings each have 2.4 m clear width and height. The doors have distinct task requirements and reveal the actual destination when opened. The room shape and task positions still need a walk-through before committing to final art.

Engine API reference: [Unreal Engine 5.5 game mode and player starts](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/Engine/GameFramework/AGameModeBase?application_version=5.5).

## Spatial pass

A green marker points to your next usable station, detouring to a workspace entrance when it is still closed. After completing the lease or takeover, look at the corresponding door and press E. Its panel retracts into the partition to reveal the next room. The 240 cm opening, persistent task gates, station IDs and rewards are unchanged. Look for warm fixtures in the bedroom, amber work lanes in the garage, and cool aisle markings in the data center.

Equipment status bars turn on as the corresponding saved milestones are completed. The bedroom laptop and the campaign rack housings use the optional Blender meshes if imported. Separate collision hulls keep interaction and movement the same when those assets are absent. Cyber Strike marks the three threat entry cells in amber and the three server pads in teal while leaving grid routing and placement unchanged.

For the in-engine review, test the first marker from a clean save, both locked and unlocked door interactions, no clipping when walking up to a closed panel, and the marker handoff after walking through. Repeat with and without imported meshes. In Cyber Strike, try placing a firewall near an entrance and confirm the old route protection still applies.
