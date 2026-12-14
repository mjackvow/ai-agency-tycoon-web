#pragma once
#include "CoreMinimal.h"
#include "MiniGames/AgencyMiniGame.h"
#include "NegotiationMiniGame.generated.h"

/** Damped physical slider; continuous tilt produces acceleration, not progress per tap. */
UCLASS(Blueprintable)
class AIAGENCYTYCOON_API ANegotiationMiniGame : public AAgencyMiniGame
{
    GENERATED_BODY()
public:
    ANegotiationMiniGame();
    UPROPERTY(BlueprintReadOnly) float Position = -0.45f;
    UPROPERTY(BlueprintReadOnly) float Velocity = 0.f;
    UPROPERTY(BlueprintReadOnly) float TargetCenter = 0.f;
    UPROPERTY(BlueprintReadOnly) float HoldSeconds = 0.f;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float TargetHalfWidth = .18f;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float RequiredHoldSeconds = 6.f;
    UPROPERTY(BlueprintReadOnly) float Instability = 0.f;
    virtual void StartRun() override;
    virtual void SetControl(float Value) override;
    virtual void Tick(float DeltaSeconds) override;
private:
    float Control = 0.f;
    float SimulationTime = 0.f;
    float Accumulator = 0.f;
};
