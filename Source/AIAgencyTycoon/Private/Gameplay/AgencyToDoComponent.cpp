#include "Gameplay/AgencyToDoComponent.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "MiniGames/NegotiationMiniGame.h"
#include "MiniGames/NetworkMiniGame.h"
#include "GameFramework/PlayerController.h"
#include "Engine/GameInstance.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "TimerManager.h"

UAgencyToDoComponent::UAgencyToDoComponent() { PrimaryComponentTick.bCanEverTick = false; }
void UAgencyToDoComponent::BeginPlay()
{
    Super::BeginPlay();
    if (!TaskTable) TaskTable = LoadObject<UDataTable>(nullptr,TEXT("/Game/Data/DT_CampaignTasks.DT_CampaignTasks"),nullptr,LOAD_NoWarn | LOAD_Quiet);
    if (!TaskTable || TaskTable->GetRowStruct() != FAgencyTaskRow::StaticStruct()) BuildFallbackTable();
    StatusMessage.Reset();
}
void UAgencyToDoComponent::BuildFallbackTable()
{
    TaskTable = NewObject<UDataTable>(this);
    TaskTable->RowStruct = FAgencyTaskRow::StaticStruct();
    struct FEntry
    {
        const TCHAR* Id;
        const TCHAR* Title;
        const TCHAR* Story;
        const TCHAR* Station;
        int32 Episode;
        EAgencyMiniGameKind Kind;
        int64 Reward;
    };
    const FEntry Entries[] = {
#include "AgencyCampaignRows.inl"
    };
    for (int32 Index = 0; Index < UE_ARRAY_COUNT(Entries); ++Index)
    {
        const auto& Entry = Entries[Index];
        const FName Id(Entry.Id);
        FAgencyTaskRow Row;
        Row.Order = Index;
        Row.Title = FText::FromString(Entry.Title);
        Row.Story = FText::FromString(Entry.Story);
        Row.StationTag = FName(Entry.Station);
        Row.Episode = Entry.Episode;
        Row.Kind = Entry.Kind;
        Row.CashReward = Entry.Reward;
        if (Index > 0) Row.Prerequisites.Add(FName(Entries[Index - 1].Id));
        if (Id == TEXT("PilotPipeline")) { Row.StartsGate = TEXT("PilotDeployment"); Row.GateSeconds = 60; }
        if (Id == TEXT("RenewContract")) Row.RequiredGate = TEXT("PilotDeployment");
        TaskTable->AddRow(Id, Row);
    }
}
const FAgencyTaskRow* UAgencyToDoComponent::FindTask(FName TaskId) const
{
    return TaskTable ? TaskTable->FindRow<FAgencyTaskRow>(TaskId, TEXT("ToDo"), false) : nullptr;
}
TArray<FName> UAgencyToDoComponent::GetOrderedTaskIds() const
{
    TArray<FName> Rows = TaskTable ? TaskTable->GetRowNames() : TArray<FName>();
    Rows.Sort([this](const FName& A, const FName& B) { return FindTask(A)->Order < FindTask(B)->Order; });
    return Rows;
}
EAgencyTaskStatus UAgencyToDoComponent::GetTaskStatus(FName TaskId) const
{
    const FAgencyTaskRow* Row = FindTask(TaskId);
    const auto* Economy = GetWorld() && GetWorld()->GetGameInstance() ? GetWorld()->GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>() : nullptr;
    if (!Row || !Economy) return EAgencyTaskStatus::Locked;
    if (Economy->IsTaskComplete(TaskId)) return EAgencyTaskStatus::Completed;
    // Older saves already wired the bedroom before assembly became a separate step.
    if ((TaskId == TEXT("CollectParts") || TaskId == TEXT("AssembleServer")) &&
        Economy->IsTaskComplete(TEXT("WireBedroom"))) return EAgencyTaskStatus::Completed;
    if (ActiveTask == TaskId) return bTransitioning ? EAgencyTaskStatus::Transitioning : EAgencyTaskStatus::Active;
    for (const FName Prerequisite : Row->Prerequisites)
        if (!Economy->IsTaskComplete(Prerequisite)) return EAgencyTaskStatus::Locked;
    if (!Row->RequiredGate.IsNone() && !Economy->IsGateReady(Row->RequiredGate)) return EAgencyTaskStatus::Waiting;
    return EAgencyTaskStatus::Available;
}
bool UAgencyToDoComponent::SelectTask(FName TaskId)
{
    if (IsBusy() || GetTaskStatus(TaskId) != EAgencyTaskStatus::Available) return false;
    auto* PC = Cast<APlayerController>(GetOwner());
    if (!PC || !GetWorld()) return false;
    const FAgencyTaskRow* Row = FindTask(TaskId);
    if (Row->Kind == EAgencyMiniGameKind::Interaction)
    {
        auto* Economy = GetWorld()->GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
        if (!Economy || !Economy->TryCompleteTaskWithGate(TaskId, Row->CashReward, Row->StartsGate, Row->GateSeconds))
            return false;
        StatusMessage = Row->Title.ToString() + TEXT(" - complete");
        OnTasksChanged.Broadcast();
        return true;
    }
    ActiveTask = TaskId; bTransitioning = true;
    SavedViewTarget = PC->GetViewTarget();
    PC->SetIgnoreMoveInput(true); PC->SetIgnoreLookInput(true); bInputLocked = true;
    TArray<AActor*> Cameras;
    if (!Row->CameraAnchorTag.IsNone()) UGameplayStatics::GetAllActorsWithTag(this, Row->CameraAnchorTag, Cameras);
    if (!Cameras.IsEmpty()) PC->SetViewTargetWithBlend(Cameras[0], CameraBlendSeconds, VTBlend_Cubic);
    StatusMessage = Row->Story.ToString();
    if (Cameras.IsEmpty()) LaunchMiniGame();
    else
    {
        GetWorld()->GetTimerManager().SetTimer(TransitionTimer, this, &UAgencyToDoComponent::LaunchMiniGame,
            FMath::Max(.01f, CameraBlendSeconds), false);
        OnTasksChanged.Broadcast();
    }
    return true;
}
void UAgencyToDoComponent::LaunchMiniGame()
{
    const FAgencyTaskRow* Row = FindTask(ActiveTask);
    if (!Row || !GetWorld()) { CancelTask(); return; }
    TSubclassOf<AAgencyMiniGame> GameClass = Row->MiniGameClass;
    if (!GameClass) GameClass = Row->Kind == EAgencyMiniGameKind::Network ? ANetworkMiniGame::StaticClass() : ANegotiationMiniGame::StaticClass();
    FActorSpawnParameters Params; Params.Owner = GetOwner();
    ActiveMiniGame = GetWorld()->SpawnActor<AAgencyMiniGame>(GameClass, FTransform::Identity, Params);
    if (!ActiveMiniGame) { CancelTask(); StatusMessage = TEXT("This activity could not start. Please retry."); return; }
    ActiveMiniGame->OnFinished.AddDynamic(this, &UAgencyToDoComponent::OnMiniGameFinished);
    ActiveMiniGame->OnDestroyed.AddDynamic(this, &UAgencyToDoComponent::OnMiniGameDestroyed);
    bTransitioning = false;
    ActiveMiniGame->StartRun();
    OnTasksChanged.Broadcast();
}
void UAgencyToDoComponent::OnMiniGameFinished(bool bSucceeded, float Score)
{
    if (ActiveTask.IsNone()) return;
    const FAgencyTaskRow* Row = FindTask(ActiveTask);
    auto* Economy = GetWorld()->GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    if (bSucceeded && Row && Economy && Economy->TryCompleteTaskWithGate(ActiveTask, Row->CashReward, Row->StartsGate, Row->GateSeconds))
    {
        StatusMessage = FString::Printf(TEXT("Completed: %s  |  +%lld Cash  |  quality %.0f%%"), *Row->Title.ToString(), static_cast<long long>(Row->CashReward), Score * 100.f);
    }
    else StatusMessage = bSucceeded ? TEXT("Completion is awaiting economy validation. No duplicate reward was granted.") : TEXT("Activity ended. Your progress is safe; try again when ready.");
    CancelTask();
}
void UAgencyToDoComponent::RestoreViewAndInput()
{
    if (auto* PC = Cast<APlayerController>(GetOwner()))
    {
        if (IsValid(SavedViewTarget)) PC->SetViewTargetWithBlend(SavedViewTarget, CameraBlendSeconds, VTBlend_Cubic);
        if (bInputLocked) { PC->SetIgnoreMoveInput(false); PC->SetIgnoreLookInput(false); }
    }
    bInputLocked = false; SavedViewTarget = nullptr;
}
void UAgencyToDoComponent::CancelTask()
{
    if (GetWorld()) GetWorld()->GetTimerManager().ClearTimer(TransitionTimer);
    if (IsValid(ActiveMiniGame))
    {
        ActiveMiniGame->OnFinished.RemoveDynamic(this, &UAgencyToDoComponent::OnMiniGameFinished);
        ActiveMiniGame->OnDestroyed.RemoveDynamic(this, &UAgencyToDoComponent::OnMiniGameDestroyed);
        ActiveMiniGame->CancelRun(); ActiveMiniGame->Destroy();
    }
    ActiveMiniGame = nullptr; ActiveTask = NAME_None; bTransitioning = false;
    RestoreViewAndInput(); OnTasksChanged.Broadcast();
}
void UAgencyToDoComponent::OnMiniGameDestroyed(AActor* DestroyedActor)
{
    if (DestroyedActor != ActiveMiniGame) return;
    ActiveMiniGame = nullptr; ActiveTask = NAME_None; bTransitioning = false;
    RestoreViewAndInput(); OnTasksChanged.Broadcast();
}
bool UAgencyToDoComponent::BypassNextGate()
{
    if (IsBusy()) return false;
    auto* Economy = GetWorld()->GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    for (const FName Id : GetOrderedTaskIds())
        if (GetTaskStatus(Id) == EAgencyTaskStatus::Waiting && Economy) return Economy->TryBypassGate(FindTask(Id)->RequiredGate);
    return false;
}
void UAgencyToDoComponent::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
    CancelTask();
    Super::EndPlay(EndPlayReason);
}
