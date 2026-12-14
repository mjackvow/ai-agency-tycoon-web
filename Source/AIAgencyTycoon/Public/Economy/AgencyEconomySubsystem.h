#pragma once
#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Containers/Ticker.h"
#include "Economy/AgencySaveGame.h"
#include "AgencyEconomySubsystem.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FAgencyEconomyChanged);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FAgencySaveFinished, bool, bSuccess);

UCLASS()
class AIAGENCYTYCOON_API UAgencyEconomySubsystem : public UGameInstanceSubsystem
{
    GENERATED_BODY()
public:
    virtual void Initialize(FSubsystemCollectionBase& Collection) override;
    virtual void Deinitialize() override;
    UFUNCTION(BlueprintPure) int64 GetCash() const { return State.Cash; }
    UFUNCTION(BlueprintPure) int64 GetTokens() const { return State.Tokens; }
    UFUNCTION(BlueprintPure) double GetValuation() const { return State.Valuation; }
    UFUNCTION(BlueprintPure) double GetRawData() const { return State.RawData; }
    UFUNCTION(BlueprintPure) bool IsTaskComplete(FName TaskId) const;
    UFUNCTION(BlueprintPure) bool HasEntitlement(FName Entitlement) const;
    UFUNCTION(BlueprintPure) bool IsGateReady(FName GateId) const;
    UFUNCTION(BlueprintPure) double GetGateRemaining(FName GateId) const;
    UFUNCTION(BlueprintCallable) bool TryBypassGate(FName GateId);
    bool TryCompleteTask(FName TaskId, int64 CashReward);
    bool TryCompleteTaskWithGate(FName TaskId, int64 CashReward, FName GateId, int32 GateSeconds);
    UFUNCTION(BlueprintCallable) bool TrySpendCash(int64 Amount);
    UFUNCTION(BlueprintCallable) bool TryPurchaseHardware(FName HardwareId);
    UFUNCTION(BlueprintCallable) void StartGate(FName GateId, int32 Seconds);
    void ApplyServerCollapse(FName ServerId, double Fraction);
    bool CanGrantReward(FName Placement) const;
    bool GrantReward(FName Placement);
    UFUNCTION(BlueprintCallable) bool CollectOfflineCash();
    UFUNCTION(BlueprintCallable) void Save();
    // Populated ONLY by a future authenticated backend adapter, never from SaveGame/store UI.
    void ReplaceSessionEntitlements(const TSet<FName>& VerifiedEntitlements);
    UPROPERTY(BlueprintAssignable) FAgencyEconomyChanged OnEconomyChanged;
    UPROPERTY(BlueprintAssignable) FAgencySaveFinished OnSaveFinished;
    UPROPERTY(BlueprintReadOnly) FString LastError;
private:
    bool TickEconomy(float DeltaSeconds);
    void Changed();
    bool Validate(const FAgencyPersistentState& Candidate) const;
    UFUNCTION() void SaveCompleted(const FString& SlotName, const int32 UserIndex, bool bSuccess);
    FAgencyPersistentState State;
    TSet<FName> SessionEntitlements;
    UPROPERTY() TObjectPtr<UAgencySaveGame> InFlightSave;
    FTSTicker::FDelegateHandle TickHandle;
    bool bSaving = false;
    bool bSaveAgain = false;
    double LastMonotonic = 0;
    double SinceSave = 0;
    static constexpr int64 MaxCash = 1000000000000LL;
};

