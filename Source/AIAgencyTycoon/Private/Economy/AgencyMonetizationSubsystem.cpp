#include "Economy/AgencyMonetizationSubsystem.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "Engine/GameInstance.h"

bool UAgencyMonetizationSubsystem::CanRequestReward(FName Placement) const
{
    const auto* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    return !bPending && Economy && Economy->CanGrantReward(Placement);
}
void UAgencyMonetizationSubsystem::RequestReward(FName Placement)
{
    auto Fail = [this, Placement](const FString& Why) {
        bPending = false; LastError = Why; OnRewardFailed.Broadcast(Placement, Why);
    };
    if (!CanRequestReward(Placement)) { Fail(TEXT("Reward is unavailable or cooling down.")); return; }
    bPending = true;
    auto* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    // No-ads owns the same benefit/cooldown, not an unlimited alternative economy.
    bool bAuthorized = Economy->HasEntitlement(TEXT("NoAdsSubscription")) ||
        Economy->HasEntitlement(TEXT("NoAdsLifetime"));
#if !UE_BUILD_SHIPPING
    bAuthorized = bAuthorized || bEnableDevelopmentMock;
#endif
    if (!bAuthorized)
    {
        Fail(TEXT("Connect ad server-side verification and store receipt adapters."));
        return;
    }
    // SDK completion alone must never enter this grant path in production.
    const bool bGranted = Economy->GrantReward(Placement);
    bPending = false;
    if (bGranted) { LastError.Reset(); OnRewardGranted.Broadcast(Placement); }
    else Fail(TEXT("Reward was already consumed."));
}

