#pragma once

#include "CoreMinimal.h"
#include "GameFramework/HUD.h"
#include "AgencyDefenseHUD.generated.h"

/** Minimal native diagnostics/control HUD. Replace visually with UMG for shipping. */
UCLASS()
class AIAGENCYTYCOON_API AAgencyDefenseHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
    virtual void NotifyHitBoxClick(FName BoxName) override;
};
