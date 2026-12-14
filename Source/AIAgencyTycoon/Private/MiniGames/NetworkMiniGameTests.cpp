#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
#include "MiniGames/NetworkMiniGame.h"

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FAgencyNetworkRulesTest,"AIAgency.Gameplay.Network.ReciprocalFlow",EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)
bool FAgencyNetworkRulesTest::RunTest(const FString& Parameters)
{
    const TArray<int32> Solved=ANetworkMiniGame::SolvedLayout();
    TestTrue(TEXT("Both sinks with reciprocal ports are solved"),ANetworkMiniGame::ValidateNetwork(Solved));
    auto Broken=Solved; Broken[7]=12;
    TestFalse(TEXT("Missing external sink is rejected"),ANetworkMiniGame::ValidateNetwork(Broken));
    Broken=Solved; Broken[6]=ANetworkMiniGame::RotatePorts(Broken[6]);
    TestFalse(TEXT("A one-way neighboring edge is rejected"),ANetworkMiniGame::ValidateNetwork(Broken));
    Broken=Solved; Broken[0]=8;
    TestFalse(TEXT("Disconnected live pieces are rejected"),ANetworkMiniGame::ValidateNetwork(Broken));
    Broken=Solved; Broken[4]=14;
    TestFalse(TEXT("A dangling branch leaks"),ANetworkMiniGame::ValidateNetwork(Broken));
    Broken.Pop(); TestFalse(TEXT("Malformed board size is rejected"),ANetworkMiniGame::ValidateNetwork(Broken));
    for(int32 Mask=0;Mask<16;++Mask)
    {
        int32 Rotated=Mask;
        for(int32 Turn=0;Turn<4;++Turn) Rotated=ANetworkMiniGame::RotatePorts(Rotated);
        TestEqual(TEXT("Four rotations restore every port pattern"),Rotated,Mask);
    }
    return true;
}
#endif
