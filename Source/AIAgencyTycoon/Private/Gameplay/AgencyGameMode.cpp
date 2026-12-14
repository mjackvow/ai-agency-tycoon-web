#include "Gameplay/AgencyGameMode.h"
#include "Gameplay/AgencyFounderCharacter.h"
#include "Gameplay/AgencyPlayerController.h"
#include "Gameplay/AgencyHUD.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "Engine/GameInstance.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/PointLight.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/TextRenderActor.h"
#include "Engine/World.h"
#include "GameFramework/PlayerStart.h"
#include "Materials/MaterialInstanceDynamic.h"

AAgencyGameMode::AAgencyGameMode()
{
    PlayerControllerClass = AAgencyPlayerController::StaticClass();
    HUDClass = AAgencyHUD::StaticClass();
    DefaultPawnClass = AAgencyFounderCharacter::StaticClass();
}

AActor* AAgencyGameMode::ChoosePlayerStart_Implementation(AController* Player)
{
    if (AActor* Start = Super::ChoosePlayerStart_Implementation(Player)) return Start;
    return GetWorld()->SpawnActor<APlayerStart>(FVector(0, -170, 94), FRotator(0, 90, 0));
}

void AAgencyGameMode::StartPlay()
{
    BuildCampaign();
    RefreshCampaignProps();
    Super::StartPlay();
}

void AAgencyGameMode::RefreshCampaignProps()
{
    const auto* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    if (!Economy) return;
    const bool bLegacyBuilt = Economy->IsTaskComplete(TEXT("WireBedroom"));
    const bool bPartsCollected = bLegacyBuilt || Economy->IsTaskComplete(TEXT("CollectParts"));
    const bool bServerBuilt = bLegacyBuilt || Economy->IsTaskComplete(TEXT("AssembleServer"));
    if (AActor* Kit = SalvageKit.Get())
    {
        Kit->SetActorHiddenInGame(bPartsCollected);
        Kit->SetActorEnableCollision(!bPartsCollected);
    }
    if (AActor* Board = InstalledBoard.Get()) Board->SetActorHiddenInGame(!bServerBuilt);
}

const TCHAR* AAgencyGameMode::StationLabel(FName Station)
{
    if (Station == TEXT("PartsShelf")) return TEXT("Salvage shelf");
    if (Station == TEXT("BedroomBench")) return TEXT("Bedroom workbench");
    if (Station == TEXT("BedroomLaptop")) return TEXT("Bedroom laptop");
    if (Station == TEXT("BedroomRack")) return TEXT("Bedroom server rack");
    if (Station == TEXT("GarageDoor")) return TEXT("Garage workshop door");
    if (Station == TEXT("GarageRack")) return TEXT("Garage server rack");
    if (Station == TEXT("GarageTerminal")) return TEXT("Garage terminal");
    if (Station == TEXT("FacilityDoor")) return TEXT("Data center door");
    if (Station == TEXT("FacilityRack")) return TEXT("Data center core rack");
    if (Station == TEXT("FacilityTerminal")) return TEXT("Data center terminal");
    return nullptr;
}

const TCHAR* AAgencyGameMode::RoomLabel(double X)
{
    return X < 400 ? TEXT("01 / THE BEDROOM") :
           X < 1500 ? TEXT("02 / THE GARAGE WORKSHOP") : TEXT("03 / THE DATA CENTER");
}

void AAgencyGameMode::BuildCampaign()
{
    UWorld* World = GetWorld();
    UStaticMesh* Cube = LoadObject<UStaticMesh>(nullptr, TEXT("/Engine/BasicShapes/Cube.Cube"));
    if (!Cube) return;

    const auto Box = [World, Cube](FVector Center, FVector Size, FLinearColor Color, FName Station = NAME_None) -> AStaticMeshActor*
    {
        auto* Actor = World->SpawnActor<AStaticMeshActor>(Center, FRotator::ZeroRotator);
        if (!Actor) return nullptr;
        auto* Mesh = Actor->GetStaticMeshComponent();
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetStaticMesh(Cube);
        Mesh->SetCollisionProfileName(TEXT("BlockAll"));
        Actor->SetActorScale3D(Size / 100.f);
        if (!Station.IsNone()) Actor->Tags.Add(Station);
        if (auto* Material = Mesh->CreateDynamicMaterialInstance(0))
            Material->SetVectorParameterValue(TEXT("Color"), Color);
        return Actor;
    };
    const auto Sign = [World](FVector Location, const TCHAR* Label, float Yaw = -90.f)
    {
        if (auto* Actor = World->SpawnActor<ATextRenderActor>(Location, FRotator(0, Yaw, 0)))
        {
            auto* Text = Actor->GetTextRender();
            Text->SetText(FText::FromString(Label));
            Text->SetHorizontalAlignment(EHTA_Center);
            Text->SetWorldSize(18.f);
        }
    };
    const auto Light = [World](FVector Location, FLinearColor Color)
    {
        if (auto* Actor = World->SpawnActor<APointLight>(Location, FRotator::ZeroRotator))
        {
            auto* Point = Cast<UPointLightComponent>(Actor->GetLightComponent());
            Point->SetMobility(EComponentMobility::Movable);
            Point->SetIntensity(3400.f);
            Point->SetAttenuationRadius(1050.f);
            Point->SetLightColor(Color);
        }
    };

    const FLinearColor Wall(.19f, .24f, .30f), Floor(.16f, .18f, .22f), Dark(.08f, .10f, .13f);
    const FLinearColor Wood(.36f, .21f, .10f), Screen(.07f, .45f, .42f);
    Box(FVector(1250, 0, -10), FVector(3320, 720, 20), Floor);
    Box(FVector(1250, 0, 328), FVector(3320, 720, 16), Wall);
    for (const float Y : {-350.f, 350.f})
        Box(FVector(1250, Y, 160), FVector(3320, 16, 320), Wall);
    for (const float X : {-400.f, 2900.f})
        Box(FVector(X, 0, 160), FVector(16, 700, 320), Wall);

    // Both partition openings run from Y=-290 to -50 and have 240 cm clear height.
    const auto Partition = [&](float X, FName Door)
    {
        Box(FVector(X, -320, 160), FVector(16, 60, 320), Wall);
        Box(FVector(X, 150, 160), FVector(16, 400, 320), Wall);
        Box(FVector(X, -170, 280), FVector(16, 240, 80), Wall);
        Box(FVector(X, -170, 120), FVector(14, 240, 240), FLinearColor(.22f, .32f, .40f), Door);
        Sign(FVector(X - 12, -170, 280), StationLabel(Door), 180.f);
    };
    Partition(400, TEXT("GarageDoor"));
    Partition(1500, TEXT("FacilityDoor"));

    const auto Desk = [&](float X, float Y, FName Station, FLinearColor Top)
    {
        Box(FVector(X, Y, 76), FVector(155, 75, 8), Top, Station);
        for (const float Side : {-65.f, 65.f})
            Box(FVector(X + Side, Y, 36), FVector(9, 58, 72), Dark, Station);
    };
    const auto Rack = [&](float X, float Y, FName Station)
    {
        Box(FVector(X, Y, 93), FVector(66, 76, 186), Dark, Station);
        for (int32 Slot = 0; Slot < 6; ++Slot)
        {
            const float Z = 27.f + Slot * 25.f;
            Box(FVector(X, Y - 39, Z), FVector(56, 3, 16), Floor, Station);
            Box(FVector(X + 19, Y - 42, Z), FVector(8, 3, 4), Screen, Station);
        }
    };
    const auto Terminal = [&](float X, float Y, FName Station)
    {
        Desk(X, Y, Station, Wood);
        Box(FVector(X, Y - 15, 82), FVector(42, 26, 4), Dark, Station);
        Box(FVector(X, Y, 107), FVector(49, 8, 49), Screen, Station);
        Sign(FVector(X, Y, 205), StationLabel(Station));
    };

    // Bedroom: the desk is visible from spawn; salvaged hardware is off to its left.
    Terminal(0, 170, TEXT("BedroomLaptop"));
    Desk(-190, 180, TEXT("BedroomBench"), Wood);
    Box(FVector(-190, 175, 105), FVector(57, 48, 50), Dark, TEXT("BedroomBench"));
    InstalledBoard = Box(FVector(-190, 150, 105), FVector(40, 4, 32), Screen);
    if (AActor* Board = InstalledBoard.Get()) Board->SetActorEnableCollision(false);
    Sign(FVector(-190, 180, 205), StationLabel(TEXT("BedroomBench")));
    Box(FVector(-285, 15, 43), FVector(115, 54, 86), Wood, TEXT("PartsShelf"));
    SalvageKit = Box(FVector(-285, 15, 97), FVector(67, 36, 22), FLinearColor(.36f, .46f, .24f), TEXT("PartsShelf"));
    Sign(FVector(-285, 15, 176), StationLabel(TEXT("PartsShelf")));
    Rack(225, 190, TEXT("BedroomRack"));
    Sign(FVector(225, 190, 225), StationLabel(TEXT("BedroomRack")));
    Box(FVector(-278, -230, 24), FVector(150, 196, 48), FLinearColor(.25f, .34f, .48f));
    Box(FVector(-278, -298, 54), FVector(94, 41, 12), FLinearColor(.76f, .77f, .73f));

    // Garage: a work row on one side, a clear route through the south aisle.
    Terminal(690, 165, TEXT("GarageTerminal"));
    Rack(970, 190, TEXT("GarageRack"));
    Rack(1080, 190, TEXT("GarageRack"));
    Sign(FVector(1025, 190, 225), StationLabel(TEXT("GarageRack")));
    Desk(1290, 170, NAME_None, Dark);

    // Data center: repeated rack rows on either side of the approach to operations.
    for (const float X : {1730.f, 1900.f, 2070.f, 2240.f, 2410.f, 2580.f, 2750.f})
    {
        Rack(X, 205, X == 2240.f ? FName(TEXT("FacilityRack")) : NAME_None);
        if (X < 2410.f) Rack(X, -245, NAME_None);
    }
    Sign(FVector(2240, 205, 225), StationLabel(TEXT("FacilityRack")));
    Terminal(2700, -185, TEXT("FacilityTerminal"));

    Light(FVector(0, 0, 295), FLinearColor(1.f, .82f, .63f));
    Light(FVector(760, 0, 295), FLinearColor(.88f, .93f, 1.f));
    Light(FVector(1220, 0, 295), FLinearColor(.88f, .93f, 1.f));
    for (const float X : {1700.f, 2150.f, 2600.f})
        Light(FVector(X, 0, 295), FLinearColor(.65f, .86f, 1.f));
}
