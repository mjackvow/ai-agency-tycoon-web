#include "MiniGames/NegotiationMiniGame.h"

ANegotiationMiniGame::ANegotiationMiniGame() { TimeLimit = 45.f; }
void ANegotiationMiniGame::StartRun()
{
    Position = -.45f; Velocity = 0.f; HoldSeconds = 0.f;
    Control = 0.f; Instability = 0.f; SimulationTime = 0.f; Accumulator = 0.f;
    Super::StartRun();
}
void ANegotiationMiniGame::SetControl(float Value)
{
    Control = FMath::IsFinite(Value) ? FMath::Clamp(Value, -1.f, 1.f) : 0.f;
}
void ANegotiationMiniGame::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    if (!bRunning) return;
    // Fixed 120 Hz integration keeps the damping and hold requirement consistent at 30/60/120 FPS.
    Accumulator += FMath::Min(DeltaSeconds, .25f);
    constexpr float Step = 1.f / 120.f;
    while (Accumulator >= Step && bRunning)
    {
        Accumulator -= Step;
        SimulationTime += Step;
        TargetCenter = .22f * FMath::Sin(SimulationTime * .45f);
        const float Drift = .18f * FMath::Sin(SimulationTime * 1.7f);
        Velocity += (Control * 2.4f + Drift - Velocity * 1.8f) * Step;
        Position += Velocity * Step;
        if (FMath::Abs(Position) >= 1.f)
        {
            Position = FMath::Clamp(Position, -1.f, 1.f);
            Velocity *= -.25f;
            Instability += Step * 1.8f;
        }
        else Instability = FMath::Max(0.f, Instability - Step * .15f);
        const bool bStable = FMath::Abs(Position - TargetCenter) <= TargetHalfWidth && FMath::Abs(Velocity) < .35f;
        HoldSeconds = bStable ? HoldSeconds + Step : FMath::Max(0.f, HoldSeconds - Step * .7f);
        if (Instability >= 1.f) FinishRun(false, 0.f);
        else if (HoldSeconds >= RequiredHoldSeconds) FinishRun(true, .6f + .4f * RemainingSeconds / TimeLimit);
    }
}
