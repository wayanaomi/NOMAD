# META_INTEGRATION.md

## OAuth flow (Facebook Login for Business)

1. User clicks "Connect Meta account" → `GET /api/meta/oauth/start`.
2. We generate a random `state`, store it in an `httpOnly`, `sameSite=lax` cookie
   (`meta_oauth_state`, 10-minute TTL), and redirect to
   `https://www.facebook.com/v21.0/dialog/oauth` with `client_id`, `redirect_uri`, `state`, and
   `scope=ads_management,ads_read,business_management`.
3. Meta redirects back to `META_OAUTH_REDIRECT_URI` (must exactly match what's registered in the
   Meta App dashboard) with `?code=...&state=...`.
4. `GET /api/meta/oauth/callback` verifies the returned `state` against the cookie (CSRF
   protection), exchanges `code` for a short-lived user token
   (`GET /oauth/access_token`), then immediately exchanges that for a ~60-day long-lived token
   (`grant_type=fb_exchange_token`).
5. The long-lived token is AES-256-GCM encrypted (`TOKEN_ENCRYPTION_KEY`) and stored on
   `MetaIntegration.accessTokenCiphertext`. The plaintext token is only ever held in memory
   server-side during this request.
6. `syncAdAccounts()` immediately calls `GET /me/adaccounts` and upserts `MetaAdAccount` rows.

## Scopes requested

Only `ads_management`, `ads_read`, `business_management` — exactly what's needed to read account
info/campaigns/insights and create/update campaigns. No `pages_show_list` or page-level
permissions are requested because this build doesn't create Page-backed ads.

**These scopes require App Review / Advanced Access before any user other than the app's own
Meta developer/test users can grant them.** Business Verification is typically a prerequisite.
This is an external approval step the product owner must complete — see
[PROJECT_AUDIT.md](PROJECT_AUDIT.md) §5.

## Token lifecycle

- Long-lived tokens last ~60 days and are not silently auto-refreshed by Meta — a full
  re-authorization (repeating the OAuth flow) is currently how a user refreshes a token.
  Automatic silent refresh before expiry is listed in [IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md)
  as a near-term hardening item.
- `MetaIntegration.status` tracks `CONNECTED | EXPIRED | REVOKED | ERROR`; `lastError` holds the
  most recent failure message so the UI can explain *why* a sync failed instead of just "error."

## Campaign publishing

`publishCampaign()` walks the stored draft tree and calls, in order:
1. `POST /act_{ad_account_id}/campaigns` (status `PAUSED`)
2. `POST /act_{ad_account_id}/adsets` per `CampaignAdSet` (status `PAUSED`)

Everything is created **paused**. The user must explicitly resume (`setCampaignActive`) to go
live — this satisfies "the AI must never independently publish an advertisement or increase
advertising expenditure without explicit user authorization."

Ad Creative + Ad object creation (the final two levels of the hierarchy) is modeled in the schema
(`CampaignCreative`, `Advertisement`) but the Graph API calls for `POST /act_.../adcreatives` and
`POST /act_.../ads` are **not yet wired into `publishCampaign()`** — this requires an actual
Meta-hosted image/video asset (the creative's `mediaUrl`) to exist before an Ad Creative can
reference it, which depends on creative upload UI not yet built. Tracked in
[IMPLEMENTATION_ROADMAP.md](IMPLEMENTATION_ROADMAP.md). **Do not represent campaigns as fully
live to end users until this gap is closed.**

## Insights

`GET /{campaign_id}/insights` is called with `time_increment=1` (daily breakdown) and parsed
fields `impressions, reach, clicks, inline_link_clicks, spend, ctr, cpc, cpm, frequency, actions,
action_values`. Conversion count/value are extracted from the `actions`/`action_values` arrays by
matching `action_type === "purchase"`. Any field Meta omits for a given day is stored as `null`,
never defaulted to `0`.

## Rate limits & retries

Not yet implemented: exponential backoff / `X-Business-Use-Case-Usage` header parsing for Meta's
rate limiting. `MetaApiError` captures `status`, `code`, and `fbtrace_id` from error responses so
a retry layer can be added without changing call sites. Tracked in the roadmap.

## Direct Meta funding

No code path writes to Meta's billing/payment endpoints, and no local table represents an ad
balance. `MetaAdAccount` mirrors only what `GET /act_.../` exposes
(`amount_spent`, `spend_cap`, `currency`, `account_status`) — the UI links out to Meta's own
billing settings rather than offering any "add funds" action.
