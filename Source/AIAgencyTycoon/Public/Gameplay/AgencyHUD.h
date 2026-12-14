#pragma once
#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "AgencyHUD.generated.h"

/** Native playable diagnostic UI. Replace its visuals with UMG without changing game rules. */
UCLASS()
class AIAGENCYTYCOON_API AAgencyHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
    virtual void NotifyHitBoxClick(FName BoxName) override;
    virtual void NotifyHitBoxRelease(FName BoxName) override;
private:
    float UIScale = 1.f;
    void Text(const FString& Value, float X, float Y, float Size = 1.f, FLinearColor Color = FLinearColor::White);
    void Panel(float X, float Y, float W, float H, FLinearColor Color);
    void Button(FName Name, const FString& Value, float X, float Y, float W, float H, bool bEnabled = true);
};
