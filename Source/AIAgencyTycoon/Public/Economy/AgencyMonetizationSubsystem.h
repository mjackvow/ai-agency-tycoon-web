#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "AgencyMonetizationSubsystem.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FAgencyRewardGranted, FName, Placement);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FAgencyRewardFailed, FName, Placement, const FString&, Reason);

UCLASS(Config=Engine)
class AIAGENCYTYCOON_API UAgencyMonetizationSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()
public:
    UFUNCTION(BlueprintPure) bool CanRequestReward(FName Placement) const;
    UFUNCTION(BlueprintCallable) void RequestReward(FName Placement);
    UPROPERTY(BlueprintAssignable) FAgencyRewardGranted OnRewardGranted;
    UPROPERTY(BlueprintAssignable) FAgencyRewardFailed OnRewardFailed;
    UPROPERTY(BlueprintReadOnly) FString LastError;
private:
    UPROPERTY(Config) bool bEnableDevelopmentMock = false;
    bool bPending = false;
};

