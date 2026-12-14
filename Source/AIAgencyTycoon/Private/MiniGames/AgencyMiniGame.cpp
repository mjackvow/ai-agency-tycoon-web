#include "MiniGames/AgencyMiniGame.h"
#include "Components/SceneComponent.h"

AAgencyMiniGame::AAgencyMiniGame()
{
    PrimaryActorTick.bCanEverTick = true;
    RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
}
void AAgencyMiniGame::StartRun()
{
    if (bRunning) return;
    RemainingSeconds = FMath::Max(1.f, TimeLimit);
    bRunning = true;
}
void AAgencyMiniGame::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!bRunning) return;
    RemainingSeconds = FMath::Max(0.f, RemainingSeconds - DeltaSeconds);
    if (RemainingSeconds <= 0.f) FinishRun(false, 0.f);
}
void AAgencyMiniGame::FinishRun(bool bSucceeded, float Score)
{
    if (!bRunning) return;
    bRunning = false; // Set before dispatch: a reentrant callback cannot grant twice.
    OnFinished.Broadcast(bSucceeded, FMath::Clamp(Score, 0.f, 1.f));
}
void AAgencyMiniGame::CancelRun() { FinishRun(false, 0.f); }
