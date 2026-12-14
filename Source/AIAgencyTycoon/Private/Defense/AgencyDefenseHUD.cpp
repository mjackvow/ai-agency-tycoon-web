#include "Defense/AgencyDefenseHUD.h"
#include "Defense/AgencyDefenseGameMode.h"
#include "Defense/AgencyDefenseActors.h"
#include "Defense/AgencyCEOPawn.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "Engine/Canvas.h"
#include "Engine/World.h"
#include "Engine/GameInstance.h"
#include "GameFramework/PlayerController.h"

void AAgencyDefenseHUD::DrawHUD()
{
    Super::DrawHUD();
    if (!Canvas || !PlayerOwner) return;
    AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>();
    if (!Mode) return;
    DrawRect(FLinearColor(0.015f, .025f, .05f, .92f), 0.f, 0.f, Canvas->SizeX, 182.f);
    DrawText(TEXT("SERVER ROOM DEFENSE: CYBER STRIKE"), FLinearColor::White, 18.f, 12.f, nullptr, 1.35f);
    DrawText(Mode->StatusMessage, FLinearColor(.4f, .9f, 1.f), 18.f, 42.f);
    UAgencyEconomySubsystem* Economy = GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    DrawText(FString::Printf(TEXT("Wave %d/3  |  Tactical charges %d  |  Cash %lld  |  Valuation %.0f"),
        Mode->WaveNumber, Mode->TacticalCharges, Economy ? static_cast<long long>(Economy->GetCash()) : 0LL,
        Economy ? Economy->GetValuation() : 0.), FLinearColor::White, 18.f, 64.f);
    DrawText(TEXT("WASD / left touch: move   Arrows / right touch: aim   Space: repair nearby   F: firewall   T: turret   R: sweep"),
        FLinearColor(.75f, .8f, .85f), 18.f, 86.f);
    const FName Names[] = { TEXT("Repair"), TEXT("Firewall"), TEXT("Turret"), TEXT("Sweep"), TEXT("Exit") };
    const FString Labels[] = { TEXT("Repair: toggle"), TEXT("Firewall (75)"), TEXT("Turret (120)"), TEXT("Threat sweep"), TEXT("Return to agency") };
    const float ButtonWidth = FMath::Min(160.f, (Canvas->SizeX - 36.f) / 5.f);
    for (int32 Index = 0; Index < 5; ++Index)
    {
        const FVector2D Position(18.f + Index * ButtonWidth, 116.f);
        DrawRect(FLinearColor(.08f, .15f, .22f, 1.f), Position.X, Position.Y, ButtonWidth - 6.f, 42.f);
        DrawText(Labels[Index], FLinearColor::White, Position.X + 6.f, Position.Y + 12.f);
        AddHitBox(Position, FVector2D(ButtonWidth - 6.f, 42.f), Names[Index], true);
    }
    for (const AAgencyServerCabinet* Server : Mode->Servers)
    {
        if (!IsValid(Server)) continue;
        FVector2D Screen;
        if (PlayerOwner->ProjectWorldLocationToScreen(Server->GetActorLocation(), Screen))
            DrawText(FString::Printf(TEXT("%s %.0f"), *Server->ServerId.ToString(), Server->Health),
                     Server->Health < 40.f ? FLinearColor::Red : FLinearColor::Green, Screen.X - 40.f, Screen.Y - 35.f);
    }
    if (AAgencyCEOPawn* CEO = Cast<AAgencyCEOPawn>(PlayerOwner->GetPawn()))
    {
        const FVector Ahead = CEO->GetActorLocation() + FVector(CEO->AimStick.X, -CEO->AimStick.Y, 0.f) * Mode->CellSize;
        FVector2D Screen;
        if (PlayerOwner->ProjectWorldLocationToScreen(Mode->CellToWorld(Mode->WorldToCell(Ahead)), Screen))
            DrawText(TEXT("[ + ]"), FLinearColor::Yellow, Screen.X - 12.f, Screen.Y - 8.f);
        if (CEO->bRepairHeld) DrawText(TEXT("REPAIR ENABLED: stand next to a damaged array"), FLinearColor::Green, 18.f, 162.f);
    }
}

void AAgencyDefenseHUD::NotifyHitBoxClick(FName BoxName)
{
    Super::NotifyHitBoxClick(BoxName);
    AAgencyCEOPawn* CEO = PlayerOwner ? Cast<AAgencyCEOPawn>(PlayerOwner->GetPawn()) : nullptr;
    if (!CEO) return;
    if (BoxName == TEXT("Repair")) CEO->SetRepairHeld(!CEO->bRepairHeld);
    else if (BoxName == TEXT("Firewall")) CEO->DeployFirewall();
    else if (BoxName == TEXT("Turret")) CEO->DeployTurret();
    else if (BoxName == TEXT("Sweep")) CEO->RequestThreatSweep();
    else if (BoxName == TEXT("Exit"))
        if (AAgencyDefenseGameMode* Mode = GetWorld()->GetAuthGameMode<AAgencyDefenseGameMode>()) Mode->ReturnToTycoon();
}
