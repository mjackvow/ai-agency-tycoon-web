#include "MiniGames/NetworkMiniGame.h"

ANetworkMiniGame::ANetworkMiniGame() { TimeLimit = 120.f; }
TArray<int32> ANetworkMiniGame::SolvedLayout()
{
    // A branched route powers BOTH external sinks (7 east and 15 east).
    return {0, 6, 12, 0, 10, 9, 3, 14, 0, 0, 6, 9, 0, 0, 3, 10};
}
int32 ANetworkMiniGame::RotatePorts(int32 Mask) { return ((Mask << 1) | (Mask >> 3)) & 15; }
void ANetworkMiniGame::StartRun()
{
    Ports = SolvedLayout();
    for (int32 Index = 0; Index < Ports.Num(); ++Index)
        for (int32 Turn = 0; Turn < 1 + Index % 3; ++Turn) Ports[Index] = RotatePorts(Ports[Index]);
    RotationsMade = 0;
    Super::StartRun();
}
void ANetworkMiniGame::SelectCell(int32 Index)
{
    if (!bRunning || !Ports.IsValidIndex(Index) || Ports[Index] == 0) return;
    Ports[Index] = RotatePorts(Ports[Index]);
    ++RotationsMade;
    if (IsSolved()) FinishRun(true, .5f + .5f * RemainingSeconds / TimeLimit);
}
bool ANetworkMiniGame::IsSolved() const { return ValidateNetwork(Ports); }
bool ANetworkMiniGame::ValidateNetwork(const TArray<int32>& Masks)
{
    if (Masks.Num() != 16 || !(Masks[4] & 8) || !(Masks[7] & 2) || !(Masks[15] & 2)) return false;
    const int32 DX[] = {0, 1, 0, -1};
    const int32 DY[] = {-1, 0, 1, 0};
    TSet<int32> Visited;
    TArray<int32> Queue; Queue.Add(4); Visited.Add(4);
    for (int32 Head = 0; Head < Queue.Num(); ++Head)
    {
        const int32 Current = Queue[Head];
        if (Masks[Current] < 0 || Masks[Current] > 15) return false;
        for (int32 Direction = 0; Direction < 4; ++Direction)
        {
            if (!(Masks[Current] & (1 << Direction))) continue;
            const bool bTerminal = (Current == 4 && Direction == 3) ||
                ((Current == 7 || Current == 15) && Direction == 1);
            if (bTerminal) continue;
            const int32 X = Current % GridWidth + DX[Direction];
            const int32 Y = Current / GridWidth + DY[Direction];
            if (X < 0 || X >= GridWidth || Y < 0 || Y >= GridWidth) return false; // Leaking edge.
            const int32 Peer = Y * GridWidth + X;
            if (!(Masks[Peer] & (1 << ((Direction + 2) % 4)))) return false;
            if (!Visited.Contains(Peer)) { Visited.Add(Peer); Queue.Add(Peer); }
        }
    }
    for (int32 Index = 0; Index < Masks.Num(); ++Index)
        if (Masks[Index] != 0 && !Visited.Contains(Index)) return false;
    return Visited.Contains(7) && Visited.Contains(15);
}
