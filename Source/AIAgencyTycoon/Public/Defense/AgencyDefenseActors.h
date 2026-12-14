#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "AgencyDefenseActors.generated.h"

class UStaticMeshComponent;
class UBoxComponent;
class AAgencyDefenseGameMode;

UCLASS(Blueprintable)
class AIAGENCYTYCOON_API AAgencyServerCabinet : public AActor
{
    GENERATED_BODY()
public:
    AAgencyServerCabinet();
    virtual void BeginPlay() override;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UBoxComponent> Collision;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UStaticMeshComponent> Mesh;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FName ServerId;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) float Health = 100.f;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float MaxHealth = 100.f;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FIntPoint Cell;
    UFUNCTION(BlueprintCallable) void ApplyHit(float Damage);
    UFUNCTION(BlueprintCallable) void Repair(float Amount);
    UFUNCTION(BlueprintPure) bool IsOperational() const { return Health > 0.f; }
};

UCLASS(Blueprintable)
class AIAGENCYTYCOON_API AAgencyDefensePlacement : public AActor
{
    GENERATED_BODY()
public:
    AAgencyDefensePlacement();
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UStaticMeshComponent> Mesh;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) bool bTurret = false;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) FIntPoint Cell;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) float Health = 120.f;
    UPROPERTY(EditDefaultsOnly, BlueprintReadOnly) float Range = 420.f;
    void Configure(bool bInTurret, FIntPoint InCell);
    UFUNCTION(BlueprintCallable) void ApplyHit(float Damage);
private:
    float ShotCooldown = 0.f;
};

UCLASS(Blueprintable)
class AIAGENCYTYCOON_API AAgencyCyberEnemy : public AActor
{
    GENERATED_BODY()
public:
    AAgencyCyberEnemy();
    virtual void Tick(float DeltaSeconds) override;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) TObjectPtr<UStaticMeshComponent> Mesh;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) float Health = 35.f;
    UPROPERTY(VisibleAnywhere, BlueprintReadOnly) bool bVirus = false;
    void Configure(bool bInVirus, int32 Wave);
    UFUNCTION(BlueprintCallable) void ApplyHit(float Damage);
private:
    float Speed = 95.f;
    float AttackCooldown = 0.f;
    float RepathCooldown = 0.f;
    float DamagePerHit = 7.f;
    FVector Waypoint = FVector::ZeroVector;
    bool bHasWaypoint = false;
    TWeakObjectPtr<AActor> Target;
};
