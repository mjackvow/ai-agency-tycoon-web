#include "Gameplay/AgencyFounderCharacter.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

AAgencyFounderCharacter::AAgencyFounderCharacter()
{
    GetCapsuleComponent()->InitCapsuleSize(30.f, 88.f);
    UCameraComponent* Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("FounderView"));
    Camera->SetupAttachment(GetCapsuleComponent());
    Camera->SetRelativeLocation(FVector(0, 0, 65));
    Camera->bUsePawnControlRotation = true;
    Camera->FieldOfView = 90.f;

    bUseControllerRotationYaw = true;
    GetCharacterMovement()->MaxWalkSpeed = 320.f;
    GetCharacterMovement()->bOrientRotationToMovement = false;
}
