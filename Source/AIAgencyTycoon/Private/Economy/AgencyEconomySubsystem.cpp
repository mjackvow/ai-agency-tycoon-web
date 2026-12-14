#include "Economy/AgencyEconomySubsystem.h"
#include "Kismet/GameplayStatics.h"
#include "HAL/PlatformTime.h"

void UAgencyEconomySubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);
    // Alternating snapshots retain the previous good generation after an interrupted write.
    for (const TCHAR* Slot : {TEXT("AgencyLocal_A"), TEXT("AgencyLocal_B")})
    {
        if (auto* SaveObject = Cast<UAgencySaveGame>(UGameplayStatics::LoadGameFromSlot(Slot, 0)))
            if (Validate(SaveObject->State) && SaveObject->State.Revision >= State.Revision)
                State = SaveObject->State;
    }
    LastMonotonic = FPlatformTime::Seconds();
    TickHandle = FTSTicker::GetCoreTicker().AddTicker(
        FTickerDelegate::CreateUObject(this, &ThisClass::TickEconomy));
}
void UAgencyEconomySubsystem::Deinitialize()
{
    FTSTicker::GetCoreTicker().RemoveTicker(TickHandle);
    // Teardown is too late to initiate async persistence. Discrete changes save immediately;
    // passive production checkpoints every 15 seconds. Final lifecycle flush is a release adapter.
    Super::Deinitialize();
}
bool UAgencyEconomySubsystem::Validate(const FAgencyPersistentState& C) const
{
    if (C.SchemaVersion != 1 || C.Revision < 0 || C.Cash < 0 || C.Cash > MaxCash ||
        C.Tokens < 0 || C.Tokens > 1000000000 || !FMath::IsFinite(C.RawData) ||
        C.RawData < 0 || C.RawData > 1000000000 || !FMath::IsFinite(C.Valuation) ||
        C.Valuation < 0 || C.Valuation > 1e15 || !FMath::IsFinite(C.SessionSeconds) || C.SessionSeconds < 0 ||
        C.SessionSeconds > 1e12 || !FMath::IsFinite(C.BoostUntil) || C.BoostUntil < 0 ||
        !FMath::IsFinite(C.FractionalCash) || C.FractionalCash < 0 || C.FractionalCash >= 1 ||
        C.PendingOfflineCash < 0 || C.PendingOfflineCash > MaxCash ||
        C.OwnedHardware.Num() > 1000 || C.CompletedTasks.Num() > 10000 || C.CollapseEvents.Num() > 10000 ||
        C.GateDeadlines.Num() > 10000 || C.RewardCooldowns.Num() > 32) return false;
    for (const auto& Pair : C.GateDeadlines)
        if (Pair.Key.IsNone() || !FMath::IsFinite(Pair.Value) || Pair.Value < 0 || Pair.Value > 1e12) return false;
    for (const auto& Pair : C.RewardCooldowns)
        if (!FMath::IsFinite(Pair.Value) || Pair.Value < 0 || Pair.Value > 1e12) return false;
    return true;
}
bool UAgencyEconomySubsystem::TickEconomy(float)
{
    const double Now = FPlatformTime::Seconds();
    // Freeze across suspend/hitches; offline gains require an authoritative claim.
    const double Delta = FMath::Clamp(Now - LastMonotonic, 0.0, 1.0);
    LastMonotonic = Now;
    const double BoostedSeconds = FMath::Clamp(State.BoostUntil - State.SessionSeconds, 0.0, Delta);
    State.SessionSeconds += Delta;
    const double Processed = FMath::Min(State.RawData, Delta + BoostedSeconds);
    State.RawData -= Processed; // One cash per data unit; boost consumes proportionally more data.
    State.FractionalCash += Processed;
    const int64 Whole = static_cast<int64>(State.FractionalCash);
    State.FractionalCash -= Whole;
    State.Cash = FMath::Min(MaxCash, State.Cash + Whole);
    SinceSave += Delta;
    if (Whole) OnEconomyChanged.Broadcast();
    if (SinceSave >= 15) { SinceSave = 0; Save(); }
    return true;
}
bool UAgencyEconomySubsystem::IsTaskComplete(FName Id) const { return State.CompletedTasks.Contains(Id); }
bool UAgencyEconomySubsystem::HasEntitlement(FName Id) const { return SessionEntitlements.Contains(Id); }
void UAgencyEconomySubsystem::ReplaceSessionEntitlements(const TSet<FName>& Entitlements)
{
    SessionEntitlements = Entitlements;
    OnEconomyChanged.Broadcast();
}
bool UAgencyEconomySubsystem::TryCompleteTask(FName Id, int64 Reward)
{
    return TryCompleteTaskWithGate(Id, Reward, NAME_None, 0);
}
bool UAgencyEconomySubsystem::TryCompleteTaskWithGate(FName Id, int64 Reward, FName Gate, int32 Seconds)
{
    if (Id.IsNone() || State.CompletedTasks.Contains(Id) || Reward < 0 || Reward > MaxCash ||
        State.Cash > MaxCash - Reward || Seconds < 0 || Seconds > 86400) return false;
    State.CompletedTasks.Add(Id);
    State.Cash += Reward;
    if (!Gate.IsNone() && !State.GateDeadlines.Contains(Gate))
        State.GateDeadlines.Add(Gate, State.SessionSeconds + Seconds);
    Changed();
    return true;
}
bool UAgencyEconomySubsystem::TrySpendCash(int64 Amount)
{
    if (Amount <= 0 || Amount > State.Cash) return false;
    State.Cash -= Amount;
    Changed();
    return true;
}
bool UAgencyEconomySubsystem::TryPurchaseHardware(FName Id)
{
    // Catalog-owned prices; UI cannot supply an arbitrary price.
    if (Id != TEXT("QuantumArray") || State.Tokens < 100 ||
        !IsTaskComplete(TEXT("GarageLease")) || State.OwnedHardware.Contains(Id)) return false;
    // Permanent inventory must be committed by the backend in shipping.
#if UE_BUILD_SHIPPING
    LastError = TEXT("Hardware purchases require the authoritative commerce adapter.");
    return false;
#else
    State.Tokens -= 100;
    State.OwnedHardware.Add(Id);
    Changed();
    return true;
#endif
}
void UAgencyEconomySubsystem::StartGate(FName Id, int32 Seconds)
{
    if (Id.IsNone() || Seconds < 0 || Seconds > 86400 || State.GateDeadlines.Contains(Id)) return;
    State.GateDeadlines.Add(Id, State.SessionSeconds + Seconds);
    Changed();
}
bool UAgencyEconomySubsystem::IsGateReady(FName Id) const
{
    if (Id.IsNone()) return true;
    const double* Deadline = State.GateDeadlines.Find(Id);
    return Deadline && *Deadline <= State.SessionSeconds;
}
double UAgencyEconomySubsystem::GetGateRemaining(FName Id) const
{
    const double* Deadline = State.GateDeadlines.Find(Id);
    return Deadline ? FMath::Max(0.0, *Deadline - State.SessionSeconds) : -1;
}
bool UAgencyEconomySubsystem::TryBypassGate(FName Id)
{
    double* Deadline = State.GateDeadlines.Find(Id);
    if (!Deadline || *Deadline <= State.SessionSeconds || !HasEntitlement(TEXT("QuantumHardwareLicense"))) return false;
    *Deadline = State.SessionSeconds;
    Changed();
    return true;
}
void UAgencyEconomySubsystem::ApplyServerCollapse(FName Id, double Fraction)
{
    if (Id.IsNone() || State.CollapseEvents.Contains(Id) || !FMath::IsFinite(Fraction) || Fraction <= 0) return;
    State.CollapseEvents.Add(Id);
    State.Valuation = FMath::Max(0.0, State.Valuation * (1 - FMath::Clamp(Fraction, 0.0, 0.5)));
    Changed();
}
bool UAgencyEconomySubsystem::CanGrantReward(FName Id) const
{
    if (Id != TEXT("InferenceBoost") && Id != TEXT("OfflineDouble") && Id != TEXT("ThreatSweep")) return false;
    const double* Deadline = State.RewardCooldowns.Find(Id);
    if (Deadline && *Deadline > State.SessionSeconds) return false;
    return Id != TEXT("OfflineDouble") || State.PendingOfflineCash > 0;
}
bool UAgencyEconomySubsystem::GrantReward(FName Id)
{
    if (!CanGrantReward(Id)) return false;
    if (Id == TEXT("InferenceBoost")) State.BoostUntil = State.SessionSeconds + 180;
    if (Id == TEXT("OfflineDouble"))
    {
        if (State.Cash > MaxCash - State.PendingOfflineCash * 2) return false;
        State.Cash += State.PendingOfflineCash * 2;
        State.PendingOfflineCash = 0; // Claim base + bonus exactly once.
    }
    State.RewardCooldowns.Add(Id, State.SessionSeconds + (Id == TEXT("OfflineDouble") ? 1 : 180));
    Changed();
    return true;
}
bool UAgencyEconomySubsystem::CollectOfflineCash()
{
    if (State.PendingOfflineCash <= 0 || State.Cash > MaxCash - State.PendingOfflineCash) return false;
    State.Cash += State.PendingOfflineCash;
    State.PendingOfflineCash = 0;
    Changed();
    return true;
}
void UAgencyEconomySubsystem::Changed() { OnEconomyChanged.Broadcast(); Save(); }
void UAgencyEconomySubsystem::Save()
{
    if (bSaving) { bSaveAgain = true; return; }
    bSaving = true;
    ++State.Revision;
    InFlightSave = NewObject<UAgencySaveGame>(this);
    InFlightSave->State = State; // Immutable snapshot while asynchronous serialization runs.
    FAsyncSaveGameToSlotDelegate Done;
    Done.BindUObject(this, &ThisClass::SaveCompleted);
    UGameplayStatics::AsyncSaveGameToSlot(InFlightSave,
        State.Revision % 2 ? TEXT("AgencyLocal_A") : TEXT("AgencyLocal_B"), 0, Done);
}
void UAgencyEconomySubsystem::SaveCompleted(const FString&, const int32, bool bSuccess)
{
    bSaving = false;
    InFlightSave = nullptr;
    if (!bSuccess) LastError = TEXT("Local save failed; current progress remains in memory.");
    OnSaveFinished.Broadcast(bSuccess);
    if (bSaveAgain) { bSaveAgain = false; Save(); }
}



