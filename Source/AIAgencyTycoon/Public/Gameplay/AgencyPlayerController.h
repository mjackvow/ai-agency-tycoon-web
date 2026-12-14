#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "AgencyPlayerController.generated.h"

class UAgencyToDoComponent;

UCLASS()
class AIAGENCYTYCOON_API AAgencyPlayerController : public APlayerController
{
    GENERATED_BODY()
public:
    AAgencyPlayerController();
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UAgencyToDoComponent> ToDo;
    UPROPERTY(EditAnywhere, BlueprintReadWrite) bool bUseDeviceTilt = false;
    UPROPERTY(BlueprintReadOnly) int32 SelectedNetworkCell = 0;
    UFUNCTION(BlueprintCallable) void SetNegotiationTilt(float Value);
    UFUNCTION(BlueprintCallable) void RequestInferenceBoost();
    UFUNCTION(BlueprintCallable) void EnterCyberStrike();
    virtual void BeginPlay() override;
    virtual void PlayerTick(float DeltaSeconds) override;
    FName GetFocusedStation(AActor** OutActor = nullptr) const;
    FName GetNextTask() const;

private:
    UFUNCTION() void UpdateInputMode();
    void MoveInFirstPerson();
    void Interact();
    float TouchTilt = 0.f;
    bool bActivityInputMode = false;
    bool bInputModeInitialized = false;
};
