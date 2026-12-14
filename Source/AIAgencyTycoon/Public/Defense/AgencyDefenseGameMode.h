#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "AgencyDefenseGameMode.generated.h"

class AAgencyServerCabinet;
class AAgencyDefensePlacement;
class AAgencyCyberEnemy;
class AAgencyCEOPawn;
class UAgencyMonetizationSubsystem;

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FAgencyCrisisEnded, bool, bWon);

UCLASS(Blueprintable)
class AIAGENCYTYCOON_API AAgencyDefenseGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AAgencyDefenseGameMode();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
    UFUNCTION(BlueprintCallable, meta=(WorldContext="WorldContextObject"))
    static void TravelToDefense(const UObject* WorldContextObject);
    UFUNCTION(BlueprintCallable) void ReturnToTycoon();
    UFUNCTION(BlueprintCallable) bool TryDeploy(AAgencyCEOPawn* CEO, bool bTurret);
    UFUNCTION(BlueprintCallable) void RequestThreatSweep();
    UFUNCTION(BlueprintPure) bool IsCrisisActive() const { return bCrisisActive; }
    UPROPERTY(BlueprintAssignable) FAgencyCrisisEnded OnCrisisEnded;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) int32 WaveNumber = 0;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) bool bWon = false;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FString StatusMessage;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) float LaborPressure = .25f;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) int32 TacticalCharges = 6;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TArray<TObjectPtr<AAgencyServerCabinet>> Servers;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TArray<TObjectPtr<AAgencyDefensePlacement>> Defenses;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TArray<TObjectPtr<AAgencyCyberEnemy>> Enemies;
    static constexpr int32 Columns = 14;
    static constexpr int32 Rows = 10;
    static constexpr float CellSize = 120.f;
    FVector CellToWorld(FIntPoint Cell, float Z = 40.f) const;
    FIntPoint WorldToCell(FVector Position) const;
    bool IsInside(FIntPoint Cell) const;
    bool IsBlocked(FIntPoint Cell, FIntPoint Extra = FIntPoint(-1, -1)) const;
    bool FindRoute(FIntPoint Start, FIntPoint Goal, TArray<FIntPoint>& OutPath,
                   FIntPoint Extra = FIntPoint(-1, -1)) const;
    AAgencyServerCabinet* FindNearestServer(FVector From) const;
    AAgencyDefensePlacement* FindNearbyFirewall(FVector From, float Radius) const;
    AAgencyCyberEnemy* FindNearestEnemy(FVector From, float Radius) const;
    void ReportServerCollapse(AAgencyServerCabinet* Server);
    void ReleaseDefense(AAgencyDefensePlacement* Defense);
    void RemoveEnemy(AAgencyCyberEnemy* Enemy);
    void RepairNearby(AAgencyCEOPawn* CEO, float DeltaSeconds);
private:
    UFUNCTION() void OnRewardGranted(FName Placement);
    UFUNCTION() void OnRewardFailed(FName Placement, const FString& Reason);
    void BuildArena();
    void BeginWave();
    void SpawnNextEnemy();
    void FinishCrisis(bool bSuccess);
    bool PlacementPreservesRoutes(FIntPoint Proposed) const;
    bool bCrisisActive = false;
    bool bSweepPending = false;
    double SweepRequestedAt = 0.;
    float TimeUntilWave = 2.f;
    float SpawnCountdown = 0.f;
    int32 EnemiesToSpawn = 0;
    int32 SpawnIndex = 0;
    FString CrisisRunId;
    TSet<FName> CollapsedServers;
    TWeakObjectPtr<UAgencyMonetizationSubsystem> Monetization;
};
