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
    virtual void Tick(float DeltaSeconds) override;
    bool OpenCampaignDoor(FName Door);
    virtual AActor* ChoosePlayerStart_Implementation(AController* Player) override;
    static const TCHAR* StationLabel(FName Station);
    static const TCHAR* RoomLabel(double X);
    void RefreshCampaignProps();

private:
    void BuildCampaign();
    struct FDoorMotion
    {
        TWeakObjectPtr<AActor> Panel;
        FVector Closed = FVector::ZeroVector;
        float Progress = 0.f;
        bool bOpening = false;
    };

    TMap<FName, FDoorMotion> Doors;
    TMap<FName, TWeakObjectPtr<AActor>> ObjectiveBeacons;
    FName ActiveBeacon;
    FName ObservedTask;
    TMap<FName, TWeakObjectPtr<AActor>> PoweredProps;
    TWeakObjectPtr<AActor> SalvageKit;
    TWeakObjectPtr<AActor> InstalledBoard;
};
