#include "../Source/AIAgencyTycoon/Public/Gameplay/AgencySpatialRules.h"
#include <cassert>

int main()
{
    using namespace AgencySpatial;
    static_assert(DoorUpperY - DoorLowerY == 240.f);
    static_assert(DoorHeight == 240.f);
    static_assert(DoorOffset(0.f) == 0.f);
    static_assert(DoorOffset(1.f) == DoorTravel);
    static_assert(DoorLowerY + DoorTravel > DoorUpperY);
    static_assert(DoorUpperY + DoorTravel < 350.f); // entire panel rests inside the solid pocket
    assert(DoorOffset(-1.f) == 0.f && DoorOffset(2.f) == DoorTravel);
    for (int i = 1; i <= 100; ++i)
        assert(DoorOffset(i / 100.f) >= DoorOffset((i - 1) / 100.f));
}
