#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Pawn.h"
#include "AgencyCEOPawn.generated.h"

class USphereComponent;
class UStaticMeshComponent;
class UCameraComponent;
class UFloatingPawnMovement;

/** Analog setters are ready for UMG/Enhanced Input; native touch also works without assets. */
UCLASS(Blueprintable)
class AIAGENCYTYCOON_API AAgencyCEOPawn : public APawn
{
    GENERATED_BODY()
public:
    AAgencyCEOPawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;
    UFUNCTION(BlueprintCallable) void SetMoveStick(FVector2D Value);
    UFUNCTION(BlueprintCallable) void SetAimStick(FVector2D Value);
    UFUNCTION(BlueprintCallable) void SetRepairHeld(bool bHeld) { bRepairHeld = bHeld; }
    UFUNCTION(BlueprintCallable) void DeployFirewall();
    UFUNCTION(BlueprintCallable) void DeployTurret();
    UFUNCTION(BlueprintCallable) void RequestThreatSweep();
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FVector2D MoveStick = FVector2D::ZeroVector;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FVector2D AimStick = FVector2D(1.f, 0.f);
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) bool bRepairHeld = false;
    UPROPERTY(VisibleAnywhere) TObjectPtr<USphereComponent> Collision;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Mesh;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Camera;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UFloatingPawnMovement> Movement;
private:
    void PollNativeInput();
    bool bTouchActive[2] = {false, false};
    bool bTouchLeft[2] = {false, false};
    FVector2D TouchOrigins[2];
    FVector2D ExternalMove = FVector2D::ZeroVector;
    FVector2D ExternalAim = FVector2D(1.f, 0.f);
};
