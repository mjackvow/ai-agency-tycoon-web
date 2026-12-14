#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "AgencyMiniGame.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FAgencyMiniGameFinished, bool, bSucceeded, float, Score);

/** A run is transient; only its validated completion is persisted by the To-Do manager. */
UCLASS(Abstract, Blueprintable)
class AIAGENCYTYCOON_API AAgencyMiniGame : public AActor
{
    GENERATED_BODY()
public:
    AAgencyMiniGame();
    UPROPERTY(BlueprintAssignable) FAgencyMiniGameFinished OnFinished;
    UPROPERTY(BlueprintReadOnly) bool bRunning = false;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float TimeLimit = 60.f;
    UPROPERTY(BlueprintReadOnly) float RemainingSeconds = 0.f;
    UFUNCTION(BlueprintCallable) virtual void StartRun();
    UFUNCTION(BlueprintCallable) virtual void SetControl(float Value) {}
    UFUNCTION(BlueprintCallable) virtual void SelectCell(int32 Index) {}
    UFUNCTION(BlueprintCallable) void CancelRun();
    virtual void Tick(float DeltaSeconds) override;
protected:
    void FinishRun(bool bSucceeded, float Score);
};
