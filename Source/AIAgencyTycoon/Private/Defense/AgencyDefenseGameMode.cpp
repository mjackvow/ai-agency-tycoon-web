#include "Defense/AgencyDefenseGameMode.h"
#include "Defense/AgencyCEOPawn.h"
#include "Defense/AgencyDefenseActors.h"
#include "Defense/AgencyDefenseHUD.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "Economy/AgencyMonetizationSubsystem.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/DirectionalLight.h"
#include "Engine/SkyLight.h"
#include "Engine/World.h"
#include "Engine/GameInstance.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "HAL/PlatformTime.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"

AAgencyDefenseGameMode::AAgencyDefenseGameMode()
{
    PrimaryActorTick.bCanEverTick = true;
    DefaultPawnClass = AAgencyCEOPawn::StaticClass();
    HUDClass = AAgencyDefenseHUD::StaticClass();
    PlayerControllerClass = APlayerController::StaticClass();
}

void AAgencyDefenseGameMode::TravelToDefense(const UObject* WorldContextObject)
{
    if (!IsValid(WorldContextObject)) return;
    const FString Level = UGameplayStatics::GetCurrentLevelName(WorldContextObject, true);
    if (!Level.IsEmpty()) UGameplayStatics::OpenLevel(WorldContextObject, FName(*Level), true,
        TEXT("game=/Script/AIAgencyTycoon.AgencyDefenseGameMode"));
}

void AAgencyDefenseGameMode::BeginPlay()
{
    Super::BeginPlay();
    CrisisRunId = FGuid::NewGuid().ToString(EGuidFormats::Digits);
    bCrisisActive = true;
    StatusMessage = TEXT("Cyber Strike: keep at least one array alive through three waves.");
    BuildArena();
    if (APlayerController* PC = UGameplayStatics::GetPlayerController(this, 0))
    {
        PC->bShowMouseCursor = true;
        PC->bEnableClickEvents = true;
        PC->bEnableTouchEvents = true;
        PC->SetInputMode(FInputModeGameAndUI());
        if (APawn* Pawn = PC->GetPawn()) Pawn->SetActorLocation(CellToWorld(FIntPoint(8, 5), 50.f));
    }
    if (GetGameInstance())
    {
        Monetization = GetGameInstance()->GetSubsystem<UAgencyMonetizationSubsystem>();
        if (Monetization.IsValid())
        {
            Monetization->OnRewardGranted.AddDynamic(this, &AAgencyDefenseGameMode::OnRewardGranted);
            Monetization->OnRewardFailed.AddDynamic(this, &AAgencyDefenseGameMode::OnRewardFailed);
        }
    }
}

void AAgencyDefenseGameMode::BuildArena()
{
    UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
    UMaterialInterface* Material = LoadObject<UMaterialInterface>(nullptr,
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    const auto Tint = [&](FLinearColor Color)
    {
        auto* Instance = Material ? UMaterialInstanceDynamic::Create(Material, this) : nullptr;
        if (Instance) Instance->SetVectorParameterValue(TEXT("Color"), Color);
        return Instance;
    };
    auto* FloorTint = Tint(FLinearColor(.12f, .17f, .23f));
    auto* RailTint = Tint(FLinearColor(.21f, .29f, .38f));
    auto* LaneTint = Tint(FLinearColor(.48f, .19f, .12f));
    auto* CoreTint = Tint(FLinearColor(.15f, .62f, .59f));
    const FVector Center((Columns - 1) * CellSize * .5f, (Rows - 1) * CellSize * .5f, 0);
    const auto ArenaBox = [&](FVector Pos, FVector Size, UMaterialInstanceDynamic* TintMaterial, bool bSolid = false)
    {
        if (!Cube) return;
        if (auto* Actor = GetWorld()->SpawnActor<AStaticMeshActor>(Pos, FRotator::ZeroRotator))
        {
            auto* Mesh = Actor->GetStaticMeshComponent();
            Mesh->SetMobility(EComponentMobility::Movable);
            Mesh->SetStaticMesh(Cube);
            if (TintMaterial) Mesh->SetMaterial(0, TintMaterial);
            Mesh->SetCollisionProfileName(bSolid ? TEXT("BlockAll") : TEXT("NoCollision"));
            Actor->SetActorScale3D(Size / 100.f);
        }
    };
    const double HalfX = Columns * CellSize * .5;
    const double HalfY = Rows * CellSize * .5;
    ArenaBox(Center + FVector(0, 0, -8), FVector(2 * HalfX, 2 * HalfY, 16), FloorTint, true);
    // Side rails, sill and floor markings stay outside the routing simulation.
    for (const double Side : {-1., 1.})
        ArenaBox(Center + FVector(0, Side * (HalfY + 12), 24), FVector(2 * HalfX + 42, 22, 48), RailTint);
    ArenaBox(Center + FVector(HalfX + 12, 0, 24), FVector(22, 2 * HalfY, 48), RailTint);
    auto* GuideTint = Tint(FLinearColor(.19f, .25f, .31f));
    for (int32 Col = 1; Col < Columns; ++Col)
        ArenaBox(FVector((Col - .5) * CellSize, Center.Y, .5), FVector(2, 2 * HalfY, 1), GuideTint);
    for (int32 Row = 1; Row < Rows; ++Row)
        ArenaBox(FVector(Center.X, (Row - .5) * CellSize, .5), FVector(2 * HalfX, 2, 1), GuideTint);
    for (const int32 Row : {2, 5, 8})
    {
        ArenaBox(CellToWorld(FIntPoint(0, Row), 1.5f), FVector(CellSize * .75f, CellSize * .75f, 2), LaneTint);
        ArenaBox(CellToWorld(FIntPoint(11, Row), 1.5f), FVector(CellSize * .82f, CellSize * .82f, 2), CoreTint);
    }
    GetWorld()->SpawnActor<ADirectionalLight>(FVector(0, 0, 1000), FRotator(-60.f, -30.f, 0.f));
    GetWorld()->SpawnActor<ASkyLight>();
    for (int32 Index = 0; Index < 3; ++Index)
    {
        const FIntPoint Cell(11, 2 + Index * 3);
        AAgencyServerCabinet* Server = GetWorld()->SpawnActor<AAgencyServerCabinet>(CellToWorld(Cell, 65.f), FRotator::ZeroRotator);
        if (Server)
        {
            Server->Cell = Cell;
            Server->ServerId = FName(*FString::Printf(TEXT("Array_%d"), Index + 1));
            Servers.Add(Server);
        }
    }
    if (Servers.IsEmpty()) FinishCrisis(false);
}

FVector AAgencyDefenseGameMode::CellToWorld(FIntPoint Cell, float Z) const
{
    return FVector(Cell.X * CellSize, Cell.Y * CellSize, Z);
}

FIntPoint AAgencyDefenseGameMode::WorldToCell(FVector Position) const
{
    return FIntPoint(FMath::RoundToInt(Position.X / CellSize), FMath::RoundToInt(Position.Y / CellSize));
}

bool AAgencyDefenseGameMode::IsInside(FIntPoint Cell) const
{
    return Cell.X >= 0 && Cell.Y >= 0 && Cell.X < Columns && Cell.Y < Rows;
}

bool AAgencyDefenseGameMode::IsBlocked(FIntPoint Cell, FIntPoint Extra) const
{
    if (!IsInside(Cell) || Cell == Extra) return true;
    for (const AAgencyServerCabinet* Server : Servers)
        if (IsValid(Server) && Server->IsOperational() && Server->Cell == Cell) return true;
    for (const AAgencyDefensePlacement* Defense : Defenses)
        if (IsValid(Defense) && Defense->Health > 0.f && Defense->Cell == Cell) return true;
    return false;
}

bool AAgencyDefenseGameMode::FindRoute(FIntPoint Start, FIntPoint Goal, TArray<FIntPoint>& OutPath, FIntPoint Extra) const
{
    OutPath.Reset();
    if (!IsInside(Start) || !IsInside(Goal) || Goal == Extra) return false;
    TArray<FIntPoint> Queue;
    TMap<FIntPoint, FIntPoint> Parent;
    Queue.Add(Start);
    Parent.Add(Start, Start);
    static const FIntPoint Directions[] = { FIntPoint(1, 0), FIntPoint(-1, 0), FIntPoint(0, 1), FIntPoint(0, -1) };
    for (int32 Head = 0; Head < Queue.Num(); ++Head)
    {
        const FIntPoint Current = Queue[Head];
        if (Current == Goal)
        {
            FIntPoint Step = Goal;
            OutPath.Insert(Step, 0);
            while (Step != Start) { Step = Parent.FindChecked(Step); OutPath.Insert(Step, 0); }
            return true;
        }
        for (const FIntPoint Direction : Directions)
        {
            const FIntPoint Next = Current + Direction;
            if (!IsInside(Next) || Parent.Contains(Next) || (Next != Goal && IsBlocked(Next, Extra))) continue;
            Parent.Add(Next, Current);
            Queue.Add(Next);
        }
    }
    return false;
}

bool AAgencyDefenseGameMode::PlacementPreservesRoutes(FIntPoint Proposed) const
{
    TArray<FIntPoint> Starts = { FIntPoint(0, 2), FIntPoint(0, 5), FIntPoint(0, 8) };
    for (const AAgencyCyberEnemy* Enemy : Enemies)
        if (IsValid(Enemy)) Starts.Add(WorldToCell(Enemy->GetActorLocation()));
    for (const FIntPoint Start : Starts)
    {
        bool bHasLiveServer = false;
        for (const AAgencyServerCabinet* Server : Servers)
        {
            TArray<FIntPoint> Route;
            if (!IsValid(Server) || !Server->IsOperational()) continue;
            bHasLiveServer = true;
            if (!FindRoute(Start, Server->Cell, Route, Proposed)) return false;
        }
        if (!bHasLiveServer) return false;
    }
    return true;
}

bool AAgencyDefenseGameMode::TryDeploy(AAgencyCEOPawn* CEO, bool bTurret)
{
    if (!bCrisisActive || !IsValid(CEO) || CEO->GetWorld() != GetWorld() || Defenses.Num() >= 12) return false;
    const FVector Aim(CEO->AimStick.X, -CEO->AimStick.Y, 0.f);
    const FIntPoint Cell = WorldToCell(CEO->GetActorLocation() + Aim.GetSafeNormal() * CellSize);
    // Entry column stays clear. Occupied actor cells and every spawn's last route are protected.
    if (Cell.X < 1 || IsBlocked(Cell) || Cell == WorldToCell(CEO->GetActorLocation()))
    { StatusMessage = TEXT("Aim at an empty adjacent floor cell."); return false; }
    for (const AAgencyCyberEnemy* Enemy : Enemies)
        if (IsValid(Enemy) && FVector::Dist2D(Enemy->GetActorLocation(), CellToWorld(Cell)) <= CellSize * .75f)
        { StatusMessage = TEXT("A threat is occupying that floor cell."); return false; }
    if (!PlacementPreservesRoutes(Cell))
    { StatusMessage = TEXT("Deployment must leave a route through the room."); return false; }
    AAgencyDefensePlacement* Defense = GetWorld()->SpawnActor<AAgencyDefensePlacement>(CellToWorld(Cell), FRotator::ZeroRotator);
    if (!Defense) return false;
    const int64 Price = bTurret ? 120 : 75;
    if (TacticalCharges <= 0)
    {
        UAgencyEconomySubsystem* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
        if (!Economy || !Economy->TrySpendCash(Price))
        { Defense->Destroy(); StatusMessage = TEXT("No tactical charges or sufficient Cash."); return false; }
    }
    else --TacticalCharges;
    Defense->Configure(bTurret, Cell);
    Defenses.Add(Defense);
    StatusMessage = bTurret ? TEXT("Neural cleaning turret deployed.") : TEXT("Firewall deployed.");
    return true;
}

AAgencyServerCabinet* AAgencyDefenseGameMode::FindNearestServer(FVector From) const
{
    AAgencyServerCabinet* Closest = nullptr;
    double Distance = TNumericLimits<double>::Max();
    for (AAgencyServerCabinet* Server : Servers)
    {
        if (!IsValid(Server) || !Server->IsOperational()) continue;
        const double Candidate = FVector::DistSquared2D(From, Server->GetActorLocation());
        if (Candidate < Distance) { Distance = Candidate; Closest = Server; }
    }
    return Closest;
}

AAgencyDefensePlacement* AAgencyDefenseGameMode::FindNearbyFirewall(FVector From, float Radius) const
{
    AAgencyDefensePlacement* Closest = nullptr;
    double Distance = FMath::Square(Radius);
    for (AAgencyDefensePlacement* Defense : Defenses)
    {
        if (!IsValid(Defense) || Defense->bTurret || Defense->Health <= 0.f) continue;
        const double Candidate = FVector::DistSquared2D(From, Defense->GetActorLocation());
        if (Candidate < Distance) { Distance = Candidate; Closest = Defense; }
    }
    return Closest;
}

AAgencyCyberEnemy* AAgencyDefenseGameMode::FindNearestEnemy(FVector From, float Radius) const
{
    AAgencyCyberEnemy* Closest = nullptr;
    double Distance = FMath::Square(Radius);
    for (AAgencyCyberEnemy* Enemy : Enemies)
    {
        if (!IsValid(Enemy) || Enemy->Health <= 0.f) continue;
        const double Candidate = FVector::DistSquared2D(From, Enemy->GetActorLocation());
        if (Candidate < Distance) { Distance = Candidate; Closest = Enemy; }
    }
    return Closest;
}

void AAgencyDefenseGameMode::RepairNearby(AAgencyCEOPawn* CEO, float DeltaSeconds)
{
    if (!bCrisisActive || !IsValid(CEO) || DeltaSeconds <= 0.f || !FMath::IsFinite(DeltaSeconds)) return;
    AAgencyServerCabinet* Server = FindNearestServer(CEO->GetActorLocation());
    if (Server && FVector::Dist2D(CEO->GetActorLocation(), Server->GetActorLocation()) <= 150.f)
        Server->Repair(24.f * (1.f - LaborPressure) * FMath::Min(DeltaSeconds, .1f));
}

void AAgencyDefenseGameMode::ReportServerCollapse(AAgencyServerCabinet* Server)
{
    if (!bCrisisActive || !IsValid(Server) || !Servers.Contains(Server) || CollapsedServers.Contains(Server->ServerId)) return;
    CollapsedServers.Add(Server->ServerId);
    if (UAgencyEconomySubsystem* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>())
        Economy->ApplyServerCollapse(FName(*(CrisisRunId + TEXT(":") + Server->ServerId.ToString())), .08);
    StatusMessage = TEXT("Array collapsed: enterprise valuation fell by 8%.");
    if (!FindNearestServer(FVector::ZeroVector)) FinishCrisis(false);
}

void AAgencyDefenseGameMode::ReleaseDefense(AAgencyDefensePlacement* Defense) { Defenses.Remove(Defense); }
void AAgencyDefenseGameMode::RemoveEnemy(AAgencyCyberEnemy* Enemy) { Enemies.Remove(Enemy); }

void AAgencyDefenseGameMode::BeginWave()
{
    ++WaveNumber;
    LaborPressure = FMath::Clamp(.15f + .1f * WaveNumber, 0.f, .65f);
    EnemiesToSpawn = 5 + 3 * WaveNumber;
    SpawnCountdown = .1f;
    StatusMessage = FString::Printf(TEXT("Wave %d/3: repair capacity %.0f%% during the strike."), WaveNumber, 100.f * (1.f - LaborPressure));
}

void AAgencyDefenseGameMode::SpawnNextEnemy()
{
    const FIntPoint Entry(0, 2 + (SpawnIndex % 3) * 3);
    AAgencyCyberEnemy* Enemy = GetWorld()->SpawnActor<AAgencyCyberEnemy>(CellToWorld(Entry), FRotator::ZeroRotator);
    if (Enemy) { Enemy->Configure(SpawnIndex % 4 == 3, WaveNumber); Enemies.Add(Enemy); }
    ++SpawnIndex;
    --EnemiesToSpawn;
}

void AAgencyDefenseGameMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!bCrisisActive) return;
    Enemies.RemoveAll([](const TObjectPtr<AAgencyCyberEnemy>& E) { return !IsValid(E) || E->Health <= 0.f; });
    Defenses.RemoveAll([](const TObjectPtr<AAgencyDefensePlacement>& D) { return !IsValid(D) || D->Health <= 0.f; });
    if (bSweepPending && FPlatformTime::Seconds() - SweepRequestedAt > 120.)
    { bSweepPending = false; StatusMessage = TEXT("Sweep request expired; no reward was applied."); }
    if (EnemiesToSpawn > 0)
    {
        SpawnCountdown -= DeltaSeconds;
        if (SpawnCountdown <= 0.f && Enemies.Num() < 40)
        { SpawnNextEnemy(); SpawnCountdown = 1.35f; }
    }
    else if (Enemies.IsEmpty())
    {
        if (WaveNumber >= 3) { FinishCrisis(true); return; }
        TimeUntilWave -= DeltaSeconds;
        if (TimeUntilWave <= 0.f) { BeginWave(); TimeUntilWave = 4.f; }
    }
}

void AAgencyDefenseGameMode::RequestThreatSweep()
{
    if (!bCrisisActive || bSweepPending || !Monetization.IsValid()) return;
    if (!Monetization->CanRequestReward(TEXT("ThreatSweep")))
    { StatusMessage = TEXT("Threat sweep is unavailable or cooling down."); return; }
    bSweepPending = true; // Set before requesting: premium benefit callbacks may be synchronous.
    SweepRequestedAt = FPlatformTime::Seconds();
    Monetization->RequestReward(TEXT("ThreatSweep"));
}

void AAgencyDefenseGameMode::OnRewardGranted(FName Placement)
{
    if (Placement != TEXT("ThreatSweep") || !bCrisisActive || !bSweepPending) return;
    bSweepPending = false;
    const TArray<TObjectPtr<AAgencyCyberEnemy>> Snapshot = Enemies;
    for (AAgencyCyberEnemy* Enemy : Snapshot) if (IsValid(Enemy)) Enemy->ApplyHit(100.f);
    StatusMessage = TEXT("AI Threat Analysis Sweep cleared active botnets.");
}

void AAgencyDefenseGameMode::OnRewardFailed(FName Placement, const FString& Reason)
{
    if (Placement != TEXT("ThreatSweep") || !bSweepPending) return;
    bSweepPending = false;
    if (bCrisisActive) StatusMessage = FString(TEXT("Sweep unavailable: ")) + Reason;
}

void AAgencyDefenseGameMode::FinishCrisis(bool bSuccess)
{
    if (!bCrisisActive) return;
    bCrisisActive = false;
    bSweepPending = false;
    bWon = bSuccess;
    EnemiesToSpawn = 0;
    StatusMessage = bSuccess ? TEXT("Crisis contained. Surviving arrays secured. Return to the agency.")
                             : TEXT("All arrays collapsed. The valuation loss persists. Return to rebuild.");
    OnCrisisEnded.Broadcast(bWon);
}

void AAgencyDefenseGameMode::ReturnToTycoon()
{
    if (bCrisisActive) FinishCrisis(false); // Retreat preserves losses already recorded; no extra loss.
    const FString Level = UGameplayStatics::GetCurrentLevelName(this, true);
    if (!Level.IsEmpty()) UGameplayStatics::OpenLevel(this, FName(*Level), true,
        TEXT("game=/Script/AIAgencyTycoon.AgencyGameMode"));
}

void AAgencyDefenseGameMode::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
    bCrisisActive = false;
    bSweepPending = false;
    if (Monetization.IsValid())
    {
        Monetization->OnRewardGranted.RemoveDynamic(this, &AAgencyDefenseGameMode::OnRewardGranted);
        Monetization->OnRewardFailed.RemoveDynamic(this, &AAgencyDefenseGameMode::OnRewardFailed);
    }
    Super::EndPlay(EndPlayReason);
}
