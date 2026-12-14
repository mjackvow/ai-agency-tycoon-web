# Economy, trusted time, and monetization

## Two currencies and three independent values

Cash is soft currency earned from completed contracts and processing RawData. Tokens buy permanent high-tier hardware. Company valuation is an independent financial state: a server collapse reduces valuation immediately, without secretly deducting Cash. Never auto-convert Cash to Tokens or grant Tokens from a client callback.

For hardware tier h, rate r_h in data/second, cash yield y_h, active interval dt, and boost multiplier m:

`processed = min(available_data, r_h × dt × m)`
`cash_gain = floor(processed × y_h + fractional_carry)`

The native prototype starts with Cash=500, Tokens=0, RawData=10000, valuation=100000, r=1, y=1. Inference boosts double processing for 180 active seconds and consume proportionally more data. Gates are independent of this multiplier. Production tier targets below are authored design values, not measured retention outcomes:

| Tier | Cash setup | Permanent Tokens | Rate data/s | Cash/data | Build gate |
|---|---:|---:|---:|---:|---:|
| Bedroom laptop | 0 | 0 | 1 | 1 | 0s |
| Garage rack | 2,000 | 0 | 4 | 1 | 120s |
| Studio cluster | 12,000 | 0 | 12 | 1 | 600s |
| Quantum array | 0 | 100 | 24 | 1 | 1,800s |

Only the laptop rate and prototype purchase boundary exist in native code. Later rates/catalog items must be applied by an authoritative inventory transaction, not by a cosmetic mesh import. Tasks award 100,150,200,250,350,500 Cash in Episode 1. Their total 1,550 plus initial 500 gives a reachable 2,000-Cash garage goal even before passive income.

Offline production uses an **8-hour cap**, available data, and the last server-committed claim time. Offline double awards base+bonus once; it does not consume twice the raw data. The demo does not invent offline Cash at startup; the reference SQLite authority demonstrates the real transaction semantics. Active and offline accounting must share a server settlement cursor in the final backend to prevent overlapping earnings.

## Reward placements

| Placement | Trigger | Benefit | Limits | Paid license behavior |
|---|---|---|---|---|
| InferenceBoost | Player chooses a production boost | 2× throughput for 180s | No stacking; at least 180s cooldown | Grant immediately on the same eligible request |
| OfflineDouble | Pending verified offline claim exists | 2× base collection, once | Single claim ID / ticket | Same total without ad |
| ThreatSweep | Active crisis and player chooses emergency sweep | Clear current threats | 180s placement cooldown; no post-crisis grant | Same sweep without ad |
| QuantumHardwareLicense | Verified catalog purchase, story gate met | Skip eligible hardware waits | Does not complete tasks or change puzzle rules | Permanent license |
| NoAdsLifetime | Verified store purchase | Remove ad viewing, retain the same optional benefits | Same cooldowns, claim limits, and context | Permanent entitlement |
| NoAdsSubscription | Verified subscription and unexpired server record | Same benefit while active | Restore, renewal, expiry and revocation required | Session entitlement only |

No surprise interstitials, paid failure retries, cash-producing ads without a placement decision, or automatic purchases are included. A permanent no-ad license and a subscription are distinct products; a release should choose which to offer clearly. The reference ledger implements the lifetime license and quantum license. Subscription provider lifecycle is deliberately unconnected until a provider is chosen.

The native reward layer is a **development mock**, allowed only in non-Shipping builds and explicitly enabled in config. It has no ad SDK, storefront, price display, real charges or token minting callback. Shipping refuses unsupported grants. Verified entitlements are session data, not fields loaded from the local save. A paid license skips viewing when the player requests a benefit; it does not continuously trigger every benefit in the background.

## Exact 50/50 planning matrix

A 50/50 realized revenue split cannot be guaranteed by game code: players decide whether to watch or buy. We use an explicit **50% ad / 50% IAP net-revenue planning target**, with mathematically equal expected contribution. Never misreport it as measured revenue or throttle earned rewards to enforce a ratio.

Hypothetical cohort assumptions: daily active users A_d, views per active v_d, net eCPM = $12, and average net IAP receipt P = $6. These are test inputs, not market forecasts, store quotes, or promised retention.

`AdNet_d = A_d × v_d × 12 / 1000`
`TargetIAPNet_d = AdNet_d`
`RequiredExpectedPurchases_d = AdNet_d / 6`
`RequiredDailyPurchaseRate_d = RequiredExpectedPurchases_d / A_d`
`AdShare_d = AdNet_d / (AdNet_d + TargetIAPNet_d) = 0.5`

| Day | Active users | Views/active | Expected views | Ad net $ | IAP target $ | Expected purchases | Daily purchase rate |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1000 | 2 | 2000 | 24.00 | 24.00 | 4.00 | 0.40% |
| 2 | 650 | 3 | 1950 | 23.40 | 23.40 | 3.90 | 0.60% |
| 3 | 500 | 3 | 1500 | 18.00 | 18.00 | 3.00 | 0.60% |
| 4 | 420 | 4 | 1680 | 20.16 | 20.16 | 3.36 | 0.80% |
| 5 | 360 | 4 | 1440 | 17.28 | 17.28 | 2.88 | 0.80% |
| 6 | 320 | 4 | 1280 | 15.36 | 15.36 | 2.56 | 0.80% |
| 7 | 290 | 5 | 1450 | 17.40 | 17.40 | 2.90 | 1.00% |
| Total | — | — | 11300 | 135.60 | 135.60 | 22.60 | — |

Expected fractional purchases are cohort model values, not fractional transactions. Total projected net $271.20 is exactly half from each source by construction. Net IAP must account for the actual product mix, platform fees, taxes, refunds and local pricing before forecasting. Track actual values separately; tune respectful offers/content, never impose revenue quotas on a player.

## Day 1–7 retention design

| Day | Story return reason | New mechanic | Suggested optional offer |
|---|---|---|---|
| 1 | First useful client delivery | Network + negotiation | Boost only after first success |
| 2 | Move to garage, hire first teammate | Rack capacity / hardware waits | Offline double after a real absence |
| 3 | Meet a reliability promise | Branching networks | License comparison with clear limits |
| 4 | Ship a public beta | Multiple client commitments | Optional no-ad license |
| 5 | Data-center expansion | Defense placement tutorial | Quantum showcase, no forced purchase |
| 6 | Resolve staffing concerns | Repair workload / labor pressure | Optional boost with the same free path |
| 7 | Cyber Strike crisis and recovery | Full defense hybrid | Threat sweep when eligible |

Days 2–7 are an authored expansion roadmap. The current project implements Episode 1 and an independently accessible crisis prototype, not seven days of finished story content. Track task start/completion/failure, retry count, time-to-value, voluntary offer exposure/acceptance, verified grant/rejection, claim replay, D1/D7 cohort retention and payer conversion. Define success thresholds after observing a real playtest; no retention rate is promised.

## Secure time design

Unauthenticated UDP NTP is not secure enough for economic decisions. Network Time Security (NTS) authenticates NTP using TLS key exchange and authenticated packets; see [RFC 8915](https://www.rfc-editor.org/rfc/rfc8915.html). Do not implement custom cryptography or pin a public NTP hostname as if it were sufficient.

Deploy the authoritative service on a server whose OS clock is maintained by an audited NTS client such as chrony. Enable NTS with your chosen trusted provider, monitor synchronization health, and suspend monetary settlement if time moves backward or uncertainty exceeds policy. The mobile app receives time from **your authenticated HTTPS service**; it does not need NTS keys or direct UDP access.

Two supplied adapters have deliberately separate protocols:

- Native `UAgencyTrustedClockSubsystem`: GET configured HTTPS endpoint with nonce. Reply `{"nonce":"...","unix_seconds":1800000000,"valid_seconds":600}`. It checks TLS via Unreal HTTP, exact URL, nonce, finite values, round-trip bound and lease lifetime. This exposes trusted session time only; it does not grant economy rewards.
- Python `SecureTimeTracker`: authenticated HTTPS GET with nonce, reply `{"payload":{"account_id":"...","nonce":"...","unix_seconds":1800000000,"valid_seconds":600,"revision":7},"signature":"base64 Ed25519 signature"}`. It verifies a pinned public key, account binding, nonce, revision and latency, then encrypts its local cache with AES-256-GCM. This is the signed/encrypted reference to port or bridge into the native platform adapter.

The signing key is backend-only; the cache encryption key is OS-keystore-only. TLS validation remains enabled. No arbitrary redirects, hardcoded production secrets, clock-setting permissions or global trust bypasses are used. Advance time within a verified session using the monotonic clock. At a new boot, the cached lease is a hint, never fresh authority. If offline at boot, show locally saved progress and allow skill play; defer server-authorized offline collection and premium grants until reconnect.

Encryption cannot prevent a modified client from lying about local gameplay. Server-owned ledger state, session authentication, anti-replay keys and server validation of economic effects remain mandatory.

## Backend adapter contract

The reference `EconomyAuthority` uses SQLite transactions to demonstrate atomic claims, data caps, account-bound ad tickets, and globally unique store transactions. Its methods are **internal** service methods, not public trusted endpoints. It does not verify real receipts or expose an HTTP server.

Production routes:

| Route | Verified input | Server action |
|---|---|---|
| GET /v1/time | Bearer account session + fresh nonce | Signed bounded time lease |
| POST /v1/tasks/complete | Task catalog ID, attempt, result proof, expected revision | Validate prerequisites/rules, grant once, start gate atomically |
| POST /v1/offline/claim | Account session, idempotency ID, optional reward ticket | Server interval/rate/data calculation, single settlement |
| POST /v1/rewards/prepare | Eligible placement + account session | Issue unique provider custom-data nonce |
| POST /v1/providers/ad-callback | Provider signature, event ID, nonce, user, placement | Mint one short-lived reward ticket |
| POST /v1/purchases/verify | Store transaction token + account session | Query platform API; match app/product/account; grant transaction once |
| POST /v1/providers/store-event | Verified store notification | Revoke/refund/renew entitlement, update revision |
| GET /v1/state | Account session | Reconcile authoritative wallet and entitlements |

Never trust a client-supplied price, reward amount, production rate, completion timestamp, or `receipt_valid=true`. Protect provider routes separately from player sessions. Persist verified grants before responding. Retry with the same idempotency key. A receipt replay for another account/product is rejected. Use a relational transaction with wallet, purchase and claim rows locked consistently.

## Required release integrations

Connect an authenticated backend, audited NTS discipline, native signed/encrypted cache bridge, real ad SSV provider, real store receipt/restore/refund lifecycle, and server-side task/crisis validation. The project supplies explicit seams and tests, not credentials or a deployed service. Before release, exercise network loss, response loss after commit, concurrent devices, refund, subscription expiry, ticket replay, old-save restoration and provider key rotation.

