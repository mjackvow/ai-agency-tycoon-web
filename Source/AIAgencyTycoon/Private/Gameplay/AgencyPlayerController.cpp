#include "Gameplay/AgencyPlayerController.h"
#include "Gameplay/AgencyToDoComponent.h"
#include "MiniGames/NegotiationMiniGame.h"
#include "MiniGames/NetworkMiniGame.h"
#include "Economy/AgencyMonetizationSubsystem.h"
#include "Defense/AgencyDefenseGameMode.h"
#include "Gameplay/AgencyGameMode.h"
#include "Engine/World.h"
#include "CollisionQueryParams.h"
#include "GameFramework/Pawn.h"
#include "Engine/GameInstance.h"
#include "InputCoreTypes.h"

AAgencyPlayerController::AAgencyPlayerController()
{
    ToDo = CreateDefaultSubobject<UAgencyToDoComponent>(TEXT("ToDo"));
    bEnableTouchEvents = true;
}
void AAgencyPlayerController::BeginPlay()
{
    Super::BeginPlay();
    if (!IsLocalController()) return;
    ToDo->OnTasksChanged.AddDynamic(this, &AAgencyPlayerController::UpdateInputMode);
    UpdateInputMode();
}

void AAgencyPlayerController::UpdateInputMode()
{
    const bool bActivity = ToDo->IsBusy();
    if (bActivity == bActivityInputMode && bInputModeInitialized) return;
    bActivityInputMode = bActivity;
    bInputModeInitialized = true;
    bShowMouseCursor = bActivity;
    bEnableClickEvents = bActivity;
    if (bActivity)
    {
        SelectedNetworkCell = 0;
        FInputModeGameAndUI Mode;
        Mode.SetHideCursorDuringCapture(false);
        SetInputMode(Mode);
    }
    else
    {
        TouchTilt = 0.f;
        SetInputMode(FInputModeGameOnly());
    }
}

FName AAgencyPlayerController::GetFocusedStation(AActor** OutActor) const
{
    if (OutActor) *OutActor = nullptr;
    if (!GetPawn() || ToDo->IsBusy() || GetViewTarget() != GetPawn()) return NAME_None;

    FVector Eye;
    FRotator Aim;
    GetPlayerViewPoint(Eye, Aim);
    FHitResult Hit;
    FCollisionQueryParams Query;
    Query.AddIgnoredActor(GetPawn());
    if (!GetWorld()->LineTraceSingleByChannel(Hit, Eye, Eye + Aim.Vector() * 250.f, ECC_Visibility, Query))
        return NAME_None;
    if (AActor* Actor = Hit.GetActor())
    {
        for (const FName Tag : Actor->Tags)
        {
            if (!AAgencyGameMode::StationLabel(Tag)) continue;
            if (OutActor) *OutActor = Actor;
            return Tag;
        }
    }
    return NAME_None;
}

FName AAgencyPlayerController::GetNextTask() const
{
    for (const FName Id : ToDo->GetOrderedTaskIds())
        if (ToDo->GetTaskStatus(Id) != EAgencyTaskStatus::Completed) return Id;
    return NAME_None;
}

void AAgencyPlayerController::Interact()
{
    AActor* Actor = nullptr;
    const FName Station = GetFocusedStation(&Actor);
    if (Station.IsNone()) return;
    if (Station == TEXT("GarageDoor") || Station == TEXT("FacilityDoor"))
    {
        const bool bGarage = Station == TEXT("GarageDoor");
        const FName UnlockTask = bGarage ? FName(TEXT("GarageLease")) : FName(TEXT("FacilityDeal"));
        if (ToDo->GetTaskStatus(UnlockTask) == EAgencyTaskStatus::Completed)
        {
            Actor->SetActorEnableCollision(false);
            Actor->SetActorHiddenInGame(true);
            ToDo->StatusMessage = bGarage ? TEXT("Workshop access granted.") : TEXT("Data center access granted.");
        }
        else ToDo->StatusMessage = bGarage ? TEXT("Sign the workshop lease first.") : TEXT("Agree on the data center takeover first.");
        return;
    }

    const FName Task = GetNextTask();
    const auto* Row = ToDo->FindTask(Task);
    if (!Row || Row->StationTag != Station)
    {
        ToDo->StatusMessage = TEXT("Check your current objective for the next station.");
        return;
    }
    if (ToDo->GetTaskStatus(Task) == EAgencyTaskStatus::Waiting)
    {
        ToDo->StatusMessage = TEXT("The pilot is still deploying. Return when the timer ends.");
        return;
    }
    if (ToDo->SelectTask(Task) && Row->Kind == EAgencyMiniGameKind::Interaction)
    {
        if (auto* Mode = GetWorld()->GetAuthGameMode<AAgencyGameMode>()) Mode->RefreshCampaignProps();
    }
}

void AAgencyPlayerController::SetNegotiationTilt(float Value)
{
    TouchTilt = FMath::IsFinite(Value) ? FMath::Clamp(Value, -1.f, 1.f) : 0.f;
}

void AAgencyPlayerController::MoveInFirstPerson()
{
    if (APawn* Pawn = GetPawn())
    {
        const FRotator Heading(0, GetControlRotation().Yaw, 0);
        const float Forward = static_cast<float>(IsInputKeyDown(EKeys::W)) - static_cast<float>(IsInputKeyDown(EKeys::S));
        const float Right = static_cast<float>(IsInputKeyDown(EKeys::D)) - static_cast<float>(IsInputKeyDown(EKeys::A));
        Pawn->AddMovementInput(Heading.Vector(), Forward);
        Pawn->AddMovementInput(FRotationMatrix(Heading).GetUnitAxis(EAxis::Y), Right);
        float MouseX = 0.f, MouseY = 0.f;
        GetInputMouseDelta(MouseX, MouseY);
        AddYawInput(MouseX);
        AddPitchInput(-MouseY);
    }
}

void AAgencyPlayerController::RequestInferenceBoost()
{
    if (auto* Monetization = GetGameInstance()->GetSubsystem<UAgencyMonetizationSubsystem>()) Monetization->RequestReward(TEXT("InferenceBoost"));
}
void AAgencyPlayerController::EnterCyberStrike()
{
    if (!ToDo->IsBusy()) AAgencyDefenseGameMode::TravelToDefense(this);
}
void AAgencyPlayerController::PlayerTick(float DeltaSeconds)
{
    Super::PlayerTick(DeltaSeconds);
    if (!IsLocalController() || !ToDo) return;
    if (ToDo->IsBusy() && WasInputKeyJustPressed(EKeys::Escape))
    {
        ToDo->CancelTask();
        return;
    }
    if (auto* Negotiation = Cast<ANegotiationMiniGame>(ToDo->ActiveMiniGame))
    {
        float TouchX=0.f,TouchY=0.f; bool bTouchPressed=false;
        GetInputTouchState(ETouchIndex::Touch1,TouchX,TouchY,bTouchPressed);
        if (!IsInputKeyDown(EKeys::LeftMouseButton) && !bTouchPressed) TouchTilt=0.f;
        const float Keyboard = (IsInputKeyDown(EKeys::D) || IsInputKeyDown(EKeys::Right) ? 1.f : 0.f) - (IsInputKeyDown(EKeys::A) || IsInputKeyDown(EKeys::Left) ? 1.f : 0.f);
        float Tilt = Keyboard != 0.f ? Keyboard : TouchTilt;
        if (bUseDeviceTilt && Keyboard == 0.f && TouchTilt == 0.f)
        {
            FVector MotionTilt, RotationRate, Gravity, Acceleration;
            GetInputMotionState(MotionTilt, RotationRate, Gravity, Acceleration);
            Tilt = FMath::Clamp(MotionTilt.Y * 2.f, -1.f, 1.f);
        }
        Negotiation->SetControl(Tilt);
    }
    else if (auto* Network = Cast<ANetworkMiniGame>(ToDo->ActiveMiniGame))
    {
        if (WasInputKeyJustPressed(EKeys::Left)) SelectedNetworkCell = (SelectedNetworkCell + 15) % 16;
        if (WasInputKeyJustPressed(EKeys::Right)) SelectedNetworkCell = (SelectedNetworkCell + 1) % 16;
        if (WasInputKeyJustPressed(EKeys::Up)) SelectedNetworkCell = (SelectedNetworkCell + 12) % 16;
        if (WasInputKeyJustPressed(EKeys::Down)) SelectedNetworkCell = (SelectedNetworkCell + 4) % 16;
        if (WasInputKeyJustPressed(EKeys::SpaceBar) || WasInputKeyJustPressed(EKeys::Enter)) Network->SelectCell(SelectedNetworkCell);
    }
    else if (!ToDo->IsBusy())
    {
        MoveInFirstPerson();
        if (WasInputKeyJustPressed(EKeys::E))
        {
            Interact();
            return;
        }
        if (WasInputKeyJustPressed(EKeys::R)) RequestInferenceBoost();
        if (WasInputKeyJustPressed(EKeys::C)) EnterCyberStrike();
        if (WasInputKeyJustPressed(EKeys::B)) ToDo->BypassNextGate();
    }
}
