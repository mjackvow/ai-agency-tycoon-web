#pragma once
#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "Engine/DataTable.h"
#include "TimerManager.h"
#include "MiniGames/AgencyMiniGame.h"
#include "AgencyToDoComponent.generated.h"

UENUM(BlueprintType)
enum class EAgencyMiniGameKind : uint8 { Network, Negotiation, Interaction };
UENUM(BlueprintType)
enum class EAgencyTaskStatus : uint8 { Locked, Waiting, Available, Transitioning, Active, Completed };

USTRUCT(BlueprintType)
struct AIAGENCYTYCOON_API FAgencyTaskRow : public FTableRowBase
{
    GENERATED_BODY()
    UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Order = 0;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FText Title;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FText Story;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Episode = 1;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FName> Prerequisites;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) EAgencyMiniGameKind Kind = EAgencyMiniGameKind::Network;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) TSubclassOf<AAgencyMiniGame> MiniGameClass;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) int64 CashReward = 100;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FName RequiredGate;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FName StartsGate;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 GateSeconds = 0;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FName CameraAnchorTag;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) FName StationTag;
};

DECLARE_DYNAMIC_MULTICAST_DELEGATE(FAgencyTasksChanged);

UCLASS(ClassGroup=(Agency), meta=(BlueprintSpawnableComponent))
class AIAGENCYTYCOON_API UAgencyToDoComponent : public UActorComponent
{
    GENERATED_BODY()
public:
    UAgencyToDoComponent();
    UPROPERTY(EditAnywhere, BlueprintReadOnly) TObjectPtr<UDataTable> TaskTable;
    UPROPERTY(BlueprintAssignable) FAgencyTasksChanged OnTasksChanged;
    UPROPERTY(BlueprintReadOnly) FString StatusMessage;
    UPROPERTY(BlueprintReadOnly) TObjectPtr<AAgencyMiniGame> ActiveMiniGame;
    UPROPERTY(EditAnywhere, BlueprintReadOnly) float CameraBlendSeconds = .65f;
    UFUNCTION(BlueprintCallable) bool SelectTask(FName TaskId);
    UFUNCTION(BlueprintCallable) void CancelTask();
    UFUNCTION(BlueprintPure) EAgencyTaskStatus GetTaskStatus(FName TaskId) const;
    UFUNCTION(BlueprintPure) TArray<FName> GetOrderedTaskIds() const;
    UFUNCTION(BlueprintPure) bool IsBusy() const { return !ActiveTask.IsNone(); }
    UFUNCTION(BlueprintCallable) bool BypassNextGate();
    const FAgencyTaskRow* FindTask(FName TaskId) const;
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;
private:
    UPROPERTY() FName ActiveTask;
    UPROPERTY() TObjectPtr<AActor> SavedViewTarget;
    FTimerHandle TransitionTimer;
    bool bTransitioning = false;
    bool bInputLocked = false;
    void BuildFallbackTable();
    void LaunchMiniGame();
    void RestoreViewAndInput();
    UFUNCTION() void OnMiniGameFinished(bool bSucceeded, float Score);
    UFUNCTION() void OnMiniGameDestroyed(AActor* DestroyedActor);
};
