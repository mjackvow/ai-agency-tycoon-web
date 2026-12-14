#include "Gameplay/AgencyHUD.h"
#include "Gameplay/AgencyGameMode.h"
#include "GameFramework/Pawn.h"
#include "Gameplay/AgencyPlayerController.h"
#include "Gameplay/AgencyToDoComponent.h"
#include "MiniGames/NegotiationMiniGame.h"
#include "MiniGames/NetworkMiniGame.h"
#include "Economy/AgencyEconomySubsystem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameInstance.h"

namespace AgencyUI
{
    const FLinearColor Back(.025f,.035f,.065f,.96f);
    const FLinearColor Card(.065f,.09f,.14f,1.f);
    const FLinearColor Accent(.3f,.95f,.78f,1.f);
    const FLinearColor Muted(.5f,.6f,.7f,1.f);
}
void AAgencyHUD::Text(const FString& Value, float X, float Y, float Size, FLinearColor Color)
{
    DrawText(Value, Color, X * UIScale, Y * UIScale, GEngine->GetMediumFont(), Size * UIScale, false);
}
void AAgencyHUD::Panel(float X, float Y, float W, float H, FLinearColor Color) { DrawRect(Color, X * UIScale, Y * UIScale, W * UIScale, H * UIScale); }
void AAgencyHUD::Button(FName Name, const FString& Value, float X, float Y, float W, float H, bool bEnabled)
{
    Panel(X,Y,W,H,AgencyUI::Card); Text(Value,X+14,Y+12,.9f,bEnabled ? AgencyUI::Accent : AgencyUI::Muted);
    if (bEnabled) AddHitBox(FVector2D(X,Y)*UIScale,FVector2D(W,H)*UIScale,Name,true);
}
void AAgencyHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* PC = Cast<AAgencyPlayerController>(PlayerOwner);
    if (!Canvas || !PC || !PC->ToDo) return;
    UIScale = FMath::Min(Canvas->SizeX / 1280.f, Canvas->SizeY / 800.f);
    const auto* Economy = PC->GetGameInstance()->GetSubsystem<UAgencyEconomySubsystem>();
    if (!PC->ToDo->IsBusy())
    {
        const float CenterX = Canvas->SizeX / (2.f * UIScale);
        const float CenterY = Canvas->SizeY / (2.f * UIScale);
        const float Bottom = Canvas->SizeY / UIScale;
        const double X = PC->GetPawn() ? PC->GetPawn()->GetActorLocation().X : 0.0;
        Panel(22,22,1030,122,AgencyUI::Back);
        Text(AAgencyGameMode::RoomLabel(X),40,34,1.1f,AgencyUI::Accent);
        if (Economy) Text(FString::Printf(TEXT("Cash %lld"), static_cast<long long>(Economy->GetCash())),850,37,.85f);
        const FName Task = PC->GetNextTask();
        if (const auto* Row = PC->ToDo->FindTask(Task))
        {
            const TCHAR* Station = AAgencyGameMode::StationLabel(Row->StationTag);
            Text(Row->Title.ToString(),40,65,1.05f);
            FString Route = Station ? FString::Printf(TEXT("Go to: %s"), Station) : FString();
            if (Row->Episode == 2 && X < 400) Route = TEXT("Go through the garage workshop door on the east wall.");
            else if (Row->Episode == 3 && X < 1500) Route = TEXT("Go through the data center door beyond the workshop.");
            if (PC->ToDo->GetTaskStatus(Task) == EAgencyTaskStatus::Waiting && Economy)
                Route = FString::Printf(TEXT("Pilot deploying: %.0fs remaining"), Economy->GetGateRemaining(Row->RequiredGate));
            Text(Route,40,94,.86f,AgencyUI::Accent);
            Text(Row->Story.ToString(),40,118,.78f,AgencyUI::Muted);
        }
        else
        {
            Text(TEXT("You own the data center."),40,68,1.25f);
            Text(TEXT("From salvaged parts to your own infrastructure. The facility is yours to explore."),40,102,.85f,AgencyUI::Muted);
        }
        Panel(CenterX - 6,CenterY - 1,12,2,AgencyUI::Accent);
        Panel(CenterX - 1,CenterY - 6,2,12,AgencyUI::Accent);
        if (const TCHAR* Focus = AAgencyGameMode::StationLabel(PC->GetFocusedStation()))
        {
            Panel(CenterX - 180,CenterY + 24,360,39,AgencyUI::Back);
            Text(FString::Printf(TEXT("[E]  %s"),Focus),CenterX - 160,CenterY + 34,.9f);
        }
        Panel(22,Bottom - 80,1030,58,AgencyUI::Back);
        Text(TEXT("WASD Move  /  Mouse Look  /  E Interact  /  C Cyber Strike"),40,Bottom - 69,.84f,AgencyUI::Muted);
        Text(PC->ToDo->StatusMessage.Left(112),40,Bottom - 45,.8f);
        return;
    }

    Panel(18,18,1244,764,AgencyUI::Back);
    Text(TEXT("AI AGENCY TYCOON"),38,36,1.7f,AgencyUI::Accent);
    Text(PC->ToDo->StatusMessage.Left(118),40,120,.78f);
    if (auto* Network = Cast<ANetworkMiniGame>(PC->ToDo->ActiveMiniGame))
    {
        Text(TEXT("CONNECT BOTH CLIENT ENDPOINTS"),40,180,1.1f,AgencyUI::Accent);
        Text(TEXT("Rotate wires. Every open port needs a matching connection."),40,214,.85f);
        Text(TEXT("Click a tile, or use arrow keys and Space. Esc cancels."),40,242,.8f,AgencyUI::Muted);
        const float X0=400.f,Y0=300.f,Cell=82.f;
        for (int32 Index=0; Index<Network->Ports.Num(); ++Index)
        {
            const float X=X0+(Index%4)*Cell,Y=Y0+(Index/4)*Cell;
            const int32 Mask=Network->Ports[Index];
            Panel(X+2,Y+2,Cell-4,Cell-4,Index==PC->SelectedNetworkCell ? FLinearColor(.12f,.22f,.28f,1) : AgencyUI::Card);
            if (Mask)
            {
                const FVector2D Center(X+Cell*.5f,Y+Cell*.5f);
                const FVector2D End[] = {FVector2D(Center.X,Y+4),FVector2D(X+Cell-4,Center.Y),FVector2D(Center.X,Y+Cell-4),FVector2D(X+4,Center.Y)};
                for(int32 D=0;D<4;++D) if(Mask&(1<<D)) DrawLine(Center.X*UIScale,Center.Y*UIScale,End[D].X*UIScale,End[D].Y*UIScale,AgencyUI::Accent,5.f*UIScale);
                AddHitBox(FVector2D(X,Y)*UIScale,FVector2D(Cell,Cell)*UIScale,FName(*FString::Printf(TEXT("Cell_%d"),Index)),true);
            }
        }
        Text(TEXT("DATA >"),290,410,.9f,AgencyUI::Accent);
        Text(TEXT("> CLIENT A"),744,410,.9f,AgencyUI::Accent);
        Text(TEXT("> CLIENT B"),744,574,.9f,AgencyUI::Accent);
        Text(FString::Printf(TEXT("%.0fs remaining  |  %d rotations"),Network->RemainingSeconds,Network->RotationsMade),40,650,.9f);
        Button(TEXT("Cancel"),TEXT("Cancel activity"),40,706,220,48);
    }
    else if (auto* Negotiation = Cast<ANegotiationMiniGame>(PC->ToDo->ActiveMiniGame))
    {
        Text(TEXT("FIND A DEAL THAT HOLDS"),40,184,1.2f,AgencyUI::Accent);
        Text(TEXT("Tilt with A / D or hold the buttons. Keep the marker slow inside the green band."),40,230,.9f);
        const float X=140.f,Y=340.f,W=1000.f;
        Panel(X,Y,W,28,AgencyUI::Card);
        const float TargetX=X+(Negotiation->TargetCenter-Negotiation->TargetHalfWidth+1.f)*.5f*W;
        Panel(TargetX,Y,Negotiation->TargetHalfWidth*W,28,FLinearColor(.12f,.5f,.36f,1));
        Panel(X+(Negotiation->Position+1.f)*.5f*W-5,Y-10,10,48,FLinearColor::White);
        Text(TEXT("CLIENT VALUE"),140,390,.8f,AgencyUI::Muted); Text(TEXT("DELIVERY CAPACITY"),940,390,.8f,AgencyUI::Muted);
        Text(FString::Printf(TEXT("Stable %.1f / %.1fs  |  %.0fs left  |  instability %.0f%%"),Negotiation->HoldSeconds,Negotiation->RequiredHoldSeconds,Negotiation->RemainingSeconds,Negotiation->Instability*100.f),350,460,1.f);
        Button(TEXT("TiltLeft"),TEXT("HOLD: TILT LEFT"),250,540,300,90);
        Button(TEXT("TiltRight"),TEXT("HOLD: TILT RIGHT"),730,540,300,90);
        Button(TEXT("Cancel"),TEXT("Cancel activity"),40,706,220,48);
    }
    else
    {
        Text(TEXT("Opening activity..."),40,180,1.f,AgencyUI::Accent);
        Button(TEXT("Cancel"),TEXT("Cancel activity"),40,706,220,48);
    }
}
void AAgencyHUD::NotifyHitBoxClick(FName BoxName)
{
    Super::NotifyHitBoxClick(BoxName);
    auto* PC=Cast<AAgencyPlayerController>(PlayerOwner); if(!PC || !PC->ToDo) return;
    const FString Name=BoxName.ToString();
    if(Name.StartsWith(TEXT("Cell_"))) { if(auto* Network=Cast<ANetworkMiniGame>(PC->ToDo->ActiveMiniGame)) Network->SelectCell(FCString::Atoi(*Name.Mid(5))); }
    else if(BoxName==TEXT("Cancel")) { PC->SetNegotiationTilt(0.f); PC->ToDo->CancelTask(); }
    else if(BoxName==TEXT("TiltLeft")) PC->SetNegotiationTilt(-1.f);
    else if(BoxName==TEXT("TiltRight")) PC->SetNegotiationTilt(1.f);
}
void AAgencyHUD::NotifyHitBoxRelease(FName BoxName)
{
    Super::NotifyHitBoxRelease(BoxName);
    if(auto* PC=Cast<AAgencyPlayerController>(PlayerOwner)) PC->SetNegotiationTilt(0.f);
}
