#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "AgencyGameMode.generated.h"

UCLASS()
class AIAGENCYTYCOON_API AAgencyGameMode : public AGameModeBase
{
    GENERATED_BODY()

public:
    AAgencyGameMode();
    virtual void StartPlay() override;
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    static const TCHAR* StationLabel(FName Station);
    static const TCHAR* RoomLabel(double X);
    void RefreshCampaignProps();

private:
    void BuildCampaign();
    TWeakObjectPtr<AActor> SalvageKit;
    TWeakObjectPtr<AActor> InstalledBoard;
};
