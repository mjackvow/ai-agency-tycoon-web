#pragma once
#include "CoreMinimal.h"
#include "MiniGames/AgencyMiniGame.h"
#include "NetworkMiniGame.generated.h"

/** Port masks: north=1, east=2, south=4, west=8. All powered ports must have reciprocal peers. */
UCLASS(Blueprintable)
class AIAGENCYTYCOON_API ANetworkMiniGame : public AAgencyMiniGame
{
    GENERATED_BODY()
public:
    ANetworkMiniGame();
    static constexpr int32 GridWidth = 4;
    UPROPERTY(BlueprintReadOnly) TArray<int32> Ports;
    UPROPERTY(BlueprintReadOnly) int32 RotationsMade = 0;
    virtual void StartRun() override;
    virtual void SelectCell(int32 Index) override;
    UFUNCTION(BlueprintPure) bool IsSolved() const;
    static int32 RotatePorts(int32 Mask);
    static bool ValidateNetwork(const TArray<int32>& Masks);
    static TArray<int32> SolvedLayout();
};
