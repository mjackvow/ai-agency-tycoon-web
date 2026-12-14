#include "Defense/AgencyDefenseActors.h"
#include "Defense/AgencyDefenseGameMode.h"
#include "Components/StaticMeshComponent.h"
#include "Components/BoxComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "UObject/ConstructorHelpers.h"
#include "DrawDebugHelpers.h"

namespace
{
void ConfigureCube(UStaticMeshComponent* Mesh)
{
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
    if (Cube.Succeeded()) Mesh->SetStaticMesh(Cube.Object);
    Mesh->SetCollisionProfileName(TEXT("BlockAllDynamic"));
}
}

AAgencyServerCabinet::AAgencyServerCabinet()
{
    Collision = CreateDefaultSubobject<UBoxComponent>(TEXT("CabinetCollision"));
    Collision->SetBoxExtent(FVector(35.f, 35.f, 65.f));
    Collision->SetCollisionProfileName(TEXT("BlockAllDynamic"));
    SetRootComponent(Collision);
    Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Cabinet"));
    Mesh->SetupAttachment(Collision);
    ConfigureCube(Mesh);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Mesh->SetRelativeScale3D(FVector(.7f, .7f, 1.3f));
}

void AAgencyServerCabinet::BeginPlay()
{
    Super::BeginPlay();
    const FSoftObjectPath Asset(TEXT("/Game/Art/Episode02/Hardware/SM_RetroServerShell.SM_RetroServerShell"));
    if (UStaticMesh* Imported = Cast<UStaticMesh>(Asset.TryLoad()))
    {
        const FVector Size = Imported->GetBoundingBox().GetSize();
        if (Size.X > 0.f && Size.Y > 0.f && Size.Z > 0.f)
        {
            Mesh->SetStaticMesh(Imported);
            Mesh->SetRelativeScale3D(FVector(70.f / Size.X, 70.f / Size.Y, 130.f / Size.Z));
            Mesh->SetRelativeLocation(FVector(0.f, 0.f, -65.f));
        }
    }
}

void AAgencyServerCabinet::ApplyHit(float Damage)
{
    if (!FMath::IsFinite(Damage) || Damage <= 0.f || !IsOperational()) return;
    AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>();
    if (!Mode || !Mode->IsCrisisActive()) return;
    Health = FMath::Max(0.f, Health - Damage);
    if (!IsOperational())
    {
        FVector CollapsedScale = Mesh->GetRelativeScale3D();
        CollapsedScale.Z *= .2f;
        Mesh->SetRelativeScale3D(CollapsedScale);
        Collision->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mode->ReportServerCollapse(this);
    }
}

void AAgencyServerCabinet::Repair(float Amount)
{
    if (IsOperational() && FMath::IsFinite(Amount) && Amount > 0.f)
        Health = FMath::Min(MaxHealth, Health + Amount);
}

AAgencyDefensePlacement::AAgencyDefensePlacement()
{
    PrimaryActorTick.bCanEverTick = true;
    Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("DefenseMesh"));
    SetRootComponent(Mesh);
    ConfigureCube(Mesh);
}

void AAgencyDefensePlacement::Configure(bool bInTurret, FIntPoint InCell)
{
    bTurret = bInTurret;
    Cell = InCell;
    Health = bTurret ? 70.f : 150.f;
    Mesh->SetRelativeScale3D(bTurret ? FVector(.45f, .45f, .8f) : FVector(.8f, .8f, .55f));
}

void AAgencyDefensePlacement::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>();
    if (!Mode || !Mode->IsCrisisActive() || !bTurret || Health <= 0.f) return;
    ShotCooldown = FMath::Max(0.f, ShotCooldown - DeltaSeconds);
    if (ShotCooldown > 0.f) return;
    if (AAgencyCyberEnemy* Enemy = Mode->FindNearestEnemy(GetActorLocation(), Range))
    {
        // Hitscan, one shot per tick at most: no hitch-induced burst or projectile allocation.
        ShotCooldown = .6f;
        DrawDebugLine(GetWorld(), GetActorLocation(), Enemy->GetActorLocation(), FColor::Cyan, false, .12f, 0, 2.f);
        Enemy->ApplyHit(12.f);
    }
}

void AAgencyDefensePlacement::ApplyHit(float Damage)
{
    if (!FMath::IsFinite(Damage) || Damage <= 0.f || Health <= 0.f) return;
    Health = FMath::Max(0.f, Health - Damage);
    if (Health <= 0.f)
    {
        if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>())
            Mode->ReleaseDefense(this);
        Destroy();
    }
}

AAgencyCyberEnemy::AAgencyCyberEnemy()
{
    PrimaryActorTick.bCanEverTick = true;
    Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("ThreatMesh"));
    SetRootComponent(Mesh);
    ConfigureCube(Mesh);
    // Movement is deterministic on the logical grid; do not depend on physics or navmesh.
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
}

void AAgencyCyberEnemy::Configure(bool bInVirus, int32 Wave)
{
    bVirus = bInVirus;
    Health = (bVirus ? 22.f : 38.f) + 4.f * FMath::Max(0, Wave - 1);
    Speed = bVirus ? 150.f : 95.f;
    DamagePerHit = bVirus ? 5.f : 8.f;
    Mesh->SetRelativeScale3D(bVirus ? FVector(.28f) : FVector(.4f));
}

void AAgencyCyberEnemy::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>();
    if (!Mode || !Mode->IsCrisisActive() || Health <= 0.f) return;
    AttackCooldown = FMath::Max(0.f, AttackCooldown - DeltaSeconds);
    RepathCooldown -= DeltaSeconds;
    if (bHasWaypoint && Mode->IsBlocked(Mode->WorldToCell(Waypoint)) &&
        (!Target.IsValid() || Mode->WorldToCell(Waypoint) != Mode->WorldToCell(Target->GetActorLocation())))
    { bHasWaypoint = false; RepathCooldown = 0.f; }

    if ((RepathCooldown <= 0.f && !bHasWaypoint) || !Target.IsValid())
    {
        RepathCooldown = .4f;
        // Botnets chew on nearby firewalls; viruses route around them toward a cabinet.
        AAgencyDefensePlacement* Firewall = bVirus ? nullptr : Mode->FindNearbyFirewall(GetActorLocation(), 150.f);
        Target = Firewall ? static_cast<AActor*>(Firewall) : static_cast<AActor*>(Mode->FindNearestServer(GetActorLocation()));
        bHasWaypoint = false;
        if (Target.IsValid())
        {
            TArray<FIntPoint> Route;
            const FIntPoint Start = Mode->WorldToCell(GetActorLocation());
            const FIntPoint Goal = Mode->WorldToCell(Target->GetActorLocation());
            if (Mode->FindRoute(Start, Goal, Route) && Route.Num() > 1)
            {
                Waypoint = Mode->CellToWorld(Route[1]);
                bHasWaypoint = true;
            }
        }
    }

    if (!Target.IsValid()) return;
    if (FVector::Dist2D(GetActorLocation(), Target->GetActorLocation()) <= 105.f)
    {
        if (AttackCooldown <= 0.f)
        {
            AttackCooldown = 1.f;
            if (AAgencyServerCabinet* Server = Cast<AAgencyServerCabinet>(Target.Get()))
            {
                Server->ApplyHit(DamagePerHit);
                if (!Server->IsOperational()) Target.Reset();
            }
            if (AAgencyDefensePlacement* Defense = Cast<AAgencyDefensePlacement>(Target.Get())) Defense->ApplyHit(DamagePerHit);
        }
    }
    else if (bHasWaypoint)
    {
        const FVector Position = GetActorLocation();
        const FVector Destination(Waypoint.X, Waypoint.Y, Position.Z);
        SetActorLocation(FMath::VInterpConstantTo(Position, Destination, DeltaSeconds, Speed));
        if (FVector::DistSquared2D(GetActorLocation(), Destination) < 4.f)
        { bHasWaypoint = false; RepathCooldown = 0.f; }
    }
}

void AAgencyCyberEnemy::ApplyHit(float Damage)
{
    if (!FMath::IsFinite(Damage) || Damage <= 0.f || Health <= 0.f) return;
    Health = FMath::Max(0.f, Health - Damage);
    if (Health <= 0.f)
    {
        if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->RemoveEnemy(this);
        Destroy();
    }
}
