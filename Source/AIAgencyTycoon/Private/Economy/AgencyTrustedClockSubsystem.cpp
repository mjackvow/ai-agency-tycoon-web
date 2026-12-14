#include "Economy/AgencyTrustedClockSubsystem.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "HAL/PlatformTime.h"

void UAgencyTrustedClockSubsystem::Initialize(FSubsystemCollectionBase& Collection)
{
    Super::Initialize(Collection);
    Refresh();
}
void UAgencyTrustedClockSubsystem::Deinitialize()
{
    if (PendingRequest) { PendingRequest->OnProcessRequestComplete().Unbind(); PendingRequest->CancelRequest(); }
    Super::Deinitialize();
}
bool UAgencyTrustedClockSubsystem::TryGetTrustedUnixSeconds(double& Out) const
{
    const double Elapsed = FPlatformTime::Seconds() - MonotonicAnchor;
    if (ServerAnchor <= 0 || Elapsed < 0 || Elapsed > ValidSeconds) { Out = 0; return false; }
    Out = ServerAnchor + Elapsed;
    return true;
}
void UAgencyTrustedClockSubsystem::Refresh()
{
    if (PendingRequest) return;
    if (!TimeEndpoint.StartsWith(TEXT("https://"), ESearchCase::IgnoreCase) || TimeEndpoint.Contains(TEXT("?")))
    {
        LastError = TEXT("Trusted time requires an HTTPS /v1/time endpoint; offline authority is disabled.");
        return;
    }
    const FString Nonce = FGuid::NewGuid().ToString(EGuidFormats::Digits);
    const FString URL = TimeEndpoint + TEXT("?nonce=") + Nonce;
    const double SentAt = FPlatformTime::Seconds();
    PendingRequest = FHttpModule::Get().CreateRequest();
    PendingRequest->SetURL(URL);
    PendingRequest->SetVerb(TEXT("GET"));
    PendingRequest->SetHeader(TEXT("Cache-Control"), TEXT("no-store"));
    PendingRequest->SetTimeout(5);
    PendingRequest->OnProcessRequestComplete().BindWeakLambda(this,
        [this, Nonce, URL, SentAt](FHttpRequestPtr Request, FHttpResponsePtr Response, bool bOK)
        {
            PendingRequest.Reset();
            const double Received = FPlatformTime::Seconds();
            const double RTT = Received - SentAt;
            TSharedPtr<FJsonObject> Json;
            FString Echo;
            double Unix = 0, TTL = 0;
            const double PriorFloor = ServerAnchor > 0 ? ServerAnchor +
                FMath::Clamp(Received - MonotonicAnchor, 0.0, ValidSeconds) : LastAccepted;
            if (!bOK || !Response || Response->GetResponseCode() != 200 ||
                Response->GetURL() != URL || RTT < 0 || RTT > 5 ||
                Response->GetContent().Num() > 8192 ||
                !FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Response->GetContentAsString()), Json) ||
                !Json.IsValid() || !Json->TryGetStringField(TEXT("nonce"), Echo) || Echo != Nonce ||
                !Json->TryGetNumberField(TEXT("unix_seconds"), Unix) ||
                !Json->TryGetNumberField(TEXT("valid_seconds"), TTL) ||
                !FMath::IsFinite(Unix) || Unix < 1700000000 || Unix < PriorFloor ||
                !FMath::IsFinite(TTL) || TTL <= 0 || TTL > 3600)
            {
                LastError = TEXT("Time verification failed. No offline rewards were authorized.");
                return;
            }
            // Conservatively anchor server send time at receipt; never credit RTT as production.
            ServerAnchor = Unix; LastAccepted = Unix; MonotonicAnchor = Received;
            ValidSeconds = TTL; LastError.Reset();
        });
    if (!PendingRequest->ProcessRequest())
    {
        PendingRequest.Reset();
        LastError = TEXT("Time request could not start.");
    }
}


