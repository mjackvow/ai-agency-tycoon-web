#include "Gameplay/AgencyGameMode.h"
#include "Gameplay/AgencyFounderCharacter.h"
#include "Gameplay/AgencyPlayerController.h"
#include "Gameplay/AgencyHUD.h"
#include "Gameplay/AgencyToDoComponent.h"
#include "Gameplay/AgencySpatialRules.h"
#include "Materials/MaterialInterface.h"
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
    PrimaryActorTick.bCanEverTick = true;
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

bool AAgencyGameMode::OpenCampaignDoor(FName Door)
{
    auto* Motion = Doors.Find(Door);
    if (!Motion || !Motion->Panel.IsValid()) return false;

    const FName Unlock = Door == TEXT("GarageDoor") ? FName(TEXT("GarageLease")) : FName(TEXT("FacilityDeal"));
    const auto* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    if (!Economy || !Economy->IsTaskComplete(Unlock)) return false;

    Motion->bOpening = true;
    return true;
}

void AAgencyGameMode::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    for (auto& Pair : Doors)
    {
        auto& Motion = Pair.Value;
        AActor* Panel = Motion.Panel.Get();
        if (!Panel || !Motion.bOpening || Motion.Progress >= 1.f) continue;
        Motion.Progress = FMath::Min(1.f, Motion.Progress + DeltaSeconds / AgencySpatial::DoorSeconds);
        const float T = Motion.Progress;
        // The panel retracts into the thick service pocket on the positive-Y side.
        Panel->SetActorLocation(Motion.Closed + FVector(0, AgencySpatial::DoorOffset(T), 0), false);
        if (T >= 1.f)
        {
            Panel->SetActorEnableCollision(false);
            Panel->SetActorHiddenInGame(true);
        }
    }

    const auto* PC = Cast<AAgencyPlayerController>(GetWorld()->GetFirstPlayerController());
    if (!PC || !PC->ToDo || !PC->GetPawn()) return;
    const FName NextTask = PC->GetNextTask();
    if (NextTask != ObservedTask)
    {
        ObservedTask = NextTask;
        RefreshCampaignProps();
    }
    const auto* Row = PC->ToDo->FindTask(NextTask);
    FName Target = Row ? Row->StationTag : NAME_None;
    const double X = PC->GetPawn()->GetActorLocation().X;
    const auto Detour = [&](FName Id)
    {
        const auto* Motion = Doors.Find(Id);
        return Motion && Motion->Progress < 1.f;
    };
    if (X < 400 && (Target == TEXT("GarageRack") || Target == TEXT("GarageTerminal")
        || Target == TEXT("FacilityRack") || Target == TEXT("FacilityTerminal")) && Detour(TEXT("GarageDoor")))
        Target = TEXT("GarageDoor");
    else if (X < 1500 && (Target == TEXT("FacilityRack") || Target == TEXT("FacilityTerminal"))
        && Detour(TEXT("FacilityDoor")))
        Target = TEXT("FacilityDoor");

    if (Target != ActiveBeacon)
    {
        if (const auto* Previous = ObjectiveBeacons.Find(ActiveBeacon))
            if (AActor* Actor = Previous->Get()) Actor->SetActorHiddenInGame(true);
        ActiveBeacon = Target;
        if (const auto* Next = ObjectiveBeacons.Find(ActiveBeacon))
            if (AActor* Actor = Next->Get()) Actor->SetActorHiddenInGame(false);
    }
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
    for (const auto& Pair : PoweredProps)
        if (AActor* Actor = Pair.Value.Get()) Actor->SetActorHiddenInGame(!Economy->IsTaskComplete(Pair.Key));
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

    UMaterialInterface* BaseMaterial = LoadObject<UMaterialInterface>(nullptr,
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    TMap<uint32, UMaterialInstanceDynamic*> Materials;
    const auto Box = [this, World, Cube, BaseMaterial, &Materials](FVector Center, FVector Size, FLinearColor Color, FName Station = NAME_None) -> AStaticMeshActor*
    {
        auto* Actor = World->SpawnActor<AStaticMeshActor>(Center, FRotator::ZeroRotator);
        if (!Actor) return nullptr;
        auto* Mesh = Actor->GetStaticMeshComponent();
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetStaticMesh(Cube);
        Mesh->SetCollisionProfileName(TEXT("BlockAll"));
        Actor->SetActorScale3D(Size / 100.f);
        if (!Station.IsNone()) Actor->Tags.Add(Station);
        auto*& SharedMaterial = Materials.FindOrAdd(Color.ToFColor(false).DWColor());
        if (!SharedMaterial)
        {
            SharedMaterial = UMaterialInstanceDynamic::Create(BaseMaterial ? BaseMaterial : Mesh->GetMaterial(0), this);
            if (SharedMaterial) SharedMaterial->SetVectorParameterValue(TEXT("Color"), Color);
        }
        if (SharedMaterial) Mesh->SetMaterial(0, SharedMaterial);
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
    const auto Light = [World](FVector Location, FLinearColor Color, float Intensity, float Radius)
    {
        if (auto* Actor = World->SpawnActor<APointLight>(Location, FRotator::ZeroRotator))
        {
            auto* Point = Cast<UPointLightComponent>(Actor->GetLightComponent());
            Point->SetMobility(EComponentMobility::Movable);
            Point->SetIntensity(Intensity);
            Point->SetAttenuationRadius(Radius);
            Point->SetCastShadows(false);
            Point->SetLightColor(Color);
        }
    };

    const FLinearColor Wall(.19f, .24f, .30f), Floor(.16f, .18f, .22f), Dark(.08f, .10f, .13f);
    const FLinearColor Wood(.36f, .21f, .10f), Screen(.07f, .45f, .42f);
    Box(FVector(0, 0, -10), FVector(800, 720, 20), FLinearColor(.22f, .16f, .12f));
    Box(FVector(950, 0, -10), FVector(1100, 720, 20), FLinearColor(.25f, .27f, .26f));
    Box(FVector(2200, 0, -10), FVector(1400, 720, 20), Floor);
    Box(FVector(1250, 0, 328), FVector(3320, 720, 16), Wall);
    for (const float Y : {-350.f, 350.f})
        Box(FVector(1250, Y, 160), FVector(3320, 16, 320), Wall);
    for (const float X : {-400.f, 2900.f})
        Box(FVector(X, 0, 160), FVector(16, 700, 320), Wall);

    const auto Detail = [&](FVector Location, FVector Size, FLinearColor Color)
    {
        auto* Actor = Box(Location, Size, Color);
        if (Actor) Actor->SetActorEnableCollision(false);
    };
    const auto Beacon = [&](FName Station, FVector Location)
    {
        auto* Actor = Box(Location, FVector(37, 10, 5), FLinearColor(.26f, .94f, .65f));
        if (!Actor) return;
        Actor->SetActorEnableCollision(false);
        Actor->SetActorHiddenInGame(true);
        ObjectiveBeacons.Add(Station, Actor);
    };
    const auto Powered = [&](FName RequiredTask, FVector Location)
    {
        auto* Actor = Box(Location, FVector(30, 5, 7), FLinearColor(.27f, .95f, .75f));
        if (!Actor) return;
        Actor->SetActorEnableCollision(false);
        Actor->SetActorHiddenInGame(true);
        PoweredProps.Add(RequiredTask, Actor);
    };
    const auto MarkStation = [&](float X, float Y, float Z, FName Station, float Yaw = -90.f)
    {
        Sign(FVector(X, Y, Z), StationLabel(Station), Yaw);
        Beacon(Station, FVector(X, Y - 8, Z - 24));
    };

    // Both partition openings run from Y=-290 to -50 and have 240 cm clear height.
    const auto Partition = [&](float X, FName Door)
    {
        using namespace AgencySpatial;
        const float Left = -350.f;
        const float Right = 350.f;
        Box(FVector(X, (Left + DoorLowerY) / 2.f, 160), FVector(16, DoorLowerY - Left, 320), Wall);
        Box(FVector(X, (Right + DoorUpperY) / 2.f, 160), FVector(26, Right - DoorUpperY, 320), Wall);
        Box(FVector(X, DoorCenterY, (320.f + DoorHeight) / 2.f), FVector(16, DoorWidth, 320.f - DoorHeight), Wall);
        const FVector Closed(X, DoorCenterY, DoorHeight / 2.f);
        if (auto* Panel = Box(Closed, FVector(12, DoorWidth, DoorHeight), FLinearColor(.20f, .29f, .34f), Door))
        {
            auto& Motion = Doors.Add(Door);
            Motion.Panel = Panel;
            Motion.Closed = Closed;
        }
        // The trims sit completely outside the 240 cm navigation opening.
        for (const float Side : {-296.f, -44.f})
            Detail(FVector(X - 3, Side, 120), FVector(28, 12, 240), Dark);
        Detail(FVector(X - 3, -170, 245), FVector(28, 264, 10), Dark);
        MarkStation(X - 23, -170, 281, Door, 180.f);
    };
    Partition(400, TEXT("GarageDoor"));
    Partition(1500, TEXT("FacilityDoor"));

    UStaticMesh* LaptopModel = LoadObject<UStaticMesh>(nullptr,
        TEXT("/Game/Art/Episode01/Hardware/SM_BedroomLaptop.SM_BedroomLaptop"), nullptr, LOAD_NoWarn);
    UStaticMesh* RackModel = LoadObject<UStaticMesh>(nullptr,
        TEXT("/Game/Art/Episode02/Hardware/SM_RetroServerShell.SM_RetroServerShell"), nullptr, LOAD_NoWarn);
    const auto PlaceModel = [World](UStaticMesh* Asset, FVector Center, FVector Target, float Bottom)
    {
        if (!Asset) return false;
        const FBox Bounds = Asset->GetBoundingBox();
        const auto Span = Bounds.GetSize();
        if (Span.X <= 0 || Span.Y <= 0 || Span.Z <= 0) return false;
        const FVector Scale(Target.X / Span.X, Target.Y / Span.Y, Target.Z / Span.Z);
        const FVector Pivot(Bounds.GetCenter().X, Bounds.GetCenter().Y, Bounds.Min.Z);
        const FVector Origin(Center.X, Center.Y, Bottom);
        auto* Actor = World->SpawnActor<AStaticMeshActor>(Origin - Pivot * Scale, FRotator::ZeroRotator);
        if (!Actor) return false;
        auto* Mesh = Actor->GetStaticMeshComponent();
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetStaticMesh(Asset);
        Actor->SetActorScale3D(Scale);
        Actor->SetActorEnableCollision(false); // Keep the station's deliberate collision and targeting.
        return true;
    };

    const auto Desk = [&](float X, float Y, FName Station, FLinearColor Top)
    {
        Box(FVector(X, Y, 76), FVector(155, 75, 8), Top, Station);
        for (const float Side : {-65.f, 65.f})
            Box(FVector(X + Side, Y, 36), FVector(9, 58, 72), Dark, Station);
    };
    const auto Rack = [&](float X, float Y, FName Station)
    {
        auto* Hull = Box(FVector(X, Y, 93), FVector(66, 76, 186), Dark, Station);
        if (Hull && PlaceModel(RackModel, FVector(X, Y, 0), FVector(66, 76, 186), 0))
            Hull->SetActorHiddenInGame(true); // Hidden query hull is kept for interactions and player clearance.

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
        const bool bLaptop = Station == TEXT("BedroomLaptop")
            && PlaceModel(LaptopModel, FVector(X, Y - 10, 0), FVector(44, 36, 30), 80.f);
        auto* Keys = Box(FVector(X, Y - 15, 82), FVector(42, 26, 4), Dark, Station);
        auto* Display = Box(FVector(X, Y + (bLaptop ? 8 : 0), bLaptop ? 96 : 107),
            bLaptop ? FVector(44, 4, 30) : FVector(49, 8, 49), Screen, Station);
        if (bLaptop)
        {
            if (Keys) Keys->SetActorHiddenInGame(true);
            if (Display) Display->SetActorHiddenInGame(true);
        }
        else Detail(FVector(X, Y - 4.5, 111), FVector(37, 1, 27), FLinearColor(.12f, .26f, .27f));
        MarkStation(X, Y, 205, Station);
    };

    // Bedroom: the desk is visible from spawn; salvaged hardware is off to its left.
    Terminal(0, 170, TEXT("BedroomLaptop"));
    Desk(-190, 180, TEXT("BedroomBench"), Wood);
    Box(FVector(-190, 175, 105), FVector(57, 48, 50), Dark, TEXT("BedroomBench"));
    InstalledBoard = Box(FVector(-190, 150, 105), FVector(40, 4, 32), Screen);
    if (AActor* Board = InstalledBoard.Get()) Board->SetActorEnableCollision(false);
    MarkStation(-190, 180, 205, TEXT("BedroomBench"));
    Box(FVector(-285, 15, 43), FVector(115, 54, 86), Wood, TEXT("PartsShelf"));
    SalvageKit = Box(FVector(-285, 15, 97), FVector(67, 36, 22), FLinearColor(.36f, .46f, .24f), TEXT("PartsShelf"));
    MarkStation(-285, 15, 176, TEXT("PartsShelf"));
    Rack(225, 190, TEXT("BedroomRack"));
    MarkStation(225, 190, 225, TEXT("BedroomRack"));
    Box(FVector(-278, -230, 24), FVector(150, 196, 48), FLinearColor(.25f, .34f, .48f));
    Box(FVector(-278, -298, 54), FVector(94, 41, 12), FLinearColor(.76f, .77f, .73f));

    // Garage: a work row on one side, a clear route through the south aisle.
    Terminal(690, 165, TEXT("GarageTerminal"));
    Rack(970, 190, TEXT("GarageRack"));
    Rack(1080, 190, TEXT("GarageRack"));
    MarkStation(1025, 190, 225, TEXT("GarageRack"));
    Desk(1290, 170, NAME_None, Dark);

    // Data center: repeated rack rows on either side of the approach to operations.
    for (const float X : {1730.f, 1900.f, 2070.f, 2240.f, 2410.f, 2580.f, 2750.f})
    {
        Rack(X, 205, X == 2240.f ? FName(TEXT("FacilityRack")) : NAME_None);
        if (X < 2410.f) Rack(X, -245, NAME_None);
    }
    MarkStation(2240, 205, 225, TEXT("FacilityRack"));
    Terminal(2700, -185, TEXT("FacilityTerminal"));

    // Hardware status is driven by the existing save-backed milestones.
    Powered(TEXT("WireBedroom"), FVector(-190, 150, 121));
    Powered(TEXT("RackNetwork"), FVector(225, 147, 173));
    Powered(TEXT("GarageUplink"), FVector(970, 147, 173));
    Powered(TEXT("FacilityCommission"), FVector(2240, 162, 173));
    Powered(TEXT("DataCenterOwnership"), FVector(2700, -192, 129));

    // Readable physical routes, fixtures and room silhouettes on the production camera.
    Detail(FVector(-252, -167, 1), FVector(235, 220, 2), FLinearColor(.25f, .33f, .34f));
    for (const float X : {560.f, 1350.f})
    {
        Detail(FVector(X, 337, 160), FVector(170, 9, 102), Dark);
        for (const float Z : {130.f, 160.f, 190.f})
            Detail(FVector(X, 329, Z), FVector(144, 4, 3), FLinearColor(.55f, .60f, .55f));
    }
    for (const float Y : {-265.f, -72.f})
        Detail(FVector(950, Y, 1), FVector(1064, 7, 2), FLinearColor(.75f, .46f, .12f));
    for (const float Y : {-104.f, 105.f})
        Detail(FVector(2200, Y, 1), FVector(1352, 6, 2), FLinearColor(.16f, .64f, .73f));

    const auto Fixture = [&](float X, float Y, FLinearColor Color, float Intensity, float Radius)
    {
        Detail(FVector(X, Y, 315), FVector(130, 29, 10), Dark);
        Detail(FVector(X, Y, 307), FVector(112, 20, 6), Color);
        Light(FVector(X, Y, 294), Color, Intensity, Radius);
    };
    Fixture(0, 0, FLinearColor(1.f, .78f, .55f), 3800.f, 720.f);
    Fixture(760, 0, FLinearColor(.89f, .94f, 1.f), 3200.f, 690.f);
    Fixture(1220, 0, FLinearColor(.89f, .94f, 1.f), 3200.f, 690.f);
    for (const float X : {1700.f, 2150.f, 2600.f})
        Fixture(X, 0, FLinearColor(.65f, .86f, 1.f), 3600.f, 660.f);
}
