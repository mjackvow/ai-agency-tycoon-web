#include "Defense/AgencyCEOPawn.h"
#include "Defense/AgencyDefenseGameMode.h"
#include "Components/SphereComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/FloatingPawnMovement.h"
#include "GameFramework/PlayerController.h"
#include "Engine/World.h"
#include "InputCoreTypes.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
FVector2D ClampStick(const FVector2D& Value)
{
    if (Value.ContainsNaN()) return FVector2D::ZeroVector;
    return Value.SizeSquared() > 1. ? Value.GetSafeNormal() : Value;
}
}

AAgencyCEOPawn::AAgencyCEOPawn()
{
    PrimaryActorTick.bCanEverTick = true;
    Collision = CreateDefaultSubobject<USphereComponent>(TEXT("CEOCollision"));
    Collision->InitSphereRadius(28.f);
    Collision->SetCollisionProfileName(TEXT("Pawn"));
    SetRootComponent(Collision);
    Mesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CEOBody"));
    Mesh->SetupAttachment(Collision);
    Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    static ConstructorHelpers::FObjectFinder<UStaticMesh> Body(TEXT("/Engine/BasicShapes/Cone.Cone"));
    if (Body.Succeeded()) Mesh->SetStaticMesh(Body.Object);
    Mesh->SetRelativeScale3D(FVector(.5f, .5f, .8f));
    Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("RoomCamera"));
    Camera->SetupAttachment(Collision);
    Camera->SetAbsolute(true, true, true);
    Camera->ProjectionMode = ECameraProjectionMode::Orthographic;
    Camera->OrthoWidth = 2200.f;
    Camera->SetWorldLocation(FVector(780.f, 540.f, 1800.f));
    Camera->SetWorldRotation(FRotator(-90.f, -90.f, 0.f));
    Movement = CreateDefaultSubobject<UFloatingPawnMovement>(TEXT("CEOMovement"));
    Movement->UpdatedComponent = Collision;
    Movement->MaxSpeed = 400.f;
    Movement->Acceleration = 2200.f;
    Movement->Deceleration = 3000.f;
    Movement->SetPlaneConstraintEnabled(true);
    Movement->SetPlaneConstraintNormal(FVector::UpVector);
}

void AAgencyCEOPawn::BeginPlay()
{
    Super::BeginPlay();
    SetActorLocation(FVector(960.f, 600.f, 50.f));
    Camera->SetWorldLocation(FVector(780.f, 540.f, 1800.f));
    Camera->SetWorldRotation(FRotator(-90.f, -90.f, 0.f));
    Movement->SetPlaneConstraintOrigin(FVector(0.f, 0.f, 50.f));
}

void AAgencyCEOPawn::SetMoveStick(FVector2D Value)
{
    ExternalMove = ClampStick(Value);
}

void AAgencyCEOPawn::SetAimStick(FVector2D Value)
{
    if (!Value.ContainsNaN() && Value.SizeSquared() > .04f) ExternalAim = Value.GetSafeNormal();
}

void AAgencyCEOPawn::PollNativeInput()
{
    APlayerController* PC = Cast<APlayerController>(GetController());
    if (!PC || !PC->IsLocalController()) return;
    FVector2D Move = ExternalMove;
    FVector2D Aim = ExternalAim;
    Move += FVector2D((PC->IsInputKeyDown(EKeys::D) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::A) ? 1.f : 0.f),
                      (PC->IsInputKeyDown(EKeys::W) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::S) ? 1.f : 0.f));
    const FVector2D ArrowAim((PC->IsInputKeyDown(EKeys::Right) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::Left) ? 1.f : 0.f),
                            (PC->IsInputKeyDown(EKeys::Up) ? 1.f : 0.f) - (PC->IsInputKeyDown(EKeys::Down) ? 1.f : 0.f));
    if (!ArrowAim.IsNearlyZero()) Aim = ArrowAim.GetSafeNormal();
    int32 Width = 0, Height = 0;
    PC->GetViewportSize(Width, Height);
    if (Width > 0 && Height > 0)
    {
        // Keep the full board visible at both landscape and portrait aspect ratios.
        Camera->OrthoWidth = FMath::Max(1850.f, 1360.f * static_cast<float>(Width) / Height);
        for (int32 Finger = 0; Finger < 2; ++Finger)
        {
            float X = 0.f, Y = 0.f;
            bool bPressed = false;
            PC->GetInputTouchState(static_cast<ETouchIndex::Type>(Finger), X, Y, bPressed);
            if (bPressed && !bTouchActive[Finger] && Y > 190.f)
            {
                const bool bLeft = X < Width * .5f;
                const int32 OtherFinger = 1 - Finger;
                if (!bTouchActive[OtherFinger] || bTouchLeft[OtherFinger] != bLeft)
                { bTouchActive[Finger] = true; bTouchLeft[Finger] = bLeft; TouchOrigins[Finger] = FVector2D(X, Y); }
            }
            if (!bPressed) bTouchActive[Finger] = false;
            if (bTouchActive[Finger])
            {
                FVector2D Delta = (FVector2D(X, Y) - TouchOrigins[Finger]) / 70.f;
                Delta.Y *= -1.f;
                Delta = ClampStick(Delta);
                if (Delta.SizeSquared() < .0225f) Delta = FVector2D::ZeroVector;
                if (bTouchLeft[Finger]) Move = Delta;
                else if (!Delta.IsNearlyZero()) Aim = Delta.GetSafeNormal();
            }
        }
    }
    MoveStick = ClampStick(Move);
    if (!Aim.IsNearlyZero()) { AimStick = Aim.GetSafeNormal(); ExternalAim = AimStick; }
    if (PC->WasInputKeyJustPressed(EKeys::F)) DeployFirewall();
    if (PC->WasInputKeyJustPressed(EKeys::T)) DeployTurret();
    if (PC->WasInputKeyJustPressed(EKeys::R)) RequestThreatSweep();
    if (PC->WasInputKeyJustPressed(EKeys::Escape))
        if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->ReturnToTycoon();
}

void AAgencyCEOPawn::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    PollNativeInput();
    AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>();
    if (!Mode || !Mode->IsCrisisActive()) { Movement->StopMovementImmediately(); return; }
    Movement->AddInputVector(FVector(MoveStick.X, -MoveStick.Y, 0.f));
    const FVector Position = GetActorLocation();
    SetActorLocation(FVector(FMath::Clamp(Position.X, -20., (AAgencyDefenseGameMode::Columns - 1) * 120. + 20.),
                             FMath::Clamp(Position.Y, -20., (AAgencyDefenseGameMode::Rows - 1) * 120. + 20.), 50.f));
    Mesh->SetWorldRotation(FVector(AimStick.X, -AimStick.Y, 0.f).Rotation());
    APlayerController* PC = Cast<APlayerController>(GetController());
    if (bRepairHeld || (PC && PC->IsInputKeyDown(EKeys::SpaceBar))) Mode->RepairNearby(this, DeltaSeconds);
}

void AAgencyCEOPawn::DeployFirewall()
{
    if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->TryDeploy(this, false);
}
void AAgencyCEOPawn::DeployTurret()
{
    if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->TryDeploy(this, true);
}
void AAgencyCEOPawn::RequestThreatSweep()
{
    if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->RequestThreatSweep();
}
