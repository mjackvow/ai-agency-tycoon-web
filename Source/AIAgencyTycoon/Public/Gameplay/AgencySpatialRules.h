#pragma once

// Engine-independent: keep rendered openings and interaction timings in agreement.
namespace AgencySpatial
{
constexpr float DoorCenterY = -170.f;
constexpr float DoorWidth = 240.f;
constexpr float DoorHeight = 240.f;
constexpr float DoorLowerY = DoorCenterY - DoorWidth / 2.f;
constexpr float DoorUpperY = DoorCenterY + DoorWidth / 2.f;
constexpr float DoorTravel = DoorWidth + 4.f;
constexpr float DoorSeconds = .68f;

constexpr float DoorOffset(float Progress)
{
    const float T = Progress < 0.f ? 0.f : Progress > 1.f ? 1.f : Progress;
    return DoorTravel * T * T * (3.f - 2.f * T);
}
}
