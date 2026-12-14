#pragma once
#include "CoreMinimal.h"
#include "GameFramework/SaveGame.h"
#include "AgencySaveGame.generated.h"

USTRUCT(BlueprintType)
struct FAgencyPersistentState
{
    GENERATED_BODY()
    UPROPERTY(SaveGame, BlueprintReadOnly) int32 SchemaVersion = 1;
    UPROPERTY(SaveGame, BlueprintReadOnly) int64 Revision = 0;
    UPROPERTY(SaveGame, BlueprintReadOnly) int64 Cash = 500;
    UPROPERTY(SaveGame, BlueprintReadOnly) int64 Tokens = 0;
    UPROPERTY(SaveGame, BlueprintReadOnly) double RawData = 10000;
    UPROPERTY(SaveGame, BlueprintReadOnly) double Valuation = 100000;
    UPROPERTY(SaveGame, BlueprintReadOnly) double SessionSeconds = 0;
    UPROPERTY(SaveGame, BlueprintReadOnly) TSet<FName> CompletedTasks;
    UPROPERTY(SaveGame, BlueprintReadOnly) TSet<FName> CollapseEvents;
    UPROPERTY(SaveGame, BlueprintReadOnly) TSet<FName> OwnedHardware;
    UPROPERTY(SaveGame, BlueprintReadOnly) TMap<FName, double> GateDeadlines;
    UPROPERTY(SaveGame, BlueprintReadOnly) TMap<FName, double> RewardCooldowns;
    UPROPERTY(SaveGame, BlueprintReadOnly) double BoostUntil = 0;
    UPROPERTY(SaveGame, BlueprintReadOnly) int64 PendingOfflineCash = 0;
    UPROPERTY(SaveGame, BlueprintReadOnly) FString LastOfflineClaimId;
    UPROPERTY(SaveGame, BlueprintReadOnly) double FractionalCash = 0;
};

// Development cache only. Never treat this client-owned object as payment authority.
UCLASS()
class AIAGENCYTYCOON_API UAgencySaveGame : public USaveGame
{
    GENERATED_BODY()
public:
    UPROPERTY(SaveGame) FAgencyPersistentState State;
};


