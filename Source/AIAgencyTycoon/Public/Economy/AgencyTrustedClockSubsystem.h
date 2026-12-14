#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Interfaces/IHttpRequest.h"
#include "AgencyTrustedClockSubsystem.generated.h"

// TLS-authenticated time adapter. Server clock must be NTS disciplined.
// No cached timestamp, OS wall-clock, or client timestamp authorizes an economic claim.
UCLASS(Config=Engine)
class AIAGENCYTYCOON_API UAgencyTrustedClockSubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()
public:
    virtual void Initialize(FSubsystemCollectionBase& Collection) override;
    virtual void Deinitialize() override;
    UFUNCTION(BlueprintCallable) void Refresh();
    UFUNCTION(BlueprintPure) bool TryGetTrustedUnixSeconds(double& OutSeconds) const;
    UPROPERTY(BlueprintReadOnly) FString LastError;
private:
    UPROPERTY(Config) FString TimeEndpoint;
    FHttpRequestPtr PendingRequest;
    double ServerAnchor = 0;
    double MonotonicAnchor = 0;
    double ValidSeconds = 0;
    double LastAccepted = 0;
};

