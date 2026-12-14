# AI Agency Tycoon: Click to Scale — technical blueprint

## First-person campaign

The player walks through three spaces as an independent developer who grows into a data center owner. Task prompts guide the player to hardware, terminals, and doors. Failed activities can be retried without losing completed tasks.

The campaign begins with two physical interactions: salvage parts and build a server. The existing pilot still starts a 60-second deployment gate. Completing GarageLease opens the workshop, FacilityDeal opens the data center, and DataCenterOwnership records the handover. See [Gameplay](Gameplay.md) for the full progression.

## Ownership and dependencies

~~~mermaid
flowchart LR
  UI[Dashboard / UMG] --> Tasks[ToDo component on player controller]
  Tasks --> DT[AgencyTaskRow DataTable]
  Tasks --> Camera[Camera blend]
  Camera --> Games[Negotiation / Network actors]
  Games --> Tasks
  Tasks --> Economy[GameInstance economy subsystem]
  Crisis[Cyber Strike mode] --> Economy
  Ads[Reward adapter] --> Economy
  Economy --> Cache[Versioned alternating SaveGame snapshots]
  Clock[HTTPS trusted clock] --> Backend[Authoritative backend adapter]
  Backend --> Ledger[Account ledger / receipt and ad verification]
  Blender[Procedural Blender recipes] --> FBX[Atomic FBX batch and manifest]
  FBX --> Watcher[Editor main-thread watcher]
  Watcher --> Assets[Unreal Content assets]
~~~

The GameInstance subsystem survives level travel; the controller component owns transient activities and releases them during EndPlay. Mini-games know their own rules and emit one result. They do not add money, grant products, or start ads. The economy is the only local writer for balances, task completion, gates and valuation. A future authenticated backend replaces that local authority; it must not simply echo client success claims.

## State machine

| State | Entry rule | Allowed exit |
|---|---|---|
| Locked | Prerequisite not completed or missing task | Available when all prerequisites complete |
| Waiting | Prerequisites met, named gate exists but unfinished | Available when gate completes or authorized license skips gate |
| Available | Task valid, prerequisites/gate satisfied | Transitioning on selection |
| Transitioning | Camera blending, input locked, task reserved | Active after successful actor spawn; Available on cancel/failure |
| Active | Exactly one mini-game is running | Completed after validated success; Available after cancel/failure |
| Completed | Durable completion record exists | Never locally un-complete or award again |

Selection while another activity is busy is rejected. A destroyed mini-game restores camera and input. Completion and its optional new gate are one state mutation before snapshotting. Completed IDs are persisted; UI states are derived from those IDs and the task catalog, avoiding conflicting persisted statuses. Transient Transitioning/Active states recover as Available after restart. A shipped game should attach an attempt ID, catalog version, deterministic puzzle seed, and backend result validation to the commit.

## Persistent model

`FAgencyPersistentState` in `AgencySaveGame.h` supplies the local prototype schema:

| Field | Type / rule |
|---|---|
| SchemaVersion, Revision | int32 schema and increasing int64 snapshot revision |
| Cash / Tokens | bounded integer balances; no floating-point currency |
| RawData | nonnegative data inventory; consumed by production |
| Valuation | nonnegative finite company value; independent of spendable Cash |
| CompletedTasks | set of stable DataTable row names; idempotency key per task |
| CollapseEvents | set of crisis-run plus cabinet IDs; loss recorded once |
| GateDeadlines | task gate → logical active-session deadline |
| SessionSeconds | accumulated monotonic active time; never OS wall-clock delta |
| RewardCooldowns / BoostUntil | placement cooldowns and inference multiplier expiry |
| PendingOfflineCash / LastOfflineClaimId | reserved adapter fields; not fabricated at local boot |
| FractionalCash | sub-unit production carry, bounded to [0,1) |
| OwnedHardware | durable local development inventory; premium ledger remains server-owned |

Additive schema migrations must be explicit functions such as V1ToV2; unknown versions are rejected, not reinterpreted. The code supplies V1 validation only. Do not rename shipped task IDs: retire them or provide aliases in a versioned migration.

The production server schema additionally needs account ID, catalog version, season/episode, hardware inventory, server build timers in UTC, verified entitlement expiry, purchase transaction IDs, reward ticket IDs, claim IDs and authoritative account revision. Crisis snapshots need run ID, wave seed, array HP, remaining deploy budget and terminal outcome if resumable crises become required.

## Save/load transactions and threat boundary

1. Read the two small local slots, validate schema and bounds, select the highest valid revision.
2. Recompute task availability; never deserialize a live actor pointer or resume a partially blended camera.
3. Every discrete economic mutation requests a save. A 15-second checkpoint captures passive production.
4. If a save is in flight, coalesce another request. Copy state to an immutable UObject snapshot; alternate slots by revision.
5. Keep the previous slot when a write fails. Broadcast save failure for UI/retry; do not report failure as durability.
6. On the backend, use an account transaction and expected revision; commit completion, reward and gate atomically. Duplicate event IDs return the original result.

The Unreal prototype cache is **not encrypted or tamper-proof**. Its bounded validation helps corrupt-file recovery, not protection from an attacker. The separate `Services/secure_time.py` implements an AES-256-GCM encrypted cache and Ed25519-verified time leases as a reference for a platform bridge. Store its per-install cache key in Android Keystore/iOS Keychain, never in source code. Bind the envelope to account and schema using authenticated associated data. Rotate keys and migrate cache format explicitly. Even an authenticated encrypted old save can be replayed: only server-owned revision and idempotency records stop rollback-based economic duplication.

Process termination can lose uncheckpointed local progress. For durable purchases and rewarded benefits, the backend transaction must finish before the client displays a committed grant; losing a response must be recoverable by the same idempotency key. Unreal's [SaveGame API](https://dev.epicgames.com/documentation/en-us/unreal-engine/saving-and-loading-your-game-in-unreal-engine) supports the asynchronous snapshot mechanism used here.

## Repository architecture

~~~text
AIAgencyTycoon.uproject
Config/                         Engine defaults, input, prototype reward policy
Source/AIAgencyTycoon/
  Public + Private/
    Gameplay/                   ToDo, controller, HUD, native bedroom game mode
    MiniGames/                  Common lifecycle, negotiation, network
    Defense/                    CEO, grid, enemies, placements, crisis game mode/HUD
    Economy/                    Local wallet, persistence, mock ads, trusted clock
Content/Data/                   Importable task JSON
Content/Maps/                   Unreal bootstrap creates .umap assets here
Content/Art/Episode01|Episode02/ Unreal imports create .uasset meshes here
Art/Exports/                    Blender FBX batches, outside Unreal Content
Tools/Blender/                  Recipes + authenticated local generation server
Tools/UnrealImport/              Main-thread import watcher + bootstrap
Services/                       Executable security/economy reference boundaries
Tests/                          Python contracts; native automation tests in Source
Docs/                           Architecture, gameplay, defense, balancing, build
Dist/                           Source handoff ZIP generated on demand
~~~

## Performance and acceptance

Target mobile 30 fps first, then profile 60 fps on selected devices. Use simple material instances, deliberate simple collisions, compact UI, no dynamic navigation rebuild per frame, and bounded wave counts. The prototype has finite enemies/placements and does not use Nanite or a full high-end lighting stack. Actual frame-time and memory budgets require device profiling.

Acceptance: finish all twelve campaign objectives; cancel during camera blend; lose/retry each mini-game; reload between tasks and during a gate; try a duplicated completion callback; travel to defense and back; destroy each cabinet twice; request a reward during cooldown; test no-fill/receipt rejection; suspend/resume and move the OS clock forward/back; recover a damaged latest save; confirm corrupted imports leave the previous valid batch. Payment, ad SDK, encryption bridge, and device release checks are described in [SecurityAndEconomy.md](SecurityAndEconomy.md).

